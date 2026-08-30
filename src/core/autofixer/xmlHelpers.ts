/**
 * XML and Rule Helpers for OpenXML Auto-Fix Engine
 */

export function isValidValue<T>(val: T | null | undefined): val is T {
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (
      trimmed === 'none' ||
      trimmed === '' ||
      trimmed === 'null' ||
      trimmed === 'undefined'
    ) {
      return false;
    }
  }
  return true;
}

export function hasValidAllowed(allowed: string[] | null | undefined): boolean {
  if (!allowed || !Array.isArray(allowed) || allowed.length === 0) return false;
  return allowed.some((a) => isValidValue(a));
}

export function getOrCreateChild(
  doc: Document,
  parent: Element,
  tagName: string
): Element {
  let el = parent.getElementsByTagName(tagName)[0];
  if (!el) {
    el = doc.createElement(tagName);
    parent.appendChild(el);
  }
  return el;
}

export function toTurkishUpper(str: string): string {
  return str.toLocaleUpperCase('tr-TR');
}
