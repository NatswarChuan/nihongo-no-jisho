import { GoogleGenAI } from '@google/genai';
import type { DictionaryDomain, DictionaryEntry, KanjiDetail } from '../types/dictionary';
import { extractJsonFromModelText, normalizeStudyEntry } from '../utils/japanese';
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
    msg.includes('PROXY_GENERATION_DISABLED') ||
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
          continue;
        }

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
  if (raw.includes('PROXY_GENERATION_DISABLED')) {
    return new Error(
      'Môi trường xem trước AI Studio Preview đang chặn gọi generateContent trực tiếp từ trình duyệt (PROXY_GENERATION_DISABLED). Khi bạn build/deploy tĩnh lên GitHub Pages hoặc mở độc lập trên máy, ứng dụng sẽ gọi trực tiếp Google AI bằng API key cá nhân của bạn.'
    );
  }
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

/**
 * Unified Japanese study-reference analysis: AI automatically detects whether the input is
 * a Japanese word/inflected form, a long Japanese sentence/clause, or Vietnamese text, and
 * returns a complete learning breakdown (word class, verb/adjective conjugations, sentence
 * tokenization, grammar points, N5 explanation, and examples).
 */
export async function analyzeJapaneseQuery(
  query: string,
  domain: DictionaryDomain = 'general'
): Promise<DictionaryEntry> {
  const { ai, model } = await createClient();

  const domainNote =
    domain === 'it'
      ? 'Ưu tiên giải thích theo ngữ cảnh Công nghệ Thông tin (IT / phần mềm) nếu phù hợp, kèm nghĩa thông dụng.'
      : 'Giải thích rõ ràng, chuẩn mực theo ngữ cảnh học tập, đời sống và công việc.';

  const prompt = `Bạn là giáo viên tiếng Nhật và là tài liệu tra cứu học thuật Nhật - Việt chuẩn xác.
Người học vừa nhập nội dung: "${query}"

Hãy TỰ ĐỘNG NHẬN DIỆN loại đầu vào và phân tích đầy đủ để người học hiểu sâu và dùng được ngay:
1. Nếu là TỪ ĐƠN / CỤM TỪ NGẮN TIẾNG NHẬT (gán "loai_dau_vao": "word"):
   - Nếu người dùng nhập dạng đã chia thể (vd: 食べませんでした, 静かだった, 行きたい), hãy ghi nguyên văn vào "van_ban_goc", đưa dạng từ điển gốc vào "tu_tieng_nhat", và giải thích rõ dạng đã chia trong "ghi_chu_hoc_tap".
   - Phân loại CHÍNH XÁC "tu_loai" và "nhom_tu":
     + Động từ: ghi rõ Nhóm I (Godan / 五段), Nhóm II (Ichidan / 一段) hay Nhóm III (Bất quy tắc する/来る), kèm Tự động từ (自動詞) hoặc Tha động từ (他動詞).
     + Tính từ: ghi rõ Tính từ đuôi い (イ形容詞) hoặc Tính từ đuôi な (ナ形容詞).
     + Danh từ (nếu kết hợp được với する hãy ghi rõ Danh từ · Động từ nhóm III する), Phó từ, Trợ từ, Liên từ...
   - BẮT BUỘC điền mảng "chia_the" đầy đủ nếu từ là Động từ (hoặc Danh từ + する) hoặc Tính từ (い / な):
     + Động từ: 8–10 thể thiết yếu (Thể từ điển 辞書形, Thể lịch sự ます形, Thể て, Thể phủ định ない形, Thể quá khứ た形, Thể khả năng 可能形, Thể ý chí 意向形, Thể điều kiện ば形, Thể bị động 受身形, Thể sai khiến 使役形).
     + Tính từ い/な: 6–7 dạng (Hiện tại khẳng định, Hiện tại phủ định, Quá khứ khẳng định, Quá khứ phủ định, Thể nối て/で, Bổ nghĩa danh từ, Dạng phó từ).
     + Nếu là danh từ thuần túy không chia thể thì để "chia_the": [].
   - Để "tach_tu_vung": [] và "ngu_phap": [] (trừ khi cụm từ có cấu trúc ngữ pháp đáng chú ý).

2. Nếu là CÂU DÀI / MỆNH ĐỀ TIẾNG NHẬT (gán "loai_dau_vao": "sentence"):
   - "tu_tieng_nhat": nguyên câu tiếng Nhật; "cach_doc": toàn bộ câu bằng Hiragana có tách khoảng trắng dễ đọc; "romaji": phiên âm Romaji; "nghia_tieng_viet": bản dịch tự nhiên, chuẩn xác.
   - BẮT BUỘC điền "tach_tu_vung": tách câu thành từng từ vựng/trợ từ/cụm vị ngữ nhỏ theo đúng thứ tự xuất hiện, mỗi mục gồm từ xuất hiện trong câu ("tu_vung"), dạng từ điển ("dang_tu_dien"), cách đọc ("cach_doc"), từ loại/dạng chia ("tu_loai"), nghĩa tiếng Việt ("y_nghia") và vai trò trong câu ("vai_tro").
   - BẮT BUỘC điền "ngu_phap": liệt kê và giải thích TẤT CẢ các mẫu ngữ pháp, trợ từ quan trọng và cấu trúc chia thể xuất hiện trong câu ("cau_truc", "cap_do", "y_nghia", "giai_thich", "vi_du" kèm dịch tiếng Việt).
   - "ghi_chu_hoc_tap": giải thích sắc thái lịch sự/suồng sã, thành phần lược bỏ hoặc lưu ý khi áp dụng.
   - Để "chia_the": [].

3. Nếu là TỪ HOẶC CÂU TIẾNG VIỆT (gán "loai_dau_vao": "vn_to_jp"):
   - Ghi nguyên văn tiếng Việt vào "van_ban_goc".
   - Đưa bản dịch tiếng Nhật tự nhiên, chuẩn xác nhất vào "tu_tieng_nhat", kèm "cach_doc", "romaji", "am_han_viet", "nghia_tieng_viet".
   - Nếu kết quả tiếng Nhật là từ đơn (động từ / tính từ) -> điền đầy đủ "tu_loai", "nhom_tu", "chia_the" như mục 1.
   - Nếu kết quả tiếng Nhật là câu dài -> điền đầy đủ "tach_tu_vung" và "ngu_phap" như mục 2 để người học hiểu từng từ và ngữ pháp trong câu tiếng Nhật vừa dịch.

Yêu cầu chung cho mọi trường hợp:
- "cap_do_jlpt": ghi cấp độ tham khảo (vd: "N5", "N4", "N3", "N2", "N1").
- "am_han_viet": viết HOA nếu có Kanji, không có thì ghi "Không có".
- "giai_thich": 1 giải thích đơn giản bằng tiếng Nhật trình độ N5 (KHÔNG lặp lại từ gốc nếu là từ đơn), kèm "phien_am_hiragana", "giai_thich_tieng_viet" và "danh_sach_tat_ca_tu_vung".
- "vi_du": 1–2 câu ví dụ thực tế kèm Hiragana và dịch tiếng Việt.
- ${domainNote}

CHỈ trả về duy nhất một đối tượng JSON hợp lệ (không giải thích thêm bên ngoài JSON) đúng cấu trúc sau:
{
  "loai_dau_vao": "word",
  "van_ban_goc": "",
  "tu_tieng_nhat": "Từ hoặc câu tiếng Nhật chuẩn",
  "cach_doc": "Cách đọc Hiragana/Katakana",
  "romaji": "Phiên âm Romaji",
  "am_han_viet": "Âm Hán Việt hoặc Không có",
  "tu_loai": "Vd: Động từ nhóm II (Ichidan) · Tha động từ",
  "nhom_tu": "Vd: Nhóm II (一段)",
  "cap_do_jlpt": "N5",
  "nghia_tieng_viet": "Nghĩa tiếng Việt hoặc bản dịch tự nhiên",
  "ghi_chu_hoc_tap": "Ghi chú ngắn gọn giúp người học nhớ lâu và dùng đúng ngữ cảnh",
  "chia_the": [
    {
      "ten_the": "Thể lịch sự (ます形)",
      "dang_chia": "食べます",
      "cach_doc": "たべます",
      "y_nghia": "Ăn (lịch sự)"
    }
  ],
  "tach_tu_vung": [
    {
      "tu_vung": "勉強しています",
      "dang_tu_dien": "勉強する",
      "cach_doc": "べんきょうしています",
      "tu_loai": "Động từ nhóm III (thể ています)",
      "y_nghia": "Đang học tập",
      "vai_tro": "Vị ngữ chính"
    }
  ],
  "ngu_phap": [
    {
      "cau_truc": "V-て + います",
      "cap_do": "N5",
      "y_nghia": "Đang làm...",
      "giai_thich": "Giải thích cách cấu tạo và cách dùng rõ ràng",
      "vi_du": "今、本を読んでいます。(Bây giờ tôi đang đọc sách.)"
    }
  ],
  "giai_thich": [
    {
      "giai_thich_tieng_nhat": "Giải thích tiếng Nhật trình độ N5",
      "phien_am_hiragana": "Phiên âm Hiragana",
      "giai_thich_tieng_viet": "Dịch nghĩa câu giải thích",
      "danh_sach_tat_ca_tu_vung": [
        {
          "tu_vung": "Từ vựng",
          "cach_doc": "Cách đọc",
          "y_nghia": "Nghĩa tiếng Việt"
        }
      ]
    }
  ],
  "vi_du": [
    {
      "vi_du_tieng_nhat": "Câu ví dụ tiếng Nhật",
      "phien_am_hiragana": "Phiên âm Hiragana",
      "vi_du_tieng_viet": "Dịch câu ví dụ"
    }
  ]
}`;

  const response = await generateWithGemma(ai, model, prompt);

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Không nhận được dữ liệu phản hồi từ Gemma.');
  }

  const parsed = extractJsonFromModelText<Partial<DictionaryEntry>>(rawText);
  return normalizeStudyEntry(parsed, query);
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
