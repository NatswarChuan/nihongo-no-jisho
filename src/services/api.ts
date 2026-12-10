import { GoogleGenAI } from '@google/genai';
import type { DictionaryDomain, DictionaryEntry, KanjiDetail, TranslationResult } from '../types/dictionary';
import { extractJsonFromModelText, normalizeExamples } from '../utils/japanese';
import { FIXED_GEMMA_MODEL, getStoredApiKey } from './apiKeyStorage';
import { getCachedSvgFromDb, setCachedSvgInDb } from './indexedDb';

export class MissingApiKeyError extends Error {
  constructor() {
    super('Bạn chưa nhập API key. Vui lòng thêm Google AI API key cá nhân để sử dụng mô hình Gemma.');
    this.name = 'MissingApiKeyError';
  }
}

const GEMMA_FAILOVER_POOL = ['gemma-4-26b-a4b-it', 'gemma-4-31b-it'] as const;
let resolvedGemmaModel: string = FIXED_GEMMA_MODEL;

async function createClient(): Promise<{ ai: GoogleGenAI; model: string }> {
  const apiKey = await getStoredApiKey();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
  return { ai, model: resolvedGemmaModel };
}

function isNotFoundError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('is not found');
}

function isNonRetryableError(error: unknown): boolean {
  if (error instanceof MissingApiKeyError) return true;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('402') ||
    msg.includes('403')
  );
}

function isOverloadError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    msg.includes('500')
  );
}

async function resolveAvailableGemmaModels(ai: GoogleGenAI): Promise<string[]> {
  try {
    const pager = await ai.models.list();
    const candidates: string[] = [];
    for await (const m of pager) {
      const name = (m.name ?? '').replace(/^models\//, '');
      const actions = m.supportedActions ?? [];
      const supportsGenerate =
        actions.length === 0 || actions.includes('generateContent');
      if (name.toLowerCase().includes('gemma') && supportsGenerate) {
        candidates.push(name);
      }
    }
    if (candidates.length === 0) return [];

    const preferredOrder = ['gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'gemma-3-27b-it', 'gemma-3-12b-it'];
    const ordered: string[] = [];
    for (const preferred of preferredOrder) {
      if (candidates.includes(preferred)) ordered.push(preferred);
    }
    for (const candidate of candidates) {
      if (!ordered.includes(candidate)) ordered.push(candidate);
    }
    return ordered;
  } catch {
    return [];
  }
}

async function generateWithGemma(
  ai: GoogleGenAI,
  initialModel: string,
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents']
) {
  const modelQueue: string[] = [
    initialModel,
    ...GEMMA_FAILOVER_POOL.filter((m) => m !== initialModel),
  ];

  let discoveredExtra = false;
  let lastError: unknown;
  const retryDelaysMs = [0, 1200, 2400];

  for (let round = 0; round < retryDelaysMs.length; round += 1) {
    if (retryDelaysMs[round] > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[round]));
    }

    for (let i = 0; i < modelQueue.length; i += 1) {
      const targetModel = modelQueue[i];
      try {
        const result = await ai.models.generateContent({
          model: targetModel,
          contents,
        });
        resolvedGemmaModel = targetModel;
        return result;
      } catch (error) {
        lastError = error;
        if (isNonRetryableError(error)) {
          throw formatAiError(error);
        }

        if (isNotFoundError(error)) {
          if (!discoveredExtra) {
            discoveredExtra = true;
            const discovered = await resolveAvailableGemmaModels(ai);
            for (const d of discovered) {
              if (!modelQueue.includes(d)) {
                modelQueue.push(d);
              }
            }
          }
          continue;
        }

        if (isOverloadError(error)) {
          // Immediately fail over to the next Gemma model in the pool
          continue;
        }

        // Other unexpected error: break inner loop to allow next backoff round or fail
        break;
      }
    }
  }

  throw formatAiError(lastError);
}

