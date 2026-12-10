import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DictionaryEntry } from '../types/dictionary';
import { deriveWritingPracticeItems, extractKanjiChars } from '../utils/japanese';
import { KanjiStrokeAnimator } from './KanjiStrokeAnimator';

interface WritingPracticePanelProps {
  entry: DictionaryEntry | null;
  customText: string | null;
  onClearCustomText: () => void;
  onOpenKanjiModal: (kanjiChars: string[], initialChar?: string) => void;
}

export function WritingPracticePanel({
  entry,
  customText,
  onClearCustomText,
  onOpenKanjiModal,
}: WritingPracticePanelProps) {
  const practiceItems = useMemo(() => deriveWritingPracticeItems(entry), [entry]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Reset to first writing phrase whenever the active dictionary entry changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [entry?.tu_tieng_nhat, entry?.van_ban_goc]);

  const safeIndex = practiceItems.length > 0 ? Math.min(selectedIndex, practiceItems.length - 1) : 0;
  const activeItem = practiceItems[safeIndex] ?? null;
  const activeText = customText ?? activeItem?.cum_tu ?? '';
  const activeKanjiChars = useMemo(() => extractKanjiChars(activeText), [activeText]);
  const showChunkSelector = !customText && practiceItems.length > 1;

  const handlePrevChunk = () => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : practiceItems.length - 1));
  };

  const handleNextChunk = () => {
    setSelectedIndex((prev) => (prev + 1) % practiceItems.length);
  };

  return (
    <section
      aria-label="Thứ tự nét viết Kanji"
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Thứ tự nét viết
          </h2>
          {showChunkSelector && (
            <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {safeIndex + 1}/{practiceItems.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {customText && (
            <button
              type="button"
              onClick={onClearCustomText}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
            >
              Về từ chính
            </button>
          )}
          {activeKanjiChars.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenKanjiModal(activeKanjiChars)}
              className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400 whitespace-nowrap"
            >
              Phân tích Hán-Việt
            </button>
          )}
        </div>
      </div>

      {/* Focused phrase switcher for multi-word / sentence results */}
      {showChunkSelector && (
        <div className="mb-4 space-y-2.5 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div
            role="tablist"
            aria-label="Chọn cụm từ luyện viết"
            className="flex flex-wrap gap-1.5"
          >
            {practiceItems.map((item, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={`${item.cum_tu}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIndex(idx)}
                  className={`rounded-md border px-2.5 py-1 font-jp text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.cum_tu}
                </button>
              );
            })}
          </div>

          {activeItem && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 truncate text-slate-600 dark:text-slate-300">
                <span className="font-jp font-semibold text-slate-900 dark:text-slate-100">
                  {activeItem.cum_tu}
                </span>
                {activeItem.cach_doc && (
                  <span className="ml-1.5 font-jp text-indigo-700 dark:text-indigo-400">
                    ({activeItem.cach_doc})
                  </span>
                )}
                {activeItem.y_nghia && (
                  <span className="ml-1.5 text-slate-500 dark:text-slate-400">
                    — {activeItem.y_nghia}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevChunk}
                  aria-label="Cụm từ luyện viết trước"
                  title="Cụm trước"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextChunk}
                  aria-label="Cụm từ luyện viết tiếp theo"
                  title="Cụm tiếp theo"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {customText && (
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Đang mô phỏng theo đoạn chữ bạn chọn:{' '}
          <span className="font-jp font-semibold text-slate-800 dark:text-slate-200">{customText}</span>
        </p>
      )}

      <KanjiStrokeAnimator
        text={activeText}
        size={104}
        autoplay
        onSelectChar={(ch) => {
          onOpenKanjiModal(activeKanjiChars.length > 0 ? activeKanjiChars : [ch], ch);
        }}
      />
    </section>
  );
}
