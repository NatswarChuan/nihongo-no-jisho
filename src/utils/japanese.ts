import type {
  AntonymItem,
  DictionaryEntry,
  ExampleSentence,
  HistoryItem,
  NuanceAnalysis,
  ParsedKanjiSvg,
  RegisterComparisonItem,
  StrokeNumberData,
  StrokePathData,
  SynonymItem,
  WritingPracticeItem,
} from '../types/dictionary';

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
        ...(typeof item.isFavorite === 'boolean' ? { isFavorite: item.isFavorite } : {}),
        ...(typeof item.tag === 'string' && item.tag.trim() ? { tag: item.tag.trim() } : {}),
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

/**
 * Defensively normalizes raw model JSON into a complete, UI-safe DictionaryEntry.
 */
export function normalizeStudyEntry(raw: Partial<DictionaryEntry>, fallbackQuery: string): DictionaryEntry {
  const cleanedType =
    raw.loai_dau_vao === 'word' || raw.loai_dau_vao === 'sentence' || raw.loai_dau_vao === 'vn_to_jp'
      ? raw.loai_dau_vao
      : undefined;

  const conjugations = Array.isArray(raw.chia_the)
    ? raw.chia_the
        .filter((item) => item && typeof item.ten_the === 'string' && typeof item.dang_chia === 'string')
        .map((item) => ({
          ten_the: item.ten_the.trim(),
          dang_chia: item.dang_chia.trim(),
          cach_doc: typeof item.cach_doc === 'string' ? item.cach_doc.trim() : '',
          y_nghia: typeof item.y_nghia === 'string' ? item.y_nghia.trim() : undefined,
        }))
        .filter((item) => item.ten_the.length > 0 && item.dang_chia.length > 0)
    : [];

  const tokens = Array.isArray(raw.tach_tu_vung)
    ? raw.tach_tu_vung
        .filter((item) => item && typeof item.tu_vung === 'string')
        .map((item) => ({
          tu_vung: item.tu_vung.trim(),
          dang_tu_dien: typeof item.dang_tu_dien === 'string' ? item.dang_tu_dien.trim() : undefined,
          cach_doc: typeof item.cach_doc === 'string' ? item.cach_doc.trim() : '',
          tu_loai: typeof item.tu_loai === 'string' ? item.tu_loai.trim() : '',
          y_nghia: typeof item.y_nghia === 'string' ? item.y_nghia.trim() : '',
          vai_tro: typeof item.vai_tro === 'string' ? item.vai_tro.trim() : undefined,
        }))
        .filter((item) => item.tu_vung.length > 0)
    : [];

  const grammarPoints = Array.isArray(raw.ngu_phap)
    ? raw.ngu_phap
        .filter((item) => item && typeof item.cau_truc === 'string')
        .map((item) => ({
          cau_truc: item.cau_truc.trim(),
          cap_do: typeof item.cap_do === 'string' ? item.cap_do.trim() : undefined,
          y_nghia: typeof item.y_nghia === 'string' ? item.y_nghia.trim() : '',
          giai_thich: typeof item.giai_thich === 'string' ? item.giai_thich.trim() : '',
          vi_du: typeof item.vi_du === 'string' ? item.vi_du.trim() : undefined,
        }))
        .filter((item) => item.cau_truc.length > 0)
    : [];

  const writingItems: WritingPracticeItem[] = [];
  if (Array.isArray(raw.cum_tu_luyen_viet)) {
    const seenWriting = new Set<string>();
    for (const item of raw.cum_tu_luyen_viet) {
      if (!item || typeof item.cum_tu !== 'string') continue;
      const cumTu = item.cum_tu.trim();
      if (!cumTu || seenWriting.has(cumTu)) continue;
      if (extractDrawableChars(cumTu).length === 0) continue;
      seenWriting.add(cumTu);
      writingItems.push({
        cum_tu: cumTu,
        cach_doc: typeof item.cach_doc === 'string' && item.cach_doc.trim() ? item.cach_doc.trim() : undefined,
        y_nghia: typeof item.y_nghia === 'string' && item.y_nghia.trim() ? item.y_nghia.trim() : undefined,
      });
    }
  }

  const registers: RegisterComparisonItem[] = Array.isArray(raw.muc_do_lich_su)
    ? raw.muc_do_lich_su
        .filter(
          (item) =>
            item &&
            typeof item.muc_do === 'string' &&
            typeof item.cau_tieng_nhat === 'string'
        )
        .map((item) => ({
          muc_do: item.muc_do.trim(),
          cau_tieng_nhat: item.cau_tieng_nhat.trim(),
          cach_doc: typeof item.cach_doc === 'string' ? item.cach_doc.trim() : '',
          tinh_huong: typeof item.tinh_huong === 'string' ? item.tinh_huong.trim() : '',
        }))
        .filter((item) => item.muc_do.length > 0 && item.cau_tieng_nhat.length > 0)
    : [];

  let nuance: NuanceAnalysis | undefined;
  if (raw.sac_thai && typeof raw.sac_thai === 'object') {
    const dongNghia: SynonymItem[] = Array.isArray(raw.sac_thai.dong_nghia)
      ? raw.sac_thai.dong_nghia
          .filter((item) => item && typeof item.tu === 'string')
          .map((item) => ({
            tu: item.tu.trim(),
            cach_doc: typeof item.cach_doc === 'string' ? item.cach_doc.trim() : '',
            khac_biet: typeof item.khac_biet === 'string' ? item.khac_biet.trim() : '',
          }))
          .filter((item) => item.tu.length > 0)
      : [];
    const traiNghia: AntonymItem[] = Array.isArray(raw.sac_thai.trai_nghia)
      ? raw.sac_thai.trai_nghia
          .filter((item) => item && typeof item.tu === 'string')
          .map((item) => ({
            tu: item.tu.trim(),
            cach_doc: typeof item.cach_doc === 'string' ? item.cach_doc.trim() : '',
            nghia: typeof item.nghia === 'string' ? item.nghia.trim() : '',
          }))
          .filter((item) => item.tu.length > 0)
      : [];
    const luuYSai =
      typeof raw.sac_thai.luu_y_sai === 'string' && raw.sac_thai.luu_y_sai.trim()
        ? raw.sac_thai.luu_y_sai.trim()
        : undefined;
    if (dongNghia.length > 0 || traiNghia.length > 0 || luuYSai) {
      nuance = {
        ...(dongNghia.length > 0 ? { dong_nghia: dongNghia } : {}),
        ...(traiNghia.length > 0 ? { trai_nghia: traiNghia } : {}),
        ...(luuYSai ? { luu_y_sai: luuYSai } : {}),
      };
    }
  }

  return {
    tu_tieng_nhat: raw.tu_tieng_nhat?.trim() || fallbackQuery.trim(),
    cach_doc: raw.cach_doc?.trim() || '',
    am_han_viet: raw.am_han_viet?.trim() || 'Không có',
    nghia_tieng_viet: raw.nghia_tieng_viet?.trim() || '',
    loai_dau_vao: cleanedType,
    van_ban_goc: raw.van_ban_goc?.trim() || undefined,
    romaji: raw.romaji?.trim() || undefined,
    tu_loai: raw.tu_loai?.trim() || undefined,
    nhom_tu: raw.nhom_tu?.trim() || undefined,
    cap_do_jlpt: raw.cap_do_jlpt?.trim() || undefined,
    ghi_chu_hoc_tap: raw.ghi_chu_hoc_tap?.trim() || undefined,
    chia_the: conjugations.length > 0 ? conjugations : undefined,
    tach_tu_vung: tokens.length > 0 ? tokens : undefined,
    ngu_phap: grammarPoints.length > 0 ? grammarPoints : undefined,
    cum_tu_luyen_viet: writingItems.length > 0 ? writingItems : undefined,
    muc_do_lich_su: registers.length > 0 ? registers : undefined,
    sac_thai: nuance,
    giai_thich: Array.isArray(raw.giai_thich)
      ? raw.giai_thich.map((item) => ({
          giai_thich_tieng_nhat: item.giai_thich_tieng_nhat ?? '',
          phien_am_hiragana: item.phien_am_hiragana ?? '',
          giai_thich_tieng_viet: item.giai_thich_tieng_viet ?? '',
          danh_sach_tat_ca_tu_vung: Array.isArray(item.danh_sach_tat_ca_tu_vung)
            ? item.danh_sach_tat_ca_tu_vung
            : [],
        }))
      : [],
    vi_du: normalizeExamples(raw.vi_du),
    ...(Array.isArray(raw.bo_loc_ap_dung) ? { bo_loc_ap_dung: raw.bo_loc_ap_dung } : {}),
  };
}

