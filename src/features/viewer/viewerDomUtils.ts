export const SCROLL_TARGET_SELECTOR =
  '[data-page-number], .rdv-document-body [id], .rdv-document-body [name], .rdv-paginated-document [id], .rdv-paginated-document [name], #pagination-container [id], #pagination-container [name], #pagination-container [data-source-anchor-id]';

export const VIEWER_PAGE_GAP_PX = 14;
export const VIEWER_CONTAINER_PADDING_PX = 16;
export const ZOOM_ACTIVE_ATTR = 'data-formatiq-zoom-active';
export const PAGINATED_READY_ATTR = 'data-formatiq-ready';

const ZOOM_LAYOUT_STYLE_ATTR = 'data-formatiq-zoom-layout';

export interface PageBaseDimensions {
  widthPx: number;
  heightPx: number;
}

export interface PageDimensionsPt {
  widthPt: number;
  heightPt: number;
}

const DEFAULT_PAGE_DIMENSIONS_PT: PageDimensionsPt = {
  widthPt: 595.28,
  heightPt: 841.89,
};

const PAPER_SIZE_DIMENSIONS_PT: Record<string, PageDimensionsPt> = {
  a4: DEFAULT_PAGE_DIMENSIONS_PT,
  letter: { widthPt: 612, heightPt: 792 },
  'us letter': { widthPt: 612, heightPt: 792 },
  legal: { widthPt: 612, heightPt: 1008 },
  a5: { widthPt: 419.53, heightPt: 595.28 },
  b5: { widthPt: 498.9, heightPt: 708.66 },
};

/**
 * Resolve physical page dimensions in typographic points (`pt`) from OpenXML paper
 * size & orientation hints, avoiding a duplicate WASM `getDocumentMetadata` pass.
 */
export function resolveHintPageDimensionsPt(
  paperSize?: string,
  orientation?: 'portrait' | 'landscape'
): PageDimensionsPt {
  const key = paperSize?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
  const base = PAPER_SIZE_DIMENSIONS_PT[key] ?? DEFAULT_PAGE_DIMENSIONS_PT;
  if (orientation === 'landscape') {
    return { widthPt: base.heightPt, heightPt: base.widthPt };
  }
  return { widthPt: base.widthPt, heightPt: base.heightPt };
}

/**
 * Estimate document page count from parser word count (~275 words/page) for the
 * loading badge without invoking a second WASM Worker metadata parse.
 */
export function estimatePageCountFromWords(totalWordCount?: number): number | null {
  if (
    typeof totalWordCount !== 'number' ||
    !Number.isFinite(totalWordCount) ||
    totalWordCount <= 0
  ) {
    return null;
  }
  return Math.max(1, Math.round(totalWordCount / 275));
}

// Cache unscaled base dimensions per `.page-box` element so animation/pinch frames perform 0 layout reads.
const pageBaseDimensionsCache = new WeakMap<HTMLElement, PageBaseDimensions>();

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
 * Return active top-level paginated page boxes inside `root` (or nested ShadowRoot).
 */
export function getActivePageBoxes(root: ParentNode | null): HTMLElement[] {
  if (!root) return [];

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

  for (const searchRoot of searchRoots) {
    const pages = queryActivePageBoxes(searchRoot);
    if (pages.length > 0) {
      return pages;
    }
  }

  return [];
}

/**
 * Count active top-level paginated page boxes inside `root` (or nested ShadowRoot),
 * returning at least `1` when none are mounted yet.
 */
export function countActivePageBoxes(root: ParentNode | null): number {
  const pages = getActivePageBoxes(root);
  return pages.length > 0 ? pages.length : 1;
}

