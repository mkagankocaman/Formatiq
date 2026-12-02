import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  computePageAnchoredScrollTarget,
  findAnchorPageElement,
} from './viewerDomUtils';

export const MIN_ZOOM_PERCENT = 50;
export const MAX_ZOOM_PERCENT = 250;
export const DEFAULT_ZOOM_PERCENT = 100;
export const ZOOM_STEP_PERCENT = 20;

const MIN_EFFECTIVE_SCALE = 0.25;
const MAX_EFFECTIVE_SCALE = 2.5;
const ZOOM_ANIMATION_MS = 160;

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

interface PinchState {
  startDistance: number;
  startPercent: number;
  anchor: FocalAnchor;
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
 * 60fps focal-point zoom controller with:
 * - Relative `zoomPercent` (`50%`–`250%`, `100%` = Fit Page Width)
 * - 160ms `requestAnimationFrame` `easeOutCubic` interpolation
 * - Synchronous post-scale scroll anchoring in `useLayoutEffect` (zero frame drift)
 * - Desktop `Ctrl/Cmd + Wheel` cursor-anchored zoom
 * - Mobile two-finger pinch-to-zoom anchored at pinch midpoint
 */
export function useSmoothZoom({
  fitScale,
  pagesEl,
  enabled = true,
}: UseSmoothZoomOptions) {
  const [zoomPercent, setZoomPercent] = useState<number>(DEFAULT_ZOOM_PERCENT);

  const fitScaleRef = useRef(fitScale);
  fitScaleRef.current = fitScale;

  const currentZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);
  const targetZoomRef = useRef<number>(DEFAULT_ZOOM_PERCENT);
  const rafIdRef = useRef<number | null>(null);
  const pendingFocalRef = useRef<FocalAnchor | null>(null);
  const pinchStateRef = useRef<PinchState | null>(null);

  const effectiveScale = computeEffectiveScale(fitScale, zoomPercent);

  const cancelAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  // Cleanup animation frame on unmount
  useEffect(() => cancelAnimation, [cancelAnimation]);

  // Apply focal-point scroll correction synchronously after PaginatedDocument
  // commits its `useLayoutEffect` CSS zoom/transform update on the same paint frame.
  useLayoutEffect(() => {
    const anchor = pendingFocalRef.current;
    if (!anchor || !pagesEl) return;
    pendingFocalRef.current = null;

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
  }, [effectiveScale, pagesEl]);

  const animateZoomTo = useCallback(
    (nextPercent: number, focalPoint?: FocalPoint) => {
      cancelAnimation();

      const clampedTarget = clamp(nextPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      targetZoomRef.current = clampedTarget;

      const startPercent = currentZoomRef.current;
      if (Math.abs(clampedTarget - startPercent) < 0.05) {
        currentZoomRef.current = clampedTarget;
        setZoomPercent(clampedTarget);
        return;
      }

      const startScale = computeEffectiveScale(fitScaleRef.current, startPercent);
      const anchor = captureFocalAnchor(pagesEl, startScale, focalPoint);

      if (prefersReducedMotion()) {
        pendingFocalRef.current = anchor;
        currentZoomRef.current = clampedTarget;
        setZoomPercent(clampedTarget);
        return;
      }

      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = clamp(elapsed / ZOOM_ANIMATION_MS, 0, 1);
        const eased = easeOutCubic(progress);
        const nextVal =
          progress >= 1
            ? clampedTarget
            : startPercent + (clampedTarget - startPercent) * eased;

        pendingFocalRef.current = anchor;
        currentZoomRef.current = nextVal;
        setZoomPercent(nextVal);

        if (progress < 1) {
          rafIdRef.current = requestAnimationFrame(step);
        } else {
          rafIdRef.current = null;
        }
      };

      rafIdRef.current = requestAnimationFrame(step);
    },
    [cancelAnimation, pagesEl]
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
      pendingFocalRef.current = null;
      const clamped = clamp(nextPercent, MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
      currentZoomRef.current = clamped;
      targetZoomRef.current = clamped;
      setZoomPercent(clamped);
    },
    [cancelAnimation]
  );

  // Desktop Ctrl/Cmd + Wheel & Mobile two-finger pinch-to-zoom listeners
  useEffect(() => {
    if (!pagesEl || !enabled) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();

      cancelAnimation();
      const startPercent = currentZoomRef.current;
      const clampedDelta = clamp(e.deltaY, -120, 120);
      const nextPercent = clamp(
        startPercent * Math.exp(-clampedDelta * 0.0025),
        MIN_ZOOM_PERCENT,
        MAX_ZOOM_PERCENT
      );
      if (Math.abs(nextPercent - startPercent) < 0.01) {
        return;
      }

      const startScale = computeEffectiveScale(fitScaleRef.current, startPercent);
      const anchor = captureFocalAnchor(pagesEl, startScale, {
        clientX: e.clientX,
        clientY: e.clientY,
      });

      pendingFocalRef.current = anchor;
      currentZoomRef.current = nextPercent;
      targetZoomRef.current = nextPercent;
      setZoomPercent(nextPercent);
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
        pinchStateRef.current = null;
        return;
      }

      const { distance, clientX, clientY } = getTouchDistanceAndMidpoint(
        e.touches[0],
        e.touches[1]
      );
      if (distance < 8) return;

      cancelAnimation();
      const startPercent = currentZoomRef.current;
      const startScale = computeEffectiveScale(fitScaleRef.current, startPercent);
      const anchor = captureFocalAnchor(pagesEl, startScale, { clientX, clientY });
      if (!anchor) return;

      pinchStateRef.current = {
        startDistance: distance,
        startPercent,
        anchor,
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
      if (Math.abs(nextPercent - currentZoomRef.current) < 0.01) {
        return;
      }

      const rect = pagesEl.getBoundingClientRect();
      const curViewX = clamp(clientX - rect.left, 0, pagesEl.clientWidth);
      const curViewY = clamp(clientY - rect.top, 0, pagesEl.clientHeight);

      pendingFocalRef.current = {
        ...pinch.anchor,
        viewX: curViewX,
        viewY: curViewY,
        isViewportCenter: false,
      };
      currentZoomRef.current = nextPercent;
      targetZoomRef.current = nextPercent;
      setZoomPercent(nextPercent);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStateRef.current = null;
      }
    };

    pagesEl.addEventListener('wheel', handleWheel, { passive: false });
    pagesEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    pagesEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    pagesEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    pagesEl.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      pagesEl.removeEventListener('wheel', handleWheel);
      pagesEl.removeEventListener('touchstart', handleTouchStart);
      pagesEl.removeEventListener('touchmove', handleTouchMove);
      pagesEl.removeEventListener('touchend', handleTouchEnd);
      pagesEl.removeEventListener('touchcancel', handleTouchEnd);
      pinchStateRef.current = null;
    };
  }, [cancelAnimation, enabled, pagesEl]);

  return {
    zoomPercent,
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
