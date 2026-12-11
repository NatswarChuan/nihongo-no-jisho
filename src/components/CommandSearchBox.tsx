import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Camera, Clock, PenTool, Search, Square, X } from 'lucide-react';
import type {
  AnalysisFilterKey,
  AnalysisFilters,
  HistoryItem,
  KanjiDetail,
} from '../types/dictionary';
import { searchLocalKanji } from '../services/api';
import {
  detectQueryIntelligence,
  isJapaneseBrowserLocale,
} from '../utils/queryIntelligence';
import { AnalysisFilterBar } from './AnalysisFilterBar';

const UNIVERSAL_QUICK_QUERIES = [
  '食べる',
  '仕様書',
  '在留カード',
  '図書館で日本語を勉強しています',
  'Xin phép nghỉ làm',
] as const;

interface CommandSearchBoxProps {
  queryInput: string;
  onQueryChange: (value: string) => void;
  onSubmitSearch: (term: string) => void;
  onCancelSearch: () => void;
  isLoading: boolean;
  deepThinking: boolean;
  onToggleDeepThinking: () => void;
  filters: AnalysisFilters;
  onToggleFilter: (key: AnalysisFilterKey) => void;
  onSelectFilterPreset: (preset: 'fast' | 'all') => void;
  history: HistoryItem[];
  onSelectHistory: (item: HistoryItem) => void;
  onOpenHandwriting: () => void;
  onOpenOcr: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

export function CommandSearchBox({
  queryInput,
  onQueryChange,
  onSubmitSearch,
  onCancelSearch,
  isLoading,
  deepThinking,
  onToggleDeepThinking,
  filters,
  onToggleFilter,
  onSelectFilterPreset,
  history,
  onSelectHistory,
  onOpenHandwriting,
  onOpenOcr,
  inputRef,
}: CommandSearchBoxProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [localKanjiMatches, setLocalKanjiMatches] = useState<KanjiDetail[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const trimmed = queryInput.trim();
  const isJaLocale = isJapaneseBrowserLocale();
  const queryIntel = useMemo(() => detectQueryIntelligence(trimmed), [trimmed]);
  const placeholder = isJaLocale
    ? '日本語またはベトナム語の単語・文章を入力…'
    : 'Nhập từ, câu tiếng Nhật hoặc tiếng Việt…';
  const searchCta = isJaLocale ? '検索 · Tra cứu' : 'Tra cứu';

  const historyMatches = useMemo(() => {
    if (!trimmed) return [];
    const lower = trimmed.toLowerCase();
    return [...history]
      .reverse()
      .filter(
        (item) =>
          item.tu.toLowerCase().includes(lower) ||
          item.data.cach_doc.toLowerCase().includes(lower) ||
          item.data.nghia_tieng_viet.toLowerCase().includes(lower) ||
          (item.data.van_ban_goc ?? '').toLowerCase().includes(lower)
      )
      .slice(0, 4);
  }, [history, trimmed]);

  useEffect(() => {
    let cancelled = false;
    if (!trimmed || trimmed.length > 16) {
      setLocalKanjiMatches([]);
      return;
    }

    searchLocalKanji(trimmed, 4).then((items) => {
      if (!cancelled) {
        setLocalKanjiMatches(items);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [trimmed]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const hasSuggestions =
    isDropdownOpen &&
    trimmed.length > 0 &&
    !isLoading &&
    (historyMatches.length > 0 || localKanjiMatches.length > 0);

  return (
    <section
      ref={containerRef}
      aria-label="Thanh tìm kiếm từ điển"
      className="rounded-xl border border-stone-200/90 bg-white p-3.5 sm:p-4 dark:border-stone-800 dark:bg-[#1A1918]"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setIsDropdownOpen(false);
          onSubmitSearch(queryInput);
        }}
        className="space-y-3"
      >
        {/* Main search input row */}
        <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="dictionary-search-input" className="sr-only">
              Nhập từ, câu tiếng Nhật hoặc tiếng Việt
            </label>
            <input
              ref={inputRef}
              id="dictionary-search-input"
              type="text"
              value={queryInput}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setIsDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (isLoading) {
                    onCancelSearch();
                  } else {
                    setIsDropdownOpen(false);
                  }
                }
              }}
              placeholder={placeholder}
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6]/70 pl-3.5 pr-9 font-jp text-sm text-stone-900 placeholder:font-sans placeholder:text-stone-400 focus:border-[#C83E2B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/15 dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-[#E05A47] dark:focus:bg-[#1A1918]"
            />

            {queryInput.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange('');
                  setIsDropdownOpen(false);
                  inputRef.current?.focus();
                }}
                aria-label="Xóa nội dung tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-200/70 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {/* Instant 0ms Local Autocomplete Dropdown */}
            {hasSuggestions && (
              <div
                role="listbox"
                aria-label="Gợi ý tức thì"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg dark:border-stone-800 dark:bg-[#1A1918]"
              >
                {historyMatches.length > 0 && (
                  <div className="p-1.5">
                    <p className="px-2.5 py-1 text-[11px] font-medium text-stone-400 dark:text-stone-500">
                      Đã lưu cục bộ (mở ngay)
                    </p>
                    {historyMatches.map((item) => (
                      <button
                        key={item.tu}
                        type="button"
                        onClick={() => {
                          setIsDropdownOpen(false);
                          onSelectHistory(item);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-stone-100/80 dark:hover:bg-stone-800/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
                          <span className="font-jp text-sm font-semibold text-stone-900 truncate dark:text-stone-100">
                            {item.tu}
                          </span>
                          {item.data.cach_doc && (
                            <span className="font-jp text-xs text-[#1E4068] truncate dark:text-[#86B3E6]">
                              {item.data.cach_doc}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-stone-500 truncate max-w-[42%] dark:text-stone-400">
                          {item.data.nghia_tieng_viet}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {localKanjiMatches.length > 0 && (
                  <div className="border-t border-stone-100 p-1.5 dark:border-stone-800">
                    <p className="px-2.5 py-1 text-[11px] font-medium text-stone-400 dark:text-stone-500">
                      Kanji Hán-Việt khớp nhanh
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {localKanjiMatches.map((k) => (
                        <button
                          key={k.kanji}
                          type="button"
                          onClick={() => {
                            setIsDropdownOpen(false);
                            onQueryChange(k.kanji);
                            onSubmitSearch(k.kanji);
                          }}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-stone-100/80 dark:hover:bg-stone-800/70"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-stone-200 bg-[#FAF9F6] font-jp text-base font-bold text-stone-900 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100">
                            {k.kanji}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-stone-800 truncate dark:text-stone-200">
                              {k.mean.join(', ')}
                            </p>
                            <p className="font-jp text-[11px] text-stone-500 truncate dark:text-stone-400">
                              {[...(k.on ?? []).slice(0, 2), ...(k.kun ?? []).slice(0, 1)].join(' · ') || '—'}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHandwriting}
              aria-label="Mở bảng vẽ chữ Kanji viết tay"
              title="Vẽ chữ viết tay"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              <PenTool className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenOcr}
              aria-label="Trích xuất chữ tiếng Nhật từ hình ảnh"
              title="Nhận dạng chữ từ ảnh (OCR)"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </button>

            {isLoading ? (
              <button
                type="button"
                onClick={onCancelSearch}
                className="inline-flex h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-[#C83E2B]/30 bg-[#C83E2B]/10 px-4 text-xs font-semibold text-[#C83E2B] transition-colors hover:bg-[#C83E2B]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-[#E05A47]/40 dark:bg-[#E05A47]/15 dark:text-[#F4897B] whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Dừng</span>
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-4.5 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] focus-visible:ring-offset-2 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{searchCta}</span>
              </button>
            )}
          </div>
        </div>

        {/* User-controlled Analysis Filter Bar */}
        <AnalysisFilterBar
          filters={filters}
          disabled={isLoading}
          onToggleFilter={onToggleFilter}
          onSelectPreset={onSelectFilterPreset}
        />

        {/* Adaptive footer: live auto-detection cue or universal quick examples + Deep Thinking toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-stone-800/80">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400 min-w-0">
            {trimmed ? (
              <p className="truncate">
                <span>Tự nhận diện: </span>
                <span className="font-medium text-[#1E4068] dark:text-[#86B3E6]">
                  {queryIntel.summaryLabel}
                </span>
              </p>
            ) : (
              <>
                <span className="text-[11px] text-stone-400 dark:text-stone-500">
                  Thử nhanh:
                </span>
                {UNIVERSAL_QUICK_QUERIES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      onQueryChange(sample);
                      onSubmitSearch(sample);
                    }}
                    className="font-jp text-[11px] text-stone-600 underline decoration-stone-300 underline-offset-2 transition-colors hover:text-[#C83E2B] hover:decoration-[#C83E2B] dark:text-stone-300 dark:decoration-stone-700 dark:hover:text-[#F4897B]"
                  >
                    {sample}
                  </button>
                ))}
              </>
            )}
          </div>

          <button
            type="button"
            disabled={isLoading}
            aria-pressed={deepThinking}
            onClick={onToggleDeepThinking}
            title="Bật chế độ suy luận chuyên sâu để xem chuỗi suy nghĩ trực tiếp của AI (chậm hơn chế độ tra nhanh)"
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] disabled:opacity-50 whitespace-nowrap shrink-0 ${
              deepThinking
                ? 'border-[#C83E2B]/40 bg-[#C83E2B]/[0.07] text-[#A93120] dark:border-[#E05A47]/45 dark:bg-[#E05A47]/15 dark:text-[#F4897B]'
                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deepThinking ? 'Suy luận sâu: Bật' : 'Chế độ nhanh'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
