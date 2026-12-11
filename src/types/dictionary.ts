export type AppView = 'dictionary' | 'scenarios' | 'flashcards';
export type FlashcardMode = 'kanji' | 'reading';
export type StudyInputType = 'word' | 'sentence' | 'vn_to_jp';

export type AnalysisFilterKey =
  | 'chia_the'
  | 'tach_tu_vung'
  | 'ngu_phap'
  | 'giai_thich_n5'
  | 'vi_du'
  | 'luyen_viet'
  | 'muc_do_lich_su'
  | 'sac_thai';

export type AnalysisFilters = Record<AnalysisFilterKey, boolean>;

export const DEFAULT_ANALYSIS_FILTERS: AnalysisFilters = {
  chia_the: false,
  tach_tu_vung: false,
  ngu_phap: false,
  giai_thich_n5: false,
  vi_du: false,
  luyen_viet: false,
  muc_do_lich_su: false,
  sac_thai: false,
};

export interface RelatedVocabItem {
  tu_vung: string;
  cach_doc: string;
  y_nghia: string;
}

export interface ExplanationItem {
  giai_thich_tieng_nhat: string;
  phien_am_hiragana: string;
  giai_thich_tieng_viet: string;
  danh_sach_tat_ca_tu_vung: RelatedVocabItem[];
}

export interface ExampleSentence {
  vi_du_tieng_nhat: string;
  phien_am_hiragana?: string;
  vi_du_tieng_viet: string;
}

export interface ConjugationItem {
  ten_the: string;
  dang_chia: string;
  cach_doc: string;
  y_nghia?: string;
}

export interface SentenceTokenItem {
  tu_vung: string;
  dang_tu_dien?: string;
  cach_doc: string;
  tu_loai: string;
  y_nghia: string;
  vai_tro?: string;
}

export interface GrammarPointItem {
  cau_truc: string;
  cap_do?: string;
  y_nghia: string;
  giai_thich: string;
  vi_du?: string;
}

export interface WritingPracticeItem {
  cum_tu: string;
  cach_doc?: string;
  y_nghia?: string;
}

export interface RegisterComparisonItem {
  muc_do: string;
  cau_tieng_nhat: string;
  cach_doc: string;
  tinh_huong: string;
}

export interface SynonymItem {
  tu: string;
  cach_doc: string;
  khac_biet: string;
}

export interface AntonymItem {
  tu: string;
  cach_doc: string;
  nghia: string;
}

export interface NuanceAnalysis {
  dong_nghia?: SynonymItem[];
  trai_nghia?: AntonymItem[];
  luu_y_sai?: string;
}

export interface DictionaryEntry {
  tu_tieng_nhat: string;
  cach_doc: string;
  am_han_viet: string;
  nghia_tieng_viet: string;
  giai_thich: ExplanationItem[];
  vi_du?: ExampleSentence | ExampleSentence[];
  // Enhanced Japanese study-reference fields (optional for backward compatibility with v1/v2 history)
  loai_dau_vao?: StudyInputType;
  van_ban_goc?: string;
  romaji?: string;
  tu_loai?: string;
  nhom_tu?: string;
  cap_do_jlpt?: string;
  ghi_chu_hoc_tap?: string;
  chia_the?: ConjugationItem[];
  tach_tu_vung?: SentenceTokenItem[];
  ngu_phap?: GrammarPointItem[];
  cum_tu_luyen_viet?: WritingPracticeItem[];
  muc_do_lich_su?: RegisterComparisonItem[];
  sac_thai?: NuanceAnalysis;
  bo_loc_ap_dung?: AnalysisFilterKey[];
  qua_trinh_suy_luan?: string;
  thoi_gian_suy_luan_ms?: number;
}

export interface HistoryItem {
  tu: string;
  data: DictionaryEntry;
  savedAt?: number;
  isFavorite?: boolean;
  tag?: string;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsCardState {
  word: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: number;
  lastReviewedAt?: number;
  lapses: number;
}

export type ScenarioCategoryId =
  | 'xkld_life'
  | 'office_it'
  | 'student_school'
  | 'jp_to_vn';

export interface ScenarioPhrase {
  id: string;
  category: ScenarioCategoryId;
  subtopic: string;
  japanese: string;
  reading: string;
  vietnamese: string;
  register: string;
  note: string;
}

export interface RoleplayScenario {
  id: string;
  category: ScenarioCategoryId;
  title: string;
  subtitle: string;
  partnerRole: string;
  userGoal: string;
  openingJp: string;
  openingReading: string;
  openingVi: string;
  suggestedReplies: Array<{ text: string; hint: string }>;
  direction: 'jp_practice' | 'vn_practice';
}

export interface RoleplayTurn {
  id: string;
  speaker: 'ai' | 'user';
  textJp: string;
  reading?: string;
  textVi?: string;
  feedbackTip?: string;
  naturalSuggestion?: string;
}

export interface KanjiDetail {
  kanji: string;
  mean: string[];
  kun?: string[];
  on?: string[];
  detail: string;
  level?: string[];
  stroke_count?: string;
}

export interface StrokePathData {
  id: string;
  d: string;
}

export interface StrokeNumberData {
  label: string;
  x: number;
  y: number;
}

export interface ParsedKanjiSvg {
  viewBox: string;
  strokes: StrokePathData[];
  numbers: StrokeNumberData[];
}
