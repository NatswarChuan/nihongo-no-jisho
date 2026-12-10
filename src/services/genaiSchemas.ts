import { ThinkingLevel, Type, type Schema } from '@google/genai';
import {
  DEFAULT_ANALYSIS_FILTERS,
  type AnalysisFilterKey,
  type AnalysisFilters,
  type DictionaryDomain,
} from '../types/dictionary';

const CORE_STUDY_PROPERTIES: Record<string, Schema> = {
  loai_dau_vao: {
    type: Type.STRING,
    enum: ['word', 'sentence', 'vn_to_jp'],
    description:
      'Loại đầu vào tự nhận diện: word (từ/cụm ngắn tiếng Nhật), sentence (câu dài tiếng Nhật), hoặc vn_to_jp (tiếng Việt).',
  },
  van_ban_goc: {
    type: Type.STRING,
    description:
      'Văn bản người dùng đã nhập (khi là tiếng Việt hoặc dạng động từ/tính từ đã chia thể).',
  },
  tu_tieng_nhat: {
    type: Type.STRING,
    description: 'Từ tiếng Nhật dạng từ điển gốc hoặc câu tiếng Nhật chuẩn.',
  },
  cach_doc: {
    type: Type.STRING,
    description: 'Cách đọc Hiragana/Katakana (có tách khoảng trắng nếu là câu dài).',
  },
  romaji: {
    type: Type.STRING,
    description: 'Phiên âm Romaji chuẩn.',
  },
  am_han_viet: {
    type: Type.STRING,
    description: 'Âm Hán Việt viết HOA nếu có Kanji, nếu không có thì ghi "Không có".',
  },
  tu_loai: {
    type: Type.STRING,
    description:
      'Phân loại từ ngắn gọn: Động từ nhóm I/II/III (Tự/Tha), Tính từ い/な, Danh từ, Trợ từ, hoặc loại câu.',
  },
  nhom_tu: {
    type: Type.STRING,
    description:
      'Nhãn ngắn gọn: Nhóm I (五段), Nhóm II (一段), Nhóm III (する), Tính từ い, Tính từ な, Danh từ, Phân tích câu...',
  },
  cap_do_jlpt: {
    type: Type.STRING,
    description: 'Cấp độ JLPT tham khảo: N5, N4, N3, N2 hoặc N1.',
  },
  nghia_tieng_viet: {
    type: Type.STRING,
    description: 'Nghĩa tiếng Việt hoặc bản dịch tự nhiên, ngắn gọn, chuẩn xác.',
  },
  ghi_chu_hoc_tap: {
    type: Type.STRING,
    description: '1 câu ghi chú học tập trọng tâm (quy tắc chia thể, sắc thái hoặc lưu ý ngữ cảnh).',
  },
};

const OPTIONAL_SECTION_SCHEMAS: Record<
  AnalysisFilterKey,
  { propertyName: string; schema: Schema }
