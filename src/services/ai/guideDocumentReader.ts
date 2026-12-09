/**
 * Multi-format Style Guide Reader.
 * Converts .docx (paragraphs, lists, tables, headers/footers, footnotes to Markdown),
 * .html/.htm, .txt/.md, .pdf, images (.png/.jpg/.jpeg/.webp), or pasted text
 * into a normalized PreparedGuideInput.
 */

import type { ServiceLocale } from './aiKeyStorage';

export type { ServiceLocale };

interface DocxXmlHelpers {
  collectVisibleParagraphRuns: (pNode: Element) => Element[];
  getDirectChildElement: (
    parent: Element | undefined | null,
    tagName: string
  ) => Element | null;
}

export type PreparedGuideInput =
  | {
      kind: 'text';
      text: string;
      sourceLabel: string;
      byteLength: number;
      truncated?: boolean;
    }
  | {
      kind: 'binary';
      mimeType: string;
      base64Data: string;
      filename: string;
      sourceLabel: string;
      byteLength: number;
    };

export const MAX_TEXT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TEXT_CHARS = 160_000;
export const MAX_DOCX_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const TRUNCATION_NOTICE: Record<ServiceLocale, string> = {
  tr: '\n\n[Not: Kılavuz metni 160.000 karakter sınırını aştığı için devamı kırpıldı.]',
  en: '\n\n[Note: The style guide text exceeded the 160,000-character limit and was truncated.]',
};

function getFileExtension(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx < 0) return '';
  return filename.slice(dotIdx).toLowerCase();
}

function normalizeTextContent(
  raw: string,
  locale: ServiceLocale = 'tr'
): { text: string; truncated: boolean } {
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (normalized.length > MAX_TEXT_CHARS) {
    return {
      text: normalized.slice(0, MAX_TEXT_CHARS).trimEnd() + TRUNCATION_NOTICE[locale],
      truncated: true,
    };
  }
  return { text: normalized, truncated: false };
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Converts an ArrayBuffer to Base64 in fixed-size chunks to avoid call-stack overflow
 * on large PDFs or high-resolution screenshots.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000; // 32 KiB chunks
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    chunks.push(String.fromCharCode(...slice));
  }
  const binaryString = chunks.join('');

  if (typeof btoa === 'function') {
    return btoa(binaryString);
  }
  // Node.js fallback
  return Buffer.from(bytes).toString('base64');
}

function getDirectChildrenByName(parent: Element, tagName: string): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i];
    if (node.nodeType === 1 && (node as Element).tagName === tagName) {
      result.push(node as Element);
    }
  }
  return result;
}

function extractParagraphTextFromDocxNode(
  pEl: Element,
  helpers: DocxXmlHelpers
): {
  text: string;
  headingLevel: number | null;
  isListItem: boolean;
  listIndentLevel: number;
} {
  const runs = helpers.collectVisibleParagraphRuns(pEl);
  let rawText = '';

  for (const run of runs) {
    for (let i = 0; i < run.childNodes.length; i++) {
      const child = run.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const tag = el.tagName;
      if (tag === 'w:t' || tag === 'w:delText') {
        rawText += el.textContent || '';
      } else if (tag === 'w:tab') {
        rawText += ' ';
      } else if (tag === 'w:br' || tag === 'w:cr') {
        rawText += ' ';
      }
    }
  }

  const cleanText = rawText.replace(/\s+/g, ' ').trim();
  if (!cleanText) {
    return {
      text: '',
      headingLevel: null,
      isListItem: false,
      listIndentLevel: 0,
    };
  }

  const pPr = helpers.getDirectChildElement(pEl, 'w:pPr');
  let headingLevel: number | null = null;
  let isListItem = false;
  let listIndentLevel = 0;

  if (pPr) {
    const pStyle = helpers.getDirectChildElement(pPr, 'w:pStyle');
    const styleVal = pStyle?.getAttribute('w:val') || '';
    const styleMatch = /^(?:heading|baslik|başlık)\s*([1-6])$/i.exec(
      styleVal.trim()
    );
    if (styleMatch) {
      headingLevel = Number(styleMatch[1]);
    } else {
      const outlineLvl = helpers.getDirectChildElement(pPr, 'w:outlineLvl');
      const outlineVal = outlineLvl?.getAttribute('w:val');
      if (outlineVal !== null && outlineVal !== undefined && outlineVal !== '') {
        const parsed = Number(outlineVal);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 5) {
          headingLevel = parsed + 1;
        }
      }
    }

    // Preserve Word bullet/numbered list structure so rule items remain distinct.
    if (!headingLevel) {
      const numPr = helpers.getDirectChildElement(pPr, 'w:numPr');
      if (numPr) {
        isListItem = true;
        const ilvl = helpers.getDirectChildElement(numPr, 'w:ilvl');
        const ilvlVal = Number(ilvl?.getAttribute('w:val') ?? '0');
        if (Number.isFinite(ilvlVal) && ilvlVal > 0) {
          listIndentLevel = Math.min(4, Math.floor(ilvlVal));
        }
      }
    }
  }

  return { text: cleanText, headingLevel, isListItem, listIndentLevel };
}

function escapeMarkdownTableCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

function extractMarkdownTableFromDocxNode(
  tblEl: Element,
  helpers: DocxXmlHelpers
): string {
  const rows = getDirectChildrenByName(tblEl, 'w:tr');
  if (rows.length === 0) return '';

  const matrix: string[][] = [];
  for (const row of rows) {
    const cells = getDirectChildrenByName(row, 'w:tc');
    const rowValues: string[] = [];
    for (const cell of cells) {
      const parts: string[] = [];
      for (let i = 0; i < cell.childNodes.length; i++) {
        const child = cell.childNodes[i];
        if (child.nodeType !== 1) continue;
        const el = child as Element;
        if (el.tagName === 'w:p') {
          const { text } = extractParagraphTextFromDocxNode(el, helpers);
          if (text) parts.push(text);
        } else if (el.tagName === 'w:tbl') {
          const nested = extractMarkdownTableFromDocxNode(el, helpers);
          if (nested) parts.push(nested.replace(/\n/g, ' '));
        }
      }
      rowValues.push(escapeMarkdownTableCell(parts.join(' ')));
    }
    if (rowValues.some((c) => c.length > 0)) {
      matrix.push(rowValues);
    }
  }

  if (matrix.length === 0) return '';

  const colCount = Math.max(...matrix.map((r) => r.length));
  const padded = matrix.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const lines: string[] = [];
  lines.push(`| ${padded[0].join(' | ')} |`);
  lines.push(`| ${padded[0].map(() => '---').join(' | ')} |`);
  for (let i = 1; i < padded.length; i++) {
    lines.push(`| ${padded[i].join(' | ')} |`);
  }
  return lines.join('\n');
}

function extractBlocksFromDocxContainer(
  container: Element,
  helpers: DocxXmlHelpers
): string[] {
  const blocks: string[] = [];
  for (let i = 0; i < container.childNodes.length; i++) {
    const child = container.childNodes[i];
    if (child.nodeType !== 1) continue;
    const el = child as Element;

    if (el.tagName === 'w:p') {
      const { text, headingLevel, isListItem, listIndentLevel } =
        extractParagraphTextFromDocxNode(el, helpers);
      if (text) {
        if (headingLevel && headingLevel >= 1 && headingLevel <= 4) {
          blocks.push(`${'#'.repeat(headingLevel)} ${text}`);
        } else if (isListItem) {
          blocks.push(`${'  '.repeat(listIndentLevel)}- ${text}`);
        } else {
          blocks.push(text);
        }
      }
    } else if (el.tagName === 'w:tbl') {
      const tableMd = extractMarkdownTableFromDocxNode(el, helpers);
      if (tableMd) {
        blocks.push(tableMd);
      }
    }
  }
  return blocks;
}

