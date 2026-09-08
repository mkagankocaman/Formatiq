/**
 * Resilient JSON parser that repairs common format quirks (such as missing commas
 * between key-value pairs or stray markdown/cite tags at the end of files) without
 * modifying the original source data files.
 */
export function parseResilientJson<T>(rawString: string | T): T {
  if (typeof rawString !== 'string') return rawString as T;
  let cleaned = rawString.trim();

  // 1. Remove markdown code fence markers and stray citation tags (e.g. ```[cite: 1])
  // Extract substring between first '{' and last '}'
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }

  // 2. Try standard JSON.parse first
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // If it fails, apply automatic syntax repairs
  }

  // 3. Fix missing commas between closing brace/bracket/primitive and next property key
  // Case A: } or ] followed directly by "key":
  cleaned = cleaned.replace(/([}\]])(\s*\n*\s*"[a-zA-Z0-9_]+"\s*:)/g, '$1,$2');

  // Case B: primitive (number, boolean, null, string) followed directly on a new line by "key":
  cleaned = cleaned.replace(/("(?:[^"\\]|\\.)*"|\btrue\b|\bfalse\b|\bnull\b|-?\d+(?:\.\d+)?)(\s*\n+\s*"[a-zA-Z0-9_]+"\s*:)/g, '$1,$2');

  // 4. Remove trailing commas before closing braces/brackets
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    console.error('Failed to parse repaired JSON:', err, cleaned.slice(-300));
    throw err;
  }
}
