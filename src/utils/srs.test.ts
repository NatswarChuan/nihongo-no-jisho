import test from 'node:test';
import assert from 'node:assert/strict';
import type { HistoryItem, SrsCardState } from '../types/dictionary';
import {
  buildQuizQuestion,
  computeDeckStats,
  createInitialSrsState,
  isCardDue,
  reviewCard,
} from './srs';

const DAY_MS = 24 * 60 * 60 * 1000;

const sampleDeck: HistoryItem[] = [
  {
    tu: '静か',
    data: {
      tu_tieng_nhat: '静か',
      cach_doc: 'しずか',
      am_han_viet: 'TĨNH',
      nghia_tieng_viet: 'Yên tĩnh',
      cap_do_jlpt: 'N5',
      giai_thich: [],
    },
  },
  {
    tu: '勉強',
    data: {
      tu_tieng_nhat: '勉強',
      cach_doc: 'べんきょう',
      am_han_viet: 'MIỄN CƯỜNG',
      nghia_tieng_viet: 'Học tập',
      cap_do_jlpt: 'N5',
      giai_thich: [],
    },
  },
  {
    tu: '食べる',
    data: {
      tu_tieng_nhat: '食べる',
      cach_doc: 'たべる',
      am_han_viet: 'THỰC',
      nghia_tieng_viet: 'Ăn',
      cap_do_jlpt: 'N5',
      giai_thich: [],
    },
  },
];

test('SM-2 Lite advances intervals cleanly on good/easy and resets on again', () => {
  const t0 = 1_700_000_000_000;
  const s1 = reviewCard(undefined, '静か', 'good', t0);
  assert.equal(s1.repetitions, 1);
  assert.equal(s1.intervalDays, 1);
  assert.equal(s1.nextReviewAt, t0 + DAY_MS);

  const s2 = reviewCard(s1, '静か', 'good', t0 + DAY_MS);
  assert.equal(s2.repetitions, 2);
  assert.equal(s2.intervalDays, 6);

  const s3 = reviewCard(s2, '静か', 'easy', t0 + 7 * DAY_MS);
  assert.equal(s3.repetitions, 3);
  assert.ok(s3.intervalDays > 12);
  assert.ok(s3.easeFactor > s2.easeFactor);

  const failed = reviewCard(s3, '静か', 'again', t0 + 25 * DAY_MS);
  assert.equal(failed.repetitions, 0);
  assert.equal(failed.intervalDays, 0);
  assert.equal(failed.lapses, 1);
  assert.ok(failed.nextReviewAt < t0 + 25 * DAY_MS + DAY_MS);
});

test('computeDeckStats counts due, mastered, and mastery percentage accurately', () => {
  const now = 1_700_000_000_000;
  const progress: Record<string, SrsCardState> = {
    静か: {
      word: '静か',
      repetitions: 2,
      intervalDays: 6,
      easeFactor: 2.5,
      nextReviewAt: now + 3 * DAY_MS,
      lastReviewedAt: now - 3 * DAY_MS,
      lapses: 0,
    },
    勉強: createInitialSrsState('勉強', now - 1000),
  };

  const stats = computeDeckStats(sampleDeck, progress, now);
  assert.equal(stats.total, 3);
  assert.equal(stats.mastered, 1);
  assert.equal(stats.due, 2); // 勉強 (due) + 食べる (new)
  assert.equal(stats.masteryPercent, 33);
  assert.equal(isCardDue(progress['静か'], now), false);
  assert.equal(isCardDue(progress['勉強'], now), true);
});

test('buildQuizQuestion produces 4 unique options including the correct answer', () => {
  const q1 = buildQuizQuestion(sampleDeck, 0, 'jp_to_vi', 1);
  assert.ok(q1);
  assert.equal(q1.options.length, 4);
  assert.equal(new Set(q1.options).size, 4);
  assert.ok(q1.options.includes('Yên tĩnh'));

  const q2 = buildQuizQuestion(sampleDeck, 1, 'vi_to_jp', 2);
  assert.ok(q2);
  assert.equal(q2.options.length, 4);
  assert.ok(q2.options.includes('勉強 (べんきょう)'));
});
