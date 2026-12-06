import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  VIEWER_CONTAINER_PADDING_PX,
  VIEWER_PAGE_GAP_PX,
  applyGeometricPageScale,
  computePageAnchoredScrollTarget,
  computeZoomPreviewTransform,
  findAnchorPageElement,
  getPaginatedShadowRoot,
} from './viewerDomUtils';

export const MIN_ZOOM_PERCENT = 50;
export const MAX_ZOOM_PERCENT = 250;
export const DEFAULT_ZOOM_PERCENT = 100;
export const ZOOM_STEP_PERCENT = 20;

const MIN_EFFECTIVE_SCALE = 0.25;
const MAX_EFFECTIVE_SCALE = 2.5;
const ZOOM_ANIMATION_MS = 160;
const WHEEL_GLIDE_MS = 110;
const WHEEL_SETTLE_MS = 140;

export interface FocalPoint {
  clientX: number;
  clientY: number;
}

export interface UseSmoothZoomOptions {
  /** Base scale at which a page fits 100% of the viewer width. */
  fitScale: number;
  /** The `.rdv-pages` scroll container element. */
  pagesEl: HTMLElement | null;
  /** Disable wheel/pinch listeners while loading or hidden. */
  enabled?: boolean;
}

interface PageFocalAnchor {
  kind: 'page';
  pageEl: HTMLElement;
  normX: number;
  normY: number;
  viewX: number;
  viewY: number;
  isViewportCenter: boolean;
}

interface ContainerFocalAnchor {
  kind: 'container';
  offsetFromCenterX: number;
  startScale: number;
  anchorY: number;
  viewX: number;
  viewY: number;
  isViewportCenter: boolean;
}

type FocalAnchor = PageFocalAnchor | ContainerFocalAnchor;

interface PreviewSession {
  layerEl: HTMLElement;
  paginationContainerEl: HTMLElement | null;
  pageIndex: number;
  pageCount: number;
  committedScale: number;
  baseScrollLeft: number;
  baseScrollTop: number;
  contentWidth: number;
  contentHeight: number;
  layerLeft0: number;
  layerTop0: number;
  localFocalX: number;
  localFocalY: number;
  targetViewX: number;
  targetViewY: number;
  isViewportCenter: boolean;
  lastTx: number;
  lastTy: number;
  lastRatio: number;
  anchor: FocalAnchor;
}

const ACTIVE_PAGINATION_CONTAINER_SELECTOR =
  '.rdv-document-html:not([inert]) #pagination-container, .rdv-document-html:not([inert]) .page-container';

function findPaginationContainer(pagesEl: HTMLElement): HTMLElement | null {
  const shadow = getPaginatedShadowRoot(pagesEl);
  return (
    (shadow?.querySelector(ACTIVE_PAGINATION_CONTAINER_SELECTOR) as HTMLElement | null) ??
    (pagesEl.querySelector(ACTIVE_PAGINATION_CONTAINER_SELECTOR) as HTMLElement | null)
  );
}

function countActivePages(pagesEl: HTMLElement): number {
  const shadow = getPaginatedShadowRoot(pagesEl);
  const searchRoots: ParentNode[] = shadow ? [shadow, pagesEl] : [pagesEl];
  for (const root of searchRoots) {
    const nodes = root.querySelectorAll<HTMLElement>('[data-page-number]');
    let count = 0;
    for (const node of nodes) {
      if (!node.closest('[inert]')) {
        count += 1;
      }
    }
    if (count > 0) return count;
  }
  return 1;
}

function resolveAnchorPageIndex(anchor: FocalAnchor): number {
  if (anchor.kind !== 'page') return 0;
  const raw = anchor.pageEl.getAttribute('data-page-number');
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isInteger(parsed) && parsed >= 1 ? parsed - 1 : 0;
}

