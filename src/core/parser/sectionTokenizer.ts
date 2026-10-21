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

/**
 * Checks whether a keyword candidate is merely a template placeholder
 * such as "(en az 5 adet anahtar kelime)", "... (at least 5 keywords)", or "[...]".
 */
function isPlaceholderKeyword(token: string): boolean {
  const cleaned = token.replace(/^[\s.…\-–—]+|[\s.…\-–—]+$/g, '').trim();
  if (!cleaned) return true;
  if (/^\(.*\)$/.test(cleaned) || /^\[.*\]$/.test(cleaned) || /^\{.*\}$/.test(cleaned)) {
    return true;
  }
  if (/en\s+az\s+\d+|at\s+least\s+\d+|anahtar\s+kelime\s+yaz|kelime\s+ekle/i.test(cleaned)) {
    return true;
  }
  return false;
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

    const upperText = text.toLocaleUpperCase('tr-TR');

    // Check Turkish Abstract boundaries
    if (
      upperText === 'ÖZET' ||
      upperText === 'TÜRKÇE ÖZET' ||
      upperText === 'ÖZ' ||
      (p.style.toLowerCase().includes('heading') && (upperText.includes('ÖZET') || upperText === 'ÖZ'))
    ) {
      inTurkishAbstract = true;
      inEnglishAbstract = false;
      continue;
    }

    // Check English Abstract boundaries
    if (
      upperText === 'ABSTRACT' ||
      upperText === 'ENGLISH ABSTRACT' ||
      (p.style.toLowerCase().includes('heading') && upperText.includes('ABSTRACT'))
    ) {
      inEnglishAbstract = true;
      inTurkishAbstract = false;
      continue;
    }

    // Section terminating headings
    if (
      /^(İÇİNDEKİLER|TABLE OF CONTENTS|KISALTMALAR|TABLOLAR LİSTESİ|ŞEKİLLER LİSTESİ|ÖNSÖZ|TEŞEKKÜR|BÖLÜM\s*\d+|\d+\.\s*GİRİŞ|GİRİŞ|CHAPTER\s*\d+|\d+\.\s*INTRODUCTION)/u.test(
        upperText
      )
    ) {
      inTurkishAbstract = false;
      inEnglishAbstract = false;
    }

    // Keywords detection
    const kwMatch = text.match(
      /^(?:Anahtar\s*Kelimeler|Anahtar\s*Sözcükler|Keywords|Key\s*Words)\s*[:：]\s*(.*)$/i
    );
    if (kwMatch) {
      const rawKw = kwMatch[1].trim();
      if (rawKw) {
        const splitKw = rawKw
          .split(/[,;•\n\r]/)
          .map((k) => k.trim().replace(/\.$/, '').trim())
          .filter((k) => k.length > 0 && !isPlaceholderKeyword(k));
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
      /(?:^|\n)\s*(?:ÖZET|TÜRKÇE ÖZET|ÖZ)\s*(?:\n|\r)+([\s\S]*?)(?=(?:\n|\r)\s*(?:ABSTRACT|İÇİNDEKİLER|ÖNSÖZ|BÖLÜM|\d+\.\s*GİRİŞ|GİRİŞ|Anahtar\s*Kelimeler)|$)/iu
    );
    if (abstractMatch && abstractMatch[1]) {
      abstractWords = countWords(abstractMatch[1]);
    }
  }

  if (foreignAbstractWords === 0) {
    const foreignAbstractMatch = fullText.match(
      /(?:^|\n)\s*(?:ABSTRACT|ENGLISH ABSTRACT)\s*(?:\n|\r)+([\s\S]*?)(?=(?:\n|\r)\s*(?:İÇİNDEKİLER|TABLE OF CONTENTS|ÖNSÖZ|BÖLÜM|\d+\.\s*GİRİŞ|CHAPTER|Keywords|Key\s*Words)|$)/iu
    );
    if (foreignAbstractMatch && foreignAbstractMatch[1]) {
      foreignAbstractWords = countWords(foreignAbstractMatch[1]);
    }
  }

  // Fallback Keywords if not found line-by-line
  let keywordsCount = detectedKeywordsList.length;
  if (keywordsCount === 0) {
    const keywordsMatch = fullText.match(
      /(?:Anahtar\s*Kelimeler|Anahtar\s*Sözcükler|Keywords|Key\s*Words)\s*[:：]\s*(.*?)(\n|\r|$)/iu
    );
    if (keywordsMatch && keywordsMatch[1]) {
      keywordsCount = keywordsMatch[1]
        .split(/[,;•]/)
        .map((k) => k.trim().replace(/\.$/, '').trim())
        .filter((k) => k.length > 0 && !isPlaceholderKeyword(k)).length;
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
