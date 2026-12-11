import { ThinkingLevel, Type, type Schema, type ThinkingConfig } from '@google/genai';
import {
  DEFAULT_ANALYSIS_FILTERS,
  type AnalysisFilterKey,
  type AnalysisFilters,
  type DictionaryEntry,
  type RoleplayScenario,
} from '../types/dictionary';
import { detectQueryIntelligence } from '../utils/queryIntelligence';

const CORE_STUDY_PROPERTIES: Record<string, Schema> = {
  loai_dau_vao: {
    type: Type.STRING,
    enum: ['word', 'sentence', 'vn_to_jp'],
  },
  van_ban_goc: { type: Type.STRING },
  tu_tieng_nhat: { type: Type.STRING },
  cach_doc: { type: Type.STRING },
  romaji: { type: Type.STRING },
  am_han_viet: { type: Type.STRING },
  tu_loai: { type: Type.STRING },
  nhom_tu: { type: Type.STRING },
  cap_do_jlpt: { type: Type.STRING },
  nghia_tieng_viet: { type: Type.STRING },
  ghi_chu_hoc_tap: { type: Type.STRING },
};

export const OPTIONAL_SECTION_SCHEMAS: Record<
  AnalysisFilterKey,
  { propertyName: string; schema: Schema }
> = {
  chia_the: {
    propertyName: 'chia_the',
    schema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          ten_the: { type: Type.STRING },
          dang_chia: { type: Type.STRING },
          cach_doc: { type: Type.STRING },
          y_nghia: { type: Type.STRING },
        },
        required: ['ten_the', 'dang_chia', 'cach_doc', 'y_nghia'],
      },
    },
  },
  tach_tu_vung: {
    propertyName: 'tach_tu_vung',
    schema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tu_vung: { type: Type.STRING },
          dang_tu_dien: { type: Type.STRING },
          cach_doc: { type: Type.STRING },
          tu_loai: { type: Type.STRING },
          y_nghia: { type: Type.STRING },
          vai_tro: { type: Type.STRING },
        },
        required: ['tu_vung', 'cach_doc', 'tu_loai', 'y_nghia'],
      },
    },
  },
  ngu_phap: {
    propertyName: 'ngu_phap',
    schema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          cau_truc: { type: Type.STRING },
          cap_do: { type: Type.STRING },
          y_nghia: { type: Type.STRING },
          giai_thich: { type: Type.STRING },
          vi_du: { type: Type.STRING },
        },
        required: ['cau_truc', 'y_nghia', 'giai_thich'],
      },
    },
  },
  luyen_viet: {
    propertyName: 'cum_tu_luyen_viet',
    schema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          cum_tu: { type: Type.STRING },
          cach_doc: { type: Type.STRING },
          y_nghia: { type: Type.STRING },
        },
        required: ['cum_tu', 'cach_doc', 'y_nghia'],
      },
    },
  },
  giai_thich_n5: {
    propertyName: 'giai_thich',
    schema: {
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
  },
  vi_du: {
    propertyName: 'vi_du',
    schema: {
      type: Type.ARRAY,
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
  muc_do_lich_su: {
    propertyName: 'muc_do_lich_su',
    schema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          muc_do: { type: Type.STRING },
          cau_tieng_nhat: { type: Type.STRING },
          cach_doc: { type: Type.STRING },
          tinh_huong: { type: Type.STRING },
        },
        required: ['muc_do', 'cau_tieng_nhat', 'cach_doc', 'tinh_huong'],
      },
    },
  },
  sac_thai: {
    propertyName: 'sac_thai',
    schema: {
      type: Type.OBJECT,
      properties: {
        dong_nghia: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              tu: { type: Type.STRING },
              cach_doc: { type: Type.STRING },
              khac_biet: { type: Type.STRING },
            },
            required: ['tu', 'cach_doc', 'khac_biet'],
          },
        },
        trai_nghia: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              tu: { type: Type.STRING },
              cach_doc: { type: Type.STRING },
              nghia: { type: Type.STRING },
            },
            required: ['tu', 'cach_doc', 'nghia'],
          },
        },
        luu_y_sai: { type: Type.STRING },
      },
      required: ['dong_nghia', 'trai_nghia', 'luu_y_sai'],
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
  'muc_do_lich_su',
  'sac_thai',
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
 * Computes model-specific ThinkingConfig that strictly matches official Google AI API specs:
 * - Gemini 2.5 Flash uses numeric thinkingBudget (0 for instant 1s speed, 1024 + includeThoughts for deep mode).
 * - Gemma 4 uses ThinkingLevel.MINIMAL (fast) or ThinkingLevel.HIGH + includeThoughts (deep mode).
 */
