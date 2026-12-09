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
import { pickLang, useLanguage } from '../../i18n';
import {
  HasSharedDocxodusProviderContext,
  resolveDocxodusWasmBasePath,
} from './DocxPreviewProvider';
import { ViewerToolbar } from './ViewerToolbar';
import { DEFAULT_ZOOM_PERCENT, useSmoothZoom } from './useSmoothZoom';
import {
  type PageDimensionsPt,
  type ProgrammaticPageLock,
  VIEWER_CONTAINER_PADDING_PX,
  VIEWER_PAGE_GAP_PX,
  applyGeometricPageScale,
  ensureShadowZoomLayoutStyle,
  estimatePageCountFromWords,
  findFirstPageElement,
  getPaginatedShadowRoot,
  markPaginatedDocumentReady,
  patchHashTargetOnClick,
  resolveHintPageDimensionsPt,
  scrollToPageNumber,
  shouldAcceptVisiblePage,
} from './viewerDomUtils';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PT_TO_PX = 96 / 72;
const TOOLBAR_HEIGHT = 48; // Matches ViewerToolbar h-12
const MIN_VIEWER_HEIGHT = 360;
const MIN_PAGES_VERTICAL_PADDING = 2 * VIEWER_CONTAINER_PADDING_PX;
const PAGE_GAP_PX = VIEWER_PAGE_GAP_PX;
const PROGRAMMATIC_PAGE_LOCK_MS = 700;
const MAX_SHADOW_STYLE_CHECK_FRAMES = 12;

const MemoizedPaginatedDocument = React.memo(PaginatedDocument);

export interface DocumentPreviewHint {
  paperSize?: string;
  orientation?: 'portrait' | 'landscape';
  totalWordCount?: number;
}

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  isActive?: boolean;
  warmup?: boolean;
  documentHint?: DocumentPreviewHint;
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

type ViewerLoadError =
  | { kind: 'fetch_status'; status: number }
  | { kind: 'read_failed'; detail?: string }
  | { kind: 'invalid_format' };

type ViewerConversionError =
  | { kind: 'convert_failed'; detail?: string }
  | { kind: 'layout_failed'; detail?: string };

