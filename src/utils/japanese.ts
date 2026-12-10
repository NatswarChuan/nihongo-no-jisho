import type { DictionaryEntry, ExampleSentence, HistoryItem, ParsedKanjiSvg, StrokeNumberData, StrokePathData } from '../types/dictionary';

const JAPANESE_CHAR_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/;
const KANJI_CHAR_GLOBAL_REGEX = /[\u3400-\u4dbf\u4e00-\u9faf]/g;
const DRAWABLE_CHAR_GLOBAL_REGEX = /[\u3041-\u3096\u30a1-\u30fa\u3400-\u4dbf\u4e00-\u9faf]/g;

/**
 * Checks whether a string contains Japanese script (Hiragana, Katakana, or Kanji).
 */
export function isJapaneseText(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return JAPANESE_CHAR_REGEX.test(trimmed);
}

/**
 * Extracts unique Kanji characters from a Japanese string while preserving order.
 */
export function extractKanjiChars(text: string): string[] {
  const matches = text.match(KANJI_CHAR_GLOBAL_REGEX) ?? [];
  return Array.from(new Set(matches));
}

/**
 * Extracts characters supported by KanjiVG (Kanji, Hiragana, Katakana) preserving order.
 */
export function extractDrawableChars(text: string): string[] {
  const matches = text.match(DRAWABLE_CHAR_GLOBAL_REGEX) ?? [];
  return matches;
}

/**
 * Converts a single Unicode character to its 5-character lowercase hex KanjiVG code.
 */
export function charToKanjiVgCode(char: string): string {
  const codePoint = char.codePointAt(0);
  if (codePoint === undefined) return '';
  return codePoint.toString(16).toLowerCase().padStart(5, '0');
}

/**
 * Parses a KanjiVG SVG string into stroke paths and stroke-number coordinates.
 * Pure string/regex parser so it works identically in Node tests and browsers.
 */
export function parseKanjiVgSvg(svgText: string): ParsedKanjiSvg {
  const viewBoxMatch = svgText.match(/viewBox="([^"]+)"/i);
  const viewBox = viewBoxMatch?.[1] ?? '0 0 109 109';

  const strokes: StrokePathData[] = [];
  const pathRegex = /<path\b([^>]*)\/?>/gi;
  let pathMatch: RegExpExecArray | null;
  let idx = 0;

  while ((pathMatch = pathRegex.exec(svgText)) !== null) {
    const attrs = pathMatch[1];
    const dMatch = attrs.match(/\bd="([^"]+)"/);
    if (!dMatch) continue;
    const idMatch = attrs.match(/\bid="([^"]+)"/);
    idx += 1;
    strokes.push({
      id: idMatch?.[1] ?? `stroke-${idx}`,
      d: dMatch[1],
    });
  }

  const numbers: StrokeNumberData[] = [];
  const textRegex = /<text\b([^>]*)>([^<]+)<\/text>/gi;
  let textMatch: RegExpExecArray | null;

  while ((textMatch = textRegex.exec(svgText)) !== null) {
    const attrs = textMatch[1];
    const label = textMatch[2].trim();
    const matrixMatch = attrs.match(/matrix\(\s*[\d.-]+\s+[\d.-]+\s+[\d.-]+\s+[\d.-]+\s+([\d.-]+)\s+([\d.-]+)\s*\)/);
    const translateMatch = attrs.match(/translate\(\s*([\d.-]+)[,\s]+([\d.-]+)\s*\)/);
    let x = 0;
    let y = 0;
    if (matrixMatch) {
      x = Number.parseFloat(matrixMatch[1]);
      y = Number.parseFloat(matrixMatch[2]);
    } else if (translateMatch) {
      x = Number.parseFloat(translateMatch[1]);
      y = Number.parseFloat(translateMatch[2]);
    } else {
      const xMatch = attrs.match(/\bx="([\d.-]+)"/);
      const yMatch = attrs.match(/\by="([\d.-]+)"/);
      x = xMatch ? Number.parseFloat(xMatch[1]) : 0;
      y = yMatch ? Number.parseFloat(yMatch[1]) : 0;
    }
    if (label && Number.isFinite(x) && Number.isFinite(y)) {
      numbers.push({ label, x, y });
    }
  }

  return { viewBox, strokes, numbers };
}