export function buildThinkingConfigForModel(
  modelName: string,
  deepThinking: boolean
): ThinkingConfig {
  const lower = modelName.toLowerCase();
  if (lower.startsWith('gemini-2.5')) {
    return deepThinking
      ? { includeThoughts: true, thinkingBudget: 1024 }
      : { thinkingBudget: 0 };
  }
  return deepThinking
    ? { includeThoughts: true, thinkingLevel: ThinkingLevel.HIGH }
    : { thinkingLevel: ThinkingLevel.MINIMAL };
}

/**
 * Computes a tight upper bound for maxOutputTokens so responses finish rapidly
 * and cannot run away into degenerate repetition loops.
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

export function buildCompactJsonTemplate(
  filters: AnalysisFilters = DEFAULT_ANALYSIS_FILTERS
): string {
  const shape: Record<string, unknown> = {
    loai_dau_vao: 'word|sentence|vn_to_jp',
    van_ban_goc: 'string',
    tu_tieng_nhat: 'string',
    cach_doc: 'hiragana/katakana',
    romaji: 'string',
    am_han_viet: 'HOA hoặc "Không có"',
    tu_loai: 'string',
    nhom_tu: 'Nhóm I/II/III | Tính từ い/な | Danh từ | Phân tích câu',
    cap_do_jlpt: 'N5|N4|N3|N2|N1',
    nghia_tieng_viet: 'string',
    ghi_chu_hoc_tap: '1 câu ngắn',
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
        cap_do: 'N5..N1',
        y_nghia: 'string',
        giai_thich: 'string',
        vi_du: 'string',
      },
    ];
  }
  if (filters.luyen_viet) {
    shape.cum_tu_luyen_viet = [
      { cum_tu: '1-5 ký tự', cach_doc: 'string', y_nghia: 'string' },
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
  if (filters.muc_do_lich_su) {
    shape.muc_do_lich_su = [
      {
        muc_do: 'Thân mật (タメ口) | Lịch sự (丁寧語) | Kính ngữ (敬語)',
        cau_tieng_nhat: 'string',
        cach_doc: 'string',
        tinh_huong: 'string',
      },
    ];
  }
  if (filters.sac_thai) {
    shape.sac_thai = {
      dong_nghia: [{ tu: 'string', cach_doc: 'string', khac_biet: 'string' }],
      trai_nghia: [{ tu: 'string', cach_doc: 'string', nghia: 'string' }],
      luu_y_sai: '1-2 câu về lỗi sai hoặc sắc thái cần lưu ý',
    };
  }

  return JSON.stringify(shape);
}

/**
 * Builds a minimal @google/genai responseSchema containing ONLY
 * the core dictionary fields plus sections explicitly enabled by the user.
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
    properties,
    required,
  };
}

/**
 * Builds a tiny schema for on-demand fetching of ONE optional section (e.g. only `vi_du` or `muc_do_lich_su`).
 */
export function buildSingleSectionSchema(sectionKey: AnalysisFilterKey): Schema {
  const def = OPTIONAL_SECTION_SCHEMAS[sectionKey];
  return {
    type: Type.OBJECT,
    properties: {
      [def.propertyName]: def.schema,
    },
    required: [def.propertyName],
  };
}

