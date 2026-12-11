import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectQueryIntelligence,
  getRecommendedMissingSections,
} from './queryIntelligence';
import type { AnalysisFilterKey, DictionaryEntry } from '../types/dictionary';

test('detectQueryIntelligence auto-detects IT technical Japanese & Vietnamese queries', () => {
  const jpIt = detectQueryIntelligence('仕様書');
  assert.equal(jpIt.direction, 'jp_to_vi');
  assert.equal(jpIt.granularity, 'word');
  assert.equal(jpIt.context, 'it');

  const vnIt = detectQueryIntelligence('bảo trì hệ thống');
  assert.equal(vnIt.direction, 'vi_to_jp');
  assert.equal(vnIt.context, 'it');
});

test('detectQueryIntelligence auto-detects business/Keigo and daily/XKLĐ contexts', () => {
  const keigo = detectQueryIntelligence('お先に失礼します');
  assert.equal(keigo.context, 'business_keigo');

  const xkld = detectQueryIntelligence('在留カード');
  assert.equal(xkld.context, 'daily_xkld');

  const vnHealth = detectQueryIntelligence('Hôm nay tôi bị sốt nên xin nghỉ làm');
  assert.equal(vnHealth.direction, 'vi_to_jp');
  assert.equal(vnHealth.granularity, 'sentence');
  assert.equal(vnHealth.context, 'daily_xkld');
});

test('detectQueryIntelligence distinguishes single Japanese words from full sentences', () => {
  assert.equal(detectQueryIntelligence('食べる').granularity, 'word');
  assert.equal(detectQueryIntelligence('図書館で日本語を勉強しています').granularity, 'sentence');
});

test('getRecommendedMissingSections adapts section ordering for verbs vs sentences', () => {
  const allKeys: AnalysisFilterKey[] = [
    'chia_the',
    'tach_tu_vung',
    'ngu_phap',
    'giai_thich_n5',
    'vi_du',
    'luyen_viet',
    'muc_do_lich_su',
    'sac_thai',
  ];

  const verbEntry: DictionaryEntry = {
    tu_tieng_nhat: '食べる',
    cach_doc: 'たべる',
    am_han_viet: 'THỰC',
    nghia_tieng_viet: 'Ăn',
    loai_dau_vao: 'word',
    tu_loai: 'Động từ nhóm II',
    giai_thich: [],
  };

  const verbRecs = getRecommendedMissingSections(verbEntry, allKeys);
  assert.equal(verbRecs[0], 'chia_the');
  assert.ok(!verbRecs.includes('tach_tu_vung'));

  const sentenceEntry: DictionaryEntry = {
    tu_tieng_nhat: '図書館で日本語を勉強しています。',
    cach_doc: 'としょかんでにほんごをべんきょうしています。',
    am_han_viet: 'Không có',
    nghia_tieng_viet: 'Tôi đang học tiếng Nhật ở thư viện.',
    loai_dau_vao: 'sentence',
    giai_thich: [],
  };

  const sentenceRecs = getRecommendedMissingSections(sentenceEntry, allKeys);
  assert.equal(sentenceRecs[0], 'tach_tu_vung');
  assert.equal(sentenceRecs[1], 'ngu_phap');
  assert.ok(!sentenceRecs.includes('chia_the'));
});
