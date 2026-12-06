export const SCROLL_TARGET_SELECTOR =
  '[data-page-number], .rdv-document-body [id], .rdv-document-body [name], .rdv-paginated-document [id], .rdv-paginated-document [name], #pagination-container [id], #pagination-container [name], #pagination-container [data-source-anchor-id]';

export const VIEWER_PAGE_GAP_PX = 14;
export const VIEWER_CONTAINER_PADDING_PX = 16;

const ZOOM_LAYOUT_STYLE_ATTR = 'data-formatiq-zoom-layout';

/**
 * Check whether an element is an active top-level page box rather than an `[inert]`
 * staging clone, internal fragment (`data-page-fragment-id`), or `.page-comment-margin`.
 */
function isTopLevelActivePageBox(el: HTMLElement): boolean {
  if (el.closest?.('[inert]')) return false;
  if (el.hasAttribute?.('data-page-fragment-id')) return false;
  if (el.classList?.contains?.('page-comment-margin')) return false;
  if (el.parentElement?.closest?.('[data-page-number]')) return false;
  return true;
}

/**
 * Query active top-level page-box elements within `searchRoot`, preferring explicit
 * `.page-box` / direct container child selectors before falling back to filtered `[data-page-number]`.
 */
function queryActivePageBoxes(searchRoot: ParentNode, pageNumber?: number): HTMLElement[] {
  const attrSelector =
    pageNumber !== undefined ? `[data-page-number="${pageNumber}"]` : '[data-page-number]';
  const strictSelector = `.page-box${attrSelector}, #pagination-container > ${attrSelector}, .page-container > ${attrSelector}`;

  const strictMatches = Array.from(
    searchRoot.querySelectorAll<HTMLElement>(strictSelector) ?? []
  ).filter(isTopLevelActivePageBox);
  if (strictMatches.length > 0) {
    return strictMatches;
  }

  return Array.from(searchRoot.querySelectorAll<HTMLElement>(attrSelector) ?? []).filter(
    isTopLevelActivePageBox
  );
}

/**
 * Count active top-level paginated page boxes inside `root` (or nested ShadowRoot),
 * returning at least `1` when none are mounted yet.
 */
export function countActivePageBoxes(root: ParentNode | null): number {
  if (!root) return 1;

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

  for (const searchRoot of searchRoots) {
    const pages = queryActivePageBoxes(searchRoot);
    if (pages.length > 0) {
      return pages.length;
    }
  }

  return 1;
}

/**
 * Inject ShadowDOM CSS ensuring `#pagination-container` / `.page-container`
 * expands to `width: max-content` (while at least `100%`) with `safe center`,
 * constant unscaled gap (`14px`) & padding (`16px`), and geometric top-left scaling
 * without CSS `will-change: transform` rasterization blur at rest.
 */
export function ensureShadowZoomLayoutStyle(shadow: ShadowRoot | null): void {
  if (!shadow) return;
  if (shadow.querySelector(`style[${ZOOM_LAYOUT_STYLE_ATTR}="true"]`)) return;

  const ownerDoc = shadow.ownerDocument ?? document;
  const styleEl = ownerDoc.createElement('style');
  styleEl.setAttribute(ZOOM_LAYOUT_STYLE_ATTR, 'true');
  styleEl.textContent = [
    '.rdv-document-html:not([inert]) #pagination-container,',
    '.rdv-document-html:not([inert]) .page-container {',
    '  width: max-content !important;',
    '  min-width: 100% !important;',
    '  box-sizing: border-box !important;',
    '  align-items: center !important;',
    '  align-items: safe center !important;',
    `  gap: ${VIEWER_PAGE_GAP_PX}px !important;`,
    `  padding: ${VIEWER_CONTAINER_PADDING_PX}px !important;`,
    '}',
    '.rdv-document-html:not([inert]) .page-box,',
    '.rdv-document-html:not([inert]) #pagination-container > [data-page-number],',
    '.rdv-document-html:not([inert]) .page-container > [data-page-number] {',
    '  margin-top: 0 !important;',
    '  margin-left: 0 !important;',
    '  flex-shrink: 0 !important;',
    '  transform-origin: top left !important;',
    '  will-change: auto !important;',
    '}',
  ].join('\n');

  shadow.appendChild(styleEl);
}

const PT_TO_PX = 96 / 72;

function parseDimensionToPx(raw: string): number {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return 0;
  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return normalized.endsWith('px') ? value : value * PT_TO_PX;
}

