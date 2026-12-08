import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGINATED_READY_ATTR,
  VIEWER_CONTAINER_PADDING_PX,
  VIEWER_PAGE_GAP_PX,
  ZOOM_ACTIVE_ATTR,
  applyGeometricPageScale,
  clearZoomActivePages,
  computeDirectZoomScrollTarget,
  computePageAnchoredScrollTarget,
  countActivePageBoxes,
  ensureShadowZoomLayoutStyle,
  estimatePageCountFromWords,
  findAnchorPageElement,
  findFirstPageElement,
  findPageElement,
  getActivePageBoxes,
  getPaginatedShadowRoot,
  markPaginatedDocumentReady,
  parseAndClampPageInput,
  patchElementScrollIntoView,
  patchHashTargetOnClick,
  resolveHintPageDimensionsPt,
  resolvePageBaseDimensions,
  scalePageBoxes,
  scrollToPageNumber,
  setZoomActivePages,
  shouldAcceptVisiblePage,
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

  it('parseAndClampPageInput handles empty, invalid, 0/negative, above-max, and valid page inputs', () => {
    // Empty or whitespace-only
    assert.equal(parseAndClampPageInput('', 12), null);
    assert.equal(parseAndClampPageInput('   ', 12), null);

    // Non-numeric / invalid formats
    assert.equal(parseAndClampPageInput('abc', 12), null);
    assert.equal(parseAndClampPageInput('2a', 12), null);
    assert.equal(parseAndClampPageInput('2.5', 12), null);

    // Zero or negative
    assert.equal(parseAndClampPageInput('0', 12), null);
    assert.equal(parseAndClampPageInput('00', 12), null);
    assert.equal(parseAndClampPageInput('-3', 12), null);

    // Non-positive totalPages
    assert.equal(parseAndClampPageInput('1', 0), null);
    assert.equal(parseAndClampPageInput('1', -5), null);

    // Above maximum -> clamps to totalPages
    assert.equal(parseAndClampPageInput('999', 12), 12);
    assert.equal(parseAndClampPageInput(' 13 ', 12), 12);

    // Valid inputs (including leading/trailing whitespace and leading zeros)
    assert.equal(parseAndClampPageInput('1', 12), 1);
    assert.equal(parseAndClampPageInput(' 7 ', 12), 7);
    assert.equal(parseAndClampPageInput('04', 12), 4);
    assert.equal(parseAndClampPageInput('12', 12), 12);
  });

  it('scrollToPageNumber jumps inside nested shadowRoot without calling native scrollIntoView', () => {
    let nativeScrollCalls = 0;
    const scrollToCalls: Array<{ top?: number; behavior?: ScrollBehavior }> = [];

    const pagesEl = {
      clientHeight: 640,
      scrollTop: 150,
      getBoundingClientRect: () => ({ top: 100, height: 640 }),
      scrollTo: (opts: ScrollToOptions) => {
        scrollToCalls.push({ top: opts.top, behavior: opts.behavior });
      },
    } as unknown as HTMLElement;

    const inertPage2 = {
      closest: (selector: string) => (selector === '[inert]' ? {} : null),
      getBoundingClientRect: () => ({ top: 9999, height: 800 }),
      scrollIntoView: () => {
        nativeScrollCalls += 1;
      },
    };
    const activePage1 = {
      closest: () => null,
      getBoundingClientRect: () => ({ top: 120, height: 800 }),
      scrollIntoView: () => {
        nativeScrollCalls += 1;
      },
    };
    const activePage2 = {
      closest: () => null,
      getBoundingClientRect: () => ({ top: 940, height: 800 }),
      scrollIntoView: () => {
        nativeScrollCalls += 1;
      },
    };

    const mockShadow = {
      querySelectorAll: (selector: string) => {
        if (selector === '[data-page-number="1"]') return [activePage1];
        if (selector === '[data-page-number="2"]') return [inertPage2, activePage2];
        return [];
      },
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

    // Page 1 scrolls to top: 0
    assert.equal(scrollToPageNumber(root, pagesEl, 1, 'smooth'), true);
    // Page 2 skips inert clone and computes: 150 + (940 - 100) - 12 = 978
    assert.equal(scrollToPageNumber(root, pagesEl, 2, 'auto'), true);
    // Missing page returns false
    assert.equal(scrollToPageNumber(root, pagesEl, 99, 'smooth'), false);
    // Invalid inputs return false
    assert.equal(scrollToPageNumber(root, null, 1), false);
    assert.equal(scrollToPageNumber(root, pagesEl, 0), false);

    assert.equal(nativeScrollCalls, 0);
    assert.deepEqual(scrollToCalls, [
      { top: 0, behavior: 'smooth' },
      { top: 978, behavior: 'auto' },
    ]);
  });

  it('ensureShadowZoomLayoutStyle injects max-content and safe-center CSS once and ignores null', () => {
    ensureShadowZoomLayoutStyle(null);

    const appended: Array<{ attrs: Record<string, string>; textContent: string }> = [];
    let hasStyle = false;

    const fakeDoc = {
      createElement: () => {
        const node = {
          attrs: {} as Record<string, string>,
          textContent: '',
          setAttribute: (k: string, v: string) => {
            node.attrs[k] = v;
          },
        };
        return node;
      },
    };

    const fakeShadow = {
      ownerDocument: fakeDoc,
      querySelector: (selector: string) =>
        hasStyle && selector.includes('data-formatiq-zoom-layout') ? appended[0] : null,
      appendChild: (node: { attrs: Record<string, string>; textContent: string }) => {
        hasStyle = true;
        appended.push(node);
      },
    } as unknown as ShadowRoot;

    ensureShadowZoomLayoutStyle(fakeShadow);
    ensureShadowZoomLayoutStyle(fakeShadow);

    assert.equal(appended.length, 1);
    assert.equal(appended[0].attrs['data-formatiq-zoom-layout'], 'true');
    assert.ok(appended[0].textContent.includes('width: max-content'));
    assert.ok(appended[0].textContent.includes('align-items: safe center'));
    assert.ok(appended[0].textContent.includes(`gap: ${VIEWER_PAGE_GAP_PX}px !important`));
    assert.ok(
      appended[0].textContent.includes(`padding: ${VIEWER_CONTAINER_PADDING_PX}px !important`)
    );
    assert.ok(appended[0].textContent.includes('margin-top: 0 !important'));
    assert.ok(appended[0].textContent.includes('margin-left: 0 !important'));
    assert.ok(appended[0].textContent.includes('flex-shrink: 0 !important'));
    assert.ok(appended[0].textContent.includes('transform-origin: top left !important'));
    assert.ok(appended[0].textContent.includes('background-color: #ffffff !important'));
    assert.ok(
      appended[0].textContent.includes(
        `:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
    assert.ok(appended[0].textContent.includes('will-change: auto !important'));
    assert.ok(
      appended[0].textContent.includes(`[${ZOOM_ACTIVE_ATTR}="true"]`)
    );
    assert.ok(appended[0].textContent.includes('will-change: transform !important'));
    assert.ok(appended[0].textContent.includes('backface-visibility: hidden'));
    assert.ok(!appended[0].textContent.includes('margin-bottom: 0 !important'));
    assert.ok(
      !appended[0].textContent.includes('.rdv-document-html:not([inert]) [data-page-number]')
    );
    assert.ok(
      appended[0].textContent.includes(
        '.rdv-document-html:not([inert]) #pagination-container > [data-page-number]'
      )
    );
  });

  it('applyGeometricPageScale scales active pages with 2D transform and margins, clears zoom, skips inert, and ignores invalid inputs', () => {
    // Safely ignores null and invalid scale values
    applyGeometricPageScale(null, 1.5);

    const makeMockPage = (opts: {
      offsetWidth: number;
      offsetHeight: number;
      styleWidth?: string;
      styleHeight?: string;
      inert?: boolean;
    }) => {
      const properties: Record<string, { value: string; priority: string }> = {};
      const style = {
        zoom: '1.25',
        transform: 'none',
        transformOrigin: 'center',
        width: opts.styleWidth ?? '',
        height: opts.styleHeight ?? '',
        setProperty: (prop: string, value: string, priority = '') => {
          properties[prop] = { value, priority };
        },
      };
      return {
        offsetWidth: opts.offsetWidth,
        offsetHeight: opts.offsetHeight,
        style,
        properties,
        closest: (selector: string) => (opts.inert && selector === '[inert]' ? {} : null),
      };
    };

    const inertPage = makeMockPage({ offsetWidth: 800, offsetHeight: 1100, inert: true });
    const page1 = makeMockPage({ offsetWidth: 800, offsetHeight: 1100 });
    // Fallback to pt->px when offsetWidth/offsetHeight are 0 (600pt = 800px, 900pt = 1200px)
    const page2 = makeMockPage({
      offsetWidth: 0,
      offsetHeight: 0,
      styleWidth: '600pt',
      styleHeight: '900pt',
    });
    const lightFallbackPage = makeMockPage({ offsetWidth: 700, offsetHeight: 1000 });

    const mockShadow = {
      querySelectorAll: (selector: string) =>
        selector === '[data-page-number]' ? [inertPage, page1, page2] : [],
    } as unknown as ShadowRoot;

    const childHost = { shadowRoot: mockShadow };
    const paginatedHost = {
      shadowRoot: null,
      querySelectorAll: (selector: string) => (selector === '*' ? [childHost] : []),
    };
    const root = {
      querySelector: (selector: string) =>
        selector === '.rdv-paginated-document' ? paginatedHost : null,
      querySelectorAll: (selector: string) =>
        selector === '[data-page-number]' ? [lightFallbackPage] : [],
    } as unknown as ParentNode;

    // Invalid scales are ignored without touching pages
    applyGeometricPageScale(root, 0);
    applyGeometricPageScale(root, -1);
    applyGeometricPageScale(root, Number.NaN);
    assert.equal(page1.style.zoom, '1.25');

    // Scale > 1 (1.5x)
    applyGeometricPageScale(root, 1.5);
    assert.equal(page1.style.zoom, '');
    assert.equal(page1.style.transformOrigin, 'top left');
    assert.equal(page1.style.transform, 'scale(1.5)');
    assert.deepEqual(page1.properties['margin-right'], { value: '400px', priority: 'important' });
    assert.deepEqual(page1.properties['margin-bottom'], { value: '550px', priority: 'important' });

    // pt->px fallback page2: 600pt -> 800px (+400px), 900pt -> 1200px (+600px)
    assert.equal(page2.style.zoom, '');
    assert.equal(page2.style.transform, 'scale(1.5)');
    assert.deepEqual(page2.properties['margin-right'], { value: '400px', priority: 'important' });
    assert.deepEqual(page2.properties['margin-bottom'], { value: '600px', priority: 'important' });

    // Inert clone untouched, and light DOM fallback not double-walked when shadow pages were scaled
    assert.equal(inertPage.style.zoom, '1.25');
    assert.equal(inertPage.style.transform, 'none');
    assert.equal(lightFallbackPage.style.zoom, '1.25');

    // Scale < 1 (0.75x) -> negative compensating margins
    applyGeometricPageScale(root, 0.75);
    assert.equal(page1.style.zoom, '');
    assert.equal(page1.style.transform, 'scale(0.75)');
    assert.deepEqual(page1.properties['margin-right'], { value: '-200px', priority: 'important' });
    assert.deepEqual(page1.properties['margin-bottom'], { value: '-275px', priority: 'important' });

    // Identity scale (1.0) -> transform cleared and 0px margins
    applyGeometricPageScale(root, 1);
    assert.equal(page1.style.zoom, '');
    assert.equal(page1.style.transformOrigin, 'top left');
    assert.equal(page1.style.transform, '');
    assert.deepEqual(page1.properties['margin-right'], { value: '0px', priority: 'important' });
    assert.deepEqual(page1.properties['margin-bottom'], { value: '0px', priority: 'important' });
  });

  it('ignores inner [data-page-number] fragments and .page-comment-margin nodes inside .page-box', () => {
    const makeNode = (opts: {
      pageNum: string;
      top: number;
      width: number;
      height: number;
      isPageBox?: boolean;
      fragmentId?: string;
      commentMargin?: boolean;
      nestedInsidePageBox?: boolean;
      inert?: boolean;
    }) => {
      const properties: Record<string, { value: string; priority: string }> = {};
      return {
        offsetWidth: opts.width,
        offsetHeight: opts.height,
        style: {
          zoom: '',
          transform: '',
          transformOrigin: '',
          width: '',
          height: '',
          setProperty: (prop: string, value: string, priority = '') => {
            properties[prop] = { value, priority };
          },
        },
        properties,
        getAttribute: (name: string) => (name === 'data-page-number' ? opts.pageNum : null),
        hasAttribute: (name: string) => Boolean(opts.fragmentId && name === 'data-page-fragment-id'),
        classList: {
          contains: (cls: string) =>
            (opts.isPageBox ? cls === 'page-box' : false) ||
            (opts.commentMargin ? cls === 'page-comment-margin' : false),
        },
        parentElement: {
          closest: (selector: string) =>
            opts.nestedInsidePageBox && selector === '[data-page-number]' ? {} : null,
        },
        closest: (selector: string) => (opts.inert && selector === '[inert]' ? {} : null),
        getBoundingClientRect: () => ({
          top: opts.top,
          bottom: opts.top + opts.height,
          width: opts.width,
          height: opts.height,
        }),
      };
    };

    const inertClone = makeNode({
      pageNum: '1',
      top: 0,
      width: 794,
      height: 1123,
      isPageBox: true,
      inert: true,
    });
    const page1Box = makeNode({
      pageNum: '1',
      top: 16,
      width: 794,
      height: 1123,
      isPageBox: true,
    });
    const innerParagraphFragment = makeNode({
      pageNum: '1',
      top: 120,
      width: 600,
      height: 24,
      fragmentId: 'p1-f0-body:0',
      nestedInsidePageBox: true,
    });
    const innerNestedWithoutFragmentAttr = makeNode({
      pageNum: '1',
      top: 160,
      width: 580,
      height: 24,
      nestedInsidePageBox: true,
    });
    const commentMargin = makeNode({
      pageNum: '1',
      top: 200,
      width: 120,
      height: 60,
      commentMargin: true,
      nestedInsidePageBox: true,
    });
    const page2Box = makeNode({
      pageNum: '2',
      top: 1153,
      width: 794,
      height: 1123,
      isPageBox: true,
    });

    const allNodes = [
      inertClone,
      innerParagraphFragment,
      commentMargin,
      innerNestedWithoutFragmentAttr,
      page1Box,
      page2Box,
    ];

    const matchPageFilter = (selector: string, node: ReturnType<typeof makeNode>) => {
      const m = selector.match(/\[data-page-number="(\d+)"\]/);
      if (m && node.getAttribute('data-page-number') !== m[1]) return false;
      return true;
    };

    const mockShadow = {
      querySelectorAll: (selector: string) => {
        if (selector.includes('.page-box')) {
          return allNodes.filter((n) => n.classList.contains('page-box') && matchPageFilter(selector, n));
        }
        return allNodes.filter((n) => matchPageFilter(selector, n));
      },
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

    // 1. Strict .page-box path + descendant guards
    applyGeometricPageScale(root, 0.75);
    assert.equal(page1Box.style.transform, 'scale(0.75)');
    assert.equal(page2Box.style.transform, 'scale(0.75)');
    assert.equal(inertClone.style.transform, '');
    for (const inner of [innerParagraphFragment, innerNestedWithoutFragmentAttr, commentMargin]) {
      assert.equal(inner.style.transform, '');
      assert.equal(inner.style.zoom, '');
      assert.equal(inner.properties['margin-right'], undefined);
      assert.equal(inner.properties['margin-bottom'], undefined);
    }

    assert.equal(countActivePageBoxes(root), 2);
    assert.equal(findPageElement(root, 1), page1Box as unknown as HTMLElement);
    assert.equal(findAnchorPageElement(root, 400), page1Box as unknown as HTMLElement);

    // 2. Fallback [data-page-number] path (when strict selectors return empty) must still exclude inner fragments
    const fallbackShadow = {
      querySelectorAll: (selector: string) => {
        if (selector.includes('.page-box')) return [];
        return allNodes.filter((n) => matchPageFilter(selector, n));
      },
    } as unknown as ShadowRoot;
    const fallbackHost = {
      shadowRoot: null,
      querySelectorAll: (selector: string) => (selector === '*' ? [{ shadowRoot: fallbackShadow }] : []),
    };
    const fallbackRoot = {
      querySelector: (selector: string) =>
        selector === '.rdv-paginated-document' ? fallbackHost : null,
      querySelectorAll: () => [],
    } as unknown as ParentNode;

    // Reset page1Box styles to test fallback cleanly
    page1Box.style.transform = '';
    applyGeometricPageScale(fallbackRoot, 1.25);
    assert.equal(page1Box.style.transform, 'scale(1.25)');
    for (const inner of [innerParagraphFragment, innerNestedWithoutFragmentAttr, commentMargin]) {
      assert.equal(inner.style.transform, '');
      assert.equal(inner.properties['margin-right'], undefined);
      assert.equal(inner.properties['margin-bottom'], undefined);
    }
    assert.equal(countActivePageBoxes(fallbackRoot), 2);
    assert.equal(findPageElement(fallbackRoot, 1), page1Box as unknown as HTMLElement);
  });

  it('findAnchorPageElement skips inert staging pages, matches containing page, and falls back to nearest page in gaps', () => {
    const inertPage1 = {
      closest: (s: string) => (s === '[inert]' ? {} : null),
      getBoundingClientRect: () => ({ top: 0, bottom: 800, width: 600, height: 800 }),
    };
    const activePage1 = {
      closest: () => null,
      getBoundingClientRect: () => ({ top: 20, bottom: 820, width: 600, height: 800 }),
    };
    const activePage2 = {
      closest: () => null,
      getBoundingClientRect: () => ({ top: 834, bottom: 1634, width: 600, height: 800 }),
    };

    const mockShadow = {
      querySelectorAll: (selector: string) =>
        selector === '[data-page-number]' ? [inertPage1, activePage1, activePage2] : [],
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

    // Inside page 1
    assert.equal(findAnchorPageElement(root, 400), activePage1 as unknown as HTMLElement);
    // Inside page 2
    assert.equal(findAnchorPageElement(root, 1000), activePage2 as unknown as HTMLElement);
    // In 14px gap (820..834): 823 is closer to page 1 (dist 3) than page 2 (dist 11)
    assert.equal(findAnchorPageElement(root, 823), activePage1 as unknown as HTMLElement);
    // 831 is closer to page 2 (dist 3) than page 1 (dist 11)
    assert.equal(findAnchorPageElement(root, 831), activePage2 as unknown as HTMLElement);
    assert.equal(findAnchorPageElement(null, 100), null);
  });

  it('computePageAnchoredScrollTarget centers zoomed pages without padding drift and pins cursor targets across pages', () => {
    // Scenario 1: Center zoom 100% -> 150% on a 794x1123 page inside 840x1140 viewport with 20px container padding
    const centerResult = computePageAnchoredScrollTarget({
      pageRectLeft: 120, // pagesRectLeft (100) + 20px left padding
      pageRectTop: 70, // pagesRectTop (50) + 20px top padding
      pageRectWidth: 1191, // 794 * 1.5
      pageRectHeight: 1684.5, // 1123 * 1.5
      normX: 0.5,
      normY: 550 / 1123, // Viewport Y=570 at 100% mapped onto pageRectTop=70
      pagesRectLeft: 100,
      pagesRectTop: 50,
      targetViewX: 420, // 840 / 2
      targetViewY: 570, // 1140 / 2
      currentScrollLeft: 0,
      currentScrollTop: 0,
      scrollWidth: 1231, // 1191 + 40px padding
      clientWidth: 840,
      scrollHeight: 1724.5, // 1684.5 + 40px padding
      clientHeight: 1140,
    });

    assert.equal(centerResult.scrollLeft, 195.5); // Exact (1231 - 840) / 2 horizontal center
    assert.equal(centerResult.scrollTop, 275); // Zero unscaled-padding vertical drift

    // Scenario 2: Cursor zoom over top-left (normX=0.1, normY=0.1) on Page 5 with inter-page gaps
    const cursorResult = computePageAnchoredScrollTarget({
      pageRectLeft: 120 - 150,
      pageRectTop: 50 + 180,
      pageRectWidth: 1200,
      pageRectHeight: 1600,
      normX: 0.1,
      normY: 0.1,
      pagesRectLeft: 100,
      pagesRectTop: 50,
      targetViewX: 160,
      targetViewY: 220,
      currentScrollLeft: 150,
      currentScrollTop: 6200,
      scrollWidth: 1240,
      clientWidth: 840,
      scrollHeight: 12000,
      clientHeight: 900,
    });

    // currentPointClientX = -30 + 120 = 90; desired = 260 -> delta = -170 -> 150 - 170 = -20 -> clamped 0
    assert.equal(cursorResult.scrollLeft, 0);
    // currentPointClientY = 230 + 160 = 390; desired = 270 -> delta = +120 -> 6200 + 120 = 6320
    assert.equal(cursorResult.scrollTop, 6320);

    // Scenario 3: Zoom out clamps cleanly to [0, maxScroll]
    const zoomOutClamped = computePageAnchoredScrollTarget({
      pageRectLeft: 300,
      pageRectTop: 300,
      pageRectWidth: 500,
      pageRectHeight: 700,
      normX: 0.8,
      normY: 0.9,
      pagesRectLeft: 100,
      pagesRectTop: 50,
      targetViewX: 100,
      targetViewY: 100,
      currentScrollLeft: 400,
      currentScrollTop: 900,
      scrollWidth: 840,
      clientWidth: 840,
      scrollHeight: 900,
      clientHeight: 900,
    });

    assert.deepEqual(zoomOutClamped, { scrollLeft: 0, scrollTop: 0 });
  });

  it('computeDirectZoomScrollTarget analytically computes scroll offsets for centered narrow pages, wide multi-page docs, and edge clamping', () => {
    // 1. Zoom-out 100% -> 75% on single centered page fitting viewport (scrollLeft=0, scrollTop=0)
    const zoomOutSingle = computeDirectZoomScrollTarget({
      scale: 0.75,
      anchorIndex: 0,
      pageCount: 1,
      pageGapPx: VIEWER_PAGE_GAP_PX,
      containerPaddingPx: VIEWER_CONTAINER_PADDING_PX,
      clientWidth: 840,
      clientHeight: 900,
      maxPageWidthPx: 794,
      sumHeightBeforeAnchorPx: 0,
      totalUnscaledHeightPx: 1123,
      anchorPageWidthPx: 794,
      anchorPageHeightPx: 1123,
      normX: 0.5,
      normY: 0.5,
      targetViewX: 420,
      targetViewY: 450,
    });
    assert.deepEqual(zoomOutSingle, { scrollLeft: 0, scrollTop: 0 });

    // 2. Center zoom-in 100% -> 150% on single wide page (contentWidth = 1191 + 32 = 1223)
    const centerIn = computeDirectZoomScrollTarget({
      scale: 1.5,
      anchorIndex: 0,
      pageCount: 1,
      pageGapPx: VIEWER_PAGE_GAP_PX,
      containerPaddingPx: VIEWER_CONTAINER_PADDING_PX,
      clientWidth: 840,
      clientHeight: 900,
      maxPageWidthPx: 794,
      sumHeightBeforeAnchorPx: 0,
      totalUnscaledHeightPx: 1123,
      anchorPageWidthPx: 794,
      anchorPageHeightPx: 1123,
      normX: 0.5,
      normY: 0.5,
      targetViewX: 420,
      targetViewY: 450,
    });
    assert.deepEqual(centerIn, {
      scrollLeft: 191.5, // (1223 - 840) / 2
      scrollTop: 408.25, // 16 + 0.5 * (1123 * 1.5) - 450
    });

    // 3. Multi-page doc (5 pages x 1000px) with narrow centered anchor page 3 (600px vs max 800px)
    const multiPageNarrowAnchor = computeDirectZoomScrollTarget({
      scale: 1.5,
      anchorIndex: 2,
      pageCount: 5,
      pageGapPx: VIEWER_PAGE_GAP_PX,
      containerPaddingPx: VIEWER_CONTAINER_PADDING_PX,
      clientWidth: 840,
      clientHeight: 900,
      maxPageWidthPx: 800,
      sumHeightBeforeAnchorPx: 2000,
      totalUnscaledHeightPx: 5000,
      anchorPageWidthPx: 600,
      anchorPageHeightPx: 1000,
      normX: 0.25,
      normY: 0.3,
      targetViewX: 300,
      targetViewY: 350,
    });
    // maxScaledPageWidth = 1200, anchorW = 900 -> pageLeft = 16 + (1200 - 900)/2 = 166
    // focalContentX = 166 + 0.25*900 = 391 -> scrollLeft = 391 - 300 = 91
    // anchorTop = 16 + 2*14 + 2000*1.5 = 3044 -> focalContentY = 3044 + 0.3*1500 = 3494 -> scrollTop = 3144
    assert.deepEqual(multiPageNarrowAnchor, { scrollLeft: 91, scrollTop: 3144 });

    // 4. Edge clamping near top-left (0, 0) and bottom-right (maxScrollLeft, maxScrollTop)
    const topLeftClamp = computeDirectZoomScrollTarget({
      scale: 1.5,
      anchorIndex: 0,
      pageCount: 5,
      pageGapPx: VIEWER_PAGE_GAP_PX,
      containerPaddingPx: VIEWER_CONTAINER_PADDING_PX,
      clientWidth: 840,
      clientHeight: 900,
      maxPageWidthPx: 800,
      sumHeightBeforeAnchorPx: 0,
      totalUnscaledHeightPx: 5000,
      anchorPageWidthPx: 800,
      anchorPageHeightPx: 1000,
      normX: 0.01,
      normY: 0.01,
      targetViewX: 200,
      targetViewY: 200,
    });
    assert.deepEqual(topLeftClamp, { scrollLeft: 0, scrollTop: 0 });

    const bottomRightClamp = computeDirectZoomScrollTarget({
      scale: 1.5,
      anchorIndex: 4,
      pageCount: 5,
      pageGapPx: VIEWER_PAGE_GAP_PX,
      containerPaddingPx: VIEWER_CONTAINER_PADDING_PX,
      clientWidth: 840,
      clientHeight: 900,
      maxPageWidthPx: 800,
      sumHeightBeforeAnchorPx: 4000,
      totalUnscaledHeightPx: 5000,
      anchorPageWidthPx: 800,
      anchorPageHeightPx: 1000,
      normX: 0.99,
      normY: 0.99,
      targetViewX: 100,
      targetViewY: 100,
    });
    // maxScrollLeft = (1200 + 32) - 840 = 392
    // maxScrollTop = (32 + 4*14 + 5000*1.5) - 900 = 7588 - 900 = 6688
    assert.deepEqual(bottomRightClamp, { scrollLeft: 392, scrollTop: 6688 });
  });

  it('WeakMap caches page base dimensions so repeated scalePageBoxes frames perform zero offsetWidth/offsetHeight reads', () => {
    let widthReads = 0;
    let heightReads = 0;
    const properties: Record<string, { value: string; priority: string }> = {};

    const mockPage = {
      get offsetWidth() {
        widthReads += 1;
        return 794;
      },
      get offsetHeight() {
        heightReads += 1;
        return 1123;
      },
      style: {
        zoom: '',
        transform: '',
        transformOrigin: '',
        width: '',
        height: '',
        setProperty: (prop: string, value: string, priority = '') => {
          properties[prop] = { value, priority };
        },
      },
    } as unknown as HTMLElement;

    const first = resolvePageBaseDimensions(mockPage);
    assert.deepEqual(first, { widthPx: 794, heightPx: 1123 });
    assert.equal(widthReads, 1);
    assert.equal(heightReads, 1);

    // Subsequent frames via scalePageBoxes & resolvePageBaseDimensions reuse WeakMap cache
    scalePageBoxes([mockPage], 1.25);
    scalePageBoxes([mockPage], 1.5);
    scalePageBoxes([mockPage], 2.0);
    assert.equal(widthReads, 1);
    assert.equal(heightReads, 1);
    assert.equal(mockPage.style.transform, 'scale(2)');
    assert.deepEqual(properties['margin-right'], { value: '794px', priority: 'important' });
    assert.deepEqual(properties['margin-bottom'], { value: '1123px', priority: 'important' });
  });

  it('setZoomActivePages limits GPU promotion to at most 2*radius+1 visible pages and clearZoomActivePages cleans up', () => {
    const makeTrackedPage = (pageNum: number) => {
      const attrs: Record<string, string> = { 'data-page-number': String(pageNum) };
      return {
        attrs,
        getAttribute: (k: string) => attrs[k] ?? null,
        hasAttribute: (k: string) => Object.prototype.hasOwnProperty.call(attrs, k),
        setAttribute: (k: string, v: string) => {
          attrs[k] = v;
        },
        removeAttribute: (k: string) => {
          delete attrs[k];
        },
        closest: () => null,
        classList: { contains: (cls: string) => cls === 'page-box' },
      };
    };

    const pages = [1, 2, 3, 4, 5, 6].map(makeTrackedPage);
    const asHtml = pages as unknown as HTMLElement[];

    // Anchor on page index 2 -> promotes indices 1, 2, 3 (3 pages total)
    setZoomActivePages(asHtml, 2, 1);
    assert.deepEqual(
      pages.map((p) => p.hasAttribute(ZOOM_ACTIVE_ATTR)),
      [false, true, true, true, false, false]
    );

    // Move anchor to index 0 -> promotes indices 0, 1 (2 pages) and clears 2, 3
    setZoomActivePages(asHtml, 0, 1);
    assert.deepEqual(
      pages.map((p) => p.hasAttribute(ZOOM_ACTIVE_ATTR)),
      [true, true, false, false, false, false]
    );

    // Move anchor to last page index 5 -> promotes indices 4, 5
    setZoomActivePages(asHtml, 5, 1);
    assert.deepEqual(
      pages.map((p) => p.hasAttribute(ZOOM_ACTIVE_ATTR)),
      [false, false, false, false, true, true]
    );

    // Clear via array
    clearZoomActivePages(asHtml);
    assert.deepEqual(
      pages.map((p) => p.hasAttribute(ZOOM_ACTIVE_ATTR)),
      [false, false, false, false, false, false]
    );

    // Clear via root ShadowRoot lookup
    setZoomActivePages(asHtml, 3, 1);
    const mockShadow = {
      querySelectorAll: (sel: string) => (sel.includes('.page-box') ? asHtml : []),
    } as unknown as ShadowRoot;
    const mockRoot = {
      querySelector: (sel: string) =>
        sel === '.rdv-paginated-document'
          ? { shadowRoot: mockShadow, querySelectorAll: () => [] }
          : null,
      querySelectorAll: () => [],
    } as unknown as ParentNode;
    assert.equal(getActivePageBoxes(mockRoot).length, 6);
    clearZoomActivePages(mockRoot);
    assert.deepEqual(
      pages.map((p) => p.hasAttribute(ZOOM_ACTIVE_ATTR)),
      [false, false, false, false, false, false]
    );
  });

  it('shouldAcceptVisiblePage blocks stale departing pages during active lock and allows target or post-expiry updates', () => {
    const lock = { targetPage: 2, expiresAt: 1700 };

    // Active lock (now < expiresAt): blocks stale page 1 & unrelated page 3, accepts target page 2
    assert.equal(shouldAcceptVisiblePage(1, lock, 1100), false);
    assert.equal(shouldAcceptVisiblePage(3, lock, 1699), false);
    assert.equal(shouldAcceptVisiblePage(2, lock, 1200), true);

    // At or after lock expiry (now >= expiresAt): accepts any valid page
    assert.equal(shouldAcceptVisiblePage(1, lock, 1700), true);
    assert.equal(shouldAcceptVisiblePage(3, lock, 2000), true);

    // Unlocked (lock === null): accepts any valid page
    assert.equal(shouldAcceptVisiblePage(1, null, 100), true);
    assert.equal(shouldAcceptVisiblePage(5, null, 100), true);

    // Invalid page numbers are always rejected
    assert.equal(shouldAcceptVisiblePage(0, null, 100), false);
    assert.equal(shouldAcceptVisiblePage(-1, null, 100), false);
    assert.equal(shouldAcceptVisiblePage(1.5, null, 100), false);
    assert.equal(shouldAcceptVisiblePage(Number.NaN, lock, 2000), false);
  });

  it('ensureShadowZoomLayoutStyle disables will-change during [inert] pagination and gates content-visibility on data-formatiq-ready', () => {
    const appended: Array<{ attrs: Record<string, string>; textContent: string }> = [];
    const fakeDoc = {
      createElement: () => {
        const node = {
          attrs: {} as Record<string, string>,
          textContent: '',
          setAttribute: (k: string, v: string) => {
            node.attrs[k] = v;
          },
        };
        return node;
      },
    };
    const fakeShadow = {
      ownerDocument: fakeDoc,
      querySelector: () => (appended.length > 0 ? appended[0] : null),
      appendChild: (node: { attrs: Record<string, string>; textContent: string }) => {
        appended.push(node);
      },
    } as unknown as ShadowRoot;

    ensureShadowZoomLayoutStyle(fakeShadow);
    assert.equal(appended.length, 1);
    const css = appended[0].textContent;

    // will-change: auto !important must apply even while .rdv-document-html is [inert]
    const willChangeBlockMatch = css.match(/([^}]+)\{\s*will-change:\s*auto\s*!important;\s*\}/);
    assert.ok(willChangeBlockMatch, 'expected a will-change: auto !important rule block');
    const willChangeSelectors = willChangeBlockMatch[1];
    assert.ok(
      willChangeSelectors.includes(`.rdv-document-html .page-box:not([${ZOOM_ACTIVE_ATTR}="true"])`)
    );
    assert.ok(
      willChangeSelectors.includes(
        `.rdv-document-html #pagination-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
    assert.ok(
      willChangeSelectors.includes(
        `.rdv-document-html .page-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
    assert.ok(
      !willChangeSelectors.includes(':not([inert])'),
      'will-change reset must not be restricted to :not([inert])'
    );

    // content-visibility: auto & contain: layout style paint must be strictly gated on [data-formatiq-ready="true"]
    const paintVirtBlockMatch = css.match(
      /([^}]+)\{\s*content-visibility:\s*auto;\s*contain:\s*layout style paint;\s*\}/
    );
    assert.ok(paintVirtBlockMatch, 'expected a post-pagination paint virtualization rule block');
    const paintVirtSelectors = paintVirtBlockMatch[1];
    assert.ok(
      paintVirtSelectors.includes(
        `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] .page-box:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
    assert.ok(
      paintVirtSelectors.includes(
        `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] #pagination-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
    assert.ok(
      paintVirtSelectors.includes(
        `.rdv-document-html:not([inert]) .rdv-document-body[${PAGINATED_READY_ATTR}="true"] .page-container > [data-page-number]:not([${ZOOM_ACTIVE_ATTR}="true"])`
      )
    );
  });

  it('markPaginatedDocumentReady toggles data-formatiq-ready cleanly on direct .rdv-document-body and via ShadowRoot while skipping [inert]', () => {
    // Null input is ignored safely
    markPaginatedDocumentReady(null, true);
    markPaginatedDocumentReady(null, false);

    const makeBody = (opts: { viaMatches?: boolean; inert?: boolean } = {}) => {
      const attrs: Record<string, string> = {};
      return {
        attrs,
        matches: opts.viaMatches
          ? (sel: string) => sel === '.rdv-document-body'
          : undefined,
        classList: { contains: (cls: string) => cls === 'rdv-document-body' },
        closest: (sel: string) => (opts.inert && sel === '[inert]' ? {} : null),
        setAttribute: (k: string, v: string) => {
          attrs[k] = v;
        },
        removeAttribute: (k: string) => {
          delete attrs[k];
        },
      };
    };

    // 1. Direct .rdv-document-body element (via matches)
    const directBody = makeBody({ viaMatches: true });
    markPaginatedDocumentReady(directBody as unknown as ParentNode);
    assert.equal(directBody.attrs[PAGINATED_READY_ATTR], 'true');
    markPaginatedDocumentReady(directBody as unknown as ParentNode, false);
    assert.equal(directBody.attrs[PAGINATED_READY_ATTR], undefined);

    // 2. Direct .rdv-document-body element (via classList fallback)
    const classListBody = makeBody({ viaMatches: false });
    markPaginatedDocumentReady(classListBody as unknown as ParentNode, true);
    assert.equal(classListBody.attrs[PAGINATED_READY_ATTR], 'true');
    markPaginatedDocumentReady(classListBody as unknown as ParentNode, false);
    assert.equal(classListBody.attrs[PAGINATED_READY_ATTR], undefined);

    // 3. Nested ShadowRoot lookup skips [inert] candidate and toggles active body
    const inertBody = makeBody({ inert: true });
    const activeShadowBody = makeBody();
    const mockShadow = {
      querySelector: (sel: string) =>
        sel === '.rdv-document-html:not([inert]) .rdv-document-body'
          ? activeShadowBody
          : null,
    } as unknown as ShadowRoot;
    const mockRoot = {
      querySelector: (sel: string) => {
        if (sel === '.rdv-paginated-document') {
          return { shadowRoot: mockShadow, querySelectorAll: () => [] };
        }
        return inertBody;
      },
    } as unknown as ParentNode;

    markPaginatedDocumentReady(mockRoot, true);
    assert.equal(activeShadowBody.attrs[PAGINATED_READY_ATTR], 'true');
    assert.equal(inertBody.attrs[PAGINATED_READY_ATTR], undefined);

    markPaginatedDocumentReady(mockRoot, false);
    assert.equal(activeShadowBody.attrs[PAGINATED_READY_ATTR], undefined);

    // 4. When only an [inert] body is returned, it is never stamped
    const inertOnlyRoot = {
      querySelector: (sel: string) =>
        sel === '.rdv-document-html:not([inert]) .rdv-document-body' ? inertBody : null,
    } as unknown as ParentNode;
    markPaginatedDocumentReady(inertOnlyRoot, true);
    assert.equal(inertBody.attrs[PAGINATED_READY_ATTR], undefined);
  });

  it('patchHashTargetOnClick bails out in O(1) with 0 DOM queries on non-anchor clicks and lazily patches single #id/[name] targets once', () => {
    let queryCount = 0;
    const scrollToCalls: Array<{ top?: number; behavior?: ScrollBehavior }> = [];
    const pagesContainer = {
      clientHeight: 600,
      scrollTop: 100,
      getBoundingClientRect: () => ({ top: 200, height: 600 }),
      scrollTo: (opts: ScrollToOptions) => {
        scrollToCalls.push({ top: opts.top, behavior: opts.behavior });
      },
    } as unknown as HTMLElement;

    const makeTargetEl = (opts: {
      id?: string;
      name?: string;
      rectTop: number;
      inert?: boolean;
    }) => {
      let nativeCalls = 0;
      const el = {
        id: opts.id ?? '',
        getAttribute: (k: string) => {
          if (k === 'id') return opts.id ?? null;
          if (k === 'name') return opts.name ?? null;
          return null;
        },
        closest: (sel: string) => (opts.inert && sel === '[inert]' ? {} : null),
        getBoundingClientRect: () => ({ top: opts.rectTop, height: 40 }),
        scrollIntoView: () => {
          nativeCalls += 1;
        },
        getNativeCalls: () => nativeCalls,
      };
      return el;
    };

    const inertFootnote = makeTargetEl({ id: '_ftn1', rectTop: 500, inert: true });
    const activeFootnote = makeTargetEl({ id: '_ftn1', rectTop: 900 });
    const namedBookmark = makeTargetEl({ name: '_Toc123', rectTop: 1200 });
    const encodedHeading = makeTargetEl({ id: 'bölüm 1: giriş', rectTop: 1500 });
    const specialIdTarget = makeTargetEl({ id: 'sec.1:alpha[0]', rectTop: 1800 });
    const malformedTarget = makeTargetEl({ id: '%E0%A4%A', rectTop: 2000 });
    const allTargets = [
      inertFootnote,
      activeFootnote,
      namedBookmark,
      encodedHeading,
      specialIdTarget,
      malformedTarget,
    ];

    const searchRoot = {
      querySelector: () => {
        queryCount += 1;
        return null;
      },
      querySelectorAll: (selector: string) => {
        queryCount += 1;
        if (selector === '[id], [name]') return allTargets;
        return [];
      },
    } as unknown as ParentNode;

    const patchedSet = new WeakSet<Element>();
    const makeAnchorClick = (href: string) => {
      const anchor = {
        getAttribute: (k: string) => (k === 'href' ? href : null),
      };
      // Simulate clicking a child <span> inside <a href="...">
      return {
        closest: (sel: string) => (sel === 'a[href^="#"]' ? anchor : null),
      } as unknown as EventTarget;
    };

    // 1. O(1) early bailout: null, non-Element, plain paragraph, or empty "#" perform 0 DOM queries
    const plainParagraph = { closest: () => null } as unknown as EventTarget;
    assert.equal(patchHashTargetOnClick(null, searchRoot, () => pagesContainer, patchedSet), false);
    assert.equal(patchHashTargetOnClick({} as EventTarget, searchRoot, () => pagesContainer, patchedSet), false);
    assert.equal(patchHashTargetOnClick(plainParagraph, searchRoot, () => pagesContainer, patchedSet), false);
    assert.equal(patchHashTargetOnClick(makeAnchorClick('#'), searchRoot, () => pagesContainer, patchedSet), false);
    assert.equal(patchHashTargetOnClick(makeAnchorClick('#_ftn1'), null, () => pagesContainer, patchedSet), false);
    assert.equal(queryCount, 0);

    // 2. Matching [id] skips [inert] clone, patches active target, and stays idempotent via WeakSet
    assert.equal(
      patchHashTargetOnClick(makeAnchorClick('#_ftn1'), searchRoot, () => pagesContainer, patchedSet),
      true
    );
    assert.equal(patchedSet.has(inertFootnote as unknown as Element), false);
    assert.equal(patchedSet.has(activeFootnote as unknown as Element), true);
    const patchedFn = activeFootnote.scrollIntoView;
    assert.equal(
      patchHashTargetOnClick(makeAnchorClick('#_ftn1'), searchRoot, () => pagesContainer, patchedSet),
      true
    );
    assert.equal(activeFootnote.scrollIntoView, patchedFn);

    // Triggering scrollIntoView scrolls .rdv-pages without calling native scrollIntoView
    (activeFootnote as unknown as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
    assert.equal(activeFootnote.getNativeCalls(), 0);
    // elTopInPages = 100 + (900 - 200) = 800; topInset = 12 -> 788
    assert.deepEqual(scrollToCalls, [{ top: 788, behavior: 'smooth' }]);

    // 3. Matching [name] target
    assert.equal(
      patchHashTargetOnClick(makeAnchorClick('#_Toc123'), searchRoot, () => pagesContainer, patchedSet),
      true
    );
    assert.equal(patchedSet.has(namedBookmark as unknown as Element), true);

    // 4. URL-encoded Unicode target (#b%C3%B6l%C3%BCm%201%3A%20giri%C5%9F -> "bölüm 1: giriş")
    assert.equal(
      patchHashTargetOnClick(
        makeAnchorClick('#b%C3%B6l%C3%BCm%201%3A%20giri%C5%9F'),
        searchRoot,
        () => pagesContainer,
        patchedSet
      ),
      true
    );
    assert.equal(patchedSet.has(encodedHeading as unknown as Element), true);

    // 5. Special CSS characters in ID
    assert.equal(
      patchHashTargetOnClick(
        makeAnchorClick('#sec.1:alpha[0]'),
        searchRoot,
        () => pagesContainer,
        patchedSet
      ),
      true
    );
    assert.equal(patchedSet.has(specialIdTarget as unknown as Element), true);

    // 6. Malformed percent-encoding does not throw and matches raw ID
    assert.equal(
      patchHashTargetOnClick(
        makeAnchorClick('#%E0%A4%A'),
        searchRoot,
        () => pagesContainer,
        patchedSet
      ),
      true
    );
    assert.equal(patchedSet.has(malformedTarget as unknown as Element), true);

    // 7. Missing target returns false
    assert.equal(
      patchHashTargetOnClick(
        makeAnchorClick('#nonexistent-target'),
        searchRoot,
        () => pagesContainer,
        patchedSet
      ),
      false
    );

    // 8. CSS.escape fast path uses single escaped selector without full [id], [name] scan
    const prevCss = (globalThis as { CSS?: unknown }).CSS;
    try {
      (globalThis as { CSS?: unknown }).CSS = {
        escape: (val: string) => val.replace(/([^\w-])/g, '\\$1'),
      };
      const seenSelectors: string[] = [];
      const cssEscapeRoot = {
        querySelectorAll: (selector: string) => {
          seenSelectors.push(selector);
          if (selector === '#sec\\.1\\:alpha\\[0\\], [name="sec\\.1\\:alpha\\[0\\]"]') {
            return [inertFootnote, specialIdTarget];
          }
          return [];
        },
      } as unknown as ParentNode;
      const freshPatchedSet = new WeakSet<Element>();
      assert.equal(
        patchHashTargetOnClick(
          makeAnchorClick('#sec.1:alpha[0]'),
          cssEscapeRoot,
          () => pagesContainer,
          freshPatchedSet
        ),
        true
      );
      assert.deepEqual(seenSelectors, ['#sec\\.1\\:alpha\\[0\\], [name="sec\\.1\\:alpha\\[0\\]"]']);
      assert.equal(freshPatchedSet.has(specialIdTarget as unknown as Element), true);
    } finally {
      if (prevCss === undefined) {
        delete (globalThis as { CSS?: unknown }).CSS;
      } else {
        (globalThis as { CSS?: unknown }).CSS = prevCss;
      }
    }
  });

  it('resolveHintPageDimensionsPt maps A4/Letter/Legal/A5/B5 in portrait and landscape with safe A4 fallback', () => {
    // Portrait defaults and case/whitespace normalization
    assert.deepEqual(resolveHintPageDimensionsPt('A4', 'portrait'), {
      widthPt: 595.28,
      heightPt: 841.89,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('Letter'), { widthPt: 612, heightPt: 792 });
    assert.deepEqual(resolveHintPageDimensionsPt('  us   letter  ', 'portrait'), {
      widthPt: 612,
      heightPt: 792,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('LEGAL'), { widthPt: 612, heightPt: 1008 });
    assert.deepEqual(resolveHintPageDimensionsPt('a5'), { widthPt: 419.53, heightPt: 595.28 });
    assert.deepEqual(resolveHintPageDimensionsPt('B5'), { widthPt: 498.9, heightPt: 708.66 });

    // Landscape swaps widthPt and heightPt
    assert.deepEqual(resolveHintPageDimensionsPt('A4', 'landscape'), {
      widthPt: 841.89,
      heightPt: 595.28,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('US Letter', 'landscape'), {
      widthPt: 792,
      heightPt: 612,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('Legal', 'landscape'), {
      widthPt: 1008,
      heightPt: 612,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('A5', 'landscape'), {
      widthPt: 595.28,
      heightPt: 419.53,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('B5', 'landscape'), {
      widthPt: 708.66,
      heightPt: 498.9,
    });

    // Missing or unknown paper sizes fall back to A4
    assert.deepEqual(resolveHintPageDimensionsPt(undefined, undefined), {
      widthPt: 595.28,
      heightPt: 841.89,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('', 'portrait'), {
      widthPt: 595.28,
      heightPt: 841.89,
    });
    assert.deepEqual(resolveHintPageDimensionsPt('Custom 12x18', 'landscape'), {
      widthPt: 841.89,
      heightPt: 595.28,
    });
  });

  it('estimatePageCountFromWords estimates pages at ~275 words/page and rejects invalid/non-positive counts', () => {
    assert.equal(estimatePageCountFromWords(undefined), null);
    assert.equal(estimatePageCountFromWords(0), null);
    assert.equal(estimatePageCountFromWords(-100), null);
    assert.equal(estimatePageCountFromWords(Number.NaN), null);
    assert.equal(estimatePageCountFromWords(Number.POSITIVE_INFINITY), null);

    // Clamps small positive counts to at least 1 page
    assert.equal(estimatePageCountFromWords(1), 1);
    assert.equal(estimatePageCountFromWords(50), 1);
    assert.equal(estimatePageCountFromWords(275), 1);
    // Standard rounding around 275 words/page
    assert.equal(estimatePageCountFromWords(413), 2);
    assert.equal(estimatePageCountFromWords(550), 2);
    assert.equal(estimatePageCountFromWords(27500), 100);
  });
});