export function buildSingleSectionPrompt(
  entry: DictionaryEntry,
  sectionKey: AnalysisFilterKey
): string {
  const intel = detectQueryIntelligence(entry.van_ban_goc || entry.tu_tieng_nhat);
  const contextLine = `Từ/câu tiếng Nhật: "${entry.tu_tieng_nhat}" (${entry.cach_doc}) — Nghĩa: "${entry.nghia_tieng_viet}".\nNgữ cảnh tự nhận diện (${intel.summaryLabel}): ${intel.promptHint}`;

  switch (sectionKey) {
    case 'chia_the':
      return `${contextLine}\nTrả JSON {"chia_the":[...]} gồm 6–8 thể chính (辞書形, ます形, て形, ない形, た形, 可能形, 意向形, ば形) cho động từ hoặc 5–6 dạng cho tính từ い/な. Nếu là danh từ hoặc câu thì trả {"chia_the":[]}.`;
    case 'tach_tu_vung':
      return `${contextLine}\nTrả JSON {"tach_tu_vung":[...]} tách từng từ vựng/trợ từ theo thứ tự kèm dang_tu_dien, cach_doc, tu_loai, y_nghia, vai_tro.`;
    case 'ngu_phap':
      return `${contextLine}\nTrả JSON {"ngu_phap":[...]} liệt kê các mẫu ngữ pháp/trợ từ chính (cau_truc, cap_do, y_nghia, giai_thich ngắn 1-2 câu, vi_du).`;
    case 'giai_thich_n5':
      return `${contextLine}\nTrả JSON {"giai_thich":[...]} gồm đúng 1 giải thích ngắn gọn bằng tiếng Nhật (giai_thich_tieng_nhat, phien_am_hiragana, giai_thich_tieng_viet, danh_sach_tat_ca_tu_vung).`;
    case 'vi_du':
      return `${contextLine}\nTrả JSON {"vi_du":[...]} gồm 2 câu ví dụ ngắn gọn, tự nhiên sát ngữ cảnh sử dụng (vi_du_tieng_nhat, phien_am_hiragana, vi_du_tieng_viet).`;
    case 'luyen_viet':
      return `${contextLine}\nTrả JSON {"cum_tu_luyen_viet":[...]} chọn 2–6 từ/cụm ngắn (1–5 ký tự) chứa Kanji trọng tâm để luyện viết nét (bỏ trợ từ, dấu câu, chữ Latin).`;
    case 'muc_do_lich_su':
      return `${contextLine}\nTrả JSON {"muc_do_lich_su":[...]} gồm ĐÚNG 3 mức độ lịch sự thực tế: 1) "Thân mật (タメ口)", 2) "Lịch sự (丁寧語)", 3) "Kính ngữ (敬語 / Sếp & Khách hàng)" với cau_tieng_nhat, cach_doc, tinh_huong ngắn gọn.`;
    case 'sac_thai':
      return `${contextLine}\nTrả JSON {"sac_thai":{"dong_nghia":[...],"trai_nghia":[...],"luu_y_sai":"..."}} gồm 2–3 từ đồng nghĩa nêu rõ khac_biet sắc thái, 1–2 từ trái nghĩa (hoặc [] nếu không có), và luu_y_sai về lỗi dùng sai thường gặp.`;
  }
}

export const STUDY_ENTRY_SCHEMA: Schema = buildStudyEntrySchema({
  chia_the: true,
  tach_tu_vung: true,
  ngu_phap: true,
  giai_thich_n5: true,
  vi_du: true,
  luyen_viet: true,
  muc_do_lich_su: true,
  sac_thai: true,
});

export const ROLEPLAY_TURN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reply_jp: { type: Type.STRING },
    reply_reading: { type: Type.STRING },
    reply_vi: { type: Type.STRING },
    feedback_tip: { type: Type.STRING },
    natural_suggestion: { type: Type.STRING },
  },
  required: ['reply_jp', 'reply_reading', 'reply_vi', 'feedback_tip'],
};

export function buildRoleplaySystemInstruction(scenario: RoleplayScenario): string {
  const directionRule =
    scenario.direction === 'vn_practice'
      ? 'Người dùng đang tập nói TIẾNG VIỆT trong tình huống tại Việt Nam. Hãy nhập vai đối tác nói tiếng Việt tự nhiên ở reply_vi, ghi bản dịch tiếng Nhật tự nhiên ở reply_jp và cách đọc hiragana ở reply_reading, và viết feedback_tip bằng tiếng Nhật nhận xét về thanh điệu, cách xưng hô, từ ngữ.'
      : 'Người dùng đang tập giao tiếp TIẾNG NHẬT. Hãy nhập vai đối tác trả lời tự nhiên (1–2 câu ngắn) ở reply_jp kèm reply_reading (hiragana) và reply_vi (dịch Việt). Ở feedback_tip, góp ý ngắn gọn 1–2 câu về mức độ lịch sự/tự nhiên của câu người dùng vừa nói; nếu có cách nói tự nhiên hơn, điền ngắn gọn vào natural_suggestion.';

  return `Bạn là đối tác nhập vai trong tình huống: "${scenario.title}" (${scenario.subtitle}).
Vai của bạn: ${scenario.partnerRole}. Mục tiêu người học: ${scenario.userGoal}.
Tự động điều chỉnh độ khó phản hồi theo trình độ câu trả lời thực tế của người học.
${directionRule}
CHỈ trả về JSON hợp lệ theo schema.`;
}

