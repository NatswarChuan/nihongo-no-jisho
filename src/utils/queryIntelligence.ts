import type {
  AnalysisFilterKey,
  DictionaryEntry,
} from '../types/dictionary';
import { isJapaneseText } from './japanese';

export type QueryDirection = 'jp_to_vi' | 'vi_to_jp' | 'mixed';
export type QueryGranularity = 'word' | 'sentence';
export type AutoDetectedContext =
  | 'it'
  | 'business_keigo'
  | 'daily_xkld'
  | 'academic'
  | 'general';

export interface QueryIntelligence {
  direction: QueryDirection;
  granularity: QueryGranularity;
  context: AutoDetectedContext;
  directionLabel: string;
  contextLabel: string;
  summaryLabel: string;
  promptHint: string;
}

const IT_KEYWORDS = [
  // Japanese IT / BrSE terms
  '仕様', '設計', '結合', '単体', '障害', '保守', '運用', '本番', '環境', '移行',
  '要件', '定義', '開発', '実装', '改修', '検証', '品質', '権限', '認証', '暗号',
  '基盤', '構成', '遅延', '冗長', '同期', '非同期', '排他', '例外', '監視', '負荷',
  'デプロイ', 'リリース', 'レビュー', 'テスト', 'バグ', 'サーバー', 'サーバ', 'クラウド',
  'データベース', 'フロントエンド', 'バックエンド', 'インフラ', 'ネットワーク', 'セキュリティ',
  'アルゴリズム', 'フレームワーク', 'ライブラリ', 'コンテナ', 'パイプライン', 'タスク', 'チケット',
  'スプリント', 'プルリク', 'マージ', 'コミット', 'ブランチ', 'ログ', 'キャッシュ', 'メモリ',
  // Vietnamese / English IT terms
  'api', 'sdk', 'sql', 'git', 'ci/cd', 'docker', 'kubernetes', 'server', 'deploy', 'release',
  'bug', 'debug', 'merge', 'pull request', 'frontend', 'backend', 'database', 'brse', 'comtor',
  'đặc tả', 'kiểm thử', 'triển khai', 'bảo trì', 'mã nguồn', 'hệ thống', 'lỗi phần mềm',
  'cơ sở dữ liệu', 'máy chủ', 'yêu cầu kỹ thuật',
];

const BUSINESS_KEIGO_KEYWORDS = [
  'お疲れ', 'お先に', '失礼', '承知', 'かしこまり', '申し訳', '恐れ入り', 'お世話',
  'よろしく', 'お願いいたし', 'ご確認', 'ご検討', 'ご連絡', 'ご共有', 'ご対応',
  '報連相', '稟議', '納期', '見積', '請求', '契約', '取引先', '上司', '部下',
  '会議', '議事録', '進捗', '報告', '相談', '面接', '履歴書', '志望動機', '残業',
  'kính ngữ', 'sếp', 'khách hàng', 'đối tác', 'báo cáo', 'họp', 'phỏng vấn', 'hợp đồng',
  'xin lỗi khách', 'tiến độ', 'công ty',
];

const DAILY_XKLD_KEYWORDS = [
  '在留', '市役所', '区役所', '住民票', '健康保険', '年金', '確定申告', '銀行', '口座',
  '病院', '診察', '処方箋', '薬局', '熱', '頭痛', '腹痛', 'アレルギー', '救急',
  '安全', '保護具', 'ヘルメット', '手袋', '点呼', '作業', '工場', '機械', '危険',
  'シフト', '有給', '欠勤', '遅刻', '早退', '寮', 'ゴミ', '分別', '電車', '乗り換え',
  'xin nghỉ', 'bị sốt', 'đau đầu', 'bệnh viện', 'khám bệnh', 'bảo hộ', 'an toàn lao động',
  'thẻ ngoại kiều', 'công xưởng', 'tăng ca', 'nhà ga', 'rác thải', 'phở', 'bánh mì',
];

const ACADEMIC_KEYWORDS = [
  '敬語', '尊敬語', '謙譲語', '丁寧語', '受身', '使役', '自動詞', '他動詞',
  '類義語', '対義語', '文法', '助詞', '語源', 'ニュアンス', '品詞', '活用',
  'ngữ pháp', 'trợ từ', 'tự động từ', 'tha động từ', 'đồng nghĩa', 'trái nghĩa',
  'sắc thái', 'hán việt', 'bộ thủ', 'jlpt',
];

