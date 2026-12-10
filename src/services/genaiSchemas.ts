import { Type, type Schema } from '@google/genai';
import type { DictionaryDomain } from '../types/dictionary';

export const STUDY_ENTRY_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Kết quả phân tích học tập tiếng Nhật - Việt chuẩn xác cho từ đơn, câu dài hoặc tiếng Việt.',
  properties: {
    loai_dau_vao: {
      type: Type.STRING,
      enum: ['word', 'sentence', 'vn_to_jp'],
      description: 'Loại đầu vào tự nhận diện: word (từ/cụm ngắn tiếng Nhật), sentence (câu dài tiếng Nhật), hoặc vn_to_jp (tiếng Việt).',
    },
    van_ban_goc: {
      type: Type.STRING,
      description: 'Văn bản người dùng đã nhập (khi là tiếng Việt hoặc dạng động từ/tính từ đã chia thể).',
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
      description: 'Phân loại từ chi tiết: Động từ nhóm I/II/III kèm Tự/Tha động từ, Tính từ đuôi い/な, Danh từ, Trợ từ, hoặc loại câu.',
    },
    nhom_tu: {
      type: Type.STRING,
      description: 'Nhãn ngắn gọn phân loại từ: Nhóm I (五段), Nhóm II (一段), Nhóm III (する), Tính từ い, Tính từ な, Danh từ, Phân tích câu...',
    },
    cap_do_jlpt: {
      type: Type.STRING,
      description: 'Cấp độ JLPT tham khảo: N5, N4, N3, N2 hoặc N1.',
    },
    nghia_tieng_viet: {
      type: Type.STRING,
      description: 'Nghĩa tiếng Việt hoặc bản dịch tự nhiên, chuẩn xác.',
    },
    ghi_chu_hoc_tap: {
      type: Type.STRING,
      description: 'Ghi chú học tập ngắn gọn: quy tắc chia thể, sắc thái lịch sự, hoặc lưu ý ngữ cảnh.',
    },
    chia_the: {
      type: Type.ARRAY,
      description: 'Bảng chia thể đầy đủ cho động từ (8-10 thể) hoặc tính từ い/な (6-7 dạng). Mảng rỗng nếu không chia thể.',
      items: {
        type: Type.OBJECT,
        properties: {
          ten_the: { type: Type.STRING, description: 'Tên thể, vd: Thể lịch sự (ます形)' },
          dang_chia: { type: Type.STRING, description: 'Dạng đã chia tiếng Nhật' },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana' },
          y_nghia: { type: Type.STRING, description: 'Ý nghĩa / sắc thái tiếng Việt' },
        },
        required: ['ten_the', 'dang_chia', 'cach_doc', 'y_nghia'],
      },
    },
    tach_tu_vung: {
      type: Type.ARRAY,
      description: 'Tách câu dài thành từng từ vựng/trợ từ nhỏ theo thứ tự xuất hiện. Mảng rỗng nếu là từ đơn.',
      items: {
        type: Type.OBJECT,
        properties: {
          tu_vung: { type: Type.STRING, description: 'Từ xuất hiện trong câu' },
          dang_tu_dien: { type: Type.STRING, description: 'Dạng từ điển gốc (nếu khác dạng trong câu)' },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana' },
          tu_loai: { type: Type.STRING, description: 'Từ loại hoặc dạng chia thể' },
          y_nghia: { type: Type.STRING, description: 'Nghĩa tiếng Việt' },
          vai_tro: { type: Type.STRING, description: 'Vai trò ngữ pháp trong câu' },
        },
        required: ['tu_vung', 'cach_doc', 'tu_loai', 'y_nghia'],
      },
    },
    ngu_phap: {
      type: Type.ARRAY,
      description: 'Danh sách các mẫu ngữ pháp, trợ từ và cấu trúc quan trọng trong câu.',
      items: {
        type: Type.OBJECT,
        properties: {
          cau_truc: { type: Type.STRING, description: 'Mẫu cấu trúc ngữ pháp, vd: V-て + います' },
          cap_do: { type: Type.STRING, description: 'Cấp độ JLPT, vd: N5' },
          y_nghia: { type: Type.STRING, description: 'Ý nghĩa tiếng Việt ngắn gọn' },
          giai_thich: { type: Type.STRING, description: 'Giải thích cách dùng và cấu tạo' },
          vi_du: { type: Type.STRING, description: 'Câu ví dụ minh họa kèm bản dịch tiếng Việt' },
        },
        required: ['cau_truc', 'y_nghia', 'giai_thich'],
      },
    },
    cum_tu_luyen_viet: {
      type: Type.ARRAY,
      description: 'Danh sách các từ vựng hoặc cụm từ ngắn (1–5 ký tự tiếng Nhật) đáng luyện viết nét Kanji/Kana nhất, tách nhỏ từ câu dài (bỏ trợ từ, dấu câu, chữ Latin).',
      items: {
        type: Type.OBJECT,
        properties: {
          cum_tu: {
            type: Type.STRING,
            description: 'Từ hoặc cụm ngắn cần luyện viết (ưu tiên từ chứa Kanji, dạng gọn 1–5 chữ, vd: 今日, 上野公園, 女優, 会う, 彼女, 魅力的).',
          },
          cach_doc: { type: Type.STRING, description: 'Cách đọc Hiragana/Katakana của cụm từ' },
          y_nghia: { type: Type.STRING, description: 'Nghĩa tiếng Việt ngắn gọn' },
        },
        required: ['cum_tu', 'cach_doc', 'y_nghia'],
      },
    },
    giai_thich: {
      type: Type.ARRAY,
      description: 'Giải thích đơn giản bằng tiếng Nhật trình độ N5.',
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
      description: '1 đến 2 câu ví dụ thực tế kèm phiên âm Hiragana và dịch tiếng Việt.',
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
  required: [
    'loai_dau_vao',
    'tu_tieng_nhat',
    'cach_doc',
    'am_han_viet',
    'nghia_tieng_viet',
    'cum_tu_luyen_viet',
    'giai_thich',
    'vi_du',
  ],
};

export const HANDWRITING_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Danh sách tối đa 8 ký tự tiếng Nhật ứng viên từ hình viết tay.',
  properties: {
    candidates: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Mỗi phần tử là đúng 1 ký tự Kanji, Hiragana hoặc Katakana, xếp theo độ chính xác giảm dần.',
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

export function buildStudySystemInstruction(domain: DictionaryDomain): string {
  const domainNote =
    domain === 'it'
      ? 'Ưu tiên giải thích theo ngữ cảnh Công nghệ Thông tin (IT / phần mềm) nếu phù hợp, kèm nghĩa thông dụng.'
      : 'Giải thích rõ ràng, chuẩn mực theo ngữ cảnh học tập, đời sống và công việc.';

  return `Bạn là giáo viên tiếng Nhật và tài liệu tra cứu học thuật Nhật - Việt chuẩn xác.
Hãy tự động nhận diện loại đầu vào của người học và trả về dữ liệu JSON đúng schema:

1. TỪ ĐƠN / CỤM TỪ NGẮN TIẾNG NHẬT (loai_dau_vao = "word"):
- Nếu người học nhập dạng đã chia thể (vd: 食べませんでした, 静かだった, 行きたい), lưu nguyên văn vào van_ban_goc, đưa dạng từ điển gốc vào tu_tieng_nhat, và giải thích dạng đã chia trong ghi_chu_hoc_tap.
- Phân loại chính xác tu_loai và nhom_tu:
  * Động từ: Nhóm I (Godan / 五段), Nhóm II (Ichidan / 一段), Nhóm III (Bất quy tắc する/来る) kèm Tự động từ (自動詞) hoặc Tha động từ (他動詞).
  * Tính từ: Tính từ đuôi い (イ形容詞) hoặc Tính từ đuôi な (ナ形容詞).
  * Danh từ (ghi rõ nếu đi với する -> Danh từ · Động từ nhóm III する), Phó từ, Trợ từ, Liên từ...
- Điền đầy đủ chia_the nếu là Động từ (8–10 thể: Từ điển 辞書形, Lịch sự ます形, Thể て, Phủ định ない形, Quá khứ た形, Khả năng 可能形, Ý chí 意向形, Điều kiện ば形, Bị động 受身形, Sai khiến 使役形) hoặc Tính từ い/な (6–7 dạng: Hiện tại khẳng định/phủ định, Quá khứ khẳng định/phủ định, Thể nối て/で, Bổ nghĩa danh từ, Dạng phó từ). Danh từ thuần để mảng rỗng [].
- Để tach_tu_vung = [] và ngu_phap = [] (trừ khi cụm từ có điểm ngữ pháp nổi bật).

2. CÂU DÀI / MỆNH ĐỀ TIẾNG NHẬT (loai_dau_vao = "sentence"):
- tu_tieng_nhat là nguyên câu; cach_doc là toàn bộ câu bằng Hiragana có tách khoảng trắng dễ đọc; nghia_tieng_viet là bản dịch tự nhiên.
- BẮT BUỘC điền tach_tu_vung tách từng từ vựng/trợ từ/vị ngữ theo đúng thứ tự kèm dang_tu_dien, cach_doc, tu_loai, y_nghia, vai_tro.
- BẮT BUỘC điền ngu_phap liệt kê và giải thích tất cả cấu trúc ngữ pháp, trợ từ và cách chia thể xuất hiện trong câu (kèm ví dụ và bản dịch tiếng Việt).
- Để chia_the = [].

3. TỪ HOẶC CÂU TIẾNG VIỆT (loai_dau_vao = "vn_to_jp"):
- Lưu nguyên văn tiếng Việt vào van_ban_goc, đưa bản dịch tiếng Nhật tự nhiên nhất vào tu_tieng_nhat.
- Nếu kết quả là từ đơn (động từ/tính từ), điền đầy đủ tu_loai, nhom_tu, chia_the.
- Nếu kết quả là câu dài, điền đầy đủ tach_tu_vung và ngu_phap.

Yêu cầu chung:
- cum_tu_luyen_viet (BẮT BUỘC): Chọn lọc các từ/cụm từ phù hợp nhất để người học luyện viết theo nét Kanji:
  * Nếu là từ đơn ngắn: trả về 1 mục chính là từ đó (dạng từ điển gốc).
  * Nếu là câu dài (tiếng Nhật hoặc câu tiếng Việt được dịch sang tiếng Nhật): KHÔNG gom cả câu vào một mục. Hãy chia nhỏ thành 2–8 từ vựng / cụm từ trọng tâm có chứa Kanji hoặc từ khóa quan trọng (mỗi mục dài 1–5 chữ), loại bỏ trợ từ đứng riêng (は, が, を, に, で, の, と...), dấu câu và chữ cái Latin. Ví dụ câu "今日、上野公園でAV女優さんに会いました。彼女はとてもセクシーで魅力的でした。" -> tách thành các mục luyện viết: 今日, 上野公園, 女優, 会う, 彼女, 魅力的.
- giai_thich: 1 giải thích ngắn bằng tiếng Nhật trình độ N5 (không lặp lại từ gốc nếu là từ đơn), kèm phiên âm Hiragana, dịch tiếng Việt và danh sách từ vựng.
- vi_du: 1–2 câu ví dụ thực tế kèm Hiragana và dịch tiếng Việt.
- ${domainNote}`;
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