/**
 * Inject ShadowDOM CSS ensuring `#pagination-container` / `.page-container`
 * expands to `width: max-content` (while at least `100%`) with `safe center`,
 * constant unscaled gap (`14px`) & padding (`16px`), opaque white page surfaces,
 * GPU layer promotion strictly limited to `[data-formatiq-zoom-active="true"]` pages
 * (including during `[inert]` pagination), and post-pagination offscreen paint
 * virtualization (`content-visibility: auto`) gated on `[data-formatiq-ready="true"]`.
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
    '  background-color: #ffffff !important;',
    '}',
    // Prevent 100+ GPU layer allocations both during [inert] pagination and idle reading
    `.rdv-document-html .page-box:not([${ZOOM_ACTIVE_ATTR}="true"]),`,
    `.rdv-document-html #pagination-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"]),`,
    `.rdv-document-html .page-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"]) {`,
    '  will-change: auto !important;',
    '}',
    `.rdv-document-html:not([inert]) .page-box[${ZOOM_ACTIVE_ATTR}="true"],`,
    `.rdv-document-html:not([inert]) #pagination-container > [data-page-number][${ZOOM_ACTIVE_ATTR}="true"],`,
    `.rdv-document-html:not([inert]) .page-container > [data-page-number][${ZOOM_ACTIVE_ATTR}="true"] {`,
    '  will-change: transform !important;',
    '  backface-visibility: hidden;',
    '}',
    // Post-pagination offscreen paint virtualization (never active while PaginatedDocument measures)
    `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] .page-box:not([${ZOOM_ACTIVE_ATTR}="true"]),`,
    `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] #pagination-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"]),`,
    `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] .page-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"]) {`,
    '  content-visibility: auto;',
    '  contain: layout style paint;',
    '}',
  ].join('\n');

  shadow.appendChild(styleEl);
}

function isDocumentBodyElement(node: ParentNode): node is HTMLElement {
  const candidate = node as Partial<HTMLElement>;
  if (typeof candidate.matches === 'function') {
    try {
      if (candidate.matches('.rdv-document-body')) return true;
    } catch {
      // Fall back to classList check on lightweight mocks
    }
  }
  return Boolean(candidate.classList?.contains?.('rdv-document-body'));
}

/**
 * Stamp or clear `data-formatiq-ready="true"` on the active `.rdv-document-body`
 * so post-pagination offscreen paint virtualization only activates once Docxodus
 * pagination and fragment normalization have completely finished.
 */
