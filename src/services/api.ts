import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { DictionaryDomain, DictionaryEntry, KanjiDetail, TranslationResult } from '../types/dictionary';
import { getStoredApiKey, getStoredModel } from './apiKeyStorage';
import { getCachedSvgFromDb, setCachedSvgInDb } from './indexedDb';

export class MissingApiKeyError extends Error {
  constructor() {
    super('Bạn chưa nhập Gemini API key. Vui lòng thêm API key cá nhân để sử dụng tính năng AI.');
    this.name = 'MissingApiKeyError';
  }
}

async function createClient(): Promise<{ ai: GoogleGenAI; model: string }> {
  const [apiKey, model] = await Promise.all([getStoredApiKey(), getStoredModel()]);
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  const ai = new GoogleGenAI({ apiKey });
  return { ai, model };
}

function getThinkingConfig(model: string) {
  if (model === 'gemini-4-hydrogen') {
    return { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
  }
  return {};
}

function formatGeminiError(error: unknown): Error {
  if (error instanceof MissingApiKeyError) return error;
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('400')) {
    return new Error('API key không hợp lệ. Vui lòng kiểm tra lại API key trong mục Cài đặt API Key.');
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return new Error('API key không có quyền truy cập model này. Hãy kiểm tra lại trong Google AI Studio.');
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return new Error('API key đã chạm giới hạn lượt gọi. Vui lòng đợi vài giây hoặc chuyển sang Flash Lite.');
  }
  return new Error(raw || 'Đã xảy ra lỗi khi gọi Gemini API.');
}