/**
 * Checks whether a cached DictionaryEntry already covers every filter key
 * currently enabled by the user (so toggling a new filter on triggers a fresh AI call).
 */
export function entrySatisfiesFilters(
  entry: DictionaryEntry,
  filters: Record<string, boolean>
): boolean {
  const applied = Array.isArray(entry.bo_loc_ap_dung) ? new Set(entry.bo_loc_ap_dung) : null;

  const hasSection = (key: string): boolean => {
    if (applied) {
      return applied.has(key as never);
    }
    // Legacy/seed entries without bo_loc_ap_dung metadata
    switch (key) {
      case 'chia_the':
        return Boolean(entry.chia_the && entry.chia_the.length > 0);
      case 'tach_tu_vung':
        return Boolean(entry.tach_tu_vung && entry.tach_tu_vung.length > 0);
      case 'ngu_phap':
        return Boolean(entry.ngu_phap && entry.ngu_phap.length > 0);
      case 'giai_thich_n5':
        return Boolean(entry.giai_thich && entry.giai_thich.length > 0);
      case 'vi_du':
        return normalizeExamples(entry.vi_du).length > 0;
      case 'luyen_viet':
        return Boolean(entry.cum_tu_luyen_viet && entry.cum_tu_luyen_viet.length > 0);
      case 'muc_do_lich_su':
        return Boolean(entry.muc_do_lich_su && entry.muc_do_lich_su.length > 0);
      case 'sac_thai':
        return Boolean(entry.sac_thai);
      default:
        return true;
    }
  };

  for (const [key, enabled] of Object.entries(filters)) {
    if (enabled && !hasSection(key)) {
      return false;
    }
  }
  return true;
}

