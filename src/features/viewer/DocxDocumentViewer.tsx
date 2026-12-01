import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DocumentViewer, DocxodusProvider, type ToolbarAction } from 'react-docxodus-viewer/viewer';
import 'react-docxodus-viewer/styles.css';
import { Download, Maximize2, Minimize2 } from 'lucide-react';
import {
  HasSharedDocxodusProviderContext,
  resolveDocxodusWasmBasePath,
} from './DocxPreviewProvider';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const A4_ASPECT_RATIO = 1.4142;
const DEFAULT_TOOLBAR_HEIGHT = 50;
const MIN_VIEWER_HEIGHT = 360;
const MIN_PAGES_VERTICAL_PADDING = 28;

const TOOLBAR_TITLE_TRANSLATIONS: Record<string, string> = {
  'Previous Page': 'Önceki Sayfa',
  'Next Page': 'Sonraki Sayfa',
  'Zoom Out': 'Küçült',
  'Zoom In': 'Büyüt',
};

const TOOLBAR_ARIA_TRANSLATIONS: Record<string, string> = {
  ...TOOLBAR_TITLE_TRANSLATIONS,
  'Page number': 'Sayfa numarası',
  'Zoom level': 'Yakınlaştırma düzeyi',
};

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  isActive?: boolean;
  warmup?: boolean;
}

function estimateFallbackViewerHeight(containerWidth: number, toolbarHeight = DEFAULT_TOOLBAR_HEIGHT): number {
  if (containerWidth <= 0) {
    return 760;
  }
  const pageWidth = Math.max(240, containerWidth - 32);
  return Math.max(MIN_VIEWER_HEIGHT, Math.round(pageWidth * A4_ASPECT_RATIO + toolbarHeight + 32));
}

function getPaginatedShadowRoot(root: HTMLElement | null): ShadowRoot | null {
  if (!root) return null;
  const paginatedHost = root.querySelector('.rdv-paginated-document');
  return paginatedHost?.shadowRoot ?? null;
}

function findFirstPageElement(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null;
  const shadow = getPaginatedShadowRoot(root);
  return (
    (shadow?.querySelector('[data-page-number="1"]') as HTMLElement | null) ??
    (root.querySelector('[data-page-number="1"]') as HTMLElement | null)
  );
}

function localizeToolbarControls(root: HTMLElement | null): void {
  const toolbar = root?.querySelector('.rdv-toolbar');
  if (!toolbar) return;

  toolbar.querySelectorAll<HTMLElement>('[title]').forEach((el) => {
    const currentTitle = el.getAttribute('title');
    if (currentTitle && TOOLBAR_TITLE_TRANSLATIONS[currentTitle]) {
      el.setAttribute('title', TOOLBAR_TITLE_TRANSLATIONS[currentTitle]);
    }
  });

  toolbar.querySelectorAll<HTMLElement>('[aria-label]').forEach((el) => {
    const currentLabel = el.getAttribute('aria-label');
    if (currentLabel && TOOLBAR_ARIA_TRANSLATIONS[currentLabel]) {
      el.setAttribute('aria-label', TOOLBAR_ARIA_TRANSLATIONS[currentLabel]);
    }
  });
}

