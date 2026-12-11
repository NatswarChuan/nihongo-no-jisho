import type { HistoryItem, SrsCardState, SrsRating } from '../types/dictionary';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE_FACTOR = 1.3;
const DEFAULT_EASE_FACTOR = 2.5;

export function createInitialSrsState(word: string, now = Date.now()): SrsCardState {
  return {
    word,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    nextReviewAt: now,
    lapses: 0,
  };
}

/**
 * SM-2 Lite spaced-repetition scheduler.
 * Pure & deterministic given `now` timestamp.
 */
export function reviewCard(
  previous: SrsCardState | undefined,
  word: string,
  rating: SrsRating,
  now = Date.now()
): SrsCardState {
  const current = previous ?? createInitialSrsState(word, now);

  if (rating === 'again') {
    const nextEase = Math.max(MIN_EASE_FACTOR, Number((current.easeFactor - 0.2).toFixed(2)));
    return {
      word,
      repetitions: 0,
      intervalDays: 0,
      easeFactor: nextEase,
      nextReviewAt: now + 10 * 60 * 1000, // 10 minutes
      lastReviewedAt: now,
      lapses: current.lapses + 1,
    };
  }

  let nextReps = current.repetitions + 1;
  let nextIntervalDays: number;
  let nextEase = current.easeFactor;

  if (rating === 'hard') {
    nextEase = Math.max(MIN_EASE_FACTOR, Number((current.easeFactor - 0.15).toFixed(2)));
    nextIntervalDays =
      current.repetitions === 0 ? 1 : Math.max(1, Math.round(current.intervalDays * 1.2));
  } else if (rating === 'good') {
    if (current.repetitions === 0) {
      nextIntervalDays = 1;
    } else if (current.repetitions === 1) {
      nextIntervalDays = 6;
    } else {
      nextIntervalDays = Math.max(2, Math.round(current.intervalDays * current.easeFactor));
    }
  } else {
    // easy
    nextEase = Number((current.easeFactor + 0.15).toFixed(2));
    if (current.repetitions === 0) {
      nextIntervalDays = 4;
    } else if (current.repetitions === 1) {
      nextIntervalDays = 10;
    } else {
      nextIntervalDays = Math.max(4, Math.round(current.intervalDays * current.easeFactor * 1.3));
    }
  }

  return {
    word,
    repetitions: nextReps,
    intervalDays: nextIntervalDays,
    easeFactor: nextEase,
    nextReviewAt: now + nextIntervalDays * DAY_MS,
    lastReviewedAt: now,
    lapses: current.lapses,
  };
}

export function isCardDue(state: SrsCardState | undefined, now = Date.now()): boolean {
  if (!state) return true;
  return state.nextReviewAt <= now;
}

export function formatIntervalLabel(rating: SrsRating, previous?: SrsCardState): string {
  const preview = reviewCard(previous, previous?.word ?? 'preview', rating, 0);
  if (rating === 'again') return '10 phút';
  if (preview.intervalDays === 1) return '1 ngày';
  return `${preview.intervalDays} ngày`;
}

export interface DeckSrsStats {
  total: number;
  due: number;
  mastered: number;
  learning: number;
  masteryPercent: number;
}

export function computeDeckStats(
  items: HistoryItem[],
  progressMap: Record<string, SrsCardState>,
  now = Date.now()
): DeckSrsStats {
  const total = items.length;
  let due = 0;
  let mastered = 0;
  let learning = 0;

  for (const item of items) {
    const state = progressMap[item.tu];
    if (isCardDue(state, now)) {
      due += 1;
    }
    if (state && state.intervalDays >= 6 && state.repetitions >= 2) {
      mastered += 1;
    } else if (state && state.lastReviewedAt) {
      learning += 1;
    }
  }

  const masteryPercent = total === 0 ? 0 : Math.round((mastered / total) * 100);
  return { total, due, mastered, learning, masteryPercent };
}

export interface QuizQuestion {
  targetWord: string;
  promptPrimary: string;
  promptSecondary: string;
  correctOption: string;
  options: string[];
  mode: 'jp_to_vi' | 'vi_to_jp';
}

const FALLBACK_VI_DISTRACTORS = [
  'Nỗ lực, cố gắng',
  'Lịch sự, trang trọng',
  'Xác nhận thông tin',
  'Thay đổi lịch trình',
  'Học hỏi kinh nghiệm',
];

const FALLBACK_JP_DISTRACTORS = [
  '確認 (かくにん)',
  '約束 (やくそく)',
  '経験 (けいけん)',
  '準備 (じゅんび)',
  '連絡 (れんらく)',
];

/**
 * Builds a deterministic 4-choice quiz question from the learner's saved deck.
 */
export function buildQuizQuestion(
  items: HistoryItem[],
  targetIndex: number,
  mode: 'jp_to_vi' | 'vi_to_jp' = 'jp_to_vi',
  seedOffset = 0
): QuizQuestion | null {
  if (items.length === 0) return null;
  const safeIndex = ((targetIndex % items.length) + items.length) % items.length;
  const target = items[safeIndex];

  const jpLabel = target.data.cach_doc
    ? `${target.data.tu_tieng_nhat} (${target.data.cach_doc})`
    : target.data.tu_tieng_nhat;
  const viLabel = target.data.nghia_tieng_viet || target.tu;

  const correctOption = mode === 'jp_to_vi' ? viLabel : jpLabel;
  const distractors: string[] = [];

  for (let i = 0; i < items.length && distractors.length < 3; i += 1) {
    const idx = (safeIndex + 1 + i + seedOffset) % items.length;
    if (idx === safeIndex) continue;
    const candidate = items[idx];
    const opt =
      mode === 'jp_to_vi'
        ? candidate.data.nghia_tieng_viet || candidate.tu
        : candidate.data.cach_doc
          ? `${candidate.data.tu_tieng_nhat} (${candidate.data.cach_doc})`
          : candidate.data.tu_tieng_nhat;
    if (opt && opt !== correctOption && !distractors.includes(opt)) {
      distractors.push(opt);
    }
  }

  const fallbacks = mode === 'jp_to_vi' ? FALLBACK_VI_DISTRACTORS : FALLBACK_JP_DISTRACTORS;
  for (const fb of fallbacks) {
    if (distractors.length >= 3) break;
    if (fb !== correctOption && !distractors.includes(fb)) {
      distractors.push(fb);
    }
  }

  const rawOptions = [correctOption, ...distractors.slice(0, 3)];
  // Deterministic rotation so correct option position varies cleanly across questions
  const shift = (safeIndex + seedOffset) % rawOptions.length;
  const options = rawOptions.map((_, idx) => rawOptions[(idx + shift) % rawOptions.length]);

  return {
    targetWord: target.tu,
    promptPrimary: mode === 'jp_to_vi' ? target.data.tu_tieng_nhat : viLabel,
    promptSecondary:
      mode === 'jp_to_vi'
        ? target.data.am_han_viet && target.data.am_han_viet !== 'Không có'
          ? target.data.am_han_viet
          : target.data.cap_do_jlpt || ''
        : target.data.am_han_viet && target.data.am_han_viet !== 'Không có'
          ? `Hán Việt: ${target.data.am_han_viet}`
          : '',
    correctOption,
    options,
    mode,
  };
}
