import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { KanjiDetail } from '../types/dictionary';
import { fetchKanjiInfo } from '../services/api';
import { splitKanjiDetailLines } from '../utils/japanese';
import { KanjiStrokeAnimator } from './KanjiStrokeAnimator';

interface KanjiDetailModalProps {
  kanjiChars: string[];
  initialChar?: string;
  onClose: () => void;
}

export function KanjiDetailModal({ kanjiChars, initialChar, onClose }: KanjiDetailModalProps) {
  const [selectedChar, setSelectedChar] = useState(initialChar ?? kanjiChars[0] ?? '');
  const [detailsMap, setDetailsMap] = useState<Record<string, KanjiDetail>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSelectedChar(initialChar ?? kanjiChars[0] ?? '');
  }, [initialChar, kanjiChars]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    fetchKanjiInfo(kanjiChars)
      .then((items) => {
        if (cancelled) return;
        const map: Record<string, KanjiDetail> = {};
        for (const item of items) {
          map[item.kanji] = item;
        }
        setDetailsMap(map);
      })
      .catch(() => {
        if (!cancelled) setDetailsMap({});
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kanjiChars]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeDetail = detailsMap[selectedChar];
  const detailLines = activeDetail ? splitKanjiDetailLines(activeDetail.detail) : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kanji-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h2 id="kanji-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chi tiết chữ Kanji
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết Kanji"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Kanji Character Selector Tabs */}
        {kanjiChars.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-6 py-3 dark:border-slate-800 dark:bg-slate-950/50">
            {kanjiChars.map((ch) => {
              const isSelected = ch === selectedChar;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setSelectedChar(ch)}
                  aria-pressed={isSelected}
                  className={`inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-3 font-jp text-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-indigo-700 text-white shadow-sm dark:bg-indigo-600'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!selectedChar ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Không có ký tự Kanji nào để hiển thị.
            </p>
          ) : (
            <div className="space-y-6">
              {/* Stroke order + Summary Grid */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr] items-start">
                <div className="mx-auto sm:mx-0">
                  <KanjiStrokeAnimator text={selectedChar} size={156} autoplay />
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="font-jp text-3xl font-bold text-slate-900 dark:text-slate-50">
                      {selectedChar}
                    </span>
                    {activeDetail?.mean && activeDetail.mean.length > 0 && (
                      <span className="text-base font-semibold text-indigo-700 dark:text-indigo-400">
                        {activeDetail.mean.join(', ')}
                      </span>
                    )}
                  </div>

                  {isLoading ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Đang tra dữ liệu Kanji từ bộ từ điển Hán-Việt...
                    </p>
                  ) : activeDetail ? (
                    <>
                      {/* Clean unboxed metadata row */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        {activeDetail.stroke_count && (
                          <span className="font-mono tabular-nums">
                            {activeDetail.stroke_count} nét
                          </span>
                        )}
                        {activeDetail.level && activeDetail.level.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">JLPT {activeDetail.level.join(', ')}</span>
                          </>
                        )}
                      </div>

                      <dl className="space-y-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
                        {activeDetail.on && activeDetail.on.length > 0 && (
                          <div className="grid grid-cols-[84px_1fr] gap-2">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Onyomi</dt>
                            <dd className="font-jp font-medium text-slate-900 dark:text-slate-100">
                              {activeDetail.on.join('、')}
                            </dd>
                          </div>
                        )}
                        {activeDetail.kun && activeDetail.kun.length > 0 && (
                          <div className="grid grid-cols-[84px_1fr] gap-2">
                            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Kunyomi</dt>
                            <dd className="font-jp font-medium text-slate-900 dark:text-slate-100">
                              {activeDetail.kun.join('、')}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Chữ Kanji này chưa có trong bộ dữ liệu Hán-Việt nội bộ. Bạn vẫn có thể xem thứ tự nét viết ở khung bên cạnh.
                    </p>
                  )}
                </div>
              </div>

              {/* Detailed Vietnamese Hán-Việt definitions */}
              {detailLines.length > 0 && (
                <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Giải thích chi tiết Hán-Việt
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {detailLines.map((line, index) => (
                      <li key={index} className="flex gap-2.5">
                        <span className="font-mono text-xs tabular-nums text-slate-400 pt-0.5">
                          {index + 1}.
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
