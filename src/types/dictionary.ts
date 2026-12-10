export type SearchMode = 'tra-tu' | 'jp-vn' | 'vn-jp';
export type DictionaryDomain = 'general' | 'it';
export type AppView = 'dictionary' | 'flashcards';
export type FlashcardMode = 'kanji' | 'reading';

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

export interface DictionaryEntry {
  tu_tieng_nhat: string;
  cach_doc: string;
  am_han_viet: string;
  nghia_tieng_viet: string;
  giai_thich: ExplanationItem[];
  vi_du?: ExampleSentence | ExampleSentence[];
}

export interface HistoryItem {
  tu: string;
  data: DictionaryEntry;
  savedAt?: number;
}

export interface TranslationResult {
  tuGoc: string;
  direction: 'jp-vn' | 'vn-jp';
  ketQuaDich: string;
  cachDoc?: string;
  romaji?: string;
  ghiChu?: string;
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