/**
 * Extracts structured text (headings, paragraphs, lists, Markdown tables,
 * headers/footers, and footnotes) from a DOCX archive buffer.
 * Dynamically loads ZIP/XML parsers so they stay out of the main bundle.
 */
export async function extractTextFromDocxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  locale: ServiceLocale = 'tr'
): Promise<string> {
  const [
    { DocxZip },
    { SafeDOMParser },
    { collectVisibleParagraphRuns, getDirectChildElement },
  ] = await Promise.all([
    import('../../core/parser/DocxZip'),
    import('../../core/parser/xmlParserShim'),
    import('../../core/parser/headingClassifier'),
  ]);
  const helpers: DocxXmlHelpers = {
    collectVisibleParagraphRuns,
    getDirectChildElement,
  };

  const zip = await DocxZip.loadAsync(buffer);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error(
      locale === 'en'
        ? 'Invalid DOCX file: word/document.xml was not found.'
        : 'Geçersiz DOCX dosyası: word/document.xml bulunamadı.'
    );
  }

  const xmlText = await docEntry.async('text');
  const parser = new SafeDOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const body = xmlDoc.getElementsByTagName('w:body')[0];
  if (!body) {
    throw new Error(
      locale === 'en'
        ? 'Invalid DOCX file: document body (w:body) could not be read.'
        : 'Geçersiz DOCX dosyası: belge gövdesi (w:body) okunamadı.'
    );
  }

  const blocks = extractBlocksFromDocxContainer(body, helpers);

  // Include non-empty, deduplicated header/footer text (template guides often state
  // page numbering or running-head rules inside headers/footers).
  const headerFooterEntries = zip.file(/^word\/(?:header|footer)\d+\.xml$/) as
    | Array<{ name: string; async: (type: 'text') => Promise<string> }>
    | null;
  if (Array.isArray(headerFooterEntries) && headerFooterEntries.length > 0) {
    const seenHeaderFooterBlocks = new Set<string>();
    const headerFooterBlocks: string[] = [];
    const sortedEntries = [...headerFooterEntries].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    for (const entry of sortedEntries) {
      const hfXml = await entry.async('text');
      const hfDoc = parser.parseFromString(hfXml, 'application/xml');
      const rootEl = hfDoc.documentElement;
      if (!rootEl) continue;
      for (const block of extractBlocksFromDocxContainer(rootEl, helpers)) {
        if (!seenHeaderFooterBlocks.has(block)) {
          seenHeaderFooterBlocks.add(block);
          headerFooterBlocks.push(block);
        }
      }
    }
    if (headerFooterBlocks.length > 0) {
      blocks.push(
        locale === 'en' ? '## Header and Footer Notes' : '## Üstbilgi ve Altbilgi Notları'
      );
      blocks.push(...headerFooterBlocks);
    }
  }

  // Include non-separator footnotes when present in template style guides.
  const footnotesEntry = zip.file('word/footnotes.xml');
  if (footnotesEntry) {
    const fnXml = await footnotesEntry.async('text');
    const fnDoc = parser.parseFromString(fnXml, 'application/xml');
    const fnNodes = fnDoc.getElementsByTagName('w:footnote');
    const footnoteBlocks: string[] = [];
    for (let i = 0; i < fnNodes.length; i++) {
      const fnEl = fnNodes[i];
      const fnType = fnEl.getAttribute('w:type');
      if (fnType === 'separator' || fnType === 'continuationSeparator') {
        continue;
      }
      const extracted = extractBlocksFromDocxContainer(fnEl, helpers);
      if (extracted.length > 0) {
        footnoteBlocks.push(extracted.join(' '));
      }
    }
    if (footnoteBlocks.length > 0) {
      blocks.push(locale === 'en' ? '## Footnotes' : '## Dipnotlar');
      blocks.push(...footnoteBlocks);
    }
  }

  return blocks.join('\n\n').trim();
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function tableElementToMarkdown(tableEl: Element): string {
  const rows = Array.from(tableEl.querySelectorAll('tr'));
  if (rows.length === 0) return '';

  const matrix: string[][] = [];
  for (const row of rows) {
    const cells = Array.from(row.children).filter(
      (c) => c.tagName === 'TH' || c.tagName === 'TD' || c.tagName === 'th' || c.tagName === 'td'
    );
    if (cells.length === 0) continue;
    const rowCells = cells.map((cell) =>
      escapeMarkdownTableCell(cell.textContent || '')
    );
    if (rowCells.some((c) => c.length > 0)) {
      matrix.push(rowCells);
    }
  }
  if (matrix.length === 0) return '';

  const colCount = Math.max(...matrix.map((r) => r.length));
  const padded = matrix.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const lines: string[] = [];
  lines.push(`| ${padded[0].join(' | ')} |`);
  lines.push(`| ${padded[0].map(() => '---').join(' | ')} |`);
  for (let i = 1; i < padded.length; i++) {
    lines.push(`| ${padded[i].join(' | ')} |`);
  }
  return lines.join('\n');
}