function formatAiError(error: unknown): Error {
  if (error instanceof MissingApiKeyError) return error;
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (raw.includes('API_KEY_INVALID') || lower.includes('api key not valid')) {
    return new Error('API key không hợp lệ. Vui lòng kiểm tra lại API key trong mục Cài đặt API Key.');
  }
  if (raw.includes('402') || lower.includes('payment required')) {
    return new Error(
      'API key trả về lỗi 402 (Payment Required). Hãy dùng API key thuộc project Free Tier hoặc nạp thêm credit Prepay trong Google AI Studio.'
    );
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return new Error('API key không có quyền truy cập mô hình Gemma này. Hãy kiểm tra lại trong Google AI Studio.');
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return new Error('API key đã chạm giới hạn lượt gọi. Vui lòng đợi vài giây rồi thử lại.');
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || lower.includes('high demand')) {
    return new Error(
      'Máy chủ Gemma của Google đang quá tải tạm thời (503). Ứng dụng đã thử tự chuyển dự phòng nhưng vẫn quá tải — vui lòng bấm Thử lại sau vài giây.'
    );
  }
  return new Error(raw || 'Đã xảy ra lỗi khi gọi mô hình Gemma.');
}

export async function lookupDictionary(
  term: string,
  domain: DictionaryDomain = 'general'
): Promise<DictionaryEntry> {
  const { ai, model } = await createClient();

  const domainNote =
    domain === 'it'
      ? 'Ưu tiên giải thích nghĩa của từ/cụm từ trong ngữ cảnh Công nghệ Thông tin (IT / phần mềm) nếu phù hợp, kèm nghĩa thông dụng nếu có.'
      : 'Giải thích các nghĩa thông dụng nhất trong đời sống, học tập và công việc.';

  const prompt = `Bạn là từ điển Nhật - Việt chính xác. Hãy tra cứu và giải thích từ/cụm từ tiếng Nhật: "${term}".

Yêu cầu bắt buộc:
- Giải thích rõ ràng, ngắn gọn bằng tiếng Nhật trình độ N5 dễ hiểu, KHÔNG lặp lại chính từ cần giải thích trong câu giải thích tiếng Nhật (có thể dùng từ đồng nghĩa).
- Cung cấp phiên âm Hiragana thuần túy (chỉ dùng Hiragana/dấu câu) cho câu giải thích tiếng Nhật.
- Cung cấp bản dịch tiếng Việt tự nhiên, chính xác.
- Liệt kê các từ vựng quan trọng xuất hiện trong câu giải thích tiếng Nhật vào danh_sach_tat_ca_tu_vung.
- Đưa ra 1–2 câu ví dụ ngắn thực tế kèm phiên âm Hiragana và dịch tiếng Việt.
- Cung cấp âm Hán Việt (viết HOA, ví dụ "NHẬT BẢN NGỮ") nếu từ có chữ Kanji, nếu không có Kanji thì ghi "Không có".
- ${domainNote}

CHỈ trả về duy nhất một đối tượng JSON hợp lệ (không giải thích thêm bên ngoài JSON) đúng cấu trúc sau:
{
  "tu_tieng_nhat": "Từ hoặc cụm từ tiếng Nhật chuẩn",
  "cach_doc": "Cách đọc bằng Hiragana/Katakana",
  "am_han_viet": "Âm Hán Việt hoặc Không có",
  "nghia_tieng_viet": "Nghĩa tiếng Việt ngắn gọn, chính xác",
  "giai_thich": [
    {
      "giai_thich_tieng_nhat": "Giải thích bằng tiếng Nhật N5",
      "phien_am_hiragana": "Phiên âm Hiragana cho câu giải thích",
      "giai_thich_tieng_viet": "Dịch nghĩa câu giải thích sang tiếng Việt",
      "danh_sach_tat_ca_tu_vung": [
        {
          "tu_vung": "Từ vựng trong giải thích",
          "cach_doc": "Cách đọc Hiragana",
          "y_nghia": "Nghĩa tiếng Việt"
        }
      ]
    }
  ],
  "vi_du": [
    {
      "vi_du_tieng_nhat": "Câu ví dụ tiếng Nhật",
      "phien_am_hiragana": "Phiên âm Hiragana cho câu ví dụ",
      "vi_du_tieng_viet": "Dịch câu ví dụ sang tiếng Việt"
    }
  ]
}`;

  const response = await generateWithGemma(ai, model, prompt);

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được dữ liệu phản hồi từ Gemma.');
  }

  const parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(rawText);
  return {
    tu_tieng_nhat: parsed.tu_tieng_nhat?.trim() || term,
    cach_doc: parsed.cach_doc?.trim() || '',
    am_han_viet: parsed.am_han_viet?.trim() || 'Không có',
    nghia_tieng_viet: parsed.nghia_tieng_viet?.trim() || '',
    giai_thich: Array.isArray(parsed.giai_thich)
      ? parsed.giai_thich.map((item) => ({
          giai_thich_tieng_nhat: item.giai_thich_tieng_nhat ?? '',
          phien_am_hiragana: item.phien_am_hiragana ?? '',
          giai_thich_tieng_viet: item.giai_thich_tieng_viet ?? '',
          danh_sach_tat_ca_tu_vung: Array.isArray(item.danh_sach_tat_ca_tu_vung)
            ? item.danh_sach_tat_ca_tu_vung
            : [],
        }))
      : [],
    vi_du: normalizeExamples(parsed.vi_du),
  };
}

