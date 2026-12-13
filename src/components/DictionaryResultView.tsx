import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Star,
  Tag,
  Volume2,
} from 'lucide-react';
import type { AnalysisFilterKey, DictionaryEntry } from '../types/dictionary';
import { extractKanjiChars, normalizeExamples } from '../utils/japanese';
import { getRecommendedMissingSections } from '../utils/queryIntelligence';
import { speakJapanese, speakVietnamese } from '../utils/speech';
import type { ThinkingProgressSnapshot } from '../utils/thinkingStream';
import { AgentThinkingPanel, ThinkingTraceDisclosure } from './AgentThinkingPanel';

interface DictionaryResultViewProps {
  entry: DictionaryEntry | null;
  isFavorite?: boolean;
  tag?: string;
  isLoading: boolean;
  deepThinking: boolean;
  thinkingProgress: ThinkingProgressSnapshot | null;
  loadingSection: AnalysisFilterKey | null;
  error: string | null;
  lastQuery: string;
  onRetry: () => void;
  onCancelSearch: () => void;
  onRefreshEntry: () => void;
  onToggleFavorite?: () => void;
  onUpdateTag?: (tag: string) => void;
  onLoadSection: (sectionKey: AnalysisFilterKey) => void;
  onOpenKanjiModal: (kanjiChars: string[], initialChar?: string) => void;
  onLookupTerm: (term: string) => void;
  onAskAi?: (entry: DictionaryEntry) => void;
  onNotify: (message: string) => void;
}

const PRESET_TAGS = ['JLPT', 'Công sở', 'XKLĐ', 'Hội thoại', 'Giảng dạy'] as const;

const ON_DEMAND_SECTIONS: Array<{
  key: AnalysisFilterKey;
  label: string;
}> = [
  { key: 'chia_the', label: 'Chia thể' },
  { key: 'tach_tu_vung', label: 'Tách từ' },
  { key: 'ngu_phap', label: 'Ngữ pháp' },
  { key: 'muc_do_lich_su', label: 'Kính ngữ' },
  { key: 'sac_thai', label: 'Sắc thái' },
  { key: 'giai_thich_n5', label: 'Giải thích' },
  { key: 'vi_du', label: 'Ví dụ' },
];

