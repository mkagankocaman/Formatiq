export const SCROLL_TARGET_SELECTOR =
  '[data-page-number], .rdv-document-body [id], .rdv-document-body [name], .rdv-paginated-document [id], .rdv-paginated-document [name], #pagination-container [id], #pagination-container [name], #pagination-container [data-source-anchor-id]';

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
  const selector = `[data-page-number="${pageNum}"]`;

  for (const searchRoot of searchRoots) {
    const candidates = searchRoot.querySelectorAll<HTMLElement>(selector);
    for (const candidate of candidates) {
      if (!candidate.closest('[inert]')) {
        return candidate;
      }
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

    if (el.getAttribute('data-page-number') === '1' && block === 'start') {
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