const STANDALONE_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'や', 'か', 'ね', 'よ', 'わ', 'ぞ', 'さ',
  'から', 'まで', 'より', 'けど', 'けれど', 'ので', 'のに', 'です', 'ます', 'でした', 'ました',
]);

/**
 * Derives focused, bite-sized Kanji/Japanese writing practice phrases for a DictionaryEntry.
 * Uses AI-selected `cum_tu_luyen_viet` first; falls back cleanly to meaningful tokens or
 * Kanji compounds for older history records so long sentences are never dumped whole.
 */
export function deriveWritingPracticeItems(entry: DictionaryEntry | null): WritingPracticeItem[] {
  if (!entry) return [];

  // 1. Prefer AI-curated writing chunks when present and focused
  if (entry.cum_tu_luyen_viet && entry.cum_tu_luyen_viet.length > 0) {
    const valid = entry.cum_tu_luyen_viet.filter((item) => {
      const len = extractDrawableChars(item.cum_tu).length;
      return len >= 1 && len <= 6;
    });
    if (valid.length > 0) {
      return valid;
    }
  }

  const fullText = (entry.tu_tieng_nhat ?? '').trim();
  const fullDrawableCount = extractDrawableChars(fullText).length;
  if (fullDrawableCount === 0) return [];

  // 2. For short single words (<= 5 Japanese characters), practice the word directly
  if (fullDrawableCount <= 5 && entry.loai_dau_vao !== 'sentence') {
    return [
      {
        cum_tu: fullText,
        cach_doc: entry.cach_doc || undefined,
        y_nghia: entry.nghia_tieng_viet || undefined,
      },
    ];
  }

  // 3. Fallback from sentence tokenization (`tach_tu_vung`): pick meaningful Kanji/vocab words, skip particles
  if (entry.tach_tu_vung && entry.tach_tu_vung.length > 0) {
    const seen = new Set<string>();
    const kanjiItems: WritingPracticeItem[] = [];
    const otherItems: WritingPracticeItem[] = [];

    for (const token of entry.tach_tu_vung) {
      const word = (token.dang_tu_dien || token.tu_vung || '').trim();
      if (!word || seen.has(word)) continue;
      if (STANDALONE_PARTICLES.has(word)) continue;
      if (token.tu_loai && /trợ từ/i.test(token.tu_loai)) continue;

      const drawableLen = extractDrawableChars(word).length;
      if (drawableLen === 0 || drawableLen > 6) continue;

      seen.add(word);
      const practiceItem: WritingPracticeItem = {
        cum_tu: word,
        cach_doc: token.cach_doc || undefined,
        y_nghia: token.y_nghia || undefined,
      };
      if (extractKanjiChars(word).length > 0) {
        kanjiItems.push(practiceItem);
      } else if (drawableLen >= 2) {
        otherItems.push(practiceItem);
      }
    }

    if (kanjiItems.length > 0) {
      return kanjiItems.slice(0, 8);
    }
    if (otherItems.length > 0) {
      return otherItems.slice(0, 8);
    }
  }

  // 4. Fallback for long raw Japanese sentences without tokenization: extract focused Kanji compounds / Katakana keywords
  const seenChunks = new Set<string>();
  const kanjiCompounds = fullText.match(/[\u3400-\u4dbf\u4e00-\u9faf]+/g) ?? [];
  const extractedKanji: WritingPracticeItem[] = [];
  for (const chunk of kanjiCompounds) {
    if (!seenChunks.has(chunk)) {
      seenChunks.add(chunk);
      extractedKanji.push({ cum_tu: chunk });
    }
  }
  if (extractedKanji.length > 0) {
    return extractedKanji.slice(0, 8);
  }

  // If sentence is pure Kana (no Kanji), split on Japanese punctuation into compact phrases
  const clauses = fullText
    .split(/[。！？、,.\s]+/)
    .map((part) => part.trim())
    .filter((part) => extractDrawableChars(part).length > 0);

  if (clauses.length > 0) {
    return clauses.slice(0, 6).map((clause) => ({
      cum_tu: extractDrawableChars(clause).slice(0, 5).join(''),
    }));
  }

  return [{ cum_tu: extractDrawableChars(fullText).slice(0, 5).join('') }];
}
