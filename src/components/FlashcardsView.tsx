import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  ListChecks,
  RotateCw,
  Volume2,
  X,
} from 'lucide-react';
import type { FlashcardMode, HistoryItem } from '../types/dictionary';
import { getDbSetting, setDbSetting } from '../services/indexedDb';
import { pickNextCardIndex } from '../utils/japanese';
import { speakJapanese } from '../utils/speech';
import { KanjiStrokeAnimator } from './KanjiStrokeAnimator';

interface FlashcardsViewProps {
  historyItems: HistoryItem[];
  onBackToDictionary: () => void;
  onNotify: (message: string) => void;
}

const DECK_SETTING_KEY = 'flashcardDeck';

export function FlashcardsView({ historyItems, onBackToDictionary, onNotify }: FlashcardsViewProps) {
  const [selectedTerms, setSelectedTerms] = useState<string[]>(() => historyItems.map((h) => h.tu));

  useEffect(() => {
    let cancelled = false;
    getDbSetting<string[]>(DECK_SETTING_KEY).then((saved) => {
      if (cancelled) return;
      if (Array.isArray(saved) && saved.length > 0) {
        setSelectedTerms(saved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const deck = useMemo(() => {
    const selectedSet = new Set(selectedTerms);
    const filtered = historyItems.filter((item) => selectedSet.has(item.tu));
    return filtered.length > 0 ? filtered : historyItems;
  }, [historyItems, selectedTerms]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndexes, setPrevIndexes] = useState<number[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [mode, setMode] = useState<FlashcardMode>('kanji');
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [draftSelection, setDraftSelection] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (currentIndex >= deck.length && deck.length > 0) {
      setCurrentIndex(0);
    }
  }, [deck.length, currentIndex]);

  const currentCard = deck[currentIndex] ?? null;

  const handleNext = useCallback(() => {
    if (deck.length === 0) return;
    setPrevIndexes((prev) => [currentIndex, ...prev].slice(0, 15));
    setCurrentIndex((curr) => pickNextCardIndex(deck.length, curr));
    setIsFlipped(false);
  }, [deck.length, currentIndex]);

  const handlePrev = useCallback(() => {
    if (prevIndexes.length === 0) return;
    const [lastIdx, ...rest] = prevIndexes;
    setPrevIndexes(rest);
    setCurrentIndex(Math.min(lastIdx, Math.max(0, deck.length - 1)));
    setIsFlipped(false);
  }, [prevIndexes, deck.length]);

  const handleToggleMode = useCallback(() => {
    setMode((prev) => (prev === 'kanji' ? 'reading' : 'kanji'));
    setIsFlipped(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isDeckModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        handleToggleMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDeckModalOpen, handleNext, handlePrev, handleToggleMode]);

  const openDeckSelector = () => {
    setDraftSelection(new Set(deck.map((item) => item.tu)));
    setIsDeckModalOpen(true);
  };

  const saveDeckSelection = async () => {
    const chosen = historyItems.filter((item) => draftSelection.has(item.tu));
    if (chosen.length === 0) {
      onNotify('Vui lòng chọn ít nhất 1 từ vựng để ôn tập.');
      return;
    }
    const chosenTerms = chosen.map((c) => c.tu);
    setSelectedTerms(chosenTerms);
    try {
      await setDbSetting(DECK_SETTING_KEY, chosenTerms);
    } catch {
      // ignore storage errors
    }
    setCurrentIndex(0);
    setPrevIndexes([]);
    setIsFlipped(false);
    setIsDeckModalOpen(false);
    onNotify(`Đã cập nhật bộ thẻ ôn tập (${chosen.length} từ).`);
  };

  if (!currentCard) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <BookOpen className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-700" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Chưa có từ vựng để ôn tập Flashcards
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Hãy tra cứu ít nhất một từ tiếng Nhật trong Từ điển để tạo bộ thẻ ghi nhớ.
        </p>
        <button
          type="button"
          onClick={onBackToDictionary}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-700 px-5 text-sm font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          Quay lại Từ điển
        </button>
      </section>
    );
  }

  const allChecked = historyItems.length > 0 && historyItems.every((item) => draftSelection.has(item.tu));

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Header & Study Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ôn tập Flashcards
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              Thẻ {currentIndex + 1} / {deck.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>{mode === 'kanji' ? 'Mặt trước: Chữ Kanji' : 'Mặt trước: Cách đọc'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMode}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{mode === 'kanji' ? 'Chế độ: Kanji' : 'Chế độ: Cách đọc'}</span>
          </button>

          <button
            type="button"
            onClick={openDeckSelector}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chọn bộ từ ({deck.length})</span>
          </button>
        </div>
      </div>

      {/* 3D Flip Card */}
      <div className="perspective-1200">
        <div
          data-testid="flashcard-stage"
          data-flipped={isFlipped ? 'true' : 'false'}
          className={`preserve-3d relative min-h-[340px] w-full transition-transform duration-500 ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Front face */}
          <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="mb-4 text-xs font-medium text-slate-400 dark:text-slate-500">
              {mode === 'kanji' ? 'Nhìn chữ & nét viết — đoán nghĩa' : 'Nhìn cách đọc — nhớ chữ Kanji'}
            </span>

            {mode === 'kanji' ? (
              <div className="flex flex-col items-center gap-4">
                <KanjiStrokeAnimator
                  text={currentCard.data.tu_tieng_nhat}
                  size={128}
                  compact
                  autoplay
                />
                <p className="font-jp text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {currentCard.data.tu_tieng_nhat}
                </p>
              </div>
            ) : (
              <div className="text-center">
                <p className="font-jp text-4xl font-bold text-indigo-800 dark:text-indigo-300">
                  {currentCard.data.cach_doc}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsFlipped(true)}
              className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-100 px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Lật xem đáp án (Space)
            </button>
          </div>

          {/* Back face */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-indigo-200 bg-slate-50 p-8 text-center shadow-sm dark:border-indigo-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <p className="font-jp text-3xl font-bold text-slate-900 dark:text-slate-50">
                {currentCard.data.tu_tieng_nhat}
              </p>
              <button
                type="button"
                onClick={() => speakJapanese(currentCard.data.cach_doc || currentCard.data.tu_tieng_nhat)}
                aria-label={`Nghe phát âm ${currentCard.data.tu_tieng_nhat}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-700 transition-colors hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-400"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="font-jp font-semibold text-indigo-700 dark:text-indigo-400">
                {currentCard.data.cach_doc}
              </span>
              {currentCard.data.am_han_viet && currentCard.data.am_han_viet !== 'Không có' && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {currentCard.data.am_han_viet}
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 max-w-md text-lg font-semibold text-slate-900 dark:text-slate-100">
              {currentCard.data.nghia_tieng_viet}
            </p>

            {currentCard.data.giai_thich?.[0]?.giai_thich_tieng_viet && (
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {currentCard.data.giai_thich[0].giai_thich_tieng_viet}
              </p>
            )}

            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Quay lại mặt trước
            </button>
          </div>
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handlePrev}
          disabled={prevIndexes.length === 0}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Thẻ trước
        </button>

        <button
          type="button"
          onClick={() => setIsFlipped((f) => !f)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-700 px-5 text-sm font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Lật thẻ
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={deck.length <= 1}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Thẻ tiếp
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-center text-xs text-slate-400 dark:text-slate-500">
        Phím tắt: Space để lật thẻ · ← / → để chuyển thẻ · Tab để đổi chế độ Kanji / Cách đọc
      </p>

      {/* Deck Selection Modal */}
      {isDeckModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="deck-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsDeckModalOpen(false);
          }}
        >
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h2 id="deck-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Chọn từ vựng ôn tập
              </h2>
              <button
                type="button"
                onClick={() => setIsDeckModalOpen(false)}
                aria-label="Đóng hộp thoại chọn bộ từ"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-3 w-10">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả từ vựng"
                        checked={allChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setDraftSelection(new Set(historyItems.map((h) => h.tu)));
                          } else {
                            setDraftSelection(new Set());
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                      />
                    </th>
                    <th className="py-2.5 pr-3">Từ vựng</th>
                    <th className="py-2.5 pr-3">Cách đọc</th>
                    <th className="py-2.5">Nghĩa tiếng Việt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {historyItems.map((item) => {
                    const checked = draftSelection.has(item.tu);
                    return (
                      <tr key={item.tu} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3">
                          <input
                            type="checkbox"
                            aria-label={`Chọn từ ${item.tu}`}
                            checked={checked}
                            onChange={(e) => {
                              setDraftSelection((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(item.tu);
                                else next.delete(item.tu);
                                return next;
                              });
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-jp font-semibold text-slate-900 dark:text-slate-100">
                          {item.tu}
                        </td>
                        <td className="py-2.5 pr-3 font-jp text-xs text-slate-600 dark:text-slate-300">
                          {item.data.cach_doc}
                        </td>
                        <td className="py-2.5 text-xs text-slate-600 dark:text-slate-300">
                          {item.data.nghia_tieng_viet}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                Đã chọn {draftSelection.size} / {historyItems.length} từ
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDeckModalOpen(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={saveDeckSelection}
                  className="inline-flex h-9 items-center rounded-lg bg-indigo-700 px-4 text-xs font-medium text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  Lưu bộ thẻ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
