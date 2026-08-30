/**
 * Section Tokenizer:
 * Extracts sections (Turkish Abstract, English Abstract, Keywords, Total Words)
 * with robust unicode Turkish character support.
 */

export function countWords(str: string): number {
  if (!str || !str.trim()) return 0;
  // Extract actual unicode alphanumeric tokens
  const tokens = str.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return tokens ? tokens.length : 0;
}

export interface ExtractedSections {
  abstractWordCount?: number;
  foreignAbstractWordCount?: number;
  keywordsCount?: number;
  totalWordCount: number;
}

export function extractDocumentSections(
  structuredParagraphs: Array<{ text: string; style: string }>,
  fullText: string
): ExtractedSections {
  let inTurkishAbstract = false;
  let inEnglishAbstract = false;
  const turkishAbstractParagraphs: string[] = [];
  const englishAbstractParagraphs: string[] = [];
  let detectedKeywordsList: string[] = [];

  for (let i = 0; i < structuredParagraphs.length; i++) {
    const p = structuredParagraphs[i];
    const text = p.text.trim();
    if (!text) continue;

    // Check Turkish Abstract boundaries
    if (
      /^(ÖZET|TÜRKÇE ÖZET)$/i.test(text) ||
      (p.style.toLowerCase().includes('heading') && /özet/i.test(text))
    ) {
      inTurkishAbstract = true;
      inEnglishAbstract = false;
      continue;
    }

    // Check English Abstract boundaries
    if (
      /^(ABSTRACT|ENGLISH ABSTRACT)$/i.test(text) ||
      (p.style.toLowerCase().includes('heading') && /abstract/i.test(text))
    ) {
      inEnglishAbstract = true;
      inTurkishAbstract = false;
      continue;
    }

    // Section terminating headings
    if (
      /^(İÇİNDEKİLER|TABLE OF CONTENTS|KISALTMALAR|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|BÖLÜM\s*1|1\.\s*GİRİŞ|GİRİŞ|CHAPTER\s*1|1\.\s*INTRODUCTION)/i.test(
        text
      )
    ) {
      inTurkishAbstract = false;
      inEnglishAbstract = false;
    }

    // Keywords detection
    const kwMatch = text.match(
      /^(?:Anahtar\s*Kelimeler|Keywords|Key\s*Words)\s*[:：]\s*(.*)$/i
    );
    if (kwMatch) {
      const rawKw = kwMatch[1].trim();
      if (rawKw) {
        const splitKw = rawKw
          .split(/[,;•\n\r]/)
          .map((k) => k.trim())
          .filter((k) => k.length > 0 && !/^anahtar kelimeler/i.test(k));
        if (splitKw.length > 0 && detectedKeywordsList.length === 0) {
          detectedKeywordsList = splitKw;
        }
      }
      // Keywords line ends the abstract content body
      if (inTurkishAbstract) inTurkishAbstract = false;
      if (inEnglishAbstract) inEnglishAbstract = false;
      continue;
    }

    if (inTurkishAbstract) {
      turkishAbstractParagraphs.push(text);
    } else if (inEnglishAbstract) {
      englishAbstractParagraphs.push(text);
    }
  }

  // Calculate Abstract Word Counts
  const turkishAbstractText = turkishAbstractParagraphs.join(' ');
  const englishAbstractText = englishAbstractParagraphs.join(' ');

  let abstractWords = countWords(turkishAbstractText);
  let foreignAbstractWords = countWords(englishAbstractText);

  // Fallback regex if heading extraction yielded 0 words
  if (abstractWords === 0) {
    const abstractMatch = fullText.match(
      /ÖZET\b([\s\S]*?)(ABSTRACT|İÇİNDEKİLER|BÖLÜM\s*1|GİRİŞ|Anahtar\s*Kelimeler)/i
    );
    if (abstractMatch && abstractMatch[1]) {
      abstractWords = countWords(abstractMatch[1]);
    }
  }

  if (foreignAbstractWords === 0) {
    const foreignAbstractMatch = fullText.match(
      /ABSTRACT\b([\s\S]*?)(İÇİNDEKİLER|TABLE OF CONTENTS|BÖLÜM\s*1|CHAPTER\s*1|GİRİŞ|Keywords)/i
    );
    if (foreignAbstractMatch && foreignAbstractMatch[1]) {
      foreignAbstractWords = countWords(foreignAbstractMatch[1]);
    }
  }

  // Fallback Keywords if not found line-by-line
  let keywordsCount = detectedKeywordsList.length;
  if (keywordsCount === 0) {
    const keywordsMatch = fullText.match(
      /(?:Anahtar\s*Kelimeler|Keywords)\s*[:：]\s*(.*?)(\n|\r|$)/i
    );
    if (keywordsMatch && keywordsMatch[1]) {
      keywordsCount = keywordsMatch[1]
        .split(/[,;•]/)
        .map((k) => k.trim())
        .filter((k) => k.length > 0).length;
    }
  }

  const totalWordCount = countWords(fullText);

  return {
    abstractWordCount: abstractWords > 0 ? abstractWords : undefined,
    foreignAbstractWordCount: foreignAbstractWords > 0 ? foreignAbstractWords : undefined,
    keywordsCount: keywordsCount > 0 ? keywordsCount : undefined,
    totalWordCount,
  };
}