> = {
  chia_the: {
    propertyName: 'chia_the',
    schema: {
      type: Type.ARRAY,
      description:
        'Bảng chia thể trọng tâm cho động từ (6-8 thể chính) hoặc tính từ い/な (5-6 dạng). Mảng rỗng nếu không chia thể.',
      items: {
        type: Type.OBJECT,
        properties: {
          ten_the: { type: Type.STRING, description: 'Tên thể, vd: Thể lịch sự (ます形)' },
          dang_chia: { type: Type.STRING, description: 'Dạng đã chia tiếng Nhật' },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana' },
          y_nghia: { type: Type.STRING, description: 'Ý nghĩa ngắn tiếng Việt' },
        },
        required: ['ten_the', 'dang_chia', 'cach_doc', 'y_nghia'],
      },
    },
  },
  tach_tu_vung: {
    propertyName: 'tach_tu_vung',
    schema: {
      type: Type.ARRAY,
      description:
        'Tách câu thành từng từ vựng/trợ từ nhỏ theo thứ tự xuất hiện. Mảng rỗng nếu là từ đơn.',
      items: {
        type: Type.OBJECT,
        properties: {
          tu_vung: { type: Type.STRING, description: 'Từ xuất hiện trong câu' },
          dang_tu_dien: {
            type: Type.STRING,
            description: 'Dạng từ điển gốc (nếu khác dạng trong câu)',
          },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana' },
          tu_loai: { type: Type.STRING, description: 'Từ loại hoặc dạng chia thể' },
          y_nghia: { type: Type.STRING, description: 'Nghĩa tiếng Việt ngắn' },
          vai_tro: { type: Type.STRING, description: 'Vai trò ngắn trong câu' },
        },
        required: ['tu_vung', 'cach_doc', 'tu_loai', 'y_nghia'],
      },
    },
  },
  ngu_phap: {
    propertyName: 'ngu_phap',
    schema: {
      type: Type.ARRAY,
      description: 'Các mẫu ngữ pháp, trợ từ và cấu trúc chính cần lưu ý.',
      items: {
        type: Type.OBJECT,
        properties: {
          cau_truc: { type: Type.STRING, description: 'Mẫu cấu trúc ngữ pháp, vd: V-て + います' },
          cap_do: { type: Type.STRING, description: 'Cấp độ JLPT, vd: N5' },
          y_nghia: { type: Type.STRING, description: 'Ý nghĩa tiếng Việt ngắn gọn' },
          giai_thich: { type: Type.STRING, description: 'Giải thích ngắn gọn cách dùng (1-2 câu)' },
          vi_du: { type: Type.STRING, description: '1 ví dụ ngắn kèm nghĩa tiếng Việt' },
        },
        required: ['cau_truc', 'y_nghia', 'giai_thich'],
      },
    },
  },
  luyen_viet: {
    propertyName: 'cum_tu_luyen_viet',
    schema: {
      type: Type.ARRAY,
      description:
        'Các từ/cụm từ ngắn (1–5 ký tự tiếng Nhật) đáng luyện viết nét Kanji/Kana nhất, tách nhỏ từ câu dài (bỏ trợ từ, dấu câu, chữ Latin).',
      items: {
        type: Type.OBJECT,
        properties: {
          cum_tu: {
            type: Type.STRING,
            description:
              'Từ hoặc cụm ngắn cần luyện viết (1–5 chữ, vd: 今日, 上野公園, 女優, 会う, 彼女, 魅力的).',
          },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana/Katakana' },
          y_nghia: { type: Type.STRING, description: 'Nghĩa tiếng Việt ngắn gọn' },
        },
        required: ['cum_tu', 'cach_doc', 'y_nghia'],
      },
    },
  },
  giai_thich_n5: {
    propertyName: 'giai_thich',
    schema: {
      type: Type.ARRAY,
      description: '1 giải thích ngắn gọn, dễ hiểu bằng tiếng Nhật kèm từ vựng chính.',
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
  },
  vi_du: {
    propertyName: 'vi_du',
    schema: {
      type: Type.ARRAY,
      description: '1 đến 2 câu ví dụ ngắn thực tế kèm phiên âm Hiragana và dịch tiếng Việt.',
      items: {
        type: Type.OBJECT,
        properties: {
          vi_du_tieng_nhat: { type: Type.STRING },
          phien_am_hiragana: { type: Type.STRING },
          vi_du_tieng_viet: { type: Type.STRING },
        },
        required: ['vi_du_tieng_nhat', 'phien_am_hiragana', 'vi_du_tieng_viet'],
      },
    },
  },
};

export const ALL_FILTER_KEYS: readonly AnalysisFilterKey[] = [
  'chia_the',
  'tach_tu_vung',
  'ngu_phap',
  'giai_thich_n5',
  'vi_du',
  'luyen_viet',
] as const;

export function getEnabledFilterKeys(filters: AnalysisFilters): AnalysisFilterKey[] {
  return ALL_FILTER_KEYS.filter((key) => Boolean(filters[key]));
}

/**
 * Gemma 4 models officially support ONLY ThinkingLevel.MINIMAL and ThinkingLevel.HIGH.
 * Passing LOW or MEDIUM triggers 400 INVALID_ARGUMENT on gemma-4-26b-a4b-it / gemma-4-31b-it.
 */
export function selectGemmaThinkingLevel(enabledFilterCount: number): ThinkingLevel {
  return enabledFilterCount >= 3 ? ThinkingLevel.HIGH : ThinkingLevel.MINIMAL;
}

/**
 * Computes a safe upper bound for maxOutputTokens (which includes thinking + answer tokens)
 * so responses stay fast and cannot run away into infinite repetition loops.
 */
export function selectGemmaMaxOutputTokens(
  enabledFilterCount: number,
  thinkingLevel: ThinkingLevel
): number {
  if (thinkingLevel === ThinkingLevel.HIGH) {
    return enabledFilterCount >= 5 ? 4096 : 3072;
  }
  if (enabledFilterCount === 0) return 1024;
  return 2048;
}

/**
 * Builds a concise JSON structure template matching ONLY the active user filters.
 * Used as explicit formatting guidance when running without strict responseSchema grammar lock.
 */
export function buildCompactJsonTemplate(
  filters: AnalysisFilters = DEFAULT_ANALYSIS_FILTERS
): string {
  const shape: Record<string, unknown> = {
    loai_dau_vao: 'word | sentence | vn_to_jp',
    van_ban_goc: 'string (nếu tiếng Việt hoặc từ đã chia thể)',
    tu_tieng_nhat: 'string',
    cach_doc: 'string (Hiragana/Katakana)',
    romaji: 'string',
    am_han_viet: 'string (chữ HOA hoặc "Không có")',
    tu_loai: 'string',
    nhom_tu: 'string',
    cap_do_jlpt: 'N5 | N4 | N3 | N2 | N1',
    nghia_tieng_viet: 'string',
    ghi_chu_hoc_tap: 'string (1 câu ngắn)',
  };

  if (filters.chia_the) {
    shape.chia_the = [
      { ten_the: 'string', dang_chia: 'string', cach_doc: 'string', y_nghia: 'string' },
    ];
  }
  if (filters.tach_tu_vung) {
    shape.tach_tu_vung = [
      {
        tu_vung: 'string',
        dang_tu_dien: 'string',
        cach_doc: 'string',
        tu_loai: 'string',
        y_nghia: 'string',
        vai_tro: 'string',
      },
    ];
  }
  if (filters.ngu_phap) {
    shape.ngu_phap = [
      {
        cau_truc: 'string',
        cap_do: 'string',
        y_nghia: 'string',
        giai_thich: 'string',
        vi_du: 'string',
      },
    ];
  }
  if (filters.luyen_viet) {
    shape.cum_tu_luyen_viet = [
      { cum_tu: 'string (1-5 ký tự)', cach_doc: 'string', y_nghia: 'string' },
    ];
  }
  if (filters.giai_thich_n5) {
    shape.giai_thich = [
      {
        giai_thich_tieng_nhat: 'string',
        phien_am_hiragana: 'string',
        giai_thich_tieng_viet: 'string',
        danh_sach_tat_ca_tu_vung: [
          { tu_vung: 'string', cach_doc: 'string', y_nghia: 'string' },
        ],
      },
    ];
  }
  if (filters.vi_du) {
    shape.vi_du = [
      {
        vi_du_tieng_nhat: 'string',
        phien_am_hiragana: 'string',
        vi_du_tieng_viet: 'string',
      },
    ];
  }

  return JSON.stringify(shape, null, 2);
}

/**
 * Dynamically builds a minimal @google/genai responseSchema containing ONLY
 * the core dictionary fields plus the sections explicitly enabled by the user.
 * Omitting unchecked fields dramatically cuts output tokens and latency.
 */
export function buildStudyEntrySchema(
  filters: AnalysisFilters = DEFAULT_ANALYSIS_FILTERS
): Schema {
  const properties: Record<string, Schema> = { ...CORE_STUDY_PROPERTIES };
  const required: string[] = [
    'loai_dau_vao',
    'tu_tieng_nhat',
    'cach_doc',
    'am_han_viet',
    'nghia_tieng_viet',
  ];

  for (const key of ALL_FILTER_KEYS) {
    if (filters[key]) {
      const def = OPTIONAL_SECTION_SCHEMAS[key];
      properties[def.propertyName] = def.schema;
      required.push(def.propertyName);
    }
  }

  return {
    type: Type.OBJECT,
    description:
      'Kết quả phân tích học tập tiếng Nhật - Việt ngắn gọn, chính xác theo đúng các mục người học yêu cầu.',
    properties,
    required,
  };
}

/** Full schema (all sections enabled) preserved for compatibility and schema tests. */
export const STUDY_ENTRY_SCHEMA: Schema = buildStudyEntrySchema({
  chia_the: true,
  tach_tu_vung: true,
  ngu_phap: true,
  giai_thich_n5: true,
  vi_du: true,
  luyen_viet: true,
});

export const HANDWRITING_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Danh sách tối đa 8 ký tự tiếng Nhật ứng viên từ hình viết tay.',
  properties: {
    candidates: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Mỗi phần tử là đúng 1 ký tự Kanji, Hiragana hoặc Katakana, xếp theo độ chính xác giảm dần.',
    },
  },
  required: ['candidates'],
};