/**
 * Scale active paginated page boxes geometrically with 2D `transform: scale(...)`
 * and compensating `margin-right` / `margin-bottom`, clearing CSS `zoom` so the
 * browser never re-runs HarfBuzz font hinting or line wrapping during zoom.
 */
export function applyGeometricPageScale(root: ParentNode | null, scale: number): void {
  if (!root || !Number.isFinite(scale) || scale <= 0) return;

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];
  const isIdentity = Math.abs(scale - 1) < 1e-4;
  const deltaScale = isIdentity ? 0 : scale - 1;

  for (const searchRoot of searchRoots) {
    const pageElements = queryActivePageBoxes(searchRoot);
    if (pageElements.length === 0) continue;

    for (const pageEl of pageElements) {
      const baseWidthPx =
        pageEl.offsetWidth > 0 ? pageEl.offsetWidth : parseDimensionToPx(pageEl.style.width || '');
      const baseHeightPx =
        pageEl.offsetHeight > 0
          ? pageEl.offsetHeight
          : parseDimensionToPx(pageEl.style.height || '');

      pageEl.style.zoom = '';
      pageEl.style.transformOrigin = 'top left';
      pageEl.style.transform = isIdentity ? '' : `scale(${scale})`;

      if (baseWidthPx > 0) {
        pageEl.style.setProperty('margin-right', `${baseWidthPx * deltaScale}px`, 'important');
      }
      if (baseHeightPx > 0) {
        pageEl.style.setProperty('margin-bottom', `${baseHeightPx * deltaScale}px`, 'important');
      }
    }

    return;
  }
}

/**
 * Find the active rendered top-level page box containing `focalClientY`,
 * or the closest active page vertically when `focalClientY` lies in a page gap.
 */
export function findAnchorPageElement(
  root: ParentNode | null,
  focalClientY: number
): HTMLElement | null {
  if (!root) return null;

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

  let closestPage: HTMLElement | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const searchRoot of searchRoots) {
    const candidates = queryActivePageBoxes(searchRoot);
    for (const candidate of candidates) {
      const rect = candidate.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      if (focalClientY >= rect.top && focalClientY <= rect.bottom) {
        return candidate;
      }

      const distance = Math.min(
        Math.abs(focalClientY - rect.top),
        Math.abs(focalClientY - rect.bottom)
      );
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPage = candidate;
      }
    }
    if (closestPage) {
      return closestPage;
    }
  }

  return closestPage;
}