function htmlFallbackToStructuredText(html: string): string {
  // Remove script, style, and noscript blocks
  let cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ');

  // Convert HTML tables into Markdown tables
  cleaned = cleaned.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tableInner: string) => {
    const rowMatches = tableInner.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    const matrix: string[][] = [];
    for (const rowHtml of rowMatches) {
      const cellMatches = rowHtml.match(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi) || [];
      const rowCells = cellMatches.map((cellHtml) => {
        const inner = cellHtml
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ');
        return escapeMarkdownTableCell(decodeBasicHtmlEntities(inner));
      });
      if (rowCells.some((c) => c.length > 0)) {
        matrix.push(rowCells);
      }
    }
    if (matrix.length === 0) return '\n';
    const colCount = Math.max(...matrix.map((r) => r.length));
    const padded = matrix.map((r) => {
      const copy = [...r];
      while (copy.length < colCount) copy.push('');
      return copy;
    });
    const lines = [
      `| ${padded[0].join(' | ')} |`,
      `| ${padded[0].map(() => '---').join(' | ')} |`,
      ...padded.slice(1).map((r) => `| ${r.join(' | ')} |`),
    ];
    return `\n\n${lines.join('\n')}\n\n`;
  });

  // Convert headings, list items, and block breaks
  cleaned = cleaned
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl: string, inner: string) => {
      const text = decodeBasicHtmlEntities(inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      return text ? `\n\n${'#'.repeat(Number(lvl))} ${text}\n\n` : '\n';
    })
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|section|article|header|footer|ul|ol|blockquote|li)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');

  return decodeBasicHtmlEntities(cleaned)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractStructuredTextFromHtml(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());

      const blocks: string[] = [];
      const walk = (node: Node) => {
        if (node.nodeType === 3) {
          const t = (node.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) blocks.push(t);
          return;
        }
        if (node.nodeType !== 1) return;
        const el = node as Element;
        const tag = el.tagName.toUpperCase();

        if (tag === 'TABLE') {
          const md = tableElementToMarkdown(el);
          if (md) blocks.push(md);
          return;
        }
        if (/^H[1-6]$/.test(tag)) {
          const lvl = Number(tag.slice(1));
          const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) blocks.push(`${'#'.repeat(lvl)} ${t}`);
          return;
        }
        if (tag === 'P' || tag === 'LI' || tag === 'BLOCKQUOTE') {
          const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) blocks.push(tag === 'LI' ? `- ${t}` : t);
          return;
        }
        for (let i = 0; i < el.childNodes.length; i++) {
          walk(el.childNodes[i]);
        }
      };

      if (doc.body) {
        walk(doc.body);
        const joined = blocks.join('\n\n').trim();
        if (joined) return joined;
      }
    } catch {
      // Fallback below if browser DOMParser fails
    }
  }

  return htmlFallbackToStructuredText(html);
}

/**
 * Prepares pasted plain or Markdown style-guide text for AI extraction.
 * Accepts either (rawText, locale?) or (rawText, customLabel, locale?).
 */