const DocxDocumentViewerInner: React.FC<DocxDocumentViewerInnerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
  warmup = false,
  documentHint,
  wasmBasePath,
}) => {
  const { resolvedLanguage: lang, t } = useLanguage();
  const runtime = useDocxodusRuntime({
    wasmBasePath,
    useWorker: true,
    warmup,
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement | null>(null);
  const [pagesEl, setPagesEl] = useState<HTMLDivElement | null>(null);

  const page1Ref = useRef<HTMLElement | null>(null);
  const docBodyRef = useRef<HTMLElement | null>(null);
  const docBodyClickCleanupRef = useRef<(() => void) | null>(null);
  const pageResizeObserverRef = useRef<ResizeObserver | null>(null);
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
  const [loadError, setLoadError] = useState<ViewerLoadError | null>(null);
  const [conversionError, setConversionError] = useState<ViewerConversionError | null>(null);

  const [html, setHtml] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [isPaginatedReady, setIsPaginatedReady] = useState<boolean>(false);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [pageDimensions, setPageDimensions] = useState<PageDimensionsPt>(() =>
    resolveHintPageDimensionsPt(documentHint?.paperSize, documentHint?.orientation)
  );

  const estimatedPageCount = useMemo(
    () => estimatePageCountFromWords(documentHint?.totalWordCount),
    [documentHint?.totalWordCount]
  );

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
          if (!res.ok) {
            const err = new Error(String(res.status)) as Error & { httpStatus?: number };
            err.httpStatus = res.status;
            throw err;
          }
          return res.blob();
        })
        .then((blob) => {
          if (!cancelled) {
            setResolvedFile(
              new File([blob], fileName, { type: blob.type || DOCX_MIME })
            );
          }
        })
        .catch((err: Error & { httpStatus?: number }) => {
          if (!cancelled) {
            if (typeof err.httpStatus === 'number') {
              setLoadError({ kind: 'fetch_status', status: err.httpStatus });
            } else {
              setLoadError({ kind: 'read_failed', detail: err.message || undefined });
            }
          }
        });
      return () => {
        cancelled = true;
      };
    }

    setResolvedFile(null);
    setLoadError({ kind: 'invalid_format' });
  }, [fileOrUrlOrBuffer, fileName]);

  // Keep pre-pagination page dimensions synced with parser hints (paperSize/orientation)
  useEffect(() => {
    if (isPaginatedReady) return;
    const next = resolveHintPageDimensionsPt(documentHint?.paperSize, documentHint?.orientation);
    setPageDimensions((prev) =>
      prev.widthPt === next.widthPt && prev.heightPt === next.heightPt ? prev : next
    );
  }, [documentHint?.orientation, documentHint?.paperSize, isPaginatedReady]);

  // Reset pagination state whenever the resolved File changes
  useEffect(() => {
    clearProgrammaticPageLock();
    markPaginatedDocumentReady(docBodyRef.current ?? wrapperRef.current, false);
    pageResizeObserverRef.current?.disconnect();
    pageResizeObserverRef.current = null;
    page1Ref.current = null;
    setHtml(null);
    isPaginatedReadyRef.current = false;
    totalPagesRef.current = 0;
    setIsPaginatedReady(false);
    setShowOverlay(true);
    setTotalPages(0);
    setCurrentPage(1);
    setConversionError(null);
    setMeasuredHeight(null);
    setZoomImmediate(DEFAULT_ZOOM_PERCENT);
    savedScrollTopRef.current = 0;
    savedScrollLeftRef.current = 0;
    savedScrollRatioRef.current = null;
  }, [clearProgrammaticPageLock, resolvedFile, setZoomImmediate]);

  // Convert document as the single WASM Worker call (no redundant getDocumentMetadata pass)
  useEffect(() => {
    if (!runtime.isReady || !resolvedFile) return;

    const reqId = ++requestIdRef.current;
    setIsConverting(true);
    setConversionError(null);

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
        const detail = err instanceof Error ? err.message : undefined;
        setIsConverting(false);
        setConversionError({ kind: 'convert_failed', detail });
      });

    return () => {
      if (requestIdRef.current === reqId) {
        requestIdRef.current += 1;
      }
    };
  }, [resolvedFile, runtime.convertToHtml, runtime.isReady]);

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

  const measureSinglePageHeightRef = useRef(measureSinglePageHeight);
  measureSinglePageHeightRef.current = measureSinglePageHeight;

  // Observe active page 1 for size changes once pagination has completed
  const attachPage1ResizeObserver = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const page1 = findFirstPageElement(root);
    if (page1 && page1 !== page1Ref.current) {
      pageResizeObserverRef.current?.disconnect();
      page1Ref.current = page1;
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => {
          measureSinglePageHeightRef.current();
        });
        observer.observe(page1);
        pageResizeObserverRef.current = observer;
      }
    }
  }, []);

  // Inject shadow stylesheet as soon as PaginatedDocument attaches its shadowRoot
  // (bounded rAF check, zero MutationObservers) so [inert] pages never allocate GPU layers
  useEffect(() => {
    if (!html) return;

    let cancelled = false;
    let rafId: number | null = null;
    let attempts = 0;

    const injectShadowStyleOnceReady = () => {
      if (cancelled) return;
      const shadow = getPaginatedShadowRoot(wrapperRef.current);
      if (shadow) {
        ensureShadowZoomLayoutStyle(shadow);
        return;
      }
      attempts += 1;
      if (attempts < MAX_SHADOW_STYLE_CHECK_FRAMES) {
        rafId = requestAnimationFrame(injectShadowStyleOnceReady);
      }
    };

    injectShadowStyleOnceReady();

    return () => {
      cancelled = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [html]);

  // Attach a single O(1) capture-phase click listener on the active `.rdv-document-body`
  // so internal hash links patch `scrollIntoView` lazily right before Docxodus scrolls
  const handlePaginatedRootChange = useCallback(
    (docBody: HTMLElement | null) => {
      docBodyClickCleanupRef.current?.();
      docBodyClickCleanupRef.current = null;
      docBodyRef.current = docBody;

      if (!docBody) return;

      const rootNode = typeof docBody.getRootNode === 'function' ? docBody.getRootNode() : null;
      const shadow =
        (rootNode && 'host' in rootNode ? (rootNode as ShadowRoot) : null) ??
        getPaginatedShadowRoot(wrapperRef.current);
      ensureShadowZoomLayoutStyle(shadow);

      const handleDocBodyClick = (e: Event) => {
        patchHashTargetOnClick(
          e.target,
          docBody,
          getPagesContainer,
          patchedElementsRef.current
        );
      };

      docBody.addEventListener('click', handleDocBodyClick, true);
      docBodyClickCleanupRef.current = () => {
        docBody.removeEventListener('click', handleDocBodyClick, true);
      };
    },
    [getPagesContainer]
  );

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

  // Observe wrapper width changes and clean up observers/listeners on unmount
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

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
      if (isPaginatedReadyRef.current) {
        measureSinglePageHeightRef.current();
      }
    };

    updateWidth();

    let containerObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      containerObserver = new ResizeObserver(() => {
        updateWidth();
      });
      containerObserver.observe(root);
    }

    return () => {
      docBodyClickCleanupRef.current?.();
      docBodyClickCleanupRef.current = null;
      docBodyRef.current = null;
      pageResizeObserverRef.current?.disconnect();
      pageResizeObserverRef.current = null;
      page1Ref.current = null;
      containerObserver?.disconnect();
    };
  }, []);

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
        if (isPaginatedReadyRef.current) {
          ensureShadowZoomLayoutStyle(getPaginatedShadowRoot(root));
          applyGeometricPageScale(root, effectiveScaleRef.current);
          attachPage1ResizeObserver();
          measureSinglePageHeightRef.current();
        }
      }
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
  }, [attachPage1ResizeObserver, getPagesContainer, isActive]);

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
      if (!isFullscreen && isPaginatedReadyRef.current) {
        applyGeometricPageScale(wrapperRef.current, effectiveScaleRef.current);
        attachPage1ResizeObserver();
        measureSinglePageHeightRef.current();
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [attachPage1ResizeObserver, getPagesContainer, isFullscreen]);

  const handlePaginationComplete = useCallback(
    (result: PaginationResult) => {
      const nextTotal = Math.max(0, result.totalPages || 0);
      const isInitialOrRepaginated =
        !isPaginatedReadyRef.current || nextTotal !== totalPagesRef.current;

      if (!isInitialOrRepaginated) {
        applyGeometricPageScale(wrapperRef.current, effectiveScaleRef.current);
        markPaginatedDocumentReady(docBodyRef.current ?? wrapperRef.current, true);
        // Skip heavy DOM scans during zoom settle updates (DOM nodes are unchanged)
        if (
          measuredHeightRef.current === null &&
          Math.abs(zoomPercentRef.current - DEFAULT_ZOOM_PERCENT) < 0.5 &&
          Math.abs(committedZoomPercentRef.current - DEFAULT_ZOOM_PERCENT) < 0.5
        ) {
          measureSinglePageHeightRef.current();
        }
        return;
      }

      isPaginatedReadyRef.current = true;
      totalPagesRef.current = nextTotal;
      setTotalPages(nextTotal);
      setCurrentPage((prev) => (nextTotal > 0 ? clamp(prev, 1, nextTotal) : 1));
      setIsPaginatedReady(true);

      ensureShadowZoomLayoutStyle(getPaginatedShadowRoot(wrapperRef.current));
      applyGeometricPageScale(wrapperRef.current, effectiveScaleRef.current);
      markPaginatedDocumentReady(docBodyRef.current ?? wrapperRef.current, true);
      attachPage1ResizeObserver();
      measureSinglePageHeightRef.current();
    },
    [attachPage1ResizeObserver]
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
    setConversionError({ kind: 'layout_failed', detail: err.message || undefined });
  }, []);

  const resolvedLoadError = loadError
    ? loadError.kind === 'fetch_status'
      ? pickLang(
          lang,
          `Belge yüklenemedi (${loadError.status})`,
          `Failed to load document (${loadError.status})`
        )
      : loadError.kind === 'invalid_format'
      ? t.viewer.invalidFormat
      : loadError.detail || t.viewer.loadError
    : null;

  const resolvedConversionError = conversionError
    ? conversionError.detail ||
      (conversionError.kind === 'layout_failed'
        ? t.viewer.layoutFailed
        : t.viewer.conversionFailed)
    : null;

  const activeError =
    resolvedLoadError ||
    resolvedConversionError ||
    (runtime.error ? `${t.viewer.engineInitFailed}: ${runtime.error.message}` : null);

  if (activeError) {
    return (
      <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-5 text-center text-sm text-rose-700 dark:text-rose-300">
        {activeError}
      </div>
    );
  }

  // Determine accurate localized loading status stage
  const loadingMessage = runtime.isLoading
    ? pickLang(lang, 'Önizleme motoru yükleniyor...', 'Loading preview engine...')
    : isConverting || !html
    ? pickLang(lang, 'Belge işleniyor...', 'Processing document...')
    : t.viewer.preparingLayout;

  const viewerHeight = measuredHeight ?? estimatedOnePageHeight;
  const roundedZoomPercent = Math.round(zoomPercent);
  const showFitWidthButton =
    isActive && isPaginatedReady && Math.abs(roundedZoomPercent - DEFAULT_ZOOM_PERCENT) >= 1;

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
          disabled={!isPaginatedReady || !isActive}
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
                onRootChange={handlePaginatedRootChange}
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
              title={pickLang(lang, 'Genişliğe Sığdır (%100)', 'Fit to Width (100%)')}
              aria-label={pickLang(
                lang,
                `Yakınlaştırma %${roundedZoomPercent}, Genişliğe Sığdır`,
                `Zoom ${roundedZoomPercent}%, Fit to Width`
              )}
              className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/95 dark:bg-[#161D2B]/95 border border-slate-200/90 dark:border-[#232D3F] text-xs font-medium tabular-nums text-[#1E3A5F] dark:text-[#9FC0E6] hover:bg-[#F3F5F8] dark:hover:bg-[#1E283A] shadow-md backdrop-blur-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              {lang === 'tr' ? (
                <span>
                  %{roundedZoomPercent} · <span className="hidden xs:inline">Genişliğe </span>Sığdır
                </span>
              ) : (
                <span>
                  {roundedZoomPercent}% · Fit<span className="hidden xs:inline"> Width</span>
                </span>
              )}
            </button>
          )}

          {/* Top-aligned theme-matched loading surface until PaginatedDocument completes */}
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
                    {pickLang(lang, `~${estimatedPageCount} sayfa`, `~${estimatedPageCount} pages`)}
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