function resolveVisualPageHeight(pageEl: HTMLElement): number {
  const rectHeight = pageEl.getBoundingClientRect().height;
  if (rectHeight <= 0) return 0;

  const style = getComputedStyle(pageEl);
  const zoom = parseFloat(style.zoom || '1');
  const hasTransformScale = style.transform !== 'none';

  // Fallback if an older engine exposes unzoomed getBoundingClientRect height while CSS zoom is active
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

function patchElementScrollIntoView(
  el: HTMLElement,
  getPagesContainer: () => HTMLElement | null,
  patchedSet: WeakSet<Element>
): void {
  if (patchedSet.has(el)) return;
  patchedSet.add(el);

  // Override native Element.scrollIntoView so page jumps and footnote links scroll ONLY .rdv-pages,
  // preventing the outer <main class="overflow-y-auto"> or window from jumping on first click.
  el.scrollIntoView = function patchedScrollIntoView(
    arg?: boolean | ScrollIntoViewOptions
  ): void {
    const pagesEl = getPagesContainer();
    if (!pagesEl || pagesEl.clientHeight <= 0) return;

    const behavior: ScrollBehavior =
      typeof arg === 'object' && arg !== null && arg.behavior
        ? arg.behavior
        : 'smooth';

    if (el.getAttribute('data-page-number') === '1' && (typeof arg !== 'object' || !arg?.block || arg.block === 'start')) {
      pagesEl.scrollTo({ top: 0, behavior });
      return;
    }

    const pagesRect = pagesEl.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const elTopInPages = pagesEl.scrollTop + (elRect.top - pagesRect.top);
    const block: ScrollLogicalPosition =
      arg === false
        ? 'end'
        : typeof arg === 'object' && arg !== null && arg.block
        ? arg.block
        : 'start';

    const pagesPaddingTop = parseFloat(getComputedStyle(pagesEl).paddingTop || '0') || 0;
    const topInset = Math.max(pagesPaddingTop, 12);

    let nextTop = elTopInPages - topInset;
    if (block === 'center') {
      nextTop = elTopInPages - Math.max(0, (pagesEl.clientHeight - elRect.height) / 2);
    } else if (block === 'end') {
      nextTop = elTopInPages - Math.max(0, pagesEl.clientHeight - elRect.height);
    } else if (block === 'nearest') {
      const viewTop = pagesEl.scrollTop;
      const viewBottom = viewTop + pagesEl.clientHeight;
      const elBottomInPages = elTopInPages + elRect.height;
      if (elTopInPages >= viewTop && elBottomInPages <= viewBottom) {
        return;
      }
      nextTop =
        elTopInPages < viewTop
          ? elTopInPages - topInset
          : elBottomInPages - pagesEl.clientHeight;
    }

    pagesEl.scrollTo({
      top: Math.max(0, nextTop),
      behavior,
    });
  };
}

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
  warmup = false,
}) => {
  const hasSharedProvider = useContext(HasSharedDocxodusProviderContext);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLElement | null>(null);
  const page1Ref = useRef<HTMLElement | null>(null);
  const observedShadowRootRef = useRef<ShadowRoot | null>(null);
  const shadowObserverRef = useRef<MutationObserver | null>(null);
  const pageResizeObserverRef = useRef<ResizeObserver | null>(null);
  const patchedElementsRef = useRef<WeakSet<Element>>(new WeakSet());
  const savedScrollTopRef = useRef(0);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [estimatedHeight, setEstimatedHeight] = useState<number>(760);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);

  const [resolvedFile, setResolvedFile] = useState<File | null>(() => {
    if (fileOrUrlOrBuffer instanceof File) return fileOrUrlOrBuffer;
    if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
      return new File([fileOrUrlOrBuffer], fileName, { type: DOCX_MIME });
    }
    return null;
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  const wasmBasePath = useMemo(() => resolveDocxodusWasmBasePath(), []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setMeasuredHeight(null);
    savedScrollTopRef.current = 0;

    if (fileOrUrlOrBuffer instanceof File) {
      setResolvedFile(fileOrUrlOrBuffer);
      return;
    }

    if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
      setResolvedFile(new File([fileOrUrlOrBuffer], fileName, { type: DOCX_MIME }));
      return;
    }

    if (fileOrUrlOrBuffer instanceof Blob) {
      setResolvedFile(
        new File([fileOrUrlOrBuffer], fileName, {
          type: fileOrUrlOrBuffer.type || DOCX_MIME,
        })
      );
      return;
    }

    if (typeof fileOrUrlOrBuffer === 'string') {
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

    setLoadError('Geçersiz belge biçimi.');
  }, [fileOrUrlOrBuffer, fileName]);

  const getPagesContainer = useCallback((): HTMLElement | null => {
    if (pagesRef.current && pagesRef.current.isConnected) {
      return pagesRef.current;
    }
    const found = wrapperRef.current?.querySelector('.rdv-pages') as HTMLElement | null;
    pagesRef.current = found;
    return found;
  }, []);

  const measureSinglePageHeight = useCallback(() => {
    const root = wrapperRef.current;
    if (!root || !isActive || isFullscreen) return;

    const toolbarEl = root.querySelector('.rdv-toolbar') as HTMLElement | null;
    const toolbarHeight = toolbarEl ? Math.ceil(toolbarEl.getBoundingClientRect().height) : DEFAULT_TOOLBAR_HEIGHT;

    const containerWidth = root.getBoundingClientRect().width;
    if (containerWidth > 0) {
      const nextFallback = estimateFallbackViewerHeight(containerWidth, toolbarHeight);
      setEstimatedHeight((prev) => (Math.abs(prev - nextFallback) <= 1 ? prev : nextFallback));
    }

    const page1 = findFirstPageElement(root);
    if (!page1 || page1.closest('[inert]')) return;

    const visualPageHeight = resolveVisualPageHeight(page1);
    if (visualPageHeight <= 0) return;

    const pagesEl = getPagesContainer();
    const shadow = getPaginatedShadowRoot(root);
    const paginationContainer =
      (shadow?.querySelector('#pagination-container, .page-container') as HTMLElement | null) ??
      (root.querySelector('#pagination-container, .page-container') as HTMLElement | null);

    const pagesStyle = pagesEl ? getComputedStyle(pagesEl) : null;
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

    setMeasuredHeight((prev) => (prev !== null && Math.abs(prev - exactHeight) <= 1 ? prev : exactHeight));
  }, [getPagesContainer, isActive, isFullscreen]);

  const patchScrollTargets = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    pagesRef.current = root.querySelector('.rdv-pages') as HTMLElement | null;
    const shadow = getPaginatedShadowRoot(root);
    const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

    for (const searchRoot of searchRoots) {
      searchRoot
        .querySelectorAll<HTMLElement>(
          '[data-page-number], .rdv-paginated-document [id], .rdv-paginated-document [name], #pagination-container [id], #pagination-container [name], #pagination-container [data-source-anchor-id]'
        )
        .forEach((el) => {
          patchElementScrollIntoView(el, getPagesContainer, patchedElementsRef.current);
        });
    }
  }, [getPagesContainer]);

  const syncDomEnhancements = useCallback(() => {
    const root = wrapperRef.current;
    if (!root) return;

    localizeToolbarControls(root);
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
  }, [measureSinglePageHeight, patchScrollTargets]);

  // Observe both light DOM (.rdv-toolbar, .rdv-pages, .rdv-paginated-document) and
  // PaginatedDocument's open shadowRoot where [data-page-number] elements are mounted.
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const attachShadowObserverIfReady = () => {
      const shadow = getPaginatedShadowRoot(root);
      if (shadow && shadow !== observedShadowRootRef.current) {
        shadowObserverRef.current?.disconnect();
        observedShadowRootRef.current = shadow;
        const shadowObserver = new MutationObserver(() => {
          syncDomEnhancements();
        });
        shadowObserver.observe(shadow, { childList: true, subtree: true });
        shadowObserverRef.current = shadowObserver;
      }
    };

    syncDomEnhancements();
    attachShadowObserverIfReady();

    const rootObserver = new MutationObserver(() => {
      attachShadowObserverIfReady();
      syncDomEnhancements();
    });
    rootObserver.observe(root, { childList: true, subtree: true });

    let containerObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      containerObserver = new ResizeObserver(() => {
        measureSinglePageHeight();
      });
      containerObserver.observe(root);
    }

    return () => {
      rootObserver.disconnect();
      shadowObserverRef.current?.disconnect();
      shadowObserverRef.current = null;
      observedShadowRootRef.current = null;
      pageResizeObserverRef.current?.disconnect();
      pageResizeObserverRef.current = null;
      page1Ref.current = null;
      containerObserver?.disconnect();
    };
  }, [measureSinglePageHeight, syncDomEnhancements]);

  // Preserve .rdv-pages scroll offset across keep-alive tab switches and re-measure when visible
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const handleScroll = (e: Event) => {
      if (!isActive) return;
      const target = e.target as HTMLElement | null;
      if (target && target.classList?.contains('rdv-pages')) {
        savedScrollTopRef.current = target.scrollTop;
      }
    };

    root.addEventListener('scroll', handleScroll, true);
    return () => root.removeEventListener('scroll', handleScroll, true);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return;
    const rafId = requestAnimationFrame(() => {
      syncDomEnhancements();
      const pagesEl = getPagesContainer();
      if (pagesEl && savedScrollTopRef.current > 0) {
        pagesEl.scrollTop = savedScrollTopRef.current;
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [getPagesContainer, isActive, syncDomEnhancements]);

  // Handle ESC key and body scroll lock while fullscreen preview is active
  useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  // Restore scroll position and re-measure single-page height when toggling fullscreen
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const pagesEl = getPagesContainer();
      if (pagesEl && savedScrollTopRef.current > 0) {
        pagesEl.scrollTop = savedScrollTopRef.current;
      }
      if (!isFullscreen) {
        syncDomEnhancements();
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [getPagesContainer, isFullscreen, syncDomEnhancements]);

  const handlePaginationComplete = useCallback(() => {
    syncDomEnhancements();
    requestAnimationFrame(() => {
      syncDomEnhancements();
    });
  }, [syncDomEnhancements]);

  const handleToggleFullscreen = useCallback(() => {
    const pagesEl = getPagesContainer();
    if (pagesEl) {
      savedScrollTopRef.current = pagesEl.scrollTop;
    }
    setIsFullscreen((prev) => !prev);
  }, [getPagesContainer]);

  const toolbarActions: ToolbarAction[] = useMemo(() => {
    const actions: ToolbarAction[] = [
      {
        key: 'toggle-fullscreen',
        icon: isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />,
        label: isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran',
        onClick: handleToggleFullscreen,
        variant: 'default',
      },
    ];

    if (onDownloadDocx) {
      actions.push({
        key: 'download-docx',
        icon: <Download className="w-4 h-4" />,
        label: 'Word Belgesini İndir (.docx)',
        onClick: onDownloadDocx,
        variant: 'primary',
      });
    }

    return actions;
  }, [handleToggleFullscreen, isFullscreen, onDownloadDocx]);

  if (loadError) {
    return (
      <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-5 text-center text-sm text-rose-700 dark:text-rose-300">
        {loadError}
      </div>
    );
  }

  const viewerHeight = measuredHeight ?? estimatedHeight;

  const viewerElement = (
    <DocumentViewer
      file={resolvedFile}
      wasmBasePath={wasmBasePath}
      useWorker
      warmup={warmup}
      fitMode="page-width"
      toolbar="top"
      showUploadButton={false}
      showRevisionsTab={false}
      showSettingsButton={false}
      toolbarActions={toolbarActions}
      placeholder="Belge önizlemeye hazırlanıyor..."
      onPaginationComplete={handlePaginationComplete}
      onError={(err) => setLoadError(err.message)}
      style={
        isFullscreen
          ? { height: '100%' }
          : { height: `${viewerHeight}px`, minHeight: MIN_VIEWER_HEIGHT }
      }
    />
  );

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? `formatiq-docxodus-host formatiq-docxodus-fullscreen fixed inset-0 z-[100] h-[100dvh] w-screen bg-zinc-100 dark:bg-zinc-950 flex flex-col ${className}`
          : `formatiq-docxodus-host w-full ${className}`
      }
    >
      {hasSharedProvider ? (
        viewerElement
      ) : (
        <DocxodusProvider wasmBasePath={wasmBasePath} useWorker warmup={warmup}>
          {viewerElement}
        </DocxodusProvider>
      )}
    </div>
  );
};

export default DocxDocumentViewer;