export function markPaginatedDocumentReady(
  rootOrBody: ParentNode | null,
  ready: boolean = true
): void {
  if (!rootOrBody) return;

  let bodyEl: HTMLElement | null = null;
  if (isDocumentBodyElement(rootOrBody)) {
    bodyEl = rootOrBody;
  } else {
    const shadow = getPaginatedShadowRoot(rootOrBody);
    const searchRoots: ParentNode[] = shadow ? [shadow, rootOrBody] : [rootOrBody];
    for (const searchRoot of searchRoots) {
      const candidate = searchRoot.querySelector?.<HTMLElement>(
        '.rdv-document-html:not([inert]) .rdv-document-body'
      );
      if (candidate && !candidate.closest?.('[inert]')) {
        bodyEl = candidate;
        break;
      }
    }
  }

  if (!bodyEl) return;

  if (ready) {
    bodyEl.setAttribute?.(PAGINATED_READY_ATTR, 'true');
  } else {
    bodyEl.removeAttribute?.(PAGINATED_READY_ATTR);
  }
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
 * Resolve and cache the unscaled CSS pixel dimensions of a `.page-box` element
 * in a `WeakMap` so subsequent zoom frames perform zero `offsetWidth`/`offsetHeight` reads.
 */
export function resolvePageBaseDimensions(pageEl: HTMLElement): PageBaseDimensions {
  const cached = pageBaseDimensionsCache.get(pageEl);
  if (cached && cached.widthPx > 0 && cached.heightPx > 0) {
    return cached;
  }

  const rawWidth = pageEl.offsetWidth;
  const rawHeight = pageEl.offsetHeight;
  const widthPx = rawWidth > 0 ? rawWidth : parseDimensionToPx(pageEl.style?.width || '');
  const heightPx = rawHeight > 0 ? rawHeight : parseDimensionToPx(pageEl.style?.height || '');

  const dims: PageBaseDimensions = { widthPx, heightPx };
  if (widthPx > 0 && heightPx > 0) {
    pageBaseDimensionsCache.set(pageEl, dims);
  }
  return dims;
}

/**
 * Promote only the visible neighborhood `[anchorIndex - radius, anchorIndex + radius]`
 * (at most `2 * radius + 1`, default 3) pages onto GPU transform layers during active zoom.
 */
export function setZoomActivePages(
  pages: readonly HTMLElement[],
  anchorIndex: number,
  radius: number = 1
): void {
  if (pages.length === 0) return;

  const safeRadius = Math.max(0, Math.floor(radius));
  const clampedAnchor = Math.min(pages.length - 1, Math.max(0, Math.floor(anchorIndex)));
  const minIdx = clampedAnchor - safeRadius;
  const maxIdx = clampedAnchor + safeRadius;

  for (let i = 0; i < pages.length; i += 1) {
    const pageEl = pages[i];
    if (i >= minIdx && i <= maxIdx) {
      if (pageEl.getAttribute?.(ZOOM_ACTIVE_ATTR) !== 'true') {
        pageEl.setAttribute?.(ZOOM_ACTIVE_ATTR, 'true');
      }
    } else if (pageEl.hasAttribute?.(ZOOM_ACTIVE_ATTR)) {
      pageEl.removeAttribute?.(ZOOM_ACTIVE_ATTR);
    }
  }
}

/**
 * Clear `data-formatiq-zoom-active` from all pre-resolved pages or active pages under `root`
 * when a zoom gesture settles so GPU tile memory is immediately released.
 */
export function clearZoomActivePages(
  pagesOrRoot: readonly HTMLElement[] | ParentNode | null
): void {
  if (!pagesOrRoot) return;

  const pages = Array.isArray(pagesOrRoot)
    ? (pagesOrRoot as readonly HTMLElement[])
    : getActivePageBoxes(pagesOrRoot as ParentNode);

  for (const pageEl of pages) {
    if (pageEl.hasAttribute?.(ZOOM_ACTIVE_ATTR)) {
      pageEl.removeAttribute?.(ZOOM_ACTIVE_ATTR);
    }
  }
}

/**
 * Apply 2D `transform: scale(...)` and compensating `margin-right`/`margin-bottom`
 * directly to a pre-resolved list of active page boxes using `WeakMap`-cached dimensions.
 */
export function scalePageBoxes(pages: readonly HTMLElement[], scale: number): void {
  if (!Number.isFinite(scale) || scale <= 0 || pages.length === 0) return;

  const isIdentity = Math.abs(scale - 1) < 1e-4;
  const deltaScale = isIdentity ? 0 : scale - 1;

  for (const pageEl of pages) {
    const { widthPx: baseWidthPx, heightPx: baseHeightPx } = resolvePageBaseDimensions(pageEl);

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
}

/**
 * Scale active paginated page boxes geometrically with 2D `transform: scale(...)`
 * and compensating `margin-right` / `margin-bottom`, clearing CSS `zoom` so the
 * browser never re-runs HarfBuzz font hinting or line wrapping during zoom.
 */
export function applyGeometricPageScale(
  root: ParentNode | null,
  scale: number,
  preResolvedPages?: readonly HTMLElement[]
): void {
  if (!Number.isFinite(scale) || scale <= 0) return;

  const pageElements = preResolvedPages ?? getActivePageBoxes(root);
  if (pageElements.length === 0) return;

  scalePageBoxes(pageElements, scale);
}

/**
 * Find the active page box from a pre-resolved list containing `focalClientY`,
 * or the closest page vertically when `focalClientY` lies in an inter-page gap.
 */
export function findAnchorPageFromList(
  candidates: readonly HTMLElement[],
  focalClientY: number
): HTMLElement | null {
  let closestPage: HTMLElement | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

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

  return closestPage;
}

/**
 * Find the active rendered top-level page box containing `focalClientY`,
 * or the closest active page vertically when `focalClientY` lies in a page gap.
 */
export function findAnchorPageElement(
  root: ParentNode | null,
  focalClientY: number
): HTMLElement | null {
  const candidates = getActivePageBoxes(root);
  if (candidates.length === 0) return null;
  return findAnchorPageFromList(candidates, focalClientY);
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

export interface DirectZoomScrollInput {
  scale: number;
  anchorIndex?: number;
  pageCount?: number;
  pageGapPx: number;
  containerPaddingPx: number;
  clientWidth: number;
  clientHeight: number;
  maxPageWidthPx: number;
  sumHeightBeforeAnchorPx: number;
  totalUnscaledHeightPx: number;
  anchorPageWidthPx: number;
  anchorPageHeightPx: number;
  normX: number;
  normY: number;
  targetViewX: number;
  targetViewY: number;
}

/**
 * Analytically compute exact `.rdv-pages` `scrollLeft` and `scrollTop` in O(1)
 * with zero DOM queries or `getBoundingClientRect()` reads during zoom frames.
 * Accounts for `#pagination-container` (`box-sizing: border-box`, `width: max-content`,
 * `min-width: 100%`, `align-items: safe center`, constant `gap` and `padding`).
 */
export function computeDirectZoomScrollTarget(input: DirectZoomScrollInput): {
  scrollLeft: number;
  scrollTop: number;
} {
  const safeScale = Number.isFinite(input.scale) && input.scale > 0 ? input.scale : 1;
  const pageCount = Math.max(1, Math.floor(input.pageCount ?? 1));
  const anchorIndex = Math.min(pageCount - 1, Math.max(0, Math.floor(input.anchorIndex ?? 0)));

  // Horizontal: centered narrow pages vs wide scrolling container
  const maxScaledPageWidth = input.maxPageWidthPx * safeScale;
  const contentWidth = maxScaledPageWidth + 2 * input.containerPaddingPx;
  const scrollWidth = Math.max(input.clientWidth, contentWidth);
  const innerWidth = Math.max(0, scrollWidth - 2 * input.containerPaddingPx);
  const anchorWidthPx = input.anchorPageWidthPx * safeScale;
  const pageLeftPx =
    input.containerPaddingPx + Math.max(0, (innerWidth - anchorWidthPx) / 2);
  const focalContentX = pageLeftPx + input.normX * anchorWidthPx;
  const maxScrollLeft = Math.max(0, scrollWidth - input.clientWidth);
  const scrollLeft = Math.min(maxScrollLeft, Math.max(0, focalContentX - input.targetViewX));

  // Vertical: constant unscaled padding + preceding gaps + scaled preceding page heights
  const unscaledTopOffsetPx = input.containerPaddingPx + anchorIndex * input.pageGapPx;
  const totalFixedHeightPx =
    2 * input.containerPaddingPx + Math.max(0, pageCount - 1) * input.pageGapPx;
  const anchorTopPx = unscaledTopOffsetPx + input.sumHeightBeforeAnchorPx * safeScale;
  const focalContentY = anchorTopPx + input.normY * input.anchorPageHeightPx * safeScale;
  const scrollHeight = Math.max(
    input.clientHeight,
    totalFixedHeightPx + input.totalUnscaledHeightPx * safeScale
  );
  const maxScrollTop = Math.max(0, scrollHeight - input.clientHeight);
  const scrollTop = Math.min(maxScrollTop, Math.max(0, focalContentY - input.targetViewY));

  return { scrollLeft, scrollTop };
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

/**
 * Lazily patch `scrollIntoView` on the single `#id` / `[name]` target of a clicked
 * internal hash link (`a[href^="#"]`) in O(1) during capture phase, right before
 * `PaginatedDocument`'s bubble handler invokes `scrollIntoView`. Performs zero DOM
 * queries for all non-anchor clicks.
 */
export function patchHashTargetOnClick(
  eventTarget: EventTarget | null,
  searchRoot: ParentNode | null,
  getPagesContainer: () => HTMLElement | null,
  patchedSet: WeakSet<Element>
): boolean {
  if (!eventTarget || !searchRoot) return false;
  const candidateEl = eventTarget as Partial<Element>;
  if (typeof candidateEl.closest !== 'function') return false;

  const anchor = candidateEl.closest('a[href^="#"]');
  if (!anchor) return false;

  const href = anchor.getAttribute?.('href');
  if (!href || !href.startsWith('#')) return false;

  const rawId = href.slice(1);
  if (!rawId) return false;

  let decodedId: string | null = null;
  try {
    const decoded = decodeURIComponent(rawId);
    if (decoded && decoded !== rawId) {
      decodedId = decoded;
    }
  } catch {
    // Malformed percent-encoding in hash: use rawId as-is
  }

  const candidateIds = decodedId ? [rawId, decodedId] : [rawId];
  let targetEl: HTMLElement | null = null;

  // Fast O(1) CSS selector lookup when CSS.escape is available
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    for (const id of candidateIds) {
      const escaped = CSS.escape(id);
      const selector = `#${escaped}, [name="${escaped}"]`;
      try {
        if (typeof searchRoot.querySelectorAll === 'function') {
          const matches = Array.from(searchRoot.querySelectorAll<HTMLElement>(selector) ?? []);
          const activeMatch = matches.find((el) => !el.closest?.('[inert]'));
          if (activeMatch) {
            targetEl = activeMatch;
            break;
          }
        } else if (typeof searchRoot.querySelector === 'function') {
          const match = searchRoot.querySelector<HTMLElement>(selector);
          if (match && !match.closest?.('[inert]')) {
            targetEl = match;
            break;
          }
        }
      } catch {
        // Fall through to safe attribute match scan
      }
    }
  }

  // Safe attribute match fallback (handles environments without CSS.escape or exotic IDs)
  if (!targetEl && typeof searchRoot.querySelectorAll === 'function') {
    let decodedMatch: HTMLElement | null = null;
    const allTargets = Array.from(searchRoot.querySelectorAll<HTMLElement>('[id], [name]') ?? []);
    for (const el of allTargets) {
      if (el.closest?.('[inert]')) continue;
      const elId =
        typeof el.id === 'string' && el.id.length > 0 ? el.id : el.getAttribute?.('id') ?? '';
      const elName = el.getAttribute?.('name') ?? '';
      if (elId === rawId || elName === rawId) {
        targetEl = el;
        break;
      }
      if (!decodedMatch && decodedId && (elId === decodedId || elName === decodedId)) {
        decodedMatch = el;
      }
    }
    if (!targetEl) {
      targetEl = decodedMatch;
    }
  }

  if (!targetEl) return false;

  patchElementScrollIntoView(targetEl, getPagesContainer, patchedSet);
  return true;
}