async function withRetry<T>(operation: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (error instanceof MissingApiKeyError) throw error;
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        throw formatGeminiError(error);
      }
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    }
  }
  throw formatGeminiError(lastError);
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

  const prompt = `Hãy tra cứu và giải thích từ/cụm từ tiếng Nhật: "${term}".

Yêu cầu bắt buộc:
- Giải thích rõ ràng, ngắn gọn bằng tiếng Nhật trình độ N5 dễ hiểu, KHÔNG lặp lại chính từ cần giải thích trong câu giải thích tiếng Nhật (có thể dùng từ đồng nghĩa).
- Cung cấp phiên âm Hiragana thuần túy (chỉ dùng Hiragana/dấu câu) cho câu giải thích tiếng Nhật.
- Cung cấp bản dịch tiếng Việt tự nhiên, chính xác.
- Liệt kê các từ vựng quan trọng xuất hiện trong câu giải thích tiếng Nhật vào danh_sach_tat_ca_tu_vung.
- Đưa ra 1–2 câu ví dụ ngắn thực tế kèm phiên âm Hiragana và dịch tiếng Việt.
- Cung cấp âm Hán Việt (viết HOA, ví dụ "NHẬT BẢN NGỮ") nếu từ có chữ Kanji, nếu không có Kanji thì ghi "Không có".
- ${domainNote}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        ...getThinkingConfig(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tu_tieng_nhat: { type: Type.STRING, description: 'Từ hoặc cụm từ tiếng Nhật chuẩn' },
            cach_doc: { type: Type.STRING, description: 'Cách đọc bằng Hiragana/Katakana' },
            am_han_viet: { type: Type.STRING, description: 'Âm Hán Việt nếu có Kanji' },
            nghia_tieng_viet: { type: Type.STRING, description: 'Nghĩa tiếng Việt ngắn gọn, chính xác' },
            giai_thich: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  giai_thich_tieng_nhat: { type: Type.STRING },
                  phien_am_hiragana: { type: Type.STRING },
                  giai_thich_tieng_viet: { type: Type.STRING },
                  danh_sach_tat_ca_tu_vung: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        tu_vung: { type: Type.STRING },
                        cach_doc: { type: Type.STRING },
                        y_nghia: { type: Type.STRING },
                      },
                      required: ['tu_vung', 'cach_doc', 'y_nghia'],
                    },
                  },
                },
                required: [
                  'giai_thich_tieng_nhat',
                  'phien_am_hiragana',
                  'giai_thich_tieng_viet',
                  'danh_sach_tat_ca_tu_vung',
                ],
              },
            },
            vi_du: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  vi_du_tieng_nhat: { type: Type.STRING },
                  phien_am_hiragana: { type: Type.STRING },
                  vi_du_tieng_viet: { type: Type.STRING },
                },
                required: ['vi_du_tieng_nhat', 'vi_du_tieng_viet'],
              },
            },
          },
          required: ['tu_tieng_nhat', 'cach_doc', 'am_han_viet', 'nghia_tieng_viet', 'giai_thich'],
        },
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được dữ liệu phản hồi từ Gemini.');
  }

  return JSON.parse(rawText) as DictionaryEntry;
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

  const response = await withRetry(() =>
    ai.models.generateContent({
      model,
      contents: `${instruction}\n\nVăn bản gốc:\n${text}`,
      config: {
        ...getThinkingConfig(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ketQuaDich: { type: Type.STRING, description: 'Bản dịch tự nhiên' },
            cachDoc: { type: Type.STRING, description: 'Cách đọc Hiragana của phần tiếng Nhật' },
            romaji: { type: Type.STRING, description: 'Phiên âm Romaji của phần tiếng Nhật' },
            ghiChu: { type: Type.STRING, description: 'Ghi chú ngữ cảnh hoặc ngữ pháp ngắn gọn' },
          },
          required: ['ketQuaDich', 'cachDoc'],
        },
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được kết quả dịch từ Gemini.');
  }

  const parsed = JSON.parse(rawText) as Omit<TranslationResult, 'tuGoc' | 'direction'>;
  return {
    tuGoc: text,
    direction,
    ...parsed,
  };
}

export async function recognizeDrawnKanji(imageDataUrl: string): Promise<string[]> {
  const { ai, model } = await createClient();
  const cleanBase64 = imageDataUrl.includes(',') ? imageDataUrl.split(',')[1] : imageDataUrl;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64,
            },
          },
          {
            text: 'Nhận dạng chữ tiếng Nhật (Kanji, Hiragana hoặc Katakana) được viết tay trong hình. Trả về tối đa 8 ký tự ứng viên khả dĩ nhất, sắp xếp theo độ chính xác giảm dần. Mỗi phần tử trong mảng chỉ chứa duy nhất 1 ký tự tiếng Nhật.',
          },
        ],
      },
      config: {
        ...getThinkingConfig(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            candidates: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Danh sách tối đa 8 ký tự tiếng Nhật phù hợp nhất',
            },
          },
          required: ['candidates'],
        },
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) return [];
  const parsed = JSON.parse(rawText) as { candidates?: string[] };
  return (parsed.candidates ?? []).map((c) => c.trim()).filter((c) => c.length > 0).slice(0, 8);
}

export async function recognizeImageText(
  imageDataUrl: string
): Promise<{ text: string; lines: string[] }> {
  const { ai, model } = await createClient();
  const cleanBase64 = imageDataUrl.includes(',') ? imageDataUrl.split(',')[1] : imageDataUrl;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: cleanBase64,
            },
          },
          {
            text: 'Trích xuất chính xác toàn bộ văn bản tiếng Nhật (Kanji, Hiragana, Katakana) có trong vùng hình ảnh này. Bỏ qua chú thích furigana nhỏ nếu gây lặp chữ. Trả về văn bản gộp không dư khoảng trắng ở trường text và các dòng ở trường lines.',
          },
        ],
      },
      config: {
        ...getThinkingConfig(model),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING, description: 'Văn bản tiếng Nhật đã trích xuất' },
            lines: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Các dòng văn bản tiếng Nhật',
            },
          },
          required: ['text', 'lines'],
        },
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) return { text: '', lines: [] };
  const parsed = JSON.parse(rawText) as { text?: string; lines?: string[] };
  return {
    text: (parsed.text ?? '').replace(/\s+/g, '').trim(),
    lines: parsed.lines ?? [],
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