export interface PageAnchoredScrollInput {
  pageRectLeft: number;
  pageRectTop: number;
  pageRectWidth: number;
  pageRectHeight: number;
  normX: number;
  normY: number;
  pagesRectLeft: number;
  pagesRectTop: number;
  targetViewX: number;
  targetViewY: number;
  currentScrollLeft: number;
  currentScrollTop: number;
  scrollWidth: number;
  clientWidth: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * Compute exact `.rdv-pages` scroll offsets to keep the normalized document point
 * `(normX, normY)` inside a page pinned at `(targetViewX, targetViewY)` in viewport space.
 */
export function computePageAnchoredScrollTarget(input: PageAnchoredScrollInput): {
  scrollLeft: number;
  scrollTop: number;
} {
  const currentPointClientX = input.pageRectLeft + input.normX * input.pageRectWidth;
  const currentPointClientY = input.pageRectTop + input.normY * input.pageRectHeight;
  const desiredPointClientX = input.pagesRectLeft + input.targetViewX;
  const desiredPointClientY = input.pagesRectTop + input.targetViewY;

  const maxScrollLeft = Math.max(0, input.scrollWidth - input.clientWidth);
  const maxScrollTop = Math.max(0, input.scrollHeight - input.clientHeight);

  return {
    scrollLeft: Math.min(
      maxScrollLeft,
      Math.max(0, input.currentScrollLeft + (currentPointClientX - desiredPointClientX))
    ),
    scrollTop: Math.min(
      maxScrollTop,
      Math.max(0, input.currentScrollTop + (currentPointClientY - desiredPointClientY))
    ),
  };
}

export interface PreviewTransformInput {
  scaleRatio: number;
  contentWidth: number;
  contentHeight: number;
  clientWidth: number;
  clientHeight: number;
  baseScrollLeft: number;
  baseScrollTop: number;
  localFocalX: number;
  localFocalY: number;
  targetViewX: number;
  targetViewY: number;
  pageIndex?: number;
  pageCount?: number;
  pageGapPx?: number;
  containerPaddingPx?: number;
}

/**
 * Compute GPU compositor `translate3d(tx, ty, 0) scale(r)` (`transform-origin: 0 0`)
 * accounting for constant unscaled inter-page gaps and container padding so settling
 * to crisp `style.zoom` produces zero visual jump or vibration.
 */
export function computeZoomPreviewTransform(input: PreviewTransformInput): {
  tx: number;
  ty: number;
  scale: number;
} {
  const r = input.scaleRatio;
  const containerPaddingPx = input.containerPaddingPx ?? 0;
  const pageCount = Math.max(1, Math.floor(input.pageCount ?? 1));
  const pageIndex = Math.max(0, Math.floor(input.pageIndex ?? 0));
  const pageGapPx =
    input.pageGapPx ?? (input.pageCount !== undefined ? VIEWER_PAGE_GAP_PX : 0);

  // Vertical: top padding + preceding inter-page gaps remain visually constant (`16px` / `14px`)
  const unscaledTop = containerPaddingPx + pageIndex * pageGapPx;
  const totalUnscaledH = 2 * containerPaddingPx + Math.max(0, pageCount - 1) * pageGapPx;
  const scaledPagesH = Math.max(0, input.contentHeight - totalUnscaledH) * r;
  const postCommitH = totalUnscaledH + scaledPagesH;

  let ty =
    input.baseScrollTop +
    input.targetViewY -
    unscaledTop -
    (input.localFocalY - unscaledTop) * r;

  if (postCommitH <= input.clientHeight) {
    ty = input.baseScrollTop;
  } else {
    const minTy = input.baseScrollTop + input.clientHeight - postCommitH;
    const maxTy = input.baseScrollTop;
    ty = Math.min(maxTy, Math.max(minTy, ty));
  }

  // Horizontal: keep centered sheets dead-center and overflowing sheets pinned to focal X
  const totalUnscaledW = 2 * containerPaddingPx;
  const scaledContentW =
    totalUnscaledW + Math.max(0, input.contentWidth - totalUnscaledW) * r;

  let tx: number;
  if (scaledContentW <= input.clientWidth) {
    const visualW =
      input.contentWidth > input.clientWidth && containerPaddingPx > 0
        ? scaledContentW
        : input.contentWidth * r;
    tx = input.baseScrollLeft + (input.clientWidth - visualW) / 2;
  } else {
    const rawTx =
      input.contentWidth > input.clientWidth && containerPaddingPx > 0
        ? input.baseScrollLeft +
          input.targetViewX -
          containerPaddingPx -
          (input.localFocalX - containerPaddingPx) * r
        : input.baseScrollLeft + input.targetViewX - input.localFocalX * r;
    const minTx = input.baseScrollLeft + input.clientWidth - scaledContentW;
    const maxTx = input.baseScrollLeft;
    tx = Math.min(maxTx, Math.max(minTx, rawTx));
  }

  return { tx, ty, scale: r };
}

export interface ProgrammaticPageLock {
  targetPage: number;
  expiresAt: number;
}

/**
 * Filter transient `onPageVisible` observer callbacks during programmatic smooth
 * page jumps so the toolbar page indicator never flickers back to the departing page.
 */
export function shouldAcceptVisiblePage(
  visiblePage: number,
  lock: ProgrammaticPageLock | null,
  now: number
): boolean {
  if (!Number.isInteger(visiblePage) || visiblePage < 1) return false;
  if (!lock) return true;
  if (now >= lock.expiresAt) return true;
  return visiblePage === lock.targetPage;
}

/**
 * Locate the open ShadowRoot created by react-docxodus-viewer's PaginatedDocument.
 * PaginatedDocument mounts an inner wrapper div inside `.rdv-paginated-document`
 * and calls `attachShadow({ mode: 'open' })` on that child element asynchronously.
 */
export function getPaginatedShadowRoot(root: ParentNode | null): ShadowRoot | null {
  if (!root) return null;

  const paginatedHost = root.querySelector('.rdv-paginated-document');
  if (!paginatedHost) return null;

  if (paginatedHost.shadowRoot) {
    return paginatedHost.shadowRoot;
  }

  for (const child of paginatedHost.querySelectorAll('*')) {
    if (child.shadowRoot) {
      return child.shadowRoot;
    }
  }

  return null;
}

/**
 * Find the active rendered page element for a given 1-based page number,
 * skipping hidden `[inert]` staging clones created during re-pagination.
 */
export function findPageElement(root: ParentNode | null, pageNum: number): HTMLElement | null {
  if (!root || !Number.isInteger(pageNum) || pageNum < 1) return null;

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

  for (const searchRoot of searchRoots) {
    const candidates = queryActivePageBoxes(searchRoot, pageNum);
    if (candidates.length > 0) {
      return candidates[0];
    }
  }

  return null;
}

/**
 * Find the active rendered first page inside the viewer, skipping hidden inert
 * staging clones created during re-pagination.
 */
export function findFirstPageElement(root: ParentNode | null): HTMLElement | null {
  return findPageElement(root, 1);
}

/**
 * Parse a user-entered page input string into a valid 1-based page number
 * clamped to `[1, totalPages]`. Returns `null` when input is empty, contains
 * non-digit characters, is not a positive integer, or when `totalPages <= 0`.
 */
export function parseAndClampPageInput(raw: string, totalPages: number): number | null {
  if (!Number.isFinite(totalPages) || totalPages <= 0) return null;

  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;

  const maxPage = Math.floor(totalPages);
  return Math.min(maxPage, Math.max(1, parsed));
}

/**
 * Scroll ONLY `pagesEl` to the requested 1-based page element inside the
 * viewer (checking nested ShadowRoot first and skipping `[inert]` clones).
 * Never calls native `scrollIntoView`, guaranteeing outer `<main>` / `window`
 * scroll positions remain untouched.
 */
export function scrollToPageNumber(
  root: ParentNode | null,
  pagesEl: HTMLElement | null,
  pageNum: number,
  behavior: ScrollBehavior = 'smooth'
): boolean {
  if (!root || !pagesEl || pagesEl.clientHeight <= 0) return false;
  if (!Number.isInteger(pageNum) || pageNum < 1) return false;

  const targetEl = findPageElement(root, pageNum);
  if (!targetEl) return false;

  if (pageNum === 1) {
    pagesEl.scrollTo({ top: 0, behavior });
    return true;
  }

  const pagesRect = pagesEl.getBoundingClientRect();
  const elRect = targetEl.getBoundingClientRect();
  const elTopInPages = pagesEl.scrollTop + (elRect.top - pagesRect.top);

  const rawPaddingTop =
    typeof getComputedStyle === 'function'
      ? getComputedStyle(pagesEl).paddingTop || '0'
      : '0';
  const pagesPaddingTop = parseFloat(rawPaddingTop) || 0;
  const topInset = Math.max(pagesPaddingTop, 12);

  pagesEl.scrollTo({
    top: Math.max(0, elTopInPages - topInset),
    behavior,
  });

  return true;
}

/**
 * Override `el.scrollIntoView` so page jumps and footnote anchors scroll ONLY the
 * internal `.rdv-pages` container instead of propagating to outer `<main>` or `window`.
 */
export function patchElementScrollIntoView(
  el: HTMLElement,
  getPagesContainer: () => HTMLElement | null,
  patchedSet: WeakSet<Element>
): void {
  if (patchedSet.has(el)) return;
  patchedSet.add(el);

  el.scrollIntoView = function patchedScrollIntoView(
    arg?: boolean | ScrollIntoViewOptions
  ): void {
    const pagesEl = getPagesContainer();
    if (!pagesEl || pagesEl.clientHeight <= 0) return;

    const behavior: ScrollBehavior =
      typeof arg === 'object' && arg !== null && arg.behavior
        ? arg.behavior
        : 'smooth';

    const block: ScrollLogicalPosition =
      arg === false
        ? 'end'
        : typeof arg === 'object' && arg !== null && arg.block
        ? arg.block
        : 'start';

    if (
      isTopLevelActivePageBox(el) &&
      el.getAttribute('data-page-number') === '1' &&
      block === 'start'
    ) {
      pagesEl.scrollTo({ top: 0, behavior });
      return;
    }

    const pagesRect = pagesEl.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const elTopInPages = pagesEl.scrollTop + (elRect.top - pagesRect.top);

    const rawPaddingTop =
      typeof getComputedStyle === 'function'
        ? getComputedStyle(pagesEl).paddingTop || '0'
        : '0';
    const pagesPaddingTop = parseFloat(rawPaddingTop) || 0;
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
