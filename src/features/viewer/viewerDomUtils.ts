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
 * Find the active rendered first page inside the viewer, skipping hidden inert
 * staging clones created during re-pagination.
 */
export function findFirstPageElement(root: ParentNode | null): HTMLElement | null {
  if (!root) return null;

  const shadow = getPaginatedShadowRoot(root);
  const searchRoots: ParentNode[] = shadow ? [shadow, root] : [root];

  for (const searchRoot of searchRoots) {
    const candidates = searchRoot.querySelectorAll<HTMLElement>('[data-page-number="1"]');
    for (const candidate of candidates) {
      if (!candidate.closest('[inert]')) {
        return candidate;
      }
    }
  }

  return null;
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
