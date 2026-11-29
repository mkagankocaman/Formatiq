/**
 * Section Tokenizer
 * Unicode-aware Turkish and international word counter for document content.
 */

export function countWords(str: string): number {
  if (!str || !str.trim()) return 0;
  // Extract actual unicode alphanumeric tokens
  const tokens = str.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return tokens ? tokens.length : 0;
}

export interface ExtractedSections {
  totalWordCount: number;
}

export function extractDocumentSections(
  _structuredParagraphs: Array<{ text: string; style: string }>,
  fullText: string
): ExtractedSections {
  return {
    totalWordCount: countWords(fullText)
  };
}
