import { zipSync, strToU8 } from 'fflate';

export interface DocxFixtureOptions {
  documentXml: string;
  stylesXml?: string;
  themeXml?: string;
  footnotesXml?: string;
  footer1Xml?: string;
  header1Xml?: string;
  extraFiles?: Record<string, string>;
}

/**
 * Generates an in-memory OpenXML (.docx) archive as a Uint8Array using fflate.
 * Enables zero-I/O, deterministic unit testing of parser and autofixer engines.
 */
export function createInMemoryDocx(
  filesOrOptions: Record<string, string> | DocxFixtureOptions
): Uint8Array {
  let rawFiles: Record<string, string>;
  if ('documentXml' in filesOrOptions && typeof filesOrOptions.documentXml === 'string') {
    const opts = filesOrOptions as DocxFixtureOptions;
    rawFiles = {
      'word/document.xml': opts.documentXml,
      ...(opts.stylesXml ? { 'word/styles.xml': opts.stylesXml } : {}),
      ...(opts.themeXml ? { 'word/theme/theme1.xml': opts.themeXml } : {}),
      ...(opts.footnotesXml ? { 'word/footnotes.xml': opts.footnotesXml } : {}),
      ...(opts.footer1Xml ? { 'word/footer1.xml': opts.footer1Xml } : {}),
      ...(opts.header1Xml ? { 'word/header1.xml': opts.header1Xml } : {}),
      ...(opts.extraFiles ? opts.extraFiles : {}),
    };
  } else {
    rawFiles = filesOrOptions as Record<string, string>;
  }

  const zipData: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
    ),
    '_rels/.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    ),
    'word/_rels/document.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
</Relationships>`
    ),
    ...Object.fromEntries(Object.entries(rawFiles).map(([k, v]) => [k, strToU8(v)])),
  };

  return zipSync(zipData);
}
