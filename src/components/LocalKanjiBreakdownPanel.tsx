import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { KanjiDetail } from '../types/dictionary';
import { fetchKanjiInfo } from '../services/api';
import { splitKanjiDetailLines } from '../utils/japanese';

interface LocalKanjiBreakdownPanelProps {
  kanjiChars: string[];
  onOpenKanjiModal: (kanjiChars: string[], initialChar?: string) => void;
}

export function LocalKanjiBreakdownPanel({
  kanjiChars,
  onOpenKanjiModal,
}: LocalKanjiBreakdownPanelProps) {
  const [details, setDetails] = useState<KanjiDetail[]>([]);
  const kanjiKey = kanjiChars.join('');

  useEffect(() => {
    let cancelled = false;
    if (kanjiChars.length === 0) {
      setDetails([]);
      return;
    }

    fetchKanjiInfo(kanjiChars.slice(0, 6)).then((items) => {
      if (!cancelled) {
        setDetails(items);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanjiKey]);

  if (kanjiChars.length === 0 || details.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Phân tích Kanji Hán-Việt tức thì"
      className="rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 dark:border-stone-800 dark:bg-[#1A1918]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Hán-Việt &amp; Bộ thủ
          </h2>
          <span className="font-mono text-xs tabular-nums text-stone-400 dark:text-stone-500">
            {details.length} chữ
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenKanjiModal(kanjiChars)}
          className="text-xs font-medium text-[#C83E2B] hover:underline dark:text-[#E05A47] whitespace-nowrap"
        >
          Xem chi tiết
        </button>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
        {details.map((item) => {
          const onReading = (item.on ?? []).slice(0, 2).join('・');
          const kunReading = (item.kun ?? []).slice(0, 2).join('・');
          const level = item.level?.[0];
          const cleanDetail = splitKanjiDetailLines(item.detail).join(' · ');

          return (
            <button
              key={item.kanji}
              type="button"
              onClick={() => onOpenKanjiModal(kanjiChars, item.kanji)}
              className="group flex w-full items-start gap-3 py-2.5 first:pt-0.5 last:pb-0.5 text-left transition-colors hover:bg-stone-50/80 dark:hover:bg-stone-800/40 rounded-lg px-1.5 -mx-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-stone-200/90 bg-[#FAF9F6] font-jp text-2xl font-bold text-stone-900 transition-colors group-hover:border-[#C83E2B]/40 group-hover:text-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-100 dark:group-hover:border-[#E05A47]/50 dark:group-hover:text-[#E05A47]">
                {item.kanji}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-bold tracking-wide text-stone-900 uppercase truncate dark:text-stone-100">
                    {item.mean.join(', ')}
                  </p>
                  <span className="shrink-0 font-mono text-[11px] text-stone-400 dark:text-stone-500">
                    {[level, item.stroke_count ? `${item.stroke_count} nét` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>

                {(onReading || kunReading) && (
                  <p className="mt-0.5 font-jp text-xs text-[#1E4068] truncate dark:text-[#86B3E6]">
                    {[onReading, kunReading].filter(Boolean).join(' / ')}
                  </p>
                )}

                {cleanDetail && (
                  <p className="mt-0.5 text-xs text-stone-500 line-clamp-1 dark:text-stone-400">
                    {cleanDetail}
                  </p>
                )}
              </div>

              <ChevronRight
                className="mt-3 h-3.5 w-3.5 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-stone-500 dark:text-stone-600"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
