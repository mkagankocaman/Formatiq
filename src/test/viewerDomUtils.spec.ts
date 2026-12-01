import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findFirstPageElement,
  getPaginatedShadowRoot,
  patchElementScrollIntoView,
} from '../features/viewer/viewerDomUtils';

describe('viewerDomUtils', () => {
  it('getPaginatedShadowRoot finds open shadowRoot on nested child inside .rdv-paginated-document and directly', () => {
    const mockShadow = { nodeType: 11 } as unknown as ShadowRoot;
    const innerChildHost = { shadowRoot: mockShadow };
    const lightChild = { shadowRoot: null };

    const paginatedWithNestedShadow = {
      shadowRoot: null,
      querySelectorAll: (selector: string) =>
        selector === '*' ? [lightChild, innerChildHost] : [],
    };
    const rootWithNested = {
      querySelector: (selector: string) =>
        selector === '.rdv-paginated-document' ? paginatedWithNestedShadow : null,
    } as unknown as ParentNode;

    assert.equal(getPaginatedShadowRoot(rootWithNested), mockShadow);

    const directShadow = { nodeType: 11 } as unknown as ShadowRoot;
    const paginatedDirect = {
      shadowRoot: directShadow,
      querySelectorAll: () => [],
    };
    const rootWithDirect = {
      querySelector: (selector: string) =>
        selector === '.rdv-paginated-document' ? paginatedDirect : null,
    } as unknown as ParentNode;

    assert.equal(getPaginatedShadowRoot(rootWithDirect), directShadow);

    const rootWithoutPaginated = {
      querySelector: () => null,
    } as unknown as ParentNode;
    assert.equal(getPaginatedShadowRoot(rootWithoutPaginated), null);
    assert.equal(getPaginatedShadowRoot(null), null);
  });

  it('findFirstPageElement skips [inert] staging elements and returns active page 1 from nested shadowRoot', () => {
    const inertPage1 = {
      closest: (selector: string) => (selector === '[inert]' ? {} : null),
    };
    const activePage1 = {
      closest: () => null,
    };

    const mockShadow = {
      querySelectorAll: (selector: string) =>
        selector === '[data-page-number="1"]' ? [inertPage1, activePage1] : [],
    } as unknown as ShadowRoot;

    const childHost = { shadowRoot: mockShadow };
    const paginatedHost = {
      shadowRoot: null,
      querySelectorAll: (selector: string) => (selector === '*' ? [childHost] : []),
    };
    const root = {
      querySelector: (selector: string) =>
        selector === '.rdv-paginated-document' ? paginatedHost : null,
      querySelectorAll: () => [],
    } as unknown as ParentNode;

    assert.equal(findFirstPageElement(root), activePage1 as unknown as HTMLElement);
  });

  it('patchElementScrollIntoView scrolls only .rdv-pages without invoking native scrollIntoView and stays idempotent', () => {
    let nativeScrollCalls = 0;
    const scrollToCalls: Array<{ top?: number; behavior?: ScrollBehavior }> = [];

    const pagesContainer = {
      clientHeight: 600,
      scrollTop: 100,
      getBoundingClientRect: () => ({ top: 200, height: 600 }),
      scrollTo: (opts: ScrollToOptions) => {
        scrollToCalls.push({ top: opts.top, behavior: opts.behavior });
      },
    } as unknown as HTMLElement;

    const makePageEl = (pageNum: string, rectTop: number) =>
      ({
        getAttribute: (name: string) => (name === 'data-page-number' ? pageNum : null),
        getBoundingClientRect: () => ({ top: rectTop, height: 800 }),
        scrollIntoView: () => {
          nativeScrollCalls += 1;
        },
      }) as unknown as HTMLElement;

    const patchedSet = new WeakSet<Element>();
    const page1El = makePageEl('1', 200);
    const page2El = makePageEl('2', 1020);

    patchElementScrollIntoView(page1El, () => pagesContainer, patchedSet);
    const firstPatchedFn = page1El.scrollIntoView;
    patchElementScrollIntoView(page1El, () => pagesContainer, patchedSet);
    assert.equal(page1El.scrollIntoView, firstPatchedFn);

    patchElementScrollIntoView(page2El, () => pagesContainer, patchedSet);

    page1El.scrollIntoView({ behavior: 'smooth', block: 'start' });
    page2El.scrollIntoView({ behavior: 'smooth', block: 'start' });

    assert.equal(nativeScrollCalls, 0);
    assert.deepEqual(scrollToCalls, [
      { top: 0, behavior: 'smooth' },
      // elTopInPages = 100 + (1020 - 200) = 920; topInset = max(0, 12) = 12 -> 908
      { top: 908, behavior: 'smooth' },
    ]);
  });
});