export function prepareGuideTextInput(
  rawText: string,
  locale?: ServiceLocale
): PreparedGuideInput;
export function prepareGuideTextInput(
  rawText: string,
  label: string,
  locale?: ServiceLocale
): PreparedGuideInput;
export function prepareGuideTextInput(
  rawText: string,
  localeOrLabel?: ServiceLocale | string,
  localeArg?: ServiceLocale
): PreparedGuideInput {
  let locale: ServiceLocale = 'tr';
  let label: string | undefined;

  if (localeArg === 'tr' || localeArg === 'en') {
    locale = localeArg;
    label = typeof localeOrLabel === 'string' && localeOrLabel.trim() ? localeOrLabel : undefined;
  } else if (localeOrLabel === 'tr' || localeOrLabel === 'en') {
    locale = localeOrLabel;
  } else if (typeof localeOrLabel === 'string' && localeOrLabel.trim()) {
    label = localeOrLabel;
  }

  const resolvedLabel =
    label ?? (locale === 'en' ? 'Pasted Style Guide Text' : 'Yapıştırılan Kılavuz Metni');

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    throw new Error(
      locale === 'en'
        ? 'Please enter the style guide text to analyze.'
        : 'Lütfen analiz edilecek kılavuz metnini girin.'
    );
  }
  const { text, truncated } = normalizeTextContent(rawText, locale);
  if (!text) {
    throw new Error(
      locale === 'en' ? 'Style guide text cannot be empty.' : 'Kılavuz metni boş olamaz.'
    );
  }
  return {
    kind: 'text',
    text,
    sourceLabel: resolvedLabel,
    byteLength: utf8ByteLength(text),
    truncated,
  };
}

/**
 * Reads a user-selected File (.docx, .pdf, .txt, .md, .html, or image)
 * into a PreparedGuideInput suitable for Gemini or OpenAI.
 */