/**
 * Normalizes example sentences across v1 single-object format and v2 array format.
 */
export function normalizeExamples(viDu?: DictionaryEntry['vi_du']): ExampleSentence[] {
  if (!viDu) return [];
  if (Array.isArray(viDu)) {
    return viDu.filter((item) => item && (item.vi_du_tieng_nhat || item.vi_du_tieng_viet));
  }
  if (viDu.vi_du_tieng_nhat || viDu.vi_du_tieng_viet) {
    return [viDu];
  }
  return [];
}

/**
 * Validates and merges imported history JSON with existing history without duplicates.
 * Fixes the v1 bug where `tuVungTimKiem` string was mistakenly spread instead of history array.
 */
export function mergeHistoryEntries(existing: HistoryItem[], importedRaw: unknown): HistoryItem[] {
  if (!Array.isArray(importedRaw)) {
    throw new Error('Tệp JSON không đúng định dạng danh sách từ vựng.');
  }

  const seen = new Set<string>();
  const merged: HistoryItem[] = [];

  const isValidHistoryItem = (item: unknown): item is HistoryItem => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Partial<HistoryItem>;
    return (
      typeof candidate.tu === 'string' &&
      candidate.tu.trim().length > 0 &&
      typeof candidate.data === 'object' &&
      candidate.data !== null &&
      typeof candidate.data.tu_tieng_nhat === 'string'
    );
  };

  for (const item of importedRaw) {
    if (isValidHistoryItem(item) && !seen.has(item.tu)) {
      seen.add(item.tu);
      merged.push({
        tu: item.tu.trim(),
        data: item.data,
        savedAt: typeof item.savedAt === 'number' ? item.savedAt : Date.now(),
      });
    }
  }

  for (const item of existing) {
    if (isValidHistoryItem(item) && !seen.has(item.tu)) {
      seen.add(item.tu);
      merged.push(item);
    }
  }

  return merged;
}

/**
 * Selects the next flashcard index deterministically or randomly without repeating currentIndex when total > 1.
 */
export function pickNextCardIndex(total: number, currentIndex: number, randomFn: () => number = Math.random): number {
  if (total <= 1) return 0;
  let candidate = Math.floor(randomFn() * total);
  if (candidate >= total) candidate = total - 1;
  if (candidate < 0) candidate = 0;
  if (candidate === currentIndex) {
    candidate = (currentIndex + 1) % total;
  }
  return candidate;
}

/**
 * Splits Kanji detail text formatted with "##" delimiters into clean non-empty paragraphs.
 */
export function splitKanjiDetailLines(detail: string): string[] {
  return detail
    .split('##')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * Extracts and parses the first valid JSON object or array from plain-text or markdown-fenced
 * model output (required for Gemma models which do not support responseMimeType: application/json).
 */
export function extractJsonFromModelText<T = unknown>(rawText: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Không nhận được dữ liệu JSON từ mô hình Gemma.');
  }

  // 1. Direct JSON parse
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Continue to fenced / substring extraction
  }

  // 2. Strip ```json ... ``` or ``` ... ``` markdown fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim()) as T;
    } catch {
      // Continue to balanced bracket extraction
    }
  }

  // 3. Extract the first balanced JSON object or array outside string literals
  const startObj = trimmed.indexOf('{');
  const startArr = trimmed.indexOf('[');
  let start = -1;
  let openChar = '{';
  let closeChar = '}';

  if (startObj !== -1 && (startArr === -1 || startObj < startArr)) {
    start = startObj;
    openChar = '{';
    closeChar = '}';
  } else if (startArr !== -1) {
    start = startArr;
    openChar = '[';
    closeChar = ']';
  }

  if (start !== -1) {
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;

      if (ch === openChar) depth += 1;
      else if (ch === closeChar) {
        depth -= 1;
        if (depth === 0) {
          const slice = trimmed.slice(start, i + 1);
          return JSON.parse(slice) as T;
        }
      }
    }
  }

  throw new Error('Phản hồi từ Gemma không đúng định dạng JSON hợp lệ.');
}
