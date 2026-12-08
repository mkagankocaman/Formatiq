import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  type PageBaseDimensions,
  VIEWER_CONTAINER_PADDING_PX,
  VIEWER_PAGE_GAP_PX,
  applyGeometricPageScale,
  clearZoomActivePages,
  computeDirectZoomScrollTarget,
  findAnchorPageFromList,
  getActivePageBoxes,
  getPaginatedShadowRoot,
  resolvePageBaseDimensions,
  scalePageBoxes,
  setZoomActivePages,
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
const ZOOM_BADGE_THROTTLE_MS = 100;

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

interface ZoomGestureSession {
  pages: HTMLElement[];
  pageDims: PageBaseDimensions[];
  pageCount: number;
  anchorIndex: number;
  pageGapPx: number;
  containerPaddingPx: number;
  clientWidth: number;
  clientHeight: number;
  pagesRectLeft: number;
  pagesRectTop: number;
  maxPageWidthPx: number;
  sumHeightBeforeAnchorPx: number;
  totalUnscaledHeightPx: number;
  anchorPageWidthPx: number;
  anchorPageHeightPx: number;
  normX: number;
  normY: number;
  targetViewX: number;
  targetViewY: number;
  isViewportCenter: boolean;
  lastScrollLeft: number;
  lastScrollTop: number;
  fallbackOffsetFromCenterX: number;
  fallbackAnchorY: number;
  fallbackStartScale: number;
}

interface PinchState {
  startDistance: number;
  startPercent: number;
  session: ZoomGestureSession;
}

interface PinchSample {
  distance: number;
  clientX: number;
  clientY: number;
}