export function DictionaryResultView({
  entry,
  isFavorite = false,
  tag = '',
  isLoading,
  deepThinking,
  thinkingProgress,
  loadingSection,
  error,
  lastQuery,
  onRetry,
  onCancelSearch,
  onRefreshEntry,
  onToggleFavorite,
  onUpdateTag,
  onLoadSection,
  onOpenKanjiModal,
  onLookupTerm,
  onAskAi,
  onNotify,
}: DictionaryResultViewProps) {
  const [copied, setCopied] = useState(false);

  const handleSpeak = (text: string, rate = 0.9) => {
    const ok = speakJapanese(text, rate);
    if (!ok) {
      onNotify('Trình duyệt hiện tại không hỗ trợ phát âm tiếng Nhật.');
    }
  };

  const handleSpeakVi = (text: string) => {
    const ok = speakVietnamese(text);
    if (!ok) {
      onNotify('Trình duyệt hiện tại không hỗ trợ phát âm tiếng Việt.');
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Không thể sao chép vào bảng tạm.');
    }
  };

  if (isLoading) {
    const activeProgress: ThinkingProgressSnapshot = thinkingProgress ?? {
      query: lastQuery,
      phase: 'connecting',
      thoughtText: '',
      answerBuffer: '',
      startedAt: Date.now(),
    };
    return (
      <AgentThinkingPanel
        progress={activeProgress}
        deepThinking={deepThinking}
        onCancel={onCancelSearch}
      />
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#C83E2B]/30 bg-white p-6 dark:border-[#E05A47]/40 dark:bg-[#1A1918]"
      >
        <h3 className="text-sm font-semibold text-[#C83E2B] dark:text-[#F4897B]">
          Không thể hoàn tất phân tích
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          {error}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="rounded-xl border border-stone-200/90 bg-white px-6 py-14 text-center dark:border-stone-800 dark:bg-[#1A1918]">
        <BookOpen className="mx-auto h-8 w-8 text-stone-300 dark:text-stone-700" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-stone-900 dark:text-stone-100">
          Tra cứu &amp; học tiếng Nhật
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-500 dark:text-stone-400">
          Nhập từ tiếng Nhật, một câu dài hoặc tiếng Việt — xem nghĩa tức thì rồi mở rộng thêm chia thể, ngữ pháp hay ví dụ chỉ với một cú nhấp.
        </p>
      </div>
    );
  }

  const kanjiChars = extractKanjiChars(entry.tu_tieng_nhat);
  const examples = normalizeExamples(entry.vi_du);
  const explanations = entry.giai_thich ?? [];
  const conjugations = entry.chia_the ?? [];
  const tokens = entry.tach_tu_vung ?? [];
  const grammarPoints = entry.ngu_phap ?? [];
  const registers = entry.muc_do_lich_su ?? [];
  const nuance = entry.sac_thai;
  const isSentence = entry.loai_dau_vao === 'sentence' || entry.tu_tieng_nhat.length > 10;

  // Determine which optional sections aren't loaded yet and automatically prioritize them by entry type
  const missingSectionKeys = ON_DEMAND_SECTIONS.filter(({ key }) => {
    if (key === 'chia_the') return conjugations.length === 0;
    if (key === 'tach_tu_vung') return tokens.length === 0;
    if (key === 'ngu_phap') return grammarPoints.length === 0;
    if (key === 'muc_do_lich_su') return registers.length === 0;
    if (key === 'sac_thai') return !nuance;
    if (key === 'giai_thich_n5') return explanations.length === 0;
    if (key === 'vi_du') return examples.length === 0;
    return false;
  }).map((item) => item.key);

  const recommendedKeys = getRecommendedMissingSections(entry, missingSectionKeys);
  const labelByKey = new Map(ON_DEMAND_SECTIONS.map((item) => [item.key, item.label]));
  const availableOnDemandSections = recommendedKeys.map((key) => ({
    key,
    label: labelByKey.get(key) ?? key,
  }));

  return (
    <article className="rounded-xl border border-stone-200/90 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#1A1918]">
      {/* Entry Header */}
      <div className="space-y-3 border-b border-stone-100 pb-5 dark:border-stone-800/80">
        {entry.van_ban_goc && entry.van_ban_goc !== entry.tu_tieng_nhat && (
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {entry.loai_dau_vao === 'vn_to_jp' ? 'Tiếng Việt đã nhập: ' : 'Dạng đã nhập: '}
            <span className="font-medium text-stone-700 dark:text-stone-200">
              {entry.van_ban_goc}
            </span>
          </p>
        )}

        {/* Row 1: Headword + Primary Audio & Favorite */}
        <div className="flex items-start justify-between gap-3">
          <h1
            className={`font-jp font-bold tracking-tight text-stone-950 dark:text-stone-50 break-words min-w-0 ${
              isSentence ? 'text-xl sm:text-2xl leading-relaxed' : 'text-3xl sm:text-4xl leading-tight'
            }`}
          >
            {entry.tu_tieng_nhat}
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center overflow-hidden rounded-lg bg-[#C83E2B] text-white dark:bg-[#E05A47]">
              <button
                type="button"
                onClick={() => handleSpeak(entry.tu_tieng_nhat || entry.cach_doc, 0.92)}
                aria-label={`Nghe phát âm ${entry.tu_tieng_nhat}`}
                className="inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-colors hover:bg-[#A93120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white dark:hover:bg-[#CE4A38] whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Nghe</span>
              </button>
              <button
                type="button"
                onClick={() => handleSpeak(entry.tu_tieng_nhat || entry.cach_doc, 0.65)}
                title="Nghe chậm (0.65x)"
                aria-label={`Nghe phát âm chậm ${entry.tu_tieng_nhat}`}
                className="inline-flex h-9 items-center border-l border-white/20 px-2 font-mono text-[11px] font-medium transition-colors hover:bg-[#A93120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white dark:hover:bg-[#CE4A38]"
              >
                0.7x
              </button>
            </div>

            {onToggleFavorite && (
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Bỏ ghim từ yêu thích' : 'Ghim vào từ yêu thích'}
                title={isFavorite ? 'Bỏ yêu thích' : 'Lưu vào Yêu thích'}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] ${
                  isFavorite
                    ? 'border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-400'
                    : 'border-stone-200 bg-white text-stone-500 hover:bg-stone-50 hover:text-amber-500 dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-400 dark:hover:bg-stone-800'
                }`}
              >
                <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Full-width Reading · Romaji · Hán-Việt + Word Class · JLPT */}
        <div className="space-y-1.5">
          {isSentence ? (
            <div className="space-y-1 text-sm text-stone-600 dark:text-stone-300">
              {entry.cach_doc && (
                <p className="font-jp font-medium leading-relaxed text-[#1E4068] dark:text-[#86B3E6] break-words">
                  {entry.cach_doc}
                </p>
              )}
              {entry.romaji && (
                <p className="font-mono text-xs leading-relaxed text-stone-500 dark:text-stone-400 break-words">
                  {entry.romaji}
                </p>
              )}
              {entry.am_han_viet && entry.am_han_viet !== 'Không có' && (
                <p className="text-xs font-semibold tracking-wide text-stone-600 uppercase dark:text-stone-300 break-words">
                  {entry.am_han_viet}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600 dark:text-stone-300">
              {entry.cach_doc && (
                <span className="font-jp text-base font-medium text-[#1E4068] dark:text-[#86B3E6]">
                  {entry.cach_doc}
                </span>
              )}
              {entry.romaji && (
                <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                  {entry.romaji}
                </span>
              )}
              {entry.am_han_viet && entry.am_han_viet !== 'Không có' && (
                <span className="text-xs font-semibold tracking-wide text-stone-700 uppercase dark:text-stone-300">
                  Hán Việt: {entry.am_han_viet}
                </span>
              )}
            </div>
          )}

          {(entry.tu_loai || entry.cap_do_jlpt) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
              {entry.tu_loai && (
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  {entry.tu_loai}
                </span>
              )}
              {entry.cap_do_jlpt && (
                <span className="whitespace-nowrap font-mono font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                  JLPT {entry.cap_do_jlpt}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Row 3: Compact Utility Actions */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {onUpdateTag && (
            <div className="relative inline-flex items-center">
              <Tag
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-stone-400"
                aria-hidden="true"
              />
              <label htmlFor="entry-tag-select" className="sr-only">
                Gắn nhãn chủ đề
              </label>
              <select
                id="entry-tag-select"
                value={tag}
                onChange={(e) => onUpdateTag(e.target.value)}
                className="h-8 rounded-lg border border-stone-200 bg-[#FAF9F6] pl-7 pr-2.5 text-xs font-medium text-stone-700 focus:border-[#C83E2B] focus:outline-none dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300"
              >
                <option value="">Nhãn</option>
                {PRESET_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopy(entry.tu_tieng_nhat)}
            title="Sao chép chữ tiếng Nhật"
            aria-label={`Sao chép ${entry.tu_tieng_nhat}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
          </button>

          {kanjiChars.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenKanjiModal(kanjiChars)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <span>Kanji ({kanjiChars.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshEntry}
            title="Phân tích lại bằng AI (Shift + Enter)"
            aria-label={`Làm mới kết quả cho ${entry.tu_tieng_nhat}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>

          {onAskAi && (
            <button
              type="button"
              onClick={() => onAskAi(entry)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-[#1E4068] transition-colors hover:border-[#1E4068]/40 hover:bg-[#1E4068]/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-[#86B3E6] dark:hover:border-[#86B3E6]/50 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hỏi AI</span>
            </button>
          )}

          <a
            href={`https://mazii.net/vi-VN/search/word/javi/${encodeURIComponent(entry.tu_tieng_nhat)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Mở ${entry.tu_tieng_nhat} trên Mazii.net`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <span>Mazii</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Collapsible AI Reasoning Trace (only when generated via Deep Thinking) */}
      {entry.qua_trinh_suy_luan && (
        <ThinkingTraceDisclosure
          key={entry.tu_tieng_nhat}
          thoughtText={entry.qua_trinh_suy_luan}
          durationMs={entry.thoi_gian_suy_luan_ms}
        />
      )}

      {/* Primary Vietnamese Meaning & Study Note */}
      <section className="mt-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            {isSentence ? 'Bản dịch tiếng Việt' : 'Nghĩa tiếng Việt'}
          </h2>
          {entry.nghia_tieng_viet && (
            <button
              type="button"
              onClick={() => handleSpeakVi(entry.nghia_tieng_viet)}
              aria-label={`Nghe phát âm tiếng Việt: ${entry.nghia_tieng_viet}`}
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-950 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300"
            >
              <Volume2 className="h-3 w-3" aria-hidden="true" />
              <span>Nghe tiếng Việt</span>
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xl font-semibold leading-snug text-stone-950 dark:text-stone-50">
          {entry.nghia_tieng_viet}
        </p>

        {entry.ghi_chu_hoc_tap && (
          <div className="mt-4 rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-4 py-3 dark:border-stone-800 dark:bg-[#141413]">
            <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Ghi chú học tập
            </p>
            <p className="mt-1 text-[15px] leading-[1.7] text-stone-700 dark:text-stone-300">
              {entry.ghi_chu_hoc_tap}
            </p>
          </div>
        )}
      </section>

      {/* Instant 1-Click On-Demand Section Expansion Bar */}
      {availableOnDemandSections.length > 0 && (
        <section
          aria-label="Mở rộng nhanh từng mục phân tích"
          className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-4 dark:border-stone-800/80"
        >
          <span className="mr-1 text-xs font-medium text-stone-500 dark:text-stone-400">
            Mở rộng nhanh:
          </span>
          {availableOnDemandSections.map(({ key, label }) => {
            const isSectionLoading = loadingSection === key;
            return (
              <button
                key={key}
                type="button"
                disabled={loadingSection !== null}
                onClick={() => onLoadSection(key)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-stone-700 transition-colors hover:border-[#C83E2B]/40 hover:bg-white hover:text-[#C83E2B] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:border-[#E05A47]/50 dark:hover:text-[#F4897B] whitespace-nowrap shrink-0"
              >
                {isSectionLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[#C83E2B] dark:text-[#E05A47]" aria-hidden="true" />
                ) : (
                  <Plus className="h-3 w-3 text-stone-400" aria-hidden="true" />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </section>
      )}

      {/* Verb / Adjective Conjugation Table */}
      {conjugations.length > 0 && (
        <section
          aria-label="Bảng chia thể"
          className="mt-6 border-t border-stone-100 pt-5 dark:border-stone-800/80"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Bảng chia thể {entry.nhom_tu ? `(${entry.nhom_tu})` : ''}
            </h2>
            <span className="font-mono text-xs tabular-nums text-stone-400">
              {conjugations.length} dạng
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200/90 dark:border-stone-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200/90 bg-[#FAF9F6] text-xs text-stone-500 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400">
                  <th className="py-2 pl-3 pr-2 font-medium">Thể</th>
                  <th className="py-2 px-2 font-medium">Dạng chia</th>
                  <th className="py-2 px-2 font-medium hidden sm:table-cell">Cách dùng / Nghĩa</th>
                  <th className="py-2 pl-2 pr-3 font-medium text-right w-10">
                    <span className="sr-only">Nghe</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                {conjugations.map((item, idx) => (
                  <tr
                    key={`${item.ten_the}-${idx}`}
                    className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                  >
                    <td className="py-2.5 pl-3 pr-2 text-xs font-medium text-stone-600 dark:text-stone-300 align-top">
                      {item.ten_the}
                    </td>
                    <td className="py-2.5 px-2 align-top">
                      <p className="font-jp font-semibold text-stone-900 dark:text-stone-100">
                        {item.dang_chia}
                      </p>
                      {item.cach_doc && item.cach_doc !== item.dang_chia && (
                        <p className="font-jp text-xs text-[#1E4068] dark:text-[#86B3E6]">
                          {item.cach_doc}
                        </p>
                      )}
                      {item.y_nghia && (
                        <p className="mt-0.5 text-xs text-stone-500 sm:hidden dark:text-stone-400">
                          {item.y_nghia}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-stone-600 hidden sm:table-cell dark:text-stone-400 align-top">
                      {item.y_nghia || '—'}
                    </td>
                    <td className="py-2 pl-2 pr-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => handleSpeak(item.dang_chia.split('/')[0].replace(/\+\s*N/g, '').trim())}
                        aria-label={`Nghe phát âm ${item.dang_chia}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sentence Word-by-Word Token Breakdown */}
      {tokens.length > 0 && (
        <section
          aria-label="Tách từ vựng trong câu"
          className="mt-6 border-t border-stone-100 pt-5 dark:border-stone-800/80"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Tách từ vựng trong câu
            </h2>
            <span className="text-xs text-stone-400">
              Nhấn vào từ để tra chi tiết
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200/90 dark:border-stone-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200/90 bg-[#FAF9F6] text-xs text-stone-500 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400">
                  <th className="py-2 pl-3 pr-2 font-medium">Từ vựng</th>
                  <th className="py-2 px-2 font-medium">Từ loại</th>
                  <th className="py-2 pl-2 pr-3 font-medium">Ý nghĩa &amp; vai trò</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                {tokens.map((tok, idx) => {
                  const lookupTarget = tok.dang_tu_dien || tok.tu_vung;
                  return (
                    <tr
                      key={`${tok.tu_vung}-${idx}`}
                      className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                    >
                      <td className="py-2.5 pl-3 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => onLookupTerm(lookupTarget)}
                          className="font-jp font-semibold text-[#1E4068] hover:text-[#C83E2B] hover:underline text-left dark:text-[#86B3E6] dark:hover:text-[#F4897B]"
                          title={`Tra cứu chi tiết "${lookupTarget}"`}
                        >
                          {tok.tu_vung}
                        </button>
                        {tok.cach_doc && tok.cach_doc !== tok.tu_vung && (
                          <p className="font-jp text-xs text-stone-500 dark:text-stone-400">
                            {tok.cach_doc}
                          </p>
                        )}
                        {tok.dang_tu_dien && tok.dang_tu_dien !== tok.tu_vung && (
                          <p className="mt-0.5 font-jp text-[11px] text-stone-400 dark:text-stone-500">
                            Gốc: {tok.dang_tu_dien}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-xs text-stone-600 dark:text-stone-300 align-top">
                        {tok.tu_loai}
                      </td>
                      <td className="py-2.5 pl-2 pr-3 align-top">
                        <p className="text-xs font-medium text-stone-800 dark:text-stone-200">
                          {tok.y_nghia}
                        </p>
                        {tok.vai_tro && (
                          <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                            {tok.vai_tro}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Grammar Breakdown */}
      {grammarPoints.length > 0 && (
        <section
          aria-label="Phân tích ngữ pháp"
          className="mt-6 space-y-4 border-t border-stone-100 pt-5 dark:border-stone-800/80"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Phân tích ngữ pháp trong câu
            </h2>
            <span className="font-mono text-xs tabular-nums text-stone-400">
              {grammarPoints.length} điểm
            </span>
          </div>

          <div className="space-y-3.5">
            {grammarPoints.map((gp, idx) => (
              <div
                key={`${gp.cau_truc}-${idx}`}
                className="rounded-lg border border-stone-200/80 bg-[#FAF9F6] p-4 dark:border-stone-800 dark:bg-[#141413]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-jp text-sm font-bold text-stone-900 dark:text-stone-100">
                    <span className="mr-2 font-mono text-xs font-medium text-stone-400">
                      {idx + 1}.
                    </span>
                    {gp.cau_truc}
                  </h3>
                  {gp.cap_do && (
                    <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                      JLPT {gp.cap_do}
                    </span>
                  )}
                </div>

                {gp.y_nghia && (
                  <p className="mt-1 text-sm font-medium text-[#1E4068] dark:text-[#86B3E6]">
                    {gp.y_nghia}
                  </p>
                )}

                {gp.giai_thich && (
                  <p className="mt-1.5 text-[15px] leading-[1.7] text-stone-700 dark:text-stone-300">
                    {gp.giai_thich}
                  </p>
                )}

                {gp.vi_du && (
                  <div className="mt-2.5 flex items-start justify-between gap-2 border-t border-stone-200/70 pt-2.5 dark:border-stone-800">
                    <p className="font-jp text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                      <span className="font-sans font-medium text-stone-500">
                        Ví dụ:{' '}
                      </span>
                      {gp.vi_du}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSpeak(gp.vi_du?.split('(')[0].trim() ?? '')}
                      aria-label={`Nghe ví dụ ngữ pháp ${gp.cau_truc}`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-400 transition-colors hover:bg-stone-200/70 hover:text-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Politeness & Keigo Register Comparison */}
      {registers.length > 0 && (
        <section
          aria-label="Mức độ lịch sự và Kính ngữ"
          className="mt-6 border-t border-stone-100 pt-5 dark:border-stone-800/80"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Mức độ lịch sự &amp; Kính ngữ (タメ口 · 丁寧語 · 敬語)
            </h2>
            <span className="font-mono text-xs tabular-nums text-stone-400">
              {registers.length} mức độ
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200/90 dark:border-stone-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200/90 bg-[#FAF9F6] text-xs text-stone-500 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400">
                  <th className="py-2 pl-3 pr-2 font-medium w-36">Mức độ</th>
                  <th className="py-2 px-2 font-medium">Cách nói tiếng Nhật</th>
                  <th className="py-2 px-2 font-medium hidden sm:table-cell">Ngữ cảnh dùng</th>
                  <th className="py-2 pl-2 pr-3 font-medium text-right w-10">
                    <span className="sr-only">Nghe</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                {registers.map((reg, idx) => (
                  <tr
                    key={`${reg.muc_do}-${idx}`}
                    className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                  >
                    <td className="py-2.5 pl-3 pr-2 text-xs font-semibold text-[#1E4068] dark:text-[#86B3E6] align-top">
                      {reg.muc_do}
                    </td>
                    <td className="py-2.5 px-2 align-top">
                      <p className="font-jp font-medium text-stone-900 dark:text-stone-100">
                        {reg.cau_tieng_nhat}
                      </p>
                      {reg.cach_doc && reg.cach_doc !== reg.cau_tieng_nhat && (
                        <p className="font-jp text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          {reg.cach_doc}
                        </p>
                      )}
                      {reg.tinh_huong && (
                        <p className="mt-1 text-xs text-stone-500 sm:hidden dark:text-stone-400">
                          {reg.tinh_huong}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-stone-600 hidden sm:table-cell dark:text-stone-400 align-top">
                      {reg.tinh_huong || '—'}
                    </td>
                    <td className="py-2 pl-2 pr-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => handleSpeak(reg.cau_tieng_nhat)}
                        aria-label={`Nghe câu mức độ ${reg.muc_do}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Nuance, Synonyms, Antonyms & Common Mistakes */}
      {nuance && (
        <section
          aria-label="Sắc thái từ đồng nghĩa và lỗi thường gặp"
          className="mt-6 space-y-4 border-t border-stone-100 pt-5 dark:border-stone-800/80"
        >
          <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Sắc thái · Đồng nghĩa &amp; Trái nghĩa
          </h2>

          {nuance.dong_nghia && nuance.dong_nghia.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Từ đồng nghĩa (類義語)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {nuance.dong_nghia.map((syn, idx) => (
                  <div
                    key={`${syn.tu}-${idx}`}
                    className="rounded-lg border border-stone-200/80 bg-[#FAF9F6] p-3 dark:border-stone-800 dark:bg-[#141413]"
                  >
                    <div className="flex items-baseline gap-2">
                      <button
                        type="button"
                        onClick={() => onLookupTerm(syn.tu)}
                        className="font-jp text-sm font-bold text-[#1E4068] hover:text-[#C83E2B] hover:underline dark:text-[#86B3E6] dark:hover:text-[#F4897B]"
                      >
                        {syn.tu}
                      </button>
                      {syn.cach_doc && (
                        <span className="font-jp text-xs text-stone-500 dark:text-stone-400">
                          {syn.cach_doc}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                      {syn.khac_biet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {nuance.trai_nghia && nuance.trai_nghia.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Từ trái nghĩa (対義語)
              </p>
              <div className="flex flex-wrap gap-2">
                {nuance.trai_nghia.map((ant, idx) => (
                  <button
                    key={`${ant.tu}-${idx}`}
                    type="button"
                    onClick={() => onLookupTerm(ant.tu)}
                    className="inline-flex items-baseline gap-1.5 rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-3 py-1.5 text-left transition-colors hover:border-[#C83E2B]/40 dark:border-stone-800 dark:bg-[#141413]"
                  >
                    <span className="font-jp text-xs font-bold text-stone-900 dark:text-stone-100">
                      {ant.tu}
                    </span>
                    {ant.cach_doc && (
                      <span className="font-jp text-[11px] text-stone-500 dark:text-stone-400">
                        ({ant.cach_doc})
                      </span>
                    )}
                    {ant.nghia && (
                      <span className="text-xs text-stone-600 dark:text-stone-300">
                        — {ant.nghia}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nuance.luu_y_sai && (
            <div className="rounded-lg border border-[#C83E2B]/25 bg-[#C83E2B]/[0.05] px-4 py-3 dark:border-[#E05A47]/30 dark:bg-[#E05A47]/10">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#A93120] dark:text-[#F4897B]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Lưu ý lỗi sai thường gặp (誤用注意)</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                {nuance.luu_y_sai}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Japanese Explanations */}
      {explanations.length > 0 && (
        <section className="mt-6 space-y-5 border-t border-stone-100 pt-5 dark:border-stone-800/80">
          <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Giải thích
          </h2>

          {explanations.map((exp, idx) => (
            <div key={idx} className="space-y-2.5">
              {explanations.length > 1 && (
                <p className="font-mono text-xs text-stone-400">Nghĩa {idx + 1}</p>
              )}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-jp text-base font-medium leading-relaxed text-stone-900 dark:text-stone-100">
                    {exp.giai_thich_tieng_nhat}
                  </p>
                  {exp.phien_am_hiragana && (
                    <p className="mt-1 font-jp text-xs leading-relaxed text-[#1E4068] dark:text-[#86B3E6]">
                      {exp.phien_am_hiragana}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleSpeak(exp.giai_thich_tieng_nhat)}
                  aria-label="Nghe câu giải thích tiếng Nhật"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-[15px] leading-[1.72] text-stone-700 dark:text-stone-300">
                {exp.giai_thich_tieng_viet}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Examples */}
      {examples.length > 0 && (
        <section className="mt-6 space-y-3 border-t border-stone-100 pt-5 dark:border-stone-800/80">
          <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Ví dụ sử dụng
          </h2>
          <div className="space-y-4">
            {examples.map((ex, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-jp text-[15px] font-medium leading-[1.65] text-stone-900 dark:text-stone-100">
                    {ex.vi_du_tieng_nhat}
                  </p>
                  {ex.phien_am_hiragana && (
                    <p className="font-jp text-xs leading-relaxed text-[#1E4068] dark:text-[#86B3E6]">
                      {ex.phien_am_hiragana}
                    </p>
                  )}
                  <p className="text-[15px] leading-[1.65] text-stone-600 dark:text-stone-300">
                    {ex.vi_du_tieng_viet}
                  </p>
                </div>
                {ex.vi_du_tieng_nhat && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(ex.vi_du_tieng_nhat)}
                    aria-label={`Nghe câu ví dụ ${idx + 1}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-[#E05A47]"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