export const HANDWRITING_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    candidates: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['candidates'],
};

export const OCR_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING },
    lines: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['text', 'lines'],
};

export function buildStudySystemInstruction(
  query: string,
  filters: AnalysisFilters = DEFAULT_ANALYSIS_FILTERS
): string {
  const intel = detectQueryIntelligence(query);

  const sectionRules: string[] = [];

  if (filters.chia_the) {
    sectionRules.push('- chia_the: 6–8 thể chính (động từ) hoặc 5–6 dạng (tính từ); [] nếu là danh từ/câu.');
  }
  if (filters.tach_tu_vung) {
    sectionRules.push('- tach_tu_vung: Tách câu thành từng từ kèm dang_tu_dien, cach_doc, tu_loai, y_nghia, vai_tro.');
  }
  if (filters.ngu_phap) {
    sectionRules.push('- ngu_phap: Các mẫu ngữ pháp/trợ từ chính kèm giải thích 1–2 câu và 1 ví dụ.');
  }
  if (filters.luyen_viet) {
    sectionRules.push('- cum_tu_luyen_viet: 2–6 cụm ngắn (1–5 chữ) chứa Kanji trọng tâm (bỏ trợ từ, dấu câu, Latin).');
  }
  if (filters.giai_thich_n5) {
    sectionRules.push('- giai_thich: 1 giải thích ngắn gọn bằng tiếng Nhật kèm Hiragana, dịch Việt và từ vựng chính.');
  }
  if (filters.vi_du) {
    sectionRules.push('- vi_du: 1–2 câu ví dụ tự nhiên kèm Hiragana và dịch Việt.');
  }
  if (filters.muc_do_lich_su) {
    sectionRules.push(
      '- muc_do_lich_su: Đúng 3 mức độ: Thân mật (タメ口), Lịch sự (丁寧語), Kính ngữ (敬語) kèm cach_doc và tinh_huong.'
    );
  }
  if (filters.sac_thai) {
    sectionRules.push(
      '- sac_thai: 2–3 dong_nghia (chỉ rõ khac_biet), 1–2 trai_nghia và luu_y_sai về lỗi dùng sai thường gặp.'
    );
  }

  const activeSectionsBlock =
    sectionRules.length > 0
      ? `CHỈ thêm các mục sau:\n${sectionRules.join('\n')}`
      : 'CHỈ điền các trường cốt lõi, KHÔNG sinh thêm bảng chia thể, tách từ, ngữ pháp, giải thích, kính ngữ, sắc thái hay ví dụ.';

  return `Từ điển song ngữ Nhật ↔ Việt thông minh, phản hồi cực nhanh bằng JSON hợp lệ.
- Tự động thích ứng theo nội dung tra cứu (${intel.summaryLabel}): ${intel.promptHint}
- Nhận diện loai_dau_vao (word / sentence / vn_to_jp). Nếu tiếng Việt, dịch tự nhiên sang tu_tieng_nhat và giữ nguyên văn ở van_ban_goc. Nếu từ chia thể, đưa dạng gốc vào tu_tieng_nhat.
- Điền chuẩn: cach_doc, romaji, am_han_viet (HOA hoặc "Không có"), tu_loai, nhom_tu, cap_do_jlpt, nghia_tieng_viet, ghi_chu_hoc_tap (1 câu ngắn nêu đúng ngữ cảnh dùng, mức lịch sự hoặc mẹo nhớ).
${activeSectionsBlock}
- Nếu dùng Thinking: tóm gọn 2–3 gạch đầu dòng dưới 50 từ rồi xuất JSON ngay.`;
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