export const OCR_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Văn bản tiếng Nhật được trích xuất từ ảnh.',
  properties: {
    text: {
      type: Type.STRING,
      description: 'Toàn bộ văn bản tiếng Nhật gộp lại không dư khoảng trắng.',
    },
    lines: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Danh sách từng dòng văn bản trích xuất được.',
    },
  },
  required: ['text', 'lines'],
};

export function buildStudySystemInstruction(
  domain: DictionaryDomain,
  filters: AnalysisFilters = DEFAULT_ANALYSIS_FILTERS
): string {
  const domainNote =
    domain === 'it'
      ? 'Ưu tiên sắc thái Công nghệ Thông tin (IT / phần mềm) nếu phù hợp, kèm nghĩa phổ thông.'
      : 'Giải thích súc tích, chuẩn mực theo ngữ cảnh học tập và đời sống.';

  const sectionRules: string[] = [];

  if (filters.chia_the) {
    sectionRules.push(
      '- chia_the: Điền bảng chia thể trọng tâm nếu là Động từ (6–8 thể: 辞書形, ます形, て形, ない形, た形, 可能形, 意向形, ば形) hoặc Tính từ い/な (5–6 dạng chính). Nếu là danh từ thuần hoặc câu thì trả [].'
    );
  }
  if (filters.tach_tu_vung) {
    sectionRules.push(
      '- tach_tu_vung: Tách câu/cụm thành từng từ vựng/trợ từ theo thứ tự kèm dang_tu_dien, cach_doc, tu_loai, y_nghia, vai_tro. Từ đơn thì trả [].'
    );
  }
  if (filters.ngu_phap) {
    sectionRules.push(
      '- ngu_phap: Liệt kê và giải thích ngắn gọn (1–2 câu/mục) các mẫu ngữ pháp, trợ từ và dạng chia thể quan trọng kèm 1 ví dụ ngắn.'
    );
  }
  if (filters.luyen_viet) {
    sectionRules.push(
      '- cum_tu_luyen_viet: Từ đơn trả 1 mục gốc. Câu dài KHÔNG gom cả câu; tách thành 2–6 từ/cụm ngắn (1–5 chữ) chứa Kanji trọng tâm, bỏ trợ từ (は, が, を, に, で, の...), dấu câu và chữ Latin (vd: 今日, 上野公園, 女優, 会う, 彼女, 魅力的).'
    );
  }
  if (filters.giai_thich_n5) {
    sectionRules.push(
      '- giai_thich: Đúng 1 giải thích ngắn gọn, dễ hiểu bằng tiếng Nhật kèm phiên âm Hiragana, dịch tiếng Việt và danh sách từ khóa chính.'
    );
  }
  if (filters.vi_du) {
    sectionRules.push(
      '- vi_du: 1–2 câu ví dụ ngắn gọn, tự nhiên kèm Hiragana và dịch tiếng Việt.'
    );
  }

  const activeSectionsBlock =
    sectionRules.length > 0
      ? `CHỈ TRẢ VỀ CÁC MỤC NGƯỜI DÙNG ĐÃ CHỌN SAU (KHÔNG tự thêm mục ngoài schema):\n${sectionRules.join('\n')}`
      : 'NGƯỜI DÙNG CHỈ CHỌN TRA NHANH NGHĨA & TỪ LOẠI: Chỉ điền các trường cốt lõi (tu_tieng_nhat, cach_doc, romaji, am_han_viet, tu_loai, nhom_tu, cap_do_jlpt, nghia_tieng_viet, ghi_chu_hoc_tap), KHÔNG sinh thêm bảng chia thể, ngữ pháp, tách từ, giải thích hay ví dụ.';

  return `Bạn là tài liệu tra cứu học tiếng Nhật - Việt chuẩn xác, súc tích và phản hồi nhanh.
Tự nhận diện loại đầu vào (word / sentence / vn_to_jp) và trả về JSON khớp CHÍNH XÁC schema đã khai báo:
- Nếu là từ tiếng Nhật đã chia thể, lưu dạng gốc vào tu_tieng_nhat và nguyên văn vào van_ban_goc.
- Nếu là tiếng Việt (vn_to_jp), lưu nguyên văn vào van_ban_goc và dịch sang tiếng Nhật tự nhiên nhất vào tu_tieng_nhat.
- Luôn điền chuẩn xác tu_loai, nhom_tu (Nhóm I 五段 / Nhóm II 一段 / Nhóm III する / Tính từ い / Tính từ な / Danh từ / Phân tích câu), cap_do_jlpt, nghia_tieng_viet và 1 câu ghi_chu_hoc_tap ngắn gọn.
- ${domainNote}

${activeSectionsBlock}

QUY TẮC SUY LUẬN NHANH (THINKING):
- Giữ phần suy nghĩ cực kỳ súc tích (tối đa 2–3 gạch đầu dòng ngắn bằng tiếng Việt, dưới 60 từ) tập trung đúng vào các mục người dùng đã chọn, rồi xuất JSON ngay.`;
}

export function parseDataUrl(imageDataUrl: string): { mimeType: string; data: string } {
  const trimmed = imageDataUrl.trim();
  const match = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
  if (match) {
    return {
      mimeType: match[1].trim() || 'image/png',
      data: match[2].replace(/\s+/g, ''),
    };
  }
  return {
    mimeType: 'image/png',
    data: trimmed.replace(/\s+/g, ''),
  };
}