export async function translatePhrase(
  text: string,
  direction: 'jp-vn' | 'vn-jp'
): Promise<TranslationResult> {
  const { ai, model } = await createClient();

  const instruction =
    direction === 'jp-vn'
      ? 'Dịch chính xác và tự nhiên đoạn tiếng Nhật sau sang tiếng Việt. Cung cấp cách đọc Hiragana và Romaji cho câu tiếng Nhật gốc, kèm ghi chú sắc thái ngữ pháp ngắn gọn (nếu cần).'
      : 'Dịch chính xác và tự nhiên đoạn tiếng Việt sau sang tiếng Nhật lịch sự thông dụng. Cung cấp cách đọc Hiragana và Romaji cho câu tiếng Nhật đã dịch, kèm ghi chú ngắn gọn về cách dùng (nếu cần).';

  const prompt = `${instruction}

Văn bản gốc:
${text}

CHỈ trả về duy nhất một đối tượng JSON hợp lệ (không thêm chữ giải thích bên ngoài) đúng cấu trúc sau:
{
  "ketQuaDich": "Bản dịch tự nhiên",
  "cachDoc": "Cách đọc Hiragana của phần tiếng Nhật",
  "romaji": "Phiên âm Romaji của phần tiếng Nhật",
  "ghiChu": "Ghi chú ngữ cảnh hoặc ngữ pháp ngắn gọn (có thể để chuỗi rỗng)"
}`;

  const response = await generateWithGemma(ai, model, prompt);

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được kết quả dịch từ Gemma.');
  }

  const parsed = extractJsonFromModelText<Partial<Omit<TranslationResult, 'tuGoc' | 'direction'>>>(rawText);
  return {
    tuGoc: text,
    direction,
    ketQuaDich: parsed.ketQuaDich?.trim() || '',
    cachDoc: parsed.cachDoc?.trim() || '',
    romaji: parsed.romaji?.trim() || '',
    ghiChu: parsed.ghiChu?.trim() || '',
  };
}