export async function readGuideFile(
  file: File,
  locale: ServiceLocale = 'tr'
): Promise<PreparedGuideInput> {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  // Reject legacy binary .doc explicitly with actionable guidance
  if (ext === '.doc' || mime === 'application/msword') {
    throw new Error(
      locale === 'en'
        ? 'Legacy binary .doc files cannot be read directly in the browser. Please save the file as .docx or .pdf using Word or LibreOffice and upload it again.'
        : 'Eski ikili .doc formatı tarayıcıda doğrudan okunamaz. Lütfen dosyayı Word veya LibreOffice ile .docx ya da .pdf olarak kaydedip yeniden yükleyin.'
    );
  }

  // .docx
  if (
    ext === '.docx' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (file.size === 0) {
      throw new Error(
        locale === 'en'
          ? 'The selected DOCX style guide file is empty.'
          : 'Seçilen DOCX kılavuz dosyası boş.'
      );
    }
    if (file.size > MAX_DOCX_BYTES) {
      throw new Error(
        locale === 'en'
          ? 'DOCX style guide file exceeds the 20 MB limit.'
          : 'DOCX kılavuz dosyası 20 MB sınırını aşıyor.'
      );
    }
    const ab = await file.arrayBuffer();
    const extracted = await extractTextFromDocxBuffer(ab, locale);
    if (!extracted.trim()) {
      throw new Error(
        locale === 'en'
          ? 'No readable text or tables were found in the DOCX style guide file.'
          : 'DOCX kılavuz dosyasında okunabilir metin veya tablo bulunamadı.'
      );
    }
    const { text, truncated } = normalizeTextContent(extracted, locale);
    return {
      kind: 'text',
      text,
      sourceLabel: file.name,
      byteLength: file.size || utf8ByteLength(text),
      truncated,
    };
  }

  // .html / .htm
  if (ext === '.html' || ext === '.htm' || mime === 'text/html') {
    if (file.size === 0) {
      throw new Error(
        locale === 'en'
          ? 'The selected HTML style guide file is empty.'
          : 'Seçilen HTML kılavuz dosyası boş.'
      );
    }
    if (file.size > MAX_TEXT_FILE_BYTES) {
      throw new Error(
        locale === 'en'
          ? 'HTML style guide file exceeds the 5 MB limit.'
          : 'HTML kılavuz dosyası 5 MB sınırını aşıyor.'
      );
    }
    const rawHtml = new TextDecoder('utf-8').decode(await file.arrayBuffer());
    const structured = extractStructuredTextFromHtml(rawHtml);
    if (!structured.trim()) {
      throw new Error(
        locale === 'en'
          ? 'No readable text was found in the HTML style guide file.'
          : 'HTML kılavuz dosyasında okunabilir metin bulunamadı.'
      );
    }
    const { text, truncated } = normalizeTextContent(structured, locale);
    return {
      kind: 'text',
      text,
      sourceLabel: file.name,
      byteLength: file.size || utf8ByteLength(text),
      truncated,
    };
  }

  // .txt / .md / .markdown
  if (
    ext === '.txt' ||
    ext === '.md' ||
    ext === '.markdown' ||
    mime === 'text/plain' ||
    mime === 'text/markdown'
  ) {
    if (file.size > MAX_TEXT_FILE_BYTES) {
      throw new Error(
        locale === 'en'
          ? 'Text style guide file exceeds the 5 MB limit.'
          : 'Metin kılavuz dosyası 5 MB sınırını aşıyor.'
      );
    }
    const rawText = new TextDecoder('utf-8').decode(await file.arrayBuffer());
    if (!rawText.trim()) {
      throw new Error(
        locale === 'en'
          ? 'The selected text style guide file is empty.'
          : 'Seçilen metin kılavuz dosyası boş.'
      );
    }
    const { text, truncated } = normalizeTextContent(rawText, locale);
    return {
      kind: 'text',
      text,
      sourceLabel: file.name,
      byteLength: file.size || utf8ByteLength(text),
      truncated,
    };
  }

  // .pdf
  if (ext === '.pdf' || mime === 'application/pdf') {
    if (file.size === 0) {
      throw new Error(
        locale === 'en' ? 'The selected PDF file is empty.' : 'Seçilen PDF dosyası boş.'
      );
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(
        locale === 'en'
          ? 'PDF style guide file exceeds the 20 MB limit.'
          : 'PDF kılavuz dosyası 20 MB sınırını aşıyor.'
      );
    }
    const ab = await file.arrayBuffer();
    return {
      kind: 'binary',
      mimeType: 'application/pdf',
      base64Data: arrayBufferToBase64(ab),
      filename: file.name,
      sourceLabel: file.name,
      byteLength: file.size || ab.byteLength,
    };
  }

  // Images (.png, .jpg, .jpeg, .webp)
  const imageMimeByExt: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
  };
  const resolvedImageMime =
    imageMimeByExt[ext] ||
    (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp' ? mime : '');

  if (resolvedImageMime) {
    if (file.size === 0) {
      throw new Error(
        locale === 'en' ? 'The selected image file is empty.' : 'Seçilen görsel dosyası boş.'
      );
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(
        locale === 'en'
          ? 'Image style guide file exceeds the 10 MB limit.'
          : 'Görsel kılavuz dosyası 10 MB sınırını aşıyor.'
      );
    }
    const ab = await file.arrayBuffer();
    return {
      kind: 'binary',
      mimeType: resolvedImageMime,
      base64Data: arrayBufferToBase64(ab),
      filename: file.name,
      sourceLabel: file.name,
      byteLength: file.size || ab.byteLength,
    };
  }

  throw new Error(
    locale === 'en'
      ? `Unsupported file format (${ext || 'unknown'}). Supported formats: .pdf, .docx, .txt, .md, .html, .png, .jpg, .webp.`
      : `Desteklenmeyen dosya biçimi (${ext || 'bilinmiyor'}). Desteklenen biçimler: .pdf, .docx, .txt, .md, .html, .png, .jpg, .webp.`
  );
}
