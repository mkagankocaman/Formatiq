import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  DocxodusProvider,
  PaginatedDocument,
  useDocxodusRuntime,
} from 'react-docxodus-viewer/viewer';
import { PaginationMode, type PaginationResult } from 'react-docxodus-viewer/engine';
import 'react-docxodus-viewer/styles.css';
import { Loader2, RotateCcw } from 'lucide-react';
import {
  HasSharedDocxodusProviderContext,
  resolveDocxodusWasmBasePath,
} from './DocxPreviewProvider';
import { ViewerToolbar } from './ViewerToolbar';
import { DEFAULT_ZOOM_PERCENT, useSmoothZoom } from './useSmoothZoom';
import {
  type ProgrammaticPageLock,
  SCROLL_TARGET_SELECTOR,
  VIEWER_CONTAINER_PADDING_PX,
  VIEWER_PAGE_GAP_PX,
  applyGeometricPageScale,
  ensureShadowZoomLayoutStyle,
  findFirstPageElement,
  getPaginatedShadowRoot,
  patchElementScrollIntoView,
  scrollToPageNumber,
  shouldAcceptVisiblePage,
} from './viewerDomUtils';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PT_TO_PX = 96 / 72;
const DEFAULT_PAGE_WIDTH_PT = 595.28; // A4 width in pt
const DEFAULT_PAGE_HEIGHT_PT = 841.89; // A4 height in pt
const TOOLBAR_HEIGHT = 48; // Matches ViewerToolbar h-12
const MIN_VIEWER_HEIGHT = 360;
const MIN_PAGES_VERTICAL_PADDING = 2 * VIEWER_CONTAINER_PADDING_PX;
const PAGE_GAP_PX = VIEWER_PAGE_GAP_PX;
const PROGRAMMATIC_PAGE_LOCK_MS = 700;

const MemoizedPaginatedDocument = React.memo(PaginatedDocument);

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  isActive?: boolean;
  warmup?: boolean;
}