interface PinchState {
  startDistance: number;
  startPercent: number;
  session: PreviewSession;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function computeEffectiveScale(fitScale: number, zoomPercent: number): number {
  const safeFit = Number.isFinite(fitScale) && fitScale > 0 ? fitScale : 1;
  return clamp(safeFit * (zoomPercent / 100), MIN_EFFECTIVE_SCALE, MAX_EFFECTIVE_SCALE);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function captureFocalAnchor(
  pagesEl: HTMLElement | null,
  currentScale: number,
  focalPoint?: FocalPoint
): FocalAnchor | null {
  if (!pagesEl || pagesEl.clientWidth <= 0 || pagesEl.clientHeight <= 0 || currentScale <= 0) {
    return null;
  }

  const pagesRect = pagesEl.getBoundingClientRect();
  const isViewportCenter = !focalPoint;
  const viewX = isViewportCenter
    ? pagesEl.clientWidth / 2
    : clamp(focalPoint.clientX - pagesRect.left, 0, pagesEl.clientWidth);
  const viewY = isViewportCenter
    ? pagesEl.clientHeight / 2
    : clamp(focalPoint.clientY - pagesRect.top, 0, pagesEl.clientHeight);

  const focalClientX = pagesRect.left + viewX;
  const focalClientY = pagesRect.top + viewY;

  const pageEl = findAnchorPageElement(pagesEl, focalClientY);
  if (pageEl) {
    const pageRect = pageEl.getBoundingClientRect();
    if (pageRect.width > 0 && pageRect.height > 0) {
      return {
        kind: 'page',
        pageEl,
        normX: (focalClientX - pageRect.left) / pageRect.width,
        normY: (focalClientY - pageRect.top) / pageRect.height,
        viewX,
        viewY,
        isViewportCenter,
      };
    }
  }

  // Fallback when rendered page boxes are unavailable
  const offsetFromCenterX = pagesEl.scrollLeft + viewX - pagesEl.scrollWidth / 2;
  const anchorY = (pagesEl.scrollTop + viewY) / currentScale;

  return {
    kind: 'container',
    offsetFromCenterX,
    startScale: currentScale,
    anchorY,
    viewX,
    viewY,
    isViewportCenter,
  };
}

/**
 * 60fps Two-Phase GPU focal-point zoom controller:
 * - Phase 1 (Motion): Keeps `<PaginatedDocument scale>` frozen and animates GPU-composited
 *   `translate3d(...) scale(...)` directly on `.rdv-paginated-document` with zero DOM reflow.
 * - Phase 2 (Settle): Once motion finishes, commits `committedZoomPercent` a single time
 *   and atomically clears GPU transform + locks scroll to the exact `[data-page-number]` rect
 *   inside `useLayoutEffect` on the same paint frame.
 */
export function useSmoothZoom({
  fitScale,
  pagesEl,
  enabled = true,
}: UseSmoothZoomOptions) {
  const [zoomPercent, setZoomPercent] = useState<number>(DEFAULT_ZOOM_PERCENT);
  const [committedZoomPercent, setCommittedZoomPercent] = useState<number>(DEFAULT_ZOOM_PERCENT);

  const fitScaleRef = useRef(fitScale);
  fitScaleRef.current = fitScale;

  const visualZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);
  const targetZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);
  const committedZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);
  const displayZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);

  const rafIdRef = useRef<number | null>(null);
  const wheelCommitTimerRef = useRef<number | null>(null);
  const wheelIdleReadyRef = useRef<boolean>(false);
  const isProgrammaticScrollRef = useRef<boolean>(false);

  const previewSessionRef = useRef<PreviewSession | null>(null);
  const pendingFocalRef = useRef<FocalAnchor | null>(null);
  const pinchStateRef = useRef<PinchState | null>(null);

  const effectiveScale = computeEffectiveScale(fitScale, committedZoomPercent);

  const updateDisplayZoom = useCallback((nextVal: number) => {
    const rounded = clamp(Math.round(nextVal), MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
    if (displayZoomRef.current !== rounded) {
      displayZoomRef.current = rounded;
      setZoomPercent(rounded);
    }
  }, []);

  const cancelAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const cancelWheelCommitTimer = useCallback(() => {
    if (wheelCommitTimerRef.current !== null) {
      window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
    }
    wheelIdleReadyRef.current = false;
  }, []);

  const clearPreviewTransform = useCallback((explicitLayer?: HTMLElement | null) => {
    const session = previewSessionRef.current;
    if (session?.paginationContainerEl) {
      session.paginationContainerEl.style.removeProperty('gap');
      session.paginationContainerEl.style.removeProperty('padding');
    }
    const targetLayer = explicitLayer ?? session?.layerEl;
    if (targetLayer) {
      targetLayer.style.removeProperty('transform');
      targetLayer.style.removeProperty('transform-origin');
      targetLayer.style.removeProperty('will-change');
    }
    previewSessionRef.current = null;
  }, []);

  const ensurePreviewSession = useCallback(
    (focalPoint?: FocalPoint): PreviewSession | null => {
      if (!pagesEl || pagesEl.clientWidth <= 0 || pagesEl.clientHeight <= 0) {
        return null;
      }

      const layerEl = pagesEl.querySelector('.rdv-paginated-document') as HTMLElement | null;
      if (!layerEl) return null;

      const pagesRect = pagesEl.getBoundingClientRect();
      const isViewportCenter = !focalPoint;
      const viewX = isViewportCenter
        ? pagesEl.clientWidth / 2
        : clamp(focalPoint.clientX - pagesRect.left, 0, pagesEl.clientWidth);
      const viewY = isViewportCenter
        ? pagesEl.clientHeight / 2
        : clamp(focalPoint.clientY - pagesRect.top, 0, pagesEl.clientHeight);

      const existing = previewSessionRef.current;
      if (existing && existing.layerEl === layerEl && layerEl.isConnected) {
        const updatedAnchor = captureFocalAnchor(pagesEl, existing.committedScale, focalPoint);
        if (updatedAnchor) {
          existing.anchor = updatedAnchor;
          existing.pageIndex = resolveAnchorPageIndex(updatedAnchor);
        }
        if (!existing.paginationContainerEl || !existing.paginationContainerEl.isConnected) {
          existing.paginationContainerEl = findPaginationContainer(pagesEl);
        }
        existing.pageCount = countActivePages(pagesEl);

        const hasContainer = Boolean(
          existing.paginationContainerEl && existing.paginationContainerEl.isConnected
        );
        const padPx = hasContainer ? VIEWER_CONTAINER_PADDING_PX : 0;
        const gapPx = hasContainer ? VIEWER_PAGE_GAP_PX : 0;
        const unscaledTop = padPx + existing.pageIndex * gapPx;
        const unscaledLeft = existing.contentWidth > pagesEl.clientWidth ? padPx : 0;

        existing.localFocalX =
          unscaledLeft +
          (pagesRect.left + viewX - existing.layerLeft0 - existing.lastTx - unscaledLeft) /
            existing.lastRatio;
        existing.localFocalY =
          unscaledTop +
          (pagesRect.top + viewY - existing.layerTop0 - existing.lastTy - unscaledTop) /
            existing.lastRatio;
        existing.targetViewX = viewX;
        existing.targetViewY = viewY;
        existing.isViewportCenter = isViewportCenter;
        return existing;
      }

      clearPreviewTransform();

      const committedScale = computeEffectiveScale(fitScaleRef.current, committedZoomRef.current);
      const anchor = captureFocalAnchor(pagesEl, committedScale, focalPoint);
      if (!anchor) return null;

      const paginationContainerEl = findPaginationContainer(pagesEl);
      const pageCount = countActivePages(pagesEl);
      const pageIndex = resolveAnchorPageIndex(anchor);

      const layerRect = layerEl.getBoundingClientRect();
      const session: PreviewSession = {
        layerEl,
        paginationContainerEl,
        pageIndex,
        pageCount,
        committedScale,
        baseScrollLeft: pagesEl.scrollLeft,
        baseScrollTop: pagesEl.scrollTop,
        contentWidth: Math.max(pagesEl.clientWidth, pagesEl.scrollWidth),
        contentHeight: Math.max(pagesEl.clientHeight, pagesEl.scrollHeight),
        layerLeft0: layerRect.left,
        layerTop0: layerRect.top,
        localFocalX: pagesRect.left + viewX - layerRect.left,
        localFocalY: pagesRect.top + viewY - layerRect.top,
        targetViewX: viewX,
        targetViewY: viewY,
        isViewportCenter,
        lastTx: 0,
        lastTy: 0,
        lastRatio: 1,
        anchor,
      };
      previewSessionRef.current = session;
      return session;
    },
    [clearPreviewTransform, pagesEl]
  );

  const applyPreviewZoom = useCallback(
    (session: PreviewSession, visualPercent: number) => {
      if (!pagesEl) return;
      const visualScale = computeEffectiveScale(fitScaleRef.current, visualPercent);
      const ratio = visualScale / session.committedScale;

      const targetViewX = session.isViewportCenter ? pagesEl.clientWidth / 2 : session.targetViewX;
      const targetViewY = session.isViewportCenter ? pagesEl.clientHeight / 2 : session.targetViewY;
      const hasContainer = Boolean(
        session.paginationContainerEl && session.paginationContainerEl.isConnected
      );

      const { tx, ty, scale } = computeZoomPreviewTransform({
        scaleRatio: ratio,
        contentWidth: session.contentWidth,
        contentHeight: session.contentHeight,
        clientWidth: pagesEl.clientWidth,
        clientHeight: pagesEl.clientHeight,
        baseScrollLeft: session.baseScrollLeft,
        baseScrollTop: session.baseScrollTop,
        localFocalX: session.localFocalX,
        localFocalY: session.localFocalY,
        targetViewX,
        targetViewY,
        pageIndex: session.pageIndex,
        pageCount: session.pageCount,
        pageGapPx: hasContainer ? VIEWER_PAGE_GAP_PX : 0,
        containerPaddingPx: hasContainer ? VIEWER_CONTAINER_PADDING_PX : 0,
      });

      session.lastTx = tx;
      session.lastTy = ty;
      session.lastRatio = scale;

      // Counter-scale container gap & padding so on-screen visual gap/padding stay strictly
      // 14px / 16px during GPU preview without reflowing `.page-box` text (`contain: layout paint`).
      if (hasContainer && session.paginationContainerEl && scale > 0) {
        session.paginationContainerEl.style.setProperty(
          'gap',
          `${VIEWER_PAGE_GAP_PX / scale}px`,
          'important'
        );
        session.paginationContainerEl.style.setProperty(
          'padding',
          `${VIEWER_CONTAINER_PADDING_PX / scale}px`,
          'important'
        );
      }

      session.layerEl.style.transformOrigin = '0 0';
      session.layerEl.style.willChange = 'transform';
      session.layerEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    },
    [pagesEl]
  );

  const commitPreviewZoom = useCallback(
    (finalPercent: number) => {
      cancelWheelCommitTimer();

      const clamped = clamp(finalPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      const prevScale = computeEffectiveScale(fitScaleRef.current, committedZoomRef.current);
      const nextScale = computeEffectiveScale(fitScaleRef.current, clamped);

      visualZoomRef.current = clamped;
      targetZoomRef.current = clamped;
      updateDisplayZoom(clamped);

      // Zero-delta effectiveScale means useLayoutEffect will not run; clear GPU preview now
      if (Math.abs(nextScale - prevScale) < 1e-5) {
        clearPreviewTransform();
        pendingFocalRef.current = null;
        committedZoomRef.current = clamped;
        setCommittedZoomPercent(clamped);
        return;
      }

      if (previewSessionRef.current) {
        pendingFocalRef.current = previewSessionRef.current.anchor;
      }

      committedZoomRef.current = clamped;
      setCommittedZoomPercent(clamped);
    },
    [cancelWheelCommitTimer, clearPreviewTransform, updateDisplayZoom]
  );

  // Flush pending preview cleanly if zoom is disabled mid-gesture (e.g. tab switch)
  useEffect(() => {
    if (!enabled && previewSessionRef.current) {
      cancelAnimation();
      cancelWheelCommitTimer();
      pinchStateRef.current = null;
      commitPreviewZoom(visualZoomRef.current);
    }
  }, [cancelAnimation, cancelWheelCommitTimer, commitPreviewZoom, enabled]);

  // Cleanup active GPU preview & timers on unmount or container swap
  useEffect(() => {
    return () => {
      cancelAnimation();
      cancelWheelCommitTimer();
      pinchStateRef.current = null;
      if (previewSessionRef.current) {
        clearPreviewTransform();
      }
    };
  }, [cancelAnimation, cancelWheelCommitTimer, clearPreviewTransform, pagesEl]);

  // Atomically clear GPU preview transform, apply geometric page scale, and lock scroll to exact post-zoom page rect
  useLayoutEffect(() => {
    const anchor = pendingFocalRef.current;
    pendingFocalRef.current = null;

    if (!pagesEl) {
      clearPreviewTransform();
      return;
    }

    // Must clear GPU transform and apply geometric scale BEFORE reading getBoundingClientRect()
    clearPreviewTransform();
    applyGeometricPageScale(pagesEl, effectiveScale);

    if (!anchor) return;

    isProgrammaticScrollRef.current = true;
    try {
      if (anchor.kind === 'page' && anchor.pageEl.isConnected) {
        const pageRect = anchor.pageEl.getBoundingClientRect();
        if (pageRect.width > 0 && pageRect.height > 0) {
          const pagesRect = pagesEl.getBoundingClientRect();
          const targetViewX = anchor.isViewportCenter ? pagesEl.clientWidth / 2 : anchor.viewX;
          const targetViewY = anchor.isViewportCenter ? pagesEl.clientHeight / 2 : anchor.viewY;

          const { scrollLeft, scrollTop } = computePageAnchoredScrollTarget({
            pageRectLeft: pageRect.left,
            pageRectTop: pageRect.top,
            pageRectWidth: pageRect.width,
            pageRectHeight: pageRect.height,
            normX: anchor.normX,
            normY: anchor.normY,
            pagesRectLeft: pagesRect.left,
            pagesRectTop: pagesRect.top,
            targetViewX,
            targetViewY,
            currentScrollLeft: pagesEl.scrollLeft,
            currentScrollTop: pagesEl.scrollTop,
            scrollWidth: pagesEl.scrollWidth,
            clientWidth: pagesEl.clientWidth,
            scrollHeight: pagesEl.scrollHeight,
            clientHeight: pagesEl.clientHeight,
          });

          pagesEl.scrollLeft = scrollLeft;
          pagesEl.scrollTop = scrollTop;
          return;
        }
      }

      if (anchor.kind === 'container') {
        const ratio = effectiveScale / anchor.startScale;
        const targetViewX = anchor.isViewportCenter ? pagesEl.clientWidth / 2 : anchor.viewX;
        const targetViewY = anchor.isViewportCenter ? pagesEl.clientHeight / 2 : anchor.viewY;
        const nextScrollLeft =
          pagesEl.scrollWidth / 2 + anchor.offsetFromCenterX * ratio - targetViewX;
        const nextScrollTop = anchor.anchorY * effectiveScale - targetViewY;

        const maxScrollLeft = Math.max(0, pagesEl.scrollWidth - pagesEl.clientWidth);
        const maxScrollTop = Math.max(0, pagesEl.scrollHeight - pagesEl.clientHeight);

        pagesEl.scrollLeft = clamp(nextScrollLeft, 0, maxScrollLeft);
        pagesEl.scrollTop = clamp(nextScrollTop, 0, maxScrollTop);
      }
    } finally {
      isProgrammaticScrollRef.current = false;
    }
  }, [clearPreviewTransform, effectiveScale, pagesEl]);

  const animateZoomTo = useCallback(
    (
      nextPercent: number,
      focalPoint?: FocalPoint,
      durationMs: number = ZOOM_ANIMATION_MS,
      commitOnComplete: boolean = true
    ) => {
      cancelAnimation();
      if (commitOnComplete) {
        cancelWheelCommitTimer();
      }

      const clampedTarget = clamp(nextPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      targetZoomRef.current = clampedTarget;
      updateDisplayZoom(clampedTarget);

      const startPercent = visualZoomRef.current;
      if (Math.abs(clampedTarget - startPercent) < 0.05) {
        visualZoomRef.current = clampedTarget;
        if (commitOnComplete || wheelIdleReadyRef.current) {
          commitPreviewZoom(clampedTarget);
        }
        return;
      }

      if (prefersReducedMotion()) {
        clearPreviewTransform();
        const startScale = computeEffectiveScale(fitScaleRef.current, committedZoomRef.current);
        pendingFocalRef.current = captureFocalAnchor(pagesEl, startScale, focalPoint);
        visualZoomRef.current = clampedTarget;
        committedZoomRef.current = clampedTarget;
        setCommittedZoomPercent(clampedTarget);
        return;
      }

      const session = ensurePreviewSession(focalPoint);
      if (!session) {
        visualZoomRef.current = clampedTarget;
        committedZoomRef.current = clampedTarget;
        setCommittedZoomPercent(clampedTarget);
        return;
      }

      const startTime = performance.now();
      const safeDuration = Math.max(16, durationMs);

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = clamp(elapsed / safeDuration, 0, 1);
        const eased = easeOutCubic(progress);
        const nextVal =
          progress >= 1
            ? clampedTarget
            : startPercent + (clampedTarget - startPercent) * eased;

        visualZoomRef.current = nextVal;
        applyPreviewZoom(session, nextVal);

        if (progress < 1) {
          rafIdRef.current = requestAnimationFrame(step);
        } else {
          rafIdRef.current = null;
          if (commitOnComplete || wheelIdleReadyRef.current) {
            commitPreviewZoom(clampedTarget);
          }
        }
      };

      rafIdRef.current = requestAnimationFrame(step);
    },
    [
      applyPreviewZoom,
      cancelAnimation,
      cancelWheelCommitTimer,
      clearPreviewTransform,
      commitPreviewZoom,
      ensurePreviewSession,
      pagesEl,
      updateDisplayZoom,
    ]
  );

  const zoomIn = useCallback(() => {
    const next = Math.round(targetZoomRef.current + ZOOM_STEP_PERCENT);
    animateZoomTo(next);
  }, [animateZoomTo]);

  const zoomOut = useCallback(() => {
    const next = Math.round(targetZoomRef.current - ZOOM_STEP_PERCENT);
    animateZoomTo(next);
  }, [animateZoomTo]);

  const resetZoom = useCallback(() => {
    animateZoomTo(DEFAULT_ZOOM_PERCENT);
  }, [animateZoomTo]);

  const setZoomImmediate = useCallback(
    (nextPercent: number) => {
      cancelAnimation();
      cancelWheelCommitTimer();
      clearPreviewTransform();
      pinchStateRef.current = null;
      pendingFocalRef.current = null;

      const clamped = clamp(nextPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      visualZoomRef.current = clamped;
      targetZoomRef.current = clamped;
      committedZoomRef.current = clamped;
      displayZoomRef.current = Math.round(clamped);
      setZoomPercent(Math.round(clamped));
      setCommittedZoomPercent(clamped);
    },
    [cancelAnimation, cancelWheelCommitTimer, clearPreviewTransform]
  );

  // Desktop Ctrl/Cmd + Wheel, Mobile Pinch-to-Zoom, and Scroll-Interrupt Settle
  useEffect(() => {
    if (!pagesEl || !enabled) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();

      const prevTarget = targetZoomRef.current;
      const clampedDelta = clamp(e.deltaY, -120, 120);
      const nextTarget = clamp(
        prevTarget * Math.exp(-clampedDelta * 0.0025),
        MIN_ZOOM_PERCENT,
        MAX_ZOOM_PERCENT
      );

      if (
        Math.abs(nextTarget - prevTarget) < 0.01 &&
        Math.abs(nextTarget - visualZoomRef.current) < 0.01
      ) {
        return;
      }

      if (wheelCommitTimerRef.current !== null) {
        window.clearTimeout(wheelCommitTimerRef.current);
      }
      wheelIdleReadyRef.current = false;

      animateZoomTo(
        nextTarget,
        { clientX: e.clientX, clientY: e.clientY },
        WHEEL_GLIDE_MS,
        false
      );

      wheelCommitTimerRef.current = window.setTimeout(() => {
        wheelCommitTimerRef.current = null;
        wheelIdleReadyRef.current = true;
        if (rafIdRef.current === null) {
          commitPreviewZoom(targetZoomRef.current);
        }
      }, WHEEL_SETTLE_MS);
    };

    const handleScroll = () => {
      if (isProgrammaticScrollRef.current) return;
      if (!previewSessionRef.current || pinchStateRef.current) return;

      cancelAnimation();
      cancelWheelCommitTimer();
      commitPreviewZoom(visualZoomRef.current);
    };

    const getTouchDistanceAndMidpoint = (t1: Touch, t2: Touch) => {
      const dx = t2.clientX - t1.clientX;
      const dy = t2.clientY - t1.clientY;
      return {
        distance: Math.hypot(dx, dy),
        clientX: (t1.clientX + t2.clientX) / 2,
        clientY: (t1.clientY + t2.clientY) / 2,
      };
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        if (pinchStateRef.current) {
          pinchStateRef.current = null;
          commitPreviewZoom(visualZoomRef.current);
        }
        return;
      }

      const { distance, clientX, clientY } = getTouchDistanceAndMidpoint(
        e.touches[0],
        e.touches[1]
      );
      if (distance < 8) return;

      cancelAnimation();
      cancelWheelCommitTimer();

      const session = ensurePreviewSession({ clientX, clientY });
      if (!session) return;

      pinchStateRef.current = {
        startDistance: distance,
        startPercent: visualZoomRef.current,
        session,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinchStateRef.current) return;
      e.preventDefault();

      const pinch = pinchStateRef.current;
      const { distance, clientX, clientY } = getTouchDistanceAndMidpoint(
        e.touches[0],
        e.touches[1]
      );
      if (distance < 8) return;

      const nextPercent = clamp(
        pinch.startPercent * (distance / pinch.startDistance),
        MIN_ZOOM_PERCENT,
        MAX_ZOOM_PERCENT
      );
      if (Math.abs(nextPercent - visualZoomRef.current) < 0.01) {
        return;
      }

      const pagesRect = pagesEl.getBoundingClientRect();
      const curViewX = clamp(clientX - pagesRect.left, 0, pagesEl.clientWidth);
      const curViewY = clamp(clientY - pagesRect.top, 0, pagesEl.clientHeight);

      pinch.session.targetViewX = curViewX;
      pinch.session.targetViewY = curViewY;
      pinch.session.isViewportCenter = false;
      pinch.session.anchor = {
        ...pinch.session.anchor,
        viewX: curViewX,
        viewY: curViewY,
        isViewportCenter: false,
      };

      visualZoomRef.current = nextPercent;
      targetZoomRef.current = nextPercent;
      applyPreviewZoom(pinch.session, nextPercent);
      updateDisplayZoom(nextPercent);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2 && pinchStateRef.current) {
        pinchStateRef.current = null;
        commitPreviewZoom(visualZoomRef.current);
      }
    };

    pagesEl.addEventListener('wheel', handleWheel, { passive: false });
    pagesEl.addEventListener('scroll', handleScroll, { passive: true });
    pagesEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    pagesEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    pagesEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    pagesEl.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      pagesEl.removeEventListener('wheel', handleWheel);
      pagesEl.removeEventListener('scroll', handleScroll);
      pagesEl.removeEventListener('touchstart', handleTouchStart);
      pagesEl.removeEventListener('touchmove', handleTouchMove);
      pagesEl.removeEventListener('touchend', handleTouchEnd);
      pagesEl.removeEventListener('touchcancel', handleTouchEnd);
      pinchStateRef.current = null;
    };
  }, [
    animateZoomTo,
    applyPreviewZoom,
    cancelAnimation,
    cancelWheelCommitTimer,
    commitPreviewZoom,
    enabled,
    ensurePreviewSession,
    pagesEl,
    updateDisplayZoom,
  ]);

  return {
    zoomPercent,
    committedZoomPercent,
    effectiveScale,
    minZoomPercent: MIN_ZOOM_PERCENT,
    maxZoomPercent: MAX_ZOOM_PERCENT,
    animateZoomTo,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomImmediate,
  };
}
