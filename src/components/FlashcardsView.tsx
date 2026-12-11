import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Layers,
  ListChecks,
  RotateCw,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  FlashcardMode,
  HistoryItem,
  SrsCardState,
  SrsRating,
} from '../types/dictionary';
import { getDbSetting, setDbSetting } from '../services/indexedDb';
import { buildAnkiCsv, downloadTextFile } from '../utils/exportTools';
import { pickNextCardIndex } from '../utils/japanese';
import {
  buildQuizQuestion,
  computeDeckStats,
  formatIntervalLabel,
  isCardDue,
  reviewCard,
} from '../utils/srs';
import { speakJapanese, speakVietnamese } from '../utils/speech';
import { KanjiStrokeAnimator } from './KanjiStrokeAnimator';
import { WorksheetModal } from './WorksheetModal';

interface FlashcardsViewProps {
  historyItems: HistoryItem[];
  onBackToDictionary: () => void;
  onNotify: (message: string) => void;
}

const DECK_SETTING_KEY = 'flashcardDeck';
const SRS_SETTING_KEY = 'srs_progress';

type StudySubTab = 'srs' | 'quiz';

export function FlashcardsView({
  historyItems,
  onBackToDictionary,
  onNotify,
}: FlashcardsViewProps) {
  const [studyTab, setStudyTab] = useState<StudySubTab>('srs');
  const [selectedTerms, setSelectedTerms] = useState<string[]>(() =>
    historyItems.map((h) => h.tu)
  );
  const [srsMap, setSrsMap] = useState<Record<string, SrsCardState>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getDbSetting<string[]>(DECK_SETTING_KEY),
      getDbSetting<Record<string, SrsCardState>>(SRS_SETTING_KEY),
    ]).then(([savedDeck, savedSrs]) => {
      if (cancelled) return;
      if (Array.isArray(savedDeck) && savedDeck.length > 0) {
        setSelectedTerms(savedDeck);
      }
      if (savedSrs && typeof savedSrs === 'object') {
        setSrsMap(savedSrs);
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

  const srsStats = useMemo(() => computeDeckStats(deck, srsMap), [deck, srsMap]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndexes, setPrevIndexes] = useState<number[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [mode, setMode] = useState<FlashcardMode>('kanji');
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [isWorksheetOpen, setIsWorksheetOpen] = useState(false);
  const [draftSelection, setDraftSelection] = useState<Set<string>>(new Set());

  // Quiz mode state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizDirection, setQuizDirection] = useState<'jp_to_vi' | 'vi_to_jp'>('jp_to_vi');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    if (currentIndex >= deck.length && deck.length > 0) {
      setCurrentIndex(0);
    }
    if (quizIndex >= deck.length && deck.length > 0) {
      setQuizIndex(0);
    }
  }, [deck.length, currentIndex, quizIndex]);

  const currentCard = deck[currentIndex] ?? null;

  const handleNext = useCallback(() => {
    if (deck.length === 0) return;
    setPrevIndexes((prev) => [currentIndex, ...prev].slice(0, 15));
    // Prefer next due card when available
    const nextDueIdx = deck.findIndex(
      (item, idx) => idx !== currentIndex && isCardDue(srsMap[item.tu])
    );
    if (nextDueIdx !== -1) {
      setCurrentIndex(nextDueIdx);
    } else {
      setCurrentIndex((curr) => pickNextCardIndex(deck.length, curr));
    }
    setIsFlipped(false);
  }, [deck, currentIndex, srsMap]);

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

  const handleSrsRate = useCallback(
    (rating: SrsRating) => {
      if (!currentCard) return;
      const updated = reviewCard(srsMap[currentCard.tu], currentCard.tu, rating);
      const nextMap = { ...srsMap, [currentCard.tu]: updated };
      setSrsMap(nextMap);
      void setDbSetting(SRS_SETTING_KEY, nextMap);

      // Move smoothly to next card
      setPrevIndexes((prev) => [currentIndex, ...prev].slice(0, 15));
      const nextDueIdx = deck.findIndex(
        (item, idx) => idx !== currentIndex && isCardDue(nextMap[item.tu])
      );
      if (nextDueIdx !== -1) {
        setCurrentIndex(nextDueIdx);
      } else if (deck.length > 1) {
        setCurrentIndex((curr) => (curr + 1) % deck.length);
      }
      setIsFlipped(false);
    },
    [currentCard, currentIndex, deck, srsMap]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isDeckModalOpen || isWorksheetOpen || studyTab !== 'srs') return;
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
  }, [isDeckModalOpen, isWorksheetOpen, studyTab, handleNext, handlePrev, handleToggleMode]);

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

  const handleExportAnki = () => {
    const csv = buildAnkiCsv(deck);
    downloadTextFile(csv, 'nihongo-jisho-anki.csv', 'text/csv;charset=utf-8');
    onNotify(`Đã xuất ${deck.length} thẻ sang tệp Anki CSV.`);
  };

  const quizQuestion = useMemo(
    () => buildQuizQuestion(deck, quizIndex, quizDirection, quizScore.total),
    [deck, quizIndex, quizDirection, quizScore.total]
  );

  const handleAnswerQuiz = (option: string) => {
    if (!quizQuestion || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === quizQuestion.correctOption;
    setQuizScore((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  const handleNextQuiz = () => {
    setSelectedOption(null);
    setQuizIndex((prev) => (deck.length > 0 ? (prev + 1) % deck.length : 0));
  };

  if (!currentCard) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-stone-200/90 bg-white p-10 text-center dark:border-stone-800 dark:bg-[#1A1918]">
        <BookOpen className="mx-auto h-9 w-9 text-stone-300 dark:text-stone-700" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Chưa có từ vựng để ôn tập Flashcards
        </h1>
        <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
          Hãy tra cứu ít nhất một từ tiếng Nhật trong Từ điển để tạo bộ thẻ ghi nhớ.
        </p>
        <button
          type="button"
          onClick={onBackToDictionary}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#C83E2B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38]"
        >
          Quay lại Từ điển
        </button>
      </section>
    );
  }

  const allChecked =
    historyItems.length > 0 && historyItems.every((item) => draftSelection.has(item.tu));
  const currentSrsState = srsMap[currentCard.tu];

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Header & Study Controls */}
      <div className="flex flex-col gap-4 border-b border-stone-200/80 pb-4 dark:border-stone-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Ôn tập SRS &amp; Kiểm tra nhanh
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-mono tabular-nums">
                Cần ôn: <strong className="text-[#C83E2B] dark:text-[#F4897B]">{srsStats.due}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Đã thuộc: <strong className="text-stone-800 dark:text-stone-200">{srsStats.mastered}/{srsStats.total}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Tiến độ: {srsStats.masteryPercent}%
              </span>
            </div>
          </div>

          {/* Sub-tab switcher: SRS Flashcards vs Quick Quiz */}
          <div
            role="tablist"
            aria-label="Chế độ ôn tập"
            className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100/80 p-0.5 dark:border-stone-800 dark:bg-[#141413]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studyTab === 'srs'}
              onClick={() => setStudyTab('srs')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                studyTab === 'srs'
                  ? 'bg-white text-stone-950 shadow-2xs dark:bg-[#1A1918] dark:text-stone-50'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thẻ SRS</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studyTab === 'quiz'}
              onClick={() => setStudyTab('quiz')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                studyTab === 'quiz'
                  ? 'bg-white text-stone-950 shadow-2xs dark:bg-[#1A1918] dark:text-stone-50'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trắc nghiệm</span>
            </button>
          </div>
        </div>

        {/* Action toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {studyTab === 'srs' ? (
            <button
              type="button"
              onClick={handleToggleMode}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{mode === 'kanji' ? 'Mặt trước: Kanji' : 'Mặt trước: Cách đọc'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQuizDirection((d) => (d === 'jp_to_vi' ? 'vi_to_jp' : 'jp_to_vi'));
                setSelectedOption(null);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{quizDirection === 'jp_to_vi' ? 'Nhật → Việt' : 'Việt → Nhật'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={openDeckSelector}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bộ từ ({deck.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsWorksheetOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phiếu bài tập</span>
          </button>

          <button
            type="button"
            onClick={handleExportAnki}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xuất Anki CSV</span>
          </button>
        </div>
      </div>

      {studyTab === 'srs' ? (
        <>
          {/* 3D Flip Card */}
          <div className="perspective-1200">
            <div
              data-testid="flashcard-stage"
              data-flipped={isFlipped ? 'true' : 'false'}
              className={`preserve-3d relative min-h-[370px] w-full transition-transform duration-500 ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front face */}
              <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-stone-200/90 bg-white p-8 shadow-sm dark:border-stone-800 dark:bg-[#1A1918]">
                <span className="mb-4 text-xs font-medium text-stone-400 dark:text-stone-500">
                  Thẻ {currentIndex + 1} / {deck.length} ·{' '}
                  {mode === 'kanji'
                    ? 'Nhìn chữ & nét viết — đoán nghĩa'
                    : 'Nhìn cách đọc — nhớ chữ Kanji'}
                </span>

                {mode === 'kanji' ? (
                  <div className="flex flex-col items-center gap-4">
                    <KanjiStrokeAnimator
                      text={currentCard.data.tu_tieng_nhat}
                      size={112}
                      compact
                      autoplay
                    />
                    <p className="font-jp text-2xl font-bold text-stone-900 dark:text-stone-50">
                      {currentCard.data.tu_tieng_nhat}
                    </p>
                  </div>
                ) : (
                  <div className="text-center">
                    <p className="font-jp text-4xl font-bold text-[#1E4068] dark:text-[#86B3E6]">
                      {currentCard.data.cach_doc}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsFlipped(true)}
                  className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-100 px-4 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lật xem đáp án (Space)</span>
                </button>
              </div>

              {/* Back face */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[#C83E2B]/30 bg-[#FAF9F6] p-6 sm:p-8 text-center shadow-sm dark:border-[#E05A47]/35 dark:bg-[#1A1918]">
                <div className="flex items-center gap-2">
                  <p className="font-jp text-3xl font-bold text-stone-900 dark:text-stone-50">
                    {currentCard.data.tu_tieng_nhat}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakJapanese(currentCard.data.cach_doc || currentCard.data.tu_tieng_nhat)
                    }
                    aria-label={`Nghe tiếng Nhật ${currentCard.data.tu_tieng_nhat}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-[#C83E2B] transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#141413] dark:text-[#E05A47]"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => speakVietnamese(currentCard.data.nghia_tieng_viet)}
                    aria-label={`Nghe tiếng Việt ${currentCard.data.nghia_tieng_viet}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>VN</span>
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-sm">
                  <span className="font-jp font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                    {currentCard.data.cach_doc}
                  </span>
                  {currentCard.data.am_han_viet && currentCard.data.am_han_viet !== 'Không có' && (
                    <>
                      <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">·</span>
                      <span className="font-medium text-stone-600 dark:text-stone-300">
                        {currentCard.data.am_han_viet}
                      </span>
                    </>
                  )}
                </div>

                <p className="mt-3 max-w-md text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {currentCard.data.nghia_tieng_viet}
                </p>

                {currentCard.data.giai_thich?.[0]?.giai_thich_tieng_viet && (
                  <p className="mt-1.5 max-w-md text-xs leading-relaxed text-stone-500 dark:text-stone-400 line-clamp-2">
                    {currentCard.data.giai_thich[0].giai_thich_tieng_viet}
                  </p>
                )}

                {/* Spaced Repetition SM-2 Rating Controls */}
                <div className="mt-5 w-full max-w-md">
                  <p className="mb-2 text-[11px] font-medium text-stone-400">
                    Đánh giá mức độ nhớ (Lịch ôn SRS tự động):
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        {
                          rating: 'again',
                          label: 'Quên',
                          tone: 'border-[#C83E2B]/40 text-[#A93120] hover:bg-[#C83E2B]/10 dark:border-[#E05A47]/45 dark:text-[#F4897B]',
                        },
                        {
                          rating: 'hard',
                          label: 'Khó',
                          tone: 'border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-700/70 dark:text-amber-300 dark:hover:bg-amber-950/40',
                        },
                        {
                          rating: 'good',
                          label: 'Tốt',
                          tone: 'border-[#1E4068]/35 text-[#1E4068] hover:bg-[#1E4068]/10 dark:border-[#86B3E6]/45 dark:text-[#A9CBF2]',
                        },
                        {
                          rating: 'easy',
                          label: 'Dễ',
                          tone: 'border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-700/70 dark:text-emerald-300 dark:hover:bg-emerald-950/40',
                        },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        onClick={() => handleSrsRate(btn.rating)}
                        className={`flex flex-col items-center rounded-lg border bg-white py-2 px-1 transition-colors dark:bg-[#141413] ${btn.tone}`}
                      >
                        <span className="text-xs font-semibold">{btn.label}</span>
                        <span className="mt-0.5 font-mono text-[10px] opacity-75">
                          {formatIntervalLabel(btn.rating, currentSrsState)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation bar */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={prevIndexes.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-40 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Thẻ trước</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFlipped((f) => !f)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C83E2B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>Lật thẻ</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={deck.length <= 1}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-40 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <span>Thẻ tiếp</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-center text-xs text-stone-400 dark:text-stone-500">
            Phím tắt: Space để lật thẻ · ← / → để chuyển thẻ · Tab để đổi chế độ Kanji / Cách đọc
          </p>
        </>
      ) : (
        /* Quick 4-Choice Quiz Mode */
        quizQuestion && (
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-8 space-y-6 dark:border-stone-800 dark:bg-[#1A1918]">
            <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>
                Câu {quizIndex + 1} / {deck.length} ·{' '}
                {quizDirection === 'jp_to_vi' ? 'Chọn nghĩa tiếng Việt đúng' : 'Chọn từ tiếng Nhật đúng'}
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                Đúng {quizScore.correct} / {quizScore.total}
              </span>
            </div>

            <div className="rounded-xl border border-stone-100 bg-[#FAF9F6] px-6 py-8 text-center dark:border-stone-800 dark:bg-[#141413]">
              <p className="font-jp text-3xl sm:text-4xl font-bold text-stone-950 dark:text-stone-50">
                {quizQuestion.promptPrimary}
              </p>
              {quizQuestion.promptSecondary && (
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  {quizQuestion.promptSecondary}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quizQuestion.options.map((opt) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === quizQuestion.correctOption;
                const revealed = selectedOption !== null;

                let stateClasses =
                  'border-stone-200 bg-white text-stone-800 hover:border-[#C83E2B]/50 hover:bg-[#FAF9F6] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200';
                if (revealed) {
                  if (isCorrect) {
                    stateClasses =
                      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500/70 dark:bg-emerald-950/40 dark:text-emerald-200';
                  } else if (isSelected && !isCorrect) {
                    stateClasses =
                      'border-[#C83E2B] bg-[#C83E2B]/10 text-[#A93120] dark:border-[#E05A47] dark:bg-[#E05A47]/15 dark:text-[#F4897B]';
                  } else {
                    stateClasses =
                      'border-stone-200 bg-white text-stone-400 opacity-65 dark:border-stone-800 dark:bg-[#141413]';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleAnswerQuiz(opt)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors ${stateClasses}`}
                  >
                    <span className="font-jp">{opt}</span>
                    {revealed && isCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    )}
                    {revealed && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-[#C83E2B]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
                  {selectedOption === quizQuestion.correctOption
                    ? 'Chính xác!'
                    : `Đáp án đúng: ${quizQuestion.correctOption}`}
                </span>
                <button
                  type="button"
                  onClick={handleNextQuiz}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white hover:bg-[#A93120] dark:bg-[#E05A47]"
                >
                  <span>Câu tiếp theo</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )
      )}

      {/* Deck Selection Modal */}
      {isDeckModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="deck-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsDeckModalOpen(false);
          }}
        >
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 dark:border-stone-800">
              <h2
                id="deck-modal-title"
                className="text-base font-semibold text-stone-900 dark:text-stone-100"
              >
                Chọn từ vựng ôn tập
              </h2>
              <button
                type="button"
                onClick={() => setIsDeckModalOpen(false)}
                aria-label="Đóng hộp thoại chọn bộ từ"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs font-semibold text-stone-500 dark:border-stone-800 dark:text-stone-400">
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
                        className="h-4 w-4 rounded accent-[#C83E2B]"
                      />
                    </th>
                    <th className="py-2.5 pr-3">Từ vựng</th>
                    <th className="py-2.5 pr-3">Cách đọc</th>
                    <th className="py-2.5">Nghĩa tiếng Việt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                  {historyItems.map((item) => {
                    const checked = draftSelection.has(item.tu);
                    return (
                      <tr key={item.tu} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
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
                            className="h-4 w-4 rounded accent-[#C83E2B]"
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-jp font-semibold text-stone-900 dark:text-stone-100">
                          {item.tu}
                        </td>
                        <td className="py-2.5 pr-3 font-jp text-xs text-stone-600 dark:text-stone-300">
                          {item.data.cach_doc}
                        </td>
                        <td className="py-2.5 text-xs text-stone-600 dark:text-stone-300">
                          {item.data.nghia_tieng_viet}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-stone-100 px-5 py-3.5 dark:border-stone-800">
              <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
                Đã chọn {draftSelection.size} / {historyItems.length} từ
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDeckModalOpen(false)}
                  className="inline-flex h-9 items-center rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={saveDeckSelection}
                  className="inline-flex h-9 items-center rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38]"
                >
                  Lưu bộ thẻ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Worksheet Modal */}
      {isWorksheetOpen && (
        <WorksheetModal
          items={deck}
          onClose={() => setIsWorksheetOpen(false)}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
