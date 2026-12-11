import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DictionaryEntry } from '../types/dictionary';
import { deriveWritingPracticeItems, extractDrawableChars, extractKanjiChars } from '../utils/japanese';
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
  const drawableCount = useMemo(() => extractDrawableChars(activeText).length, [activeText]);
  const showChunkSelector = !customText && practiceItems.length > 1;

  // Keep 3-char words neatly on 1 horizontal row inside the 370px panel
  const tileSize = drawableCount >= 3 ? 88 : 108;

  const handlePrevChunk = () => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : practiceItems.length - 1));
  };

  const handleNextChunk = () => {
    setSelectedIndex((prev) => (prev + 1) % practiceItems.length);
  };

  return (
    <section
      aria-label="Thứ tự nét viết Kanji"
      className="rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 dark:border-stone-800 dark:bg-[#1A1918]"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
            Thứ tự nét viết
          </h2>
          {showChunkSelector && (
            <span className="font-mono text-xs tabular-nums text-stone-400 dark:text-stone-500">
              {safeIndex + 1}/{practiceItems.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {customText && (
            <button
              type="button"
              onClick={onClearCustomText}
              className="text-xs font-medium text-stone-500 hover:text-stone-800 hover:underline dark:text-stone-400 dark:hover:text-stone-200 whitespace-nowrap"
            >
              Về từ chính
            </button>
          )}
          {activeKanjiChars.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenKanjiModal(activeKanjiChars)}
              className="text-xs font-medium text-[#C83E2B] hover:underline dark:text-[#E05A47] whitespace-nowrap"
            >
              Chi tiết Kanji
            </button>
          )}
        </div>
      </div>

      {/* Focused phrase switcher for multi-word / sentence results */}
      {showChunkSelector && (
        <div className="mb-4 space-y-2.5 border-b border-stone-100 pb-3.5 dark:border-stone-800/80">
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
                  className={`rounded-md border px-2.5 py-1 font-jp text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] ${
                    isSelected
                      ? 'border-[#C83E2B]/50 bg-[#C83E2B]/[0.07] text-[#A93120] dark:border-[#E05A47]/50 dark:bg-[#E05A47]/15 dark:text-[#F4897B]'
                      : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-300 hover:bg-stone-100 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-300 dark:hover:border-stone-700 dark:hover:bg-stone-800'
                  }`}
                >
                  {item.cum_tu}
                </button>
              );
            })}
          </div>

          {activeItem && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 truncate text-stone-600 dark:text-stone-300">
                <span className="font-jp font-semibold text-stone-900 dark:text-stone-100">
                  {activeItem.cum_tu}
                </span>
                {activeItem.cach_doc && (
                  <span className="ml-1.5 font-jp text-[#1E4068] dark:text-[#86B3E6]">
                    ({activeItem.cach_doc})
                  </span>
                )}
                {activeItem.y_nghia && (
                  <span className="ml-1.5 text-stone-500 dark:text-stone-400">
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
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextChunk}
                  aria-label="Cụm từ luyện viết tiếp theo"
                  title="Cụm tiếp theo"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {customText && (
        <p className="mb-3 text-xs text-stone-500 dark:text-stone-400">
          Đang mô phỏng đoạn bạn chọn:{' '}
          <span className="font-jp font-semibold text-stone-800 dark:text-stone-200">{customText}</span>
        </p>
      )}

      <KanjiStrokeAnimator
        text={activeText}
        size={tileSize}
        autoplay
        onSelectChar={(ch) => {
          onOpenKanjiModal(activeKanjiChars.length > 0 ? activeKanjiChars : [ch], ch);
        }}
      />
    </section>
  );
}