interface ExpectedScrollState {
  left: number;
  top: number;
  at: number;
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

/**
 * Re-anchor an active zoom session analytically from cached page dimensions and
 * scroll coordinates without performing any DOM layout reads.
 */
function reanchorSessionAnalytically(
  session: ZoomGestureSession,
  viewX: number,
  viewY: number,
  isViewportCenter: boolean,
  currentScale: number
): void {
  session.targetViewX = viewX;
  session.targetViewY = viewY;
  session.isViewportCenter = isViewportCenter;

  if (session.pages.length === 0 || currentScale <= 0) {
    return;
  }

  const contentX = session.lastScrollLeft + viewX;
  const contentY = session.lastScrollTop + viewY;

  let chosenIndex = 0;
  let chosenSumBefore = 0;
  let runningSum = 0;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (let i = 0; i < session.pageDims.length; i += 1) {
    const dims = session.pageDims[i];
    const top = session.containerPaddingPx + i * session.pageGapPx + runningSum * currentScale;
    const height = dims.heightPx * currentScale;
    const bottom = top + height;

    if (contentY >= top && contentY <= bottom) {
      chosenIndex = i;
      chosenSumBefore = runningSum;
      closestDistance = 0;
      break;
    }

    const dist = Math.min(Math.abs(contentY - top), Math.abs(contentY - bottom));
    if (dist < closestDistance) {
      closestDistance = dist;
      chosenIndex = i;
      chosenSumBefore = runningSum;
    }

    runningSum += dims.heightPx;
  }

  const anchorDims = session.pageDims[chosenIndex] ?? { widthPx: 0, heightPx: 0 };
  const anchorTop =
    session.containerPaddingPx + chosenIndex * session.pageGapPx + chosenSumBefore * currentScale;
  const anchorWidthPx = anchorDims.widthPx * currentScale;
  const anchorHeightPx = anchorDims.heightPx * currentScale;

  const maxScaledPageWidth = session.maxPageWidthPx * currentScale;
  const scrollWidth = Math.max(
    session.clientWidth,
    maxScaledPageWidth + 2 * session.containerPaddingPx
  );
  const innerWidth = Math.max(0, scrollWidth - 2 * session.containerPaddingPx);
  const pageLeft = session.containerPaddingPx + Math.max(0, (innerWidth - anchorWidthPx) / 2);

  session.anchorIndex = chosenIndex;
  session.sumHeightBeforeAnchorPx = chosenSumBefore;
  session.anchorPageWidthPx = anchorDims.widthPx;
  session.anchorPageHeightPx = anchorDims.heightPx;
  session.normX = anchorWidthPx > 0 ? (contentX - pageLeft) / anchorWidthPx : 0.5;
  session.normY = anchorHeightPx > 0 ? (contentY - anchorTop) / anchorHeightPx : 0.5;

  setZoomActivePages(session.pages, chosenIndex, 1);
}

/**
 * Direct rAF-coalesced geometric focal-point zoom controller:
 * - Scales `.page-box` nodes directly using `WeakMap`-cached unscaled dimensions
 *   (zero `.rdv-paginated-document` nested FBO surfaces, zero per-frame `gap`/`padding` writes).
 * - Computes exact `scrollLeft` and `scrollTop` analytically in O(1) with zero DOM reads mid-gesture.
 * - Promotes at most 3 visible neighborhood pages (`data-formatiq-zoom-active="true"`) during gestures.
 * - Coalesces 120Hz `touchmove` events into one `requestAnimationFrame` and throttles UI badge state.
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
  const lastBadgeUpdateTimeRef = useRef<number>(0);

  const rafIdRef = useRef<number | null>(null);
  const pinchRafIdRef = useRef<number | null>(null);
  const pendingPinchSampleRef = useRef<PinchSample | null>(null);
  const wheelCommitTimerRef = useRef<number | null>(null);
  const wheelIdleReadyRef = useRef<boolean>(false);

  const isProgrammaticScrollRef = useRef<boolean>(false);
  const expectedScrollRef = useRef<ExpectedScrollState | null>(null);
  const appliedScaleRef = useRef<number | null>(null);
  const appliedForPagesElRef = useRef<HTMLElement | null>(null);

  const zoomSessionRef = useRef<ZoomGestureSession | null>(null);
  const pinchStateRef = useRef<PinchState | null>(null);

  const effectiveScale = computeEffectiveScale(fitScale, committedZoomPercent);

  const updateDisplayZoom = useCallback((nextVal: number, throttle: boolean = false) => {
    const rounded = clamp(Math.round(nextVal), MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
    if (displayZoomRef.current === rounded) return;

    const now = performance.now();
    if (throttle && now - lastBadgeUpdateTimeRef.current < ZOOM_BADGE_THROTTLE_MS) {
      return;
    }

    lastBadgeUpdateTimeRef.current = now;
    displayZoomRef.current = rounded;
    setZoomPercent(rounded);
  }, []);

  const cancelAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const cancelPinchRaf = useCallback(() => {
    if (pinchRafIdRef.current !== null) {
      cancelAnimationFrame(pinchRafIdRef.current);
      pinchRafIdRef.current = null;
    }
    pendingPinchSampleRef.current = null;
  }, []);

  const cancelWheelCommitTimer = useCallback(() => {
    if (wheelCommitTimerRef.current !== null) {
      window.clearTimeout(wheelCommitTimerRef.current);
      wheelCommitTimerRef.current = null;
    }
    wheelIdleReadyRef.current = false;
  }, []);

  const beginZoomSession = useCallback(
    (focalPoint?: FocalPoint): ZoomGestureSession | null => {
      if (!pagesEl || pagesEl.clientWidth <= 0 || pagesEl.clientHeight <= 0) {
        return null;
      }

      const currentScale =
        appliedScaleRef.current ??
        computeEffectiveScale(fitScaleRef.current, visualZoomRef.current);

      const existing = zoomSessionRef.current;
      const viewportUnchanged =
        existing !== null &&
        existing.clientWidth === pagesEl.clientWidth &&
        existing.clientHeight === pagesEl.clientHeight;
      if (
        existing &&
        viewportUnchanged &&
        (existing.pages.length === 0 || existing.pages[0].isConnected)
      ) {
        const isViewportCenter = !focalPoint;
        const viewX = isViewportCenter
          ? existing.clientWidth / 2
          : clamp(focalPoint.clientX - existing.pagesRectLeft, 0, existing.clientWidth);
        const viewY = isViewportCenter
          ? existing.clientHeight / 2
          : clamp(focalPoint.clientY - existing.pagesRectTop, 0, existing.clientHeight);

        const focalMoved =
          existing.isViewportCenter !== isViewportCenter ||
          Math.abs(viewX - existing.targetViewX) > 2 ||
          Math.abs(viewY - existing.targetViewY) > 2;

        if (focalMoved) {
          reanchorSessionAnalytically(
            existing,
            viewX,
            viewY,
            isViewportCenter,
            currentScale
          );
        }

        return existing;
      }

      if (existing) {
        clearZoomActivePages(existing.pages);
        zoomSessionRef.current = null;
      }

      const pages = getActivePageBoxes(pagesEl);
      const pagesRect = pagesEl.getBoundingClientRect();
      const clientWidth = pagesEl.clientWidth;
      const clientHeight = pagesEl.clientHeight;
      const lastScrollLeft = pagesEl.scrollLeft;
      const lastScrollTop = pagesEl.scrollTop;

      const isViewportCenter = !focalPoint;
      const viewX = isViewportCenter
        ? clientWidth / 2
        : clamp(focalPoint.clientX - pagesRect.left, 0, clientWidth);
      const viewY = isViewportCenter
        ? clientHeight / 2
        : clamp(focalPoint.clientY - pagesRect.top, 0, clientHeight);

      const hasContainer = Boolean(findPaginationContainer(pagesEl));
      const containerPaddingPx = hasContainer ? VIEWER_CONTAINER_PADDING_PX : 0;
      const pageGapPx = hasContainer ? VIEWER_PAGE_GAP_PX : 0;

      let anchorIndex = 0;
      let normX = 0.5;
      let normY = 0.5;
      let maxPageWidthPx = 0;
      let sumHeightBeforeAnchorPx = 0;
      let totalUnscaledHeightPx = 0;
      let anchorPageWidthPx = 0;
      let anchorPageHeightPx = 0;
      let pageDims: PageBaseDimensions[] = [];

      if (pages.length > 0) {
        const focalClientX = pagesRect.left + viewX;
        const focalClientY = pagesRect.top + viewY;
        const anchorEl = findAnchorPageFromList(pages, focalClientY) ?? pages[0];
        const rawIndex = pages.indexOf(anchorEl);
        anchorIndex = rawIndex >= 0 ? rawIndex : 0;

        const anchorRect = anchorEl.getBoundingClientRect();
        if (anchorRect.width > 0 && anchorRect.height > 0) {
          normX = (focalClientX - anchorRect.left) / anchorRect.width;
          normY = (focalClientY - anchorRect.top) / anchorRect.height;
        }

        pageDims = pages.map((pageEl) => resolvePageBaseDimensions(pageEl));
        for (let i = 0; i < pageDims.length; i += 1) {
          const dims = pageDims[i];
          if (dims.widthPx > maxPageWidthPx) {
            maxPageWidthPx = dims.widthPx;
          }
          if (i < anchorIndex) {
            sumHeightBeforeAnchorPx += dims.heightPx;
          }
          totalUnscaledHeightPx += dims.heightPx;
        }

        const anchorDims = pageDims[anchorIndex];
        anchorPageWidthPx = anchorDims?.widthPx ?? 0;
        anchorPageHeightPx = anchorDims?.heightPx ?? 0;

        setZoomActivePages(pages, anchorIndex, 1);
      }

      const fallbackOffsetFromCenterX = lastScrollLeft + viewX - pagesEl.scrollWidth / 2;
      const fallbackAnchorY = (lastScrollTop + viewY) / currentScale;

      const session: ZoomGestureSession = {
        pages,
        pageDims,
        pageCount: pages.length,
        anchorIndex,
        pageGapPx,
        containerPaddingPx,
        clientWidth,
        clientHeight,
        pagesRectLeft: pagesRect.left,
        pagesRectTop: pagesRect.top,
        maxPageWidthPx,
        sumHeightBeforeAnchorPx,
        totalUnscaledHeightPx,
        anchorPageWidthPx,
        anchorPageHeightPx,
        normX,
        normY,
        targetViewX: viewX,
        targetViewY: viewY,
        isViewportCenter,
        lastScrollLeft,
        lastScrollTop,
        fallbackOffsetFromCenterX,
        fallbackAnchorY,
        fallbackStartScale: currentScale,
      };

      zoomSessionRef.current = session;
      return session;
    },
    [pagesEl]
  );

  const applyZoomFrame = useCallback(
    (session: ZoomGestureSession, visualPercent: number) => {
      if (!pagesEl) return;

      const nextScale = computeEffectiveScale(fitScaleRef.current, visualPercent);
      const targetViewX = session.isViewportCenter ? session.clientWidth / 2 : session.targetViewX;
      const targetViewY = session.isViewportCenter ? session.clientHeight / 2 : session.targetViewY;

      let nextScrollLeft = session.lastScrollLeft;
      let nextScrollTop = session.lastScrollTop;

      if (session.pages.length > 0) {
        scalePageBoxes(session.pages, nextScale);
        appliedScaleRef.current = nextScale;
        appliedForPagesElRef.current = pagesEl;

        const target = computeDirectZoomScrollTarget({
          scale: nextScale,
          anchorIndex: session.anchorIndex,
          pageCount: session.pageCount,
          pageGapPx: session.pageGapPx,
          containerPaddingPx: session.containerPaddingPx,
          clientWidth: session.clientWidth,
          clientHeight: session.clientHeight,
          maxPageWidthPx: session.maxPageWidthPx,
          sumHeightBeforeAnchorPx: session.sumHeightBeforeAnchorPx,
          totalUnscaledHeightPx: session.totalUnscaledHeightPx,
          anchorPageWidthPx: session.anchorPageWidthPx,
          anchorPageHeightPx: session.anchorPageHeightPx,
          normX: session.normX,
          normY: session.normY,
          targetViewX,
          targetViewY,
        });
        nextScrollLeft = target.scrollLeft;
        nextScrollTop = target.scrollTop;
      } else {
        appliedScaleRef.current = nextScale;
        appliedForPagesElRef.current = pagesEl;
        const ratio = nextScale / session.fallbackStartScale;
        const maxScrollLeft = Math.max(0, pagesEl.scrollWidth - session.clientWidth);
        const maxScrollTop = Math.max(0, pagesEl.scrollHeight - session.clientHeight);
        nextScrollLeft = clamp(
          pagesEl.scrollWidth / 2 + session.fallbackOffsetFromCenterX * ratio - targetViewX,
          0,
          maxScrollLeft
        );
        nextScrollTop = clamp(
          session.fallbackAnchorY * nextScale - targetViewY,
          0,
          maxScrollTop
        );
      }

      session.lastScrollLeft = nextScrollLeft;
      session.lastScrollTop = nextScrollTop;
      expectedScrollRef.current = {
        left: nextScrollLeft,
        top: nextScrollTop,
        at: performance.now(),
      };

      isProgrammaticScrollRef.current = true;
      try {
        pagesEl.scrollLeft = nextScrollLeft;
        pagesEl.scrollTop = nextScrollTop;
      } finally {
        isProgrammaticScrollRef.current = false;
      }
    },
    [pagesEl]
  );

  const settleZoomSession = useCallback(
    (finalPercent: number) => {
      cancelWheelCommitTimer();

      const clamped = clamp(finalPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      const session = zoomSessionRef.current;

      if (session) {
        const finalScale = computeEffectiveScale(fitScaleRef.current, clamped);
        if (
          appliedScaleRef.current === null ||
          Math.abs(appliedScaleRef.current - finalScale) >= 1e-5
        ) {
          applyZoomFrame(session, clamped);
        }
        clearZoomActivePages(session.pages);
        zoomSessionRef.current = null;
      } else {
        clearZoomActivePages(pagesEl);
      }

      visualZoomRef.current = clamped;
      targetZoomRef.current = clamped;
      updateDisplayZoom(clamped, false);

      committedZoomRef.current = clamped;
      setCommittedZoomPercent(clamped);
    },
    [applyZoomFrame, cancelWheelCommitTimer, pagesEl, updateDisplayZoom]
  );

  // Flush active gesture cleanly if zoom is disabled mid-gesture (e.g. tab switch)
  useEffect(() => {
    if (!enabled && (zoomSessionRef.current || pinchStateRef.current || pinchRafIdRef.current !== null)) {
      cancelAnimation();
      cancelPinchRaf();
      cancelWheelCommitTimer();
      pinchStateRef.current = null;
      settleZoomSession(visualZoomRef.current);
    }
  }, [cancelAnimation, cancelPinchRaf, cancelWheelCommitTimer, enabled, settleZoomSession]);

  // Cleanup active rAFs, timers, and GPU attributes on unmount or container swap
  useEffect(() => {
    return () => {
      cancelAnimation();
      cancelPinchRaf();
      cancelWheelCommitTimer();
      pinchStateRef.current = null;
      if (zoomSessionRef.current) {
        clearZoomActivePages(zoomSessionRef.current.pages);
        zoomSessionRef.current = null;
      } else {
        clearZoomActivePages(pagesEl);
      }
    };
  }, [cancelAnimation, cancelPinchRaf, cancelWheelCommitTimer, pagesEl]);

  // Sync non-gesture committedZoomPercent / fitScale changes onto pages synchronously
  useLayoutEffect(() => {
    if (!pagesEl) {
      appliedScaleRef.current = null;
      appliedForPagesElRef.current = null;
      return;
    }

    if (
      appliedForPagesElRef.current !== pagesEl ||
      appliedScaleRef.current === null ||
      Math.abs(appliedScaleRef.current - effectiveScale) >= 1e-5
    ) {
      applyGeometricPageScale(pagesEl, effectiveScale);
      appliedScaleRef.current = effectiveScale;
      appliedForPagesElRef.current = pagesEl;
    }
  }, [effectiveScale, pagesEl]);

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
      updateDisplayZoom(clampedTarget, !commitOnComplete);

      const startPercent = visualZoomRef.current;
      if (Math.abs(clampedTarget - startPercent) < 0.05) {
        visualZoomRef.current = clampedTarget;
        if (commitOnComplete || wheelIdleReadyRef.current) {
          settleZoomSession(clampedTarget);
        }
        return;
      }

      if (prefersReducedMotion()) {
        const session = beginZoomSession(focalPoint);
        if (session) {
          applyZoomFrame(session, clampedTarget);
          clearZoomActivePages(session.pages);
          zoomSessionRef.current = null;
        }
        visualZoomRef.current = clampedTarget;
        updateDisplayZoom(clampedTarget, false);
        committedZoomRef.current = clampedTarget;
        setCommittedZoomPercent(clampedTarget);
        return;
      }

      const session = beginZoomSession(focalPoint);
      if (!session) {
        visualZoomRef.current = clampedTarget;
        updateDisplayZoom(clampedTarget, false);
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
        applyZoomFrame(session, nextVal);

        if (progress < 1) {
          rafIdRef.current = requestAnimationFrame(step);
        } else {
          rafIdRef.current = null;
          if (commitOnComplete || wheelIdleReadyRef.current) {
            settleZoomSession(clampedTarget);
          }
        }
      };

      rafIdRef.current = requestAnimationFrame(step);
    },
    [
      applyZoomFrame,
      beginZoomSession,
      cancelAnimation,
      cancelWheelCommitTimer,
      settleZoomSession,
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
      cancelPinchRaf();
      cancelWheelCommitTimer();
      pinchStateRef.current = null;

      if (zoomSessionRef.current) {
        clearZoomActivePages(zoomSessionRef.current.pages);
        zoomSessionRef.current = null;
      } else {
        clearZoomActivePages(pagesEl);
      }

      const clamped = clamp(nextPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      visualZoomRef.current = clamped;
      targetZoomRef.current = clamped;
      committedZoomRef.current = clamped;
      appliedScaleRef.current = null;
      updateDisplayZoom(clamped, false);
      setCommittedZoomPercent(clamped);
    },
    [cancelAnimation, cancelPinchRaf, cancelWheelCommitTimer, pagesEl, updateDisplayZoom]
  );

  // Desktop Ctrl/Cmd + Wheel, rAF-Coalesced Mobile Pinch-to-Zoom, and Scroll-Interrupt Settle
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
          settleZoomSession(targetZoomRef.current);
        }
      }, WHEEL_SETTLE_MS);
    };

    const handleScroll = () => {
      if (isProgrammaticScrollRef.current) return;
      if (!zoomSessionRef.current || pinchStateRef.current) return;

      const expected = expectedScrollRef.current;
      if (
        expected &&
        performance.now() - expected.at < 120 &&
        Math.abs(pagesEl.scrollLeft - expected.left) <= 2 &&
        Math.abs(pagesEl.scrollTop - expected.top) <= 2
      ) {
        return;
      }

      cancelAnimation();
      cancelWheelCommitTimer();
      settleZoomSession(visualZoomRef.current);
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
          cancelPinchRaf();
          pinchStateRef.current = null;
          settleZoomSession(visualZoomRef.current);
        }
        return;
      }

      const { distance, clientX, clientY } = getTouchDistanceAndMidpoint(
        e.touches[0],
        e.touches[1]
      );
      if (distance < 8) return;

      cancelAnimation();
      cancelPinchRaf();
      cancelWheelCommitTimer();

      const session = beginZoomSession({ clientX, clientY });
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

      const { distance, clientX, clientY } = getTouchDistanceAndMidpoint(
        e.touches[0],
        e.touches[1]
      );
      if (distance < 8) return;

      pendingPinchSampleRef.current = { distance, clientX, clientY };

      if (pinchRafIdRef.current === null) {
        pinchRafIdRef.current = requestAnimationFrame(() => {
          pinchRafIdRef.current = null;
          const sample = pendingPinchSampleRef.current;
          pendingPinchSampleRef.current = null;
          const pinch = pinchStateRef.current;
          if (!sample || !pinch) return;

          const nextPercent = clamp(
            pinch.startPercent * (sample.distance / pinch.startDistance),
            MIN_ZOOM_PERCENT,
            MAX_ZOOM_PERCENT
          );

          const curViewX = clamp(
            sample.clientX - pinch.session.pagesRectLeft,
            0,
            pinch.session.clientWidth
          );
          const curViewY = clamp(
            sample.clientY - pinch.session.pagesRectTop,
            0,
            pinch.session.clientHeight
          );

          const scaleChanged = Math.abs(nextPercent - visualZoomRef.current) >= 0.01;
          const viewChanged =
            Math.abs(curViewX - pinch.session.targetViewX) >= 0.5 ||
            Math.abs(curViewY - pinch.session.targetViewY) >= 0.5;

          if (!scaleChanged && !viewChanged) return;

          pinch.session.targetViewX = curViewX;
          pinch.session.targetViewY = curViewY;
          pinch.session.isViewportCenter = false;

          visualZoomRef.current = nextPercent;
          targetZoomRef.current = nextPercent;
          applyZoomFrame(pinch.session, nextPercent);
          updateDisplayZoom(nextPercent, true);
        });
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2 && pinchStateRef.current) {
        cancelPinchRaf();
        pinchStateRef.current = null;
        settleZoomSession(visualZoomRef.current);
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
      cancelPinchRaf();
      pinchStateRef.current = null;
    };
  }, [
    animateZoomTo,
    applyZoomFrame,
    beginZoomSession,
    cancelAnimation,
    cancelPinchRaf,
    cancelWheelCommitTimer,
    enabled,
    pagesEl,
    settleZoomSession,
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