const SENTENCE_PUNCTUATION = /[。！？!?、,]/;
const JAPANESE_PARTICLE_PATTERNS = /(は|が|を|に|で|へ|と|から|まで|ので|のに|けど|けれど|ます|でした|ている|ていた|たいです|ください)/;

function matchesAnyKeyword(lowerText: string, rawText: string, list: readonly string[]): boolean {
  for (const kw of list) {
    if (/[a-z]/i.test(kw)) {
      if (lowerText.includes(kw)) return true;
    } else if (rawText.includes(kw)) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministically analyzes any Japanese or Vietnamese input in 0ms so the app
 * adapts its AI guidance, UI hints, and study tools automatically without forcing
 * users to pick rigid persona profiles.
 */
export function detectQueryIntelligence(rawQuery: string): QueryIntelligence {
  const query = rawQuery.trim();
  if (!query) {
    return {
      direction: 'jp_to_vi',
      granularity: 'word',
      context: 'general',
      directionLabel: 'Nhật ↔ Việt',
      contextLabel: 'Thông dụng',
      summaryLabel: 'Tự nhận diện Nhật ↔ Việt',
      promptHint:
        'Tự động giải thích rõ ràng, chuẩn xác, cân bằng giữa học tập, giao tiếp đời sống và công việc.',
    };
  }

  const hasJp = isJapaneseText(query);
  const hasLatinOrVi = /[A-Za-zÀ-ỹ]/.test(query);
  const hasViDiacritics = /[À-ỹđĐ]/.test(query);

  let direction: QueryDirection = 'jp_to_vi';
  if (hasJp && !hasViDiacritics && !/[a-zA-Z]{4,}/.test(query)) {
    direction = 'jp_to_vi';
  } else if (!hasJp && hasLatinOrVi) {
    direction = 'vi_to_jp';
  } else if (hasJp && hasLatinOrVi) {
    direction = hasViDiacritics ? 'mixed' : 'jp_to_vi';
  }

  const wordTokens = query.split(/\s+/).filter(Boolean);
  let granularity: QueryGranularity = 'word';
  if (direction === 'jp_to_vi') {
    if (
      query.length >= 10 ||
      SENTENCE_PUNCTUATION.test(query) ||
      (query.length >= 6 && JAPANESE_PARTICLE_PATTERNS.test(query))
    ) {
      granularity = 'sentence';
    }
  } else {
    if (wordTokens.length >= 4 || SENTENCE_PUNCTUATION.test(query)) {
      granularity = 'sentence';
    }
  }

  const lower = query.toLowerCase();
  let context: AutoDetectedContext = 'general';
  if (matchesAnyKeyword(lower, query, IT_KEYWORDS)) {
    context = 'it';
  } else if (matchesAnyKeyword(lower, query, BUSINESS_KEIGO_KEYWORDS)) {
    context = 'business_keigo';
  } else if (matchesAnyKeyword(lower, query, DAILY_XKLD_KEYWORDS)) {
    context = 'daily_xkld';
  } else if (matchesAnyKeyword(lower, query, ACADEMIC_KEYWORDS)) {
    context = 'academic';
  }

  const directionLabel =
    direction === 'vi_to_jp'
      ? 'Việt → Nhật'
      : direction === 'mixed'
        ? 'Song ngữ Nhật–Việt'
        : granularity === 'sentence'
          ? 'Phân tích câu Nhật'
          : 'Nhật → Việt';

  const contextLabelMap: Record<AutoDetectedContext, string> = {
    it: 'Công nghệ · IT',
    business_keigo: 'Công sở · Kính ngữ',
    daily_xkld: 'Đời sống & Công việc',
    academic: 'Ngôn ngữ & Học thuật',
    general: granularity === 'sentence' ? 'Câu giao tiếp' : 'Từ vựng',
  };

  const promptHintMap: Record<AutoDetectedContext, string> = {
    it: 'Nội dung thuộc lĩnh vực Công nghệ Thông tin (IT / phần mềm / BrSE): ưu tiên nghĩa kỹ thuật chuẩn ngành công nghệ trước, ghi chú ngắn gọn cách dùng trong tài liệu spec, cuộc họp dự án hoặc báo cáo sự cố.',
    business_keigo:
      'Nội dung liên quan công sở / giao tiếp lịch sự: chú trọng phân biệt mức độ lịch sự (タメ口 · 丁寧語 · 敬語) và bối cảnh nói với sếp, đồng nghiệp hay khách hàng.',
    daily_xkld:
      'Nội dung gắn với đời sống, sức khỏe, thủ tục hoặc môi trường làm việc tại Nhật: giải thích trực tiếp, dễ nhớ, ưu tiên cách nói lịch sự tự nhiên dùng được ngay.',
    academic:
      'Nội dung mang tính học thuật / ngữ pháp / sắc thái: giải thích chính xác bản chất ngôn ngữ, so sánh tinh tế sắc thái và tránh diễn giải mơ hồ.',
    general:
      'Giải thích rõ ràng, chuẩn xác, tự nhiên cho cả người học tiếng Nhật lẫn người Nhật đối chiếu tiếng Việt; giữ ghi chú học tập ngắn gọn, dễ áp dụng.',
  };

  const contextLabel = contextLabelMap[context];
  const summaryLabel =
    context === 'general'
      ? directionLabel
      : `${directionLabel} · ${contextLabel}`;

  return {
    direction,
    granularity,
    context,
    directionLabel,
    contextLabel,
    summaryLabel,
    promptHint: promptHintMap[context],
  };
}

/**
 * Returns missing optional analysis sections ordered by relevance to the current entry
 * so the 1-click quick-expand strip adapts automatically to verbs, sentences, nouns,
 * and business/daily phrases without requiring manual profile configuration.
 */
export function getRecommendedMissingSections(
  entry: DictionaryEntry,
  allMissing: AnalysisFilterKey[]
): AnalysisFilterKey[] {
  if (allMissing.length <= 1) return allMissing;

  const missingSet = new Set<AnalysisFilterKey>(allMissing);
  const wordClass = `${entry.tu_loai ?? ''} ${entry.nhom_tu ?? ''}`.toLowerCase();
  const isSentence =
    entry.loai_dau_vao === 'sentence' ||
    entry.tu_tieng_nhat.length >= 10 ||
    SENTENCE_PUNCTUATION.test(entry.tu_tieng_nhat);
  const isConjugatable =
    !isSentence &&
    (wordClass.includes('động từ') ||
      wordClass.includes('tính từ') ||
      wordClass.includes('nhóm i') ||
      wordClass.includes('nhóm ii') ||
      wordClass.includes('nhóm iii') ||
      wordClass.includes('ichidan') ||
      wordClass.includes('godan'));

  const intel = detectQueryIntelligence(entry.van_ban_goc || entry.tu_tieng_nhat);

  let priorityOrder: AnalysisFilterKey[];
  if (isSentence) {
    priorityOrder = [
      'tach_tu_vung',
      'ngu_phap',
      'muc_do_lich_su',
      'luyen_viet',
      'vi_du',
      'giai_thich_n5',
      'sac_thai',
      'chia_the',
    ];
  } else if (intel.context === 'business_keigo' || intel.context === 'daily_xkld') {
    priorityOrder = [
      'muc_do_lich_su',
      'vi_du',
      'sac_thai',
      'chia_the',
      'giai_thich_n5',
      'ngu_phap',
      'luyen_viet',
      'tach_tu_vung',
    ];
  } else if (isConjugatable) {
    priorityOrder = [
      'chia_the',
      'vi_du',
      'muc_do_lich_su',
      'sac_thai',
      'giai_thich_n5',
      'ngu_phap',
      'luyen_viet',
      'tach_tu_vung',
    ];
  } else {
    priorityOrder = [
      'vi_du',
      'sac_thai',
      'muc_do_lich_su',
      'giai_thich_n5',
      'luyen_viet',
      'ngu_phap',
      'tach_tu_vung',
      'chia_the',
    ];
  }

  // Hide obviously irrelevant single-section buttons for cleaner UI (e.g. chia_the on long sentences, tach_tu_vung on 1-word entries)
  const filtered = priorityOrder.filter((key) => {
    if (!missingSet.has(key)) return false;
    if (isSentence && key === 'chia_the') return false;
    if (!isSentence && entry.tu_tieng_nhat.length <= 4 && key === 'tach_tu_vung') return false;
    return true;
  });

  // Fallback to all missing if everything was filtered
  return filtered.length > 0 ? filtered : allMissing;
}

/**
 * Automatically adapts primary UI chrome to bilingual Japanese cues when
 * the browser's locale is Japanese, with zero manual setup required.
 */
export function isJapaneseBrowserLocale(): boolean {
  if (typeof navigator === 'undefined') return false;
  const lang = (navigator.language || '').toLowerCase();
  return lang.startsWith('ja');
}