export async function recognizeDrawnKanji(imageDataUrl: string): Promise<string[]> {
  const { ai, model } = await createClient();
  const cleanBase64 = imageDataUrl.includes(',') ? imageDataUrl.split(',')[1] : imageDataUrl;

  const response = await generateWithGemma(ai, model, {
    parts: [
      {
        inlineData: {
          mimeType: 'image/png',
          data: cleanBase64,
        },
      },
      {
        text: `Nhận dạng chữ tiếng Nhật (Kanji, Hiragana hoặc Katakana) được viết tay trong hình.
Trả về tối đa 8 ký tự ứng viên khả dĩ nhất, sắp xếp theo độ chính xác giảm dần. Mỗi phần tử chỉ chứa duy nhất 1 ký tự tiếng Nhật.
CHỈ trả về duy nhất một đối tượng JSON hợp lệ đúng cấu trúc sau:
{"candidates": ["字", "学"]}`,
      },
    ],
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) return [];
  const parsed = extractJsonFromModelText<{ candidates?: string[] }>(rawText);
  return (parsed.candidates ?? []).map((c) => c.trim()).filter((c) => c.length > 0).slice(0, 8);
}

export async function recognizeImageText(
  imageDataUrl: string
): Promise<{ text: string; lines: string[] }> {
  const { ai, model } = await createClient();
  const cleanBase64 = imageDataUrl.includes(',') ? imageDataUrl.split(',')[1] : imageDataUrl;

  const response = await generateWithGemma(ai, model, {
    parts: [
      {
        inlineData: {
          mimeType: 'image/png',
          data: cleanBase64,
        },
      },
      {
        text: `Trích xuất chính xác toàn bộ văn bản tiếng Nhật (Kanji, Hiragana, Katakana) có trong vùng hình ảnh này. Bỏ qua chú thích furigana nhỏ nếu gây lặp chữ.
CHỈ trả về duy nhất một đối tượng JSON hợp lệ đúng cấu trúc sau:
{"text": "Văn bản gộp không dư khoảng trắng", "lines": ["Dòng 1", "Dòng 2"]}`,
      },
    ],
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) return { text: '', lines: [] };
  const parsed = extractJsonFromModelText<{ text?: string; lines?: string[] }>(rawText);
  return {
    text: (parsed.text ?? '').replace(/\s+/g, '').trim(),
    lines: Array.isArray(parsed.lines) ? parsed.lines : [],
  };
}

// Client-side lazy-loaded local Kanji Hán-Việt database (public/data/kanjiData.json)
let kanjiMapPromise: Promise<Map<string, KanjiDetail>> | null = null;

function loadKanjiMap(): Promise<Map<string, KanjiDetail>> {
  if (!kanjiMapPromise) {
    kanjiMapPromise = fetch(`${import.meta.env.BASE_URL}data/kanjiData.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Không thể tải dữ liệu Kanji cục bộ.');
        const list = (await res.json()) as KanjiDetail[];
        const map = new Map<string, KanjiDetail>();
        for (const item of list) {
          if (item && typeof item.kanji === 'string') {
            map.set(item.kanji, item);
          }
        }
        return map;
      })
      .catch(() => new Map<string, KanjiDetail>());
  }
  return kanjiMapPromise;
}

export async function fetchKanjiInfo(chars: string[]): Promise<KanjiDetail[]> {
  if (chars.length === 0) return [];
  const map = await loadKanjiMap();
  const results: KanjiDetail[] = [];
  for (const ch of chars) {
    const found = map.get(ch);
    if (found) results.push(found);
  }
  return results;
}

// Direct browser fetch for KanjiVG stroke SVGs using CORS-enabled CDNs
const VALID_HEX_CODE = /^[0-9a-f]{4,5}$/;
const rawSvgCache = new Map<string, string>();
const inFlightSvgRequests = new Map<string, Promise<string | null>>();

export async function fetchKanjiSvgText(code: string): Promise<string | null> {
  const normalized = code.toLowerCase().trim();
  if (!VALID_HEX_CODE.test(normalized)) return null;

  const padded = normalized.padStart(5, '0');
  const cached = rawSvgCache.get(padded);
  if (cached) {
    return cached;
  }

  const existingRequest = inFlightSvgRequests.get(padded);
  if (existingRequest) {
    return existingRequest;
  }

  const requestPromise = (async (): Promise<string | null> => {
    const persisted = await getCachedSvgFromDb(padded);
    if (persisted) {
      rawSvgCache.set(padded, persisted);
      return persisted;
    }

    const sources = [
      `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${padded}.svg`,
      `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${padded}.svg`,
    ];

    for (const url of sources) {
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 8000);
        const response = await fetch(url, { signal: controller.signal });
        window.clearTimeout(timeout);

        if (response.ok) {
          const text = await response.text();
          if (text.includes('<svg') && text.includes('<path')) {
            rawSvgCache.set(padded, text);
            void setCachedSvgInDb(padded, text);
            return text;
          }
        }
      } catch {
        // Try next CDN fallback
      }
    }

    return null;
  })().finally(() => {
    inFlightSvgRequests.delete(padded);
  });

  inFlightSvgRequests.set(padded, requestPromise);
  return requestPromise;
}