interface PageDimensionsPt {
  widthPt: number;
  heightPt: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function resolveSyncFile(
  source: File | Blob | string | ArrayBuffer,
  fileName: string
): File | null {
  if (source instanceof File) return source;
  if (source instanceof Blob) {
    return new File([source], fileName, { type: source.type || DOCX_MIME });
  }
  if (source instanceof ArrayBuffer) {
    return new File([source], fileName, { type: DOCX_MIME });
  }
  return null;
}

function resolveVisualPageHeight(pageEl: HTMLElement): number {
  const rectHeight = pageEl.getBoundingClientRect().height;
  if (rectHeight <= 0) return 0;

  const style = getComputedStyle(pageEl);
  const zoom = parseFloat(style.zoom || '1');
  const hasTransformScale = style.transform !== 'none';

  if (
    Number.isFinite(zoom) &&
    zoom > 0 &&
    Math.abs(zoom - 1) > 0.01 &&
    !hasTransformScale &&
    pageEl.offsetHeight > 0 &&
    Math.abs(rectHeight - pageEl.offsetHeight) < 1
  ) {
    return rectHeight * zoom;
  }

  return rectHeight;
}

interface DocxDocumentViewerInnerProps extends DocxDocumentViewerProps {
  wasmBasePath: string;
}

const DocxDocumentViewerInner: React.FC<DocxDocumentViewerInnerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
  warmup = false,
  wasmBasePath,
}) => {
  const runtime = useDocxodusRuntime({
    wasmBasePath,
    useWorker: true,
    warmup,
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement | null>(null);
  const [pagesEl, setPagesEl] = useState<HTMLDivElement | null>(null);

  const page1Ref = useRef<HTMLElement | null>(null);
  const observedShadowRootRef = useRef<ShadowRoot | null>(null);
  const shadowObserverRef = useRef<MutationObserver | null>(null);
  const shadowClickCleanupRef = useRef<(() => void) | null>(null);
  const pageResizeObserverRef = useRef<ResizeObserver | null>(null);
  const syncDomEnhancementsRef = useRef<() => void>(() => {});
  const patchedElementsRef = useRef<WeakSet<Element>>(new WeakSet());

  const savedScrollTopRef = useRef(0);
  const savedScrollLeftRef = useRef(0);
  const savedScrollRatioRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  const lastContainerWidthRef = useRef(0);
  const initialSourceConsumedRef = useRef(false);
  const initialSourceRef = useRef(fileOrUrlOrBuffer);
  const initialFileNameRef = useRef(fileName);

  // Synchronously resolve File, Blob, and ArrayBuffer on render 1 (zero null flash)
  const [resolvedFile, setResolvedFile] = useState<File | null>(() =>
    resolveSyncFile(fileOrUrlOrBuffer, fileName)
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);

  const [html, setHtml] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [isPaginatedReady, setIsPaginatedReady] = useState<boolean>(false);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [estimatedPageCount, setEstimatedPageCount] = useState<number | null>(null);
  const [pageDimensions, setPageDimensions] = useState<PageDimensionsPt>({
    widthPt: DEFAULT_PAGE_WIDTH_PT,
    heightPt: DEFAULT_PAGE_HEIGHT_PT,
  });

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);

  const isPaginatedReadyRef = useRef(false);
  const totalPagesRef = useRef(0);
  const measuredHeightRef = useRef<number | null>(null);
  const programmaticPageLockRef = useRef<ProgrammaticPageLock | null>(null);
  const programmaticPageTimerRef = useRef<number | null>(null);

  const clearProgrammaticPageLock = useCallback(() => {
    programmaticPageLockRef.current = null;
    if (programmaticPageTimerRef.current !== null) {
      window.clearTimeout(programmaticPageTimerRef.current);
      programmaticPageTimerRef.current = null;
    }
  }, []);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fallbackTransitionStage, setFallbackTransitionStage] = useState<'idle' | 'entering' | 'settling'>('idle');
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  measuredHeightRef.current = measuredHeight;

  const setPagesContainerRef = useCallback((node: HTMLDivElement | null) => {
    pagesRef.current = node;
    setPagesEl(node);
  }, []);

  const getPagesContainer = useCallback((): HTMLElement | null => {
    if (pagesRef.current && pagesRef.current.isConnected) {
      return pagesRef.current;
    }
    const found = wrapperRef.current?.querySelector('.rdv-pages') as HTMLDivElement | null;
    pagesRef.current = found;
    return found;
  }, []);

  // Compute fit-page-width scale (100% zoom = exact page width fit)
  const pageWidthPx = pageDimensions.widthPt * PT_TO_PX;
  const pageHeightPx = pageDimensions.heightPt * PT_TO_PX;

  const fitScale = useMemo(() => {
    if (containerWidth <= 0) return 0.75;
    const horizontalGutter =
      containerWidth < 640 ? 2 * VIEWER_CONTAINER_PADDING_PX + 2 : 40;
    const availableWidth = Math.max(200, containerWidth - horizontalGutter);
    return clamp(availableWidth / pageWidthPx, 0.25, 1.5);
  }, [containerWidth, pageWidthPx]);

  const {
    zoomPercent,
    committedZoomPercent,
    effectiveScale,
    minZoomPercent,
    maxZoomPercent,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomImmediate,
  } = useSmoothZoom({
    fitScale,
    pagesEl,
    enabled: isActive && isPaginatedReady,
  });

  const zoomPercentRef = useRef(zoomPercent);
  zoomPercentRef.current = zoomPercent;
  const committedZoomPercentRef = useRef(committedZoomPercent);
  committedZoomPercentRef.current = committedZoomPercent;
  const effectiveScaleRef = useRef(effectiveScale);
  effectiveScaleRef.current = effectiveScale;

  // Estimate locked 1-page panel height strictly at 100% (fitScale)
  const estimatedOnePageHeight = useMemo(() => {
    return Math.max(
      MIN_VIEWER_HEIGHT,
      Math.ceil(pageHeightPx * fitScale + TOOLBAR_HEIGHT + MIN_PAGES_VERTICAL_PADDING)
    );
  }, [fitScale, pageHeightPx]);

  // Resolve subsequent source prop changes (and async URL strings)
  useEffect(() => {
    let cancelled = false;

    if (
      !initialSourceConsumedRef.current &&
      fileOrUrlOrBuffer === initialSourceRef.current &&
      fileName === initialFileNameRef.current &&
      resolvedFile !== null
    ) {
      initialSourceConsumedRef.current = true;
      return;
    }
    initialSourceConsumedRef.current = true;

    setLoadError(null);
    setConversionError(null);
    setMeasuredHeight(null);
    savedScrollTopRef.current = 0;
    savedScrollLeftRef.current = 0;
    savedScrollRatioRef.current = null;

    const syncFile = resolveSyncFile(fileOrUrlOrBuffer, fileName);
    if (syncFile) {
      setResolvedFile(syncFile);
      return;
    }

    if (typeof fileOrUrlOrBuffer === 'string') {
      setResolvedFile(null);
      fetch(fileOrUrlOrBuffer)
        .then((res) => {
          if (!res.ok) throw new Error(`Belge yüklenemedi (${res.status})`);
          return res.blob();
        })
        .then((blob) => {
          if (!cancelled) {
            setResolvedFile(
              new File([blob], fileName, { type: blob.type || DOCX_MIME })
            );
          }
        })
        .catch((err: Error) => {
          if (!cancelled) {
            setLoadError(err.message || 'Belge okunamadı.');
          }
        });
      return () => {
        cancelled = true;
      };
    }

    setResolvedFile(null);
    setLoadError('Geçersiz belge biçimi.');
  }, [fileOrUrlOrBuffer, fileName]);

  // Reset pagination state whenever the resolved File changes
  useEffect(() => {
    clearProgrammaticPageLock();
    setHtml(null);
    isPaginatedReadyRef.current = false;
    totalPagesRef.current = 0;
    setIsPaginatedReady(false);
    setShowOverlay(true);
    setEstimatedPageCount(null);
    setTotalPages(0);
    setCurrentPage(1);
    setConversionError(null);
    setMeasuredHeight(null);
    setZoomImmediate(DEFAULT_ZOOM_PERCENT);
    savedScrollTopRef.current = 0;
    savedScrollLeftRef.current = 0;
    savedScrollRatioRef.current = null;
  }, [clearProgrammaticPageLock, resolvedFile, setZoomImmediate]);

  // Convert document & fetch metadata when runtime is ready, cancelling stale requests
  useEffect(() => {
    if (!runtime.isReady || !resolvedFile) return;

    const reqId = ++requestIdRef.current;
    setIsConverting(true);
    setConversionError(null);

    // Progressive metadata for accurate A4/Letter dimensions and estimated page count
    runtime
      .getDocumentMetadata(resolvedFile)
      .then((meta) => {
        if (reqId !== requestIdRef.current) return;
        const firstSection = meta.sections?.[0];
        if (
          firstSection &&
          Number.isFinite(firstSection.pageWidthPt) &&
          firstSection.pageWidthPt > 0 &&
          Number.isFinite(firstSection.pageHeightPt) &&
          firstSection.pageHeightPt > 0
        ) {
          setPageDimensions({
            widthPt: firstSection.pageWidthPt,
            heightPt: firstSection.pageHeightPt,
          });
        }
        if (Number.isFinite(meta.estimatedPageCount) && meta.estimatedPageCount > 0) {
          setEstimatedPageCount(meta.estimatedPageCount);
        }
      })
      .catch(() => {
        // Metadata is progressive enhancement; conversion proceeds with A4 defaults
      });

    runtime
      .convertToHtml(resolvedFile, {
        paginationMode: PaginationMode.Paginated,
        paginationScale: 1,
        renderFootnotesAndEndnotes: true,
        renderHeadersAndFooters: true,
        stampAnchors: false,
      })
      .then((convertedHtml) => {
        if (reqId !== requestIdRef.current) return;
        isPaginatedReadyRef.current = false;
        setHtml(convertedHtml);
        setIsConverting(false);
        setIsPaginatedReady(false);
      })
      .catch((err: unknown) => {
        if (reqId !== requestIdRef.current) return;
        const message =
          err instanceof Error ? err.message : 'Belge önizlemeye dönüştürülemedi.';
        setIsConverting(false);
        setConversionError(message);
      });

    return () => {
      if (requestIdRef.current === reqId) {
        requestIdRef.current += 1;
      }
    };
  }, [resolvedFile, runtime.convertToHtml, runtime.getDocumentMetadata, runtime.isReady]);

  // Fade loading overlay out smoothly in 180ms after pagination finishes
  useEffect(() => {
    if (!isPaginatedReady) {
      setShowOverlay(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowOverlay(false);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [isPaginatedReady]);

  // Measure actual 1-page height ONLY when both visual & committed zoom are 100%
  // so outer panel height stays strictly locked while the user zooms in or out.
  const measureSinglePageHeight = useCallback(() => {
    const root = wrapperRef.current;
    if (!root || !isActive || isFullscreen) return;
    if (
      Math.abs(zoomPercentRef.current - DEFAULT_ZOOM_PERCENT) >= 0.5 ||
      Math.abs(committedZoomPercentRef.current - DEFAULT_ZOOM_PERCENT) >= 0.5
    ) {
      return;
    }

    const toolbarEl = root.querySelector('.formatiq-viewer-toolbar') as HTMLElement | null;
    const toolbarHeight = toolbarEl
      ? Math.ceil(toolbarEl.getBoundingClientRect().height)
      : TOOLBAR_HEIGHT;

    const page1 = findFirstPageElement(root);
    if (!page1 || page1.closest('[inert]')) return;

    const visualPageHeight = resolveVisualPageHeight(page1);
    if (visualPageHeight <= 0) return;

    const currentPagesEl = getPagesContainer();
    const shadow = getPaginatedShadowRoot(root);
    const paginationContainer =
      (shadow?.querySelector('#pagination-container, .page-container') as HTMLElement | null) ??
      (root.querySelector('#pagination-container, .page-container') as HTMLElement | null);

    const pagesStyle = currentPagesEl ? getComputedStyle(currentPagesEl) : null;
    const containerStyle = paginationContainer ? getComputedStyle(paginationContainer) : null;

    const rawPaddingY =
      (parseFloat(pagesStyle?.paddingTop || '0') || 0) +
      (parseFloat(pagesStyle?.paddingBottom || '0') || 0) +
      (parseFloat(containerStyle?.paddingTop || '0') || 0) +
      (parseFloat(containerStyle?.paddingBottom || '0') || 0);

    const verticalPadding = Math.max(MIN_PAGES_VERTICAL_PADDING, Math.ceil(rawPaddingY));
    const viewerEl = root.querySelector('.rdv-viewer') as HTMLElement | null;
    const viewerStyle = viewerEl ? getComputedStyle(viewerEl) : null;
    const borderY =
      (parseFloat(viewerStyle?.borderTopWidth || '0') || 0) +
      (parseFloat(viewerStyle?.borderBottomWidth || '0') || 0);

    const exactHeight = Math.max(
      MIN_VIEWER_HEIGHT,
      Math.ceil(visualPageHeight + toolbarHeight + verticalPadding + borderY)
    );

    setMeasuredHeight((prev) =>
      prev !== null && Math.abs(prev - exactHeight) <= 1 ? prev : exactHeight
    );
  }, [getPagesContainer, isActive, isFullscreen]);

  // Patch scrollIntoView on page & footnote anchor targets so internal links never scroll <main>
  const patchScrollTargets = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const shadow = getPaginatedShadowRoot(root);
    const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

    for (const searchRoot of searchRoots) {
      searchRoot
        .querySelectorAll<HTMLElement>(SCROLL_TARGET_SELECTOR)
        .forEach((el) => {
          patchElementScrollIntoView(el, getPagesContainer, patchedElementsRef.current);
        });
    }
  }, [getPagesContainer]);

  const attachShadowObserverIfReady = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const shadow = getPaginatedShadowRoot(root);
    if (shadow) {
      ensureShadowZoomLayoutStyle(shadow);
    }
    if (shadow && shadow !== observedShadowRootRef.current) {
      shadowObserverRef.current?.disconnect();
      shadowClickCleanupRef.current?.();
      observedShadowRootRef.current = shadow;

      const shadowObserver = new MutationObserver(() => {
        syncDomEnhancementsRef.current();
      });
      shadowObserver.observe(shadow, { childList: true, subtree: true });
      shadowObserverRef.current = shadowObserver;

      // Patch footnote/anchor targets synchronously before PaginatedDocument's bubble handler scrolls them
      const handleShadowClick = () => {
        patchScrollTargets();
      };
      shadow.addEventListener('click', handleShadowClick, true);
      shadowClickCleanupRef.current = () => {
        shadow.removeEventListener('click', handleShadowClick, true);
      };
    }
  }, [patchScrollTargets]);

  const syncDomEnhancements = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    attachShadowObserverIfReady();
    applyGeometricPageScale(root, effectiveScaleRef.current);
    patchScrollTargets();

    const page1 = findFirstPageElement(root);
    if (page1 && page1 !== page1Ref.current) {
      pageResizeObserverRef.current?.disconnect();
      page1Ref.current = page1;
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => {
          measureSinglePageHeight();
        });
        observer.observe(page1);
        pageResizeObserverRef.current = observer;
      }
    }

    measureSinglePageHeight();
  }, [attachShadowObserverIfReady, measureSinglePageHeight, patchScrollTargets]);

  useEffect(() => {
    syncDomEnhancementsRef.current = syncDomEnhancements;
  }, [syncDomEnhancements]);

  // Re-measure locked 1-page height when fitScale/effectiveScale changes at 100% zoom
  useEffect(() => {
    if (!isPaginatedReady || isFullscreen) return;
    if (
      Math.abs(zoomPercentRef.current - DEFAULT_ZOOM_PERCENT) >= 0.5 ||
      Math.abs(committedZoomPercentRef.current - DEFAULT_ZOOM_PERCENT) >= 0.5
    ) {
      return;
    }
    measureSinglePageHeight();
  }, [effectiveScale, isFullscreen, isPaginatedReady, measureSinglePageHeight]);

  // Observe wrapper width, DOM mutations, and capture-phase events for anchor scroll locking
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const syncScrollTargetsBeforeAction = () => {
      attachShadowObserverIfReady();
      patchScrollTargets();
    };

    root.addEventListener('pointerdown', syncScrollTargetsBeforeAction, true);
    root.addEventListener('click', syncScrollTargetsBeforeAction, true);
    root.addEventListener('change', syncScrollTargetsBeforeAction, true);
    root.addEventListener('keydown', syncScrollTargetsBeforeAction, true);

    const updateWidth = () => {
      const width = Math.round(root.getBoundingClientRect().width);
      if (width <= 0) return;
      if (Math.abs(width - lastContainerWidthRef.current) > 2) {
        lastContainerWidthRef.current = width;
        setContainerWidth(width);
        // Clear stale measuredHeight if zoomed when container width changes
        if (Math.abs(zoomPercentRef.current - DEFAULT_ZOOM_PERCENT) >= 0.5) {
          setMeasuredHeight(null);
        }
      }
      measureSinglePageHeight();
    };

    updateWidth();
    syncDomEnhancements();

    const rootObserver = new MutationObserver(() => {
      attachShadowObserverIfReady();
      syncDomEnhancements();
    });
    rootObserver.observe(root, { childList: true, subtree: true });

    let containerObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      containerObserver = new ResizeObserver(() => {
        updateWidth();
      });
      containerObserver.observe(root);
    }

    return () => {
      root.removeEventListener('pointerdown', syncScrollTargetsBeforeAction, true);
      root.removeEventListener('click', syncScrollTargetsBeforeAction, true);
      root.removeEventListener('change', syncScrollTargetsBeforeAction, true);
      root.removeEventListener('keydown', syncScrollTargetsBeforeAction, true);
      rootObserver.disconnect();
      shadowObserverRef.current?.disconnect();
      shadowObserverRef.current = null;
      shadowClickCleanupRef.current?.();
      shadowClickCleanupRef.current = null;
      observedShadowRootRef.current = null;
      pageResizeObserverRef.current?.disconnect();
      pageResizeObserverRef.current = null;
      page1Ref.current = null;
      containerObserver?.disconnect();
    };
  }, [attachShadowObserverIfReady, measureSinglePageHeight, patchScrollTargets, syncDomEnhancements]);

  // Preserve .rdv-pages scroll offset across keep-alive tab switches
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const handleScroll = (e: Event) => {
      if (!isActive) return;
      const target = e.target as HTMLElement | null;
      if (target && target.classList?.contains('rdv-pages')) {
        savedScrollTopRef.current = target.scrollTop;
        savedScrollLeftRef.current = target.scrollLeft;
      }
    };

    root.addEventListener('scroll', handleScroll, true);
    return () => root.removeEventListener('scroll', handleScroll, true);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return;
    const rafId = requestAnimationFrame(() => {
      const root = wrapperRef.current;
      if (root) {
        const width = Math.round(root.getBoundingClientRect().width);
        if (width > 0 && Math.abs(width - lastContainerWidthRef.current) > 2) {
          lastContainerWidthRef.current = width;
          setContainerWidth(width);
        }
      }
      syncDomEnhancements();
      const currentPagesEl = getPagesContainer();
      if (currentPagesEl) {
        if (savedScrollTopRef.current > 0) {
          currentPagesEl.scrollTop = savedScrollTopRef.current;
        }
        if (savedScrollLeftRef.current > 0) {
          currentPagesEl.scrollLeft = savedScrollLeftRef.current;
        }
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [getPagesContainer, isActive, syncDomEnhancements]);

  // Smooth fullscreen enter & exit using View Transitions API (with per-instance
  // class cleanup so Split-Screen viewers never collide on view-transition-name)
  const toggleFullscreen = useCallback(
    (explicitNext?: boolean) => {
      const target = typeof explicitNext === 'boolean' ? explicitNext : !isFullscreen;
      if (target === isFullscreen) return;

      const currentPagesEl = getPagesContainer();
      if (currentPagesEl) {
        savedScrollTopRef.current = currentPagesEl.scrollTop;
        const maxScroll = Math.max(0, currentPagesEl.scrollHeight - currentPagesEl.clientHeight);
        savedScrollRatioRef.current = maxScroll > 0 ? currentPagesEl.scrollTop / maxScroll : 0;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const docWithVT = document as Document & {
        startViewTransition?: (callback: () => void) => { finished: Promise<void> };
      };
      const wrapper = wrapperRef.current;

      if (!prefersReduced && wrapper && typeof docWithVT.startViewTransition === 'function') {
        wrapper.classList.add('formatiq-viewer-transition');
        try {
          const transition = docWithVT.startViewTransition(() => {
            flushSync(() => {
              setIsFullscreen(target);
            });
          });
          transition.finished
            .catch(() => undefined)
            .finally(() => {
              wrapper.classList.remove('formatiq-viewer-transition');
            });
          return;
        } catch {
          wrapper.classList.remove('formatiq-viewer-transition');
        }
      }

      if (!prefersReduced) {
        setFallbackTransitionStage('entering');
      }
      setIsFullscreen(target);
    },
    [getPagesContainer, isFullscreen]
  );

  // Fallback CSS opacity/scale animation when startViewTransition is unavailable
  useEffect(() => {
    if (fallbackTransitionStage !== 'entering') return;
    const rafId = requestAnimationFrame(() => {
      setFallbackTransitionStage('settling');
    });
    return () => cancelAnimationFrame(rafId);
  }, [fallbackTransitionStage]);

  useEffect(() => {
    if (fallbackTransitionStage !== 'settling') return;
    const timer = window.setTimeout(() => {
      setFallbackTransitionStage('idle');
    }, 240);
    return () => window.clearTimeout(timer);
  }, [fallbackTransitionStage]);

  // Handle ESC key and body scroll lock while fullscreen preview is active
  useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggleFullscreen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen, toggleFullscreen]);

  // Restore reading position proportionally and re-measure when toggling fullscreen
  useEffect(() => {
    const root = wrapperRef.current;
    if (root) {
      const nextWidth = Math.round(root.getBoundingClientRect().width);
      if (nextWidth > 0 && Math.abs(nextWidth - lastContainerWidthRef.current) > 2) {
        lastContainerWidthRef.current = nextWidth;
        setContainerWidth(nextWidth);
      }
    }

    const rafId = requestAnimationFrame(() => {
      const currentPagesEl = getPagesContainer();
      if (currentPagesEl) {
        if (savedScrollRatioRef.current !== null && savedScrollTopRef.current > 0) {
          const maxScroll = Math.max(0, currentPagesEl.scrollHeight - currentPagesEl.clientHeight);
          currentPagesEl.scrollTop = Math.round(savedScrollRatioRef.current * maxScroll);
        } else if (savedScrollTopRef.current > 0) {
          currentPagesEl.scrollTop = savedScrollTopRef.current;
        }
      }
      savedScrollRatioRef.current = null;
      if (!isFullscreen) {
        syncDomEnhancements();
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [getPagesContainer, isFullscreen, syncDomEnhancements]);

  const handlePaginationComplete = useCallback(
    (result: PaginationResult) => {
      const nextTotal = Math.max(0, result.totalPages || 0);
      const isInitialOrRepaginated =
        !isPaginatedReadyRef.current || nextTotal !== totalPagesRef.current;

      if (!isInitialOrRepaginated) {
        applyGeometricPageScale(wrapperRef.current, effectiveScaleRef.current);
        // Skip heavy DOM scans during zoom settle updates (DOM nodes are unchanged)
        if (
          measuredHeightRef.current === null &&
          Math.abs(zoomPercentRef.current - DEFAULT_ZOOM_PERCENT) < 0.5 &&
          Math.abs(committedZoomPercentRef.current - DEFAULT_ZOOM_PERCENT) < 0.5
        ) {
          measureSinglePageHeight();
        }
        return;
      }

      isPaginatedReadyRef.current = true;
      totalPagesRef.current = nextTotal;
      setTotalPages(nextTotal);
      setCurrentPage((prev) => (nextTotal > 0 ? clamp(prev, 1, nextTotal) : 1));
      setIsPaginatedReady(true);

      applyGeometricPageScale(wrapperRef.current, effectiveScaleRef.current);
      syncDomEnhancements();
      requestAnimationFrame(() => {
        syncDomEnhancements();
      });
    },
    [measureSinglePageHeight, syncDomEnhancements]
  );

  // Release programmatic page lock as soon as smooth scroll finishes or user scrolls manually
  useEffect(() => {
    if (!pagesEl) return;

    const releaseLock = () => {
      if (programmaticPageLockRef.current) {
        clearProgrammaticPageLock();
      }
    };

    pagesEl.addEventListener('scrollend', releaseLock, { passive: true });
    pagesEl.addEventListener('wheel', releaseLock, { passive: true });
    pagesEl.addEventListener('touchstart', releaseLock, { passive: true });
    pagesEl.addEventListener('pointerdown', releaseLock, { passive: true });

    return () => {
      pagesEl.removeEventListener('scrollend', releaseLock);
      pagesEl.removeEventListener('wheel', releaseLock);
      pagesEl.removeEventListener('touchstart', releaseLock);
      pagesEl.removeEventListener('pointerdown', releaseLock);
      clearProgrammaticPageLock();
    };
  }, [clearProgrammaticPageLock, pagesEl]);

  const handlePageVisible = useCallback(
    (page: number) => {
      const now = performance.now();
      if (!shouldAcceptVisiblePage(page, programmaticPageLockRef.current, now)) {
        return;
      }
      if (
        programmaticPageLockRef.current &&
        now >= programmaticPageLockRef.current.expiresAt
      ) {
        clearProgrammaticPageLock();
      }
      setCurrentPage(page);
    },
    [clearProgrammaticPageLock]
  );

  const handleGoToPage = useCallback(
    (page: number) => {
      if (totalPages <= 0) return;
      const clampedPage = clamp(Math.round(page), 1, totalPages);
      const currentPagesEl = getPagesContainer();
      const scrolled = scrollToPageNumber(
        wrapperRef.current,
        currentPagesEl,
        clampedPage,
        'smooth'
      );
      if (scrolled) {
        clearProgrammaticPageLock();
        programmaticPageLockRef.current = {
          targetPage: clampedPage,
          expiresAt: performance.now() + PROGRAMMATIC_PAGE_LOCK_MS,
        };
        programmaticPageTimerRef.current = window.setTimeout(() => {
          programmaticPageTimerRef.current = null;
          programmaticPageLockRef.current = null;
        }, PROGRAMMATIC_PAGE_LOCK_MS);
        setCurrentPage(clampedPage);
      }
    },
    [clearProgrammaticPageLock, getPagesContainer, totalPages]
  );

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      handleGoToPage(currentPage - 1);
    }
  }, [currentPage, handleGoToPage]);

  const handleNextPage = useCallback(() => {
    if (currentPage < totalPages) {
      handleGoToPage(currentPage + 1);
    }
  }, [currentPage, handleGoToPage, totalPages]);

  const handlePaginationError = useCallback((err: Error) => {
    setConversionError(err.message || 'Sayfa düzeni oluşturulamadı.');
  }, []);

  const activeError =
    loadError ||
    conversionError ||
    (runtime.error ? `Önizleme motoru başlatılamadı: ${runtime.error.message}` : null);

  if (activeError) {
    return (
      <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-5 text-center text-sm text-rose-700 dark:text-rose-300">
        {activeError}
      </div>
    );
  }

  // Determine accurate Turkish loading status stage
  const loadingMessage = runtime.isLoading
    ? 'Önizleme motoru yükleniyor...'
    : isConverting || !html
    ? 'Belge işleniyor...'
    : 'Sayfa düzeni hazırlanıyor...';

  const viewerHeight = measuredHeight ?? estimatedOnePageHeight;
  const roundedZoomPercent = Math.round(zoomPercent);
  const showFitWidthButton =
    isPaginatedReady && Math.abs(roundedZoomPercent - DEFAULT_ZOOM_PERCENT) >= 1;

  const fallbackTransitionClass =
    fallbackTransitionStage === 'entering'
      ? 'opacity-95 scale-[0.985]'
      : fallbackTransitionStage === 'settling'
      ? 'opacity-100 scale-100 transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      : '';

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? `formatiq-docxodus-host formatiq-docxodus-fullscreen fixed inset-0 z-[100] h-[100dvh] w-screen bg-[#ECEFF4] dark:bg-[#0C1017] flex flex-col ${fallbackTransitionClass} ${className}`
          : `formatiq-docxodus-host w-full ${fallbackTransitionClass} ${className}`
      }
    >
      <div
        className="rdv-viewer flex flex-col w-full overflow-hidden"
        style={
          isFullscreen
            ? { height: '100%' }
            : { height: `${viewerHeight}px`, minHeight: MIN_VIEWER_HEIGHT }
        }
      >
        <ViewerToolbar
          currentPage={currentPage}
          totalPages={totalPages}
          zoomPercent={zoomPercent}
          minZoomPercent={minZoomPercent}
          maxZoomPercent={maxZoomPercent}
          isFullscreen={isFullscreen}
          disabled={!isPaginatedReady}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
          onGoToPage={handleGoToPage}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onToggleFullscreen={() => toggleFullscreen()}
          onDownloadDocx={onDownloadDocx}
        />

        <div className="rdv-content relative flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Scrollable document canvas; scrollBehavior: auto ensures zero lag during 60fps zoom */}
          <div
            ref={setPagesContainerRef}
            className="rdv-pages flex-1 min-h-0 overflow-auto"
            style={{ scrollBehavior: 'auto', touchAction: 'pan-x pan-y' }}
          >
            {html && (
              <MemoizedPaginatedDocument
                html={html}
                scale={1}
                showPageNumbers={true}
                pageGap={PAGE_GAP_PX}
                fragmentParagraphs={true}
                backgroundColor="var(--rdv-background, #eceff4)"
                className="rdv-paginated-document"
                onPaginationComplete={handlePaginationComplete}
                onPageVisible={handlePageVisible}
                onError={handlePaginationError}
              />
            )}
          </div>

          {/* Floating corner Fit-to-Width reset button when zoomed away from 100% */}
          {showFitWidthButton && (
            <button
              type="button"
              onClick={resetZoom}
              title="Genişliğe Sığdır (%100)"
              aria-label={`Yakınlaştırma %${roundedZoomPercent}, Genişliğe Sığdır`}
              className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/95 dark:bg-[#161D2B]/95 border border-slate-200/90 dark:border-[#232D3F] text-xs font-medium tabular-nums text-[#1E3A5F] dark:text-[#9FC0E6] hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] shadow-md backdrop-blur-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                %{roundedZoomPercent} · <span className="hidden xs:inline">Genişliğe </span>Sığdır
              </span>
            </button>
          )}

          {/* Top-aligned theme-matched Turkish loading surface until PaginatedDocument completes */}
          {showOverlay && (
            <div
              aria-live="polite"
              aria-busy={!isPaginatedReady}
              className={`absolute inset-0 z-10 flex items-start justify-center pt-8 sm:pt-12 px-4 bg-[#F3F5F8] dark:bg-[#111620] transition-opacity duration-[180ms] ease-out ${
                isPaginatedReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <div className="flex flex-col items-center gap-2.5 rounded-xl bg-white dark:bg-[#161D2B] border border-slate-200/90 dark:border-[#232D3F] px-5 py-4 shadow-sm text-center max-w-[260px]">
                <Loader2 className="w-5 h-5 text-[#1E3A5F] dark:text-[#7BA3D6] animate-spin" />
                <p className="text-xs sm:text-sm font-medium text-[#141A23] dark:text-[#E6ECF5] leading-snug">
                  {loadingMessage}
                </p>
                {estimatedPageCount !== null && estimatedPageCount > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums bg-[#1E3A5F]/[0.08] text-[#1E3A5F] dark:bg-[#284B7A]/30 dark:text-[#9FC0E6]">
                    ~{estimatedPageCount} sayfa
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = (props) => {
  const hasSharedProvider = useContext(HasSharedDocxodusProviderContext);
  const wasmBasePath = useMemo(() => resolveDocxodusWasmBasePath(), []);

  if (hasSharedProvider) {
    return <DocxDocumentViewerInner {...props} wasmBasePath={wasmBasePath} />;
  }

  return (
    <DocxodusProvider
      wasmBasePath={wasmBasePath}
      useWorker
      warmup={props.warmup ?? false}
    >
      <DocxDocumentViewerInner {...props} wasmBasePath={wasmBasePath} />
    </DocxodusProvider>
  );
};

export default DocxDocumentViewer;
