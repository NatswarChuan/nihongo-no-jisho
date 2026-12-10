import test from 'node:test';
import assert from 'node:assert/strict';
import {
  charToKanjiVgCode,
  deriveWritingPracticeItems,
  extractDrawableChars,
  extractJsonFromModelText,
  extractKanjiChars,
  isJapaneseText,
  mergeHistoryEntries,
  normalizeExamples,
  normalizeStudyEntry,
  parseKanjiVgSvg,
  pickNextCardIndex,
  splitKanjiDetailLines,
} from './japanese';
import type { HistoryItem } from '../types/dictionary';

test('isJapaneseText detects Japanese vs Vietnamese/Latin strings', () => {
  assert.equal(isJapaneseText('日本語'), true);
  assert.equal(isJapaneseText('ひらがな'), true);
  assert.equal(isJapaneseText('システム開発'), true);
  assert.equal(isJapaneseText('xin chào tiếng Việt'), false);
  assert.equal(isJapaneseText('   '), false);
});

test('extractKanjiChars returns unique Kanji in original order', () => {
  assert.deepEqual(extractKanjiChars('日本語の日本'), ['日', '本', '語']);
  assert.deepEqual(extractKanjiChars('ひらがな'), []);
});

test('extractDrawableChars extracts Kanji and Kana characters', () => {
  assert.deepEqual(extractDrawableChars('食べる!'), ['食', 'べ', 'る']);
});

test('charToKanjiVgCode pads Unicode code point to 5 lowercase hex digits', () => {
  assert.equal(charToKanjiVgCode('日'), '065e5');
  assert.equal(charToKanjiVgCode('あ'), '03042');
  assert.equal(charToKanjiVgCode('一'), '04e00');
});

test('parseKanjiVgSvg extracts paths and stroke number coordinates', () => {
  const sampleSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="109" height="109" viewBox="0 0 109 109">
      <g id="kvg:StrokePaths_04e00">
        <path id="kvg:04e00-s1" d="M11,54.25c3.19,0.62,6.25,0.75,9.73,0.5c20.64-1.5,50.39-5.12,68.58-5.24c3.6-0.02,5.77,0.24,7.57,0.49"/>
      </g>
      <g id="kvg:StrokeNumbers_04e00">
        <text transform="matrix(1 0 0 1 4.25 54.13)">1</text>
      </g>
    </svg>
  `;
  const parsed = parseKanjiVgSvg(sampleSvg);
  assert.equal(parsed.viewBox, '0 0 109 109');
  assert.equal(parsed.strokes.length, 1);
  assert.equal(parsed.strokes[0].id, 'kvg:04e00-s1');
  assert.equal(parsed.numbers.length, 1);
  assert.equal(parsed.numbers[0].label, '1');
  assert.equal(parsed.numbers[0].x, 4.25);
  assert.equal(parsed.numbers[0].y, 54.13);
});

test('mergeHistoryEntries deduplicates and preserves valid entries', () => {
  const existing: HistoryItem[] = [
    {
      tu: '開発',
      data: {
        tu_tieng_nhat: '開発',
        cach_doc: 'かいはつ',
        am_han_viet: 'KHAI PHÁT',
        nghia_tieng_viet: 'Phát triển',
        giai_thich: [],
      },
    },
  ];
  const imported = [
    {
      tu: '日本語',
      data: {
        tu_tieng_nhat: '日本語',
        cach_doc: 'にほんご',
        am_han_viet: 'NHẬT BẢN NGỮ',
        nghia_tieng_viet: 'Tiếng Nhật',
        giai_thich: [],
      },
    },
    {
      tu: '開発',
      data: {
        tu_tieng_nhat: '開発',
        cach_doc: 'かいはつ',
        am_han_viet: 'KHAI PHÁT',
        nghia_tieng_viet: 'Phát triển (bản nhập)',
        giai_thich: [],
      },
    },
  ];

  const merged = mergeHistoryEntries(existing, imported);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].tu, '日本語');
  assert.equal(merged[1].tu, '開発');
  assert.equal(merged[1].data.nghia_tieng_viet, 'Phát triển (bản nhập)');
  assert.throws(() => mergeHistoryEntries(existing, { bad: true }));
});

test('normalizeExamples supports both v1 object and v2 array format', () => {
  assert.equal(
    normalizeExamples({ vi_du_tieng_nhat: '日本語を勉強します。', vi_du_tieng_viet: 'Tôi học tiếng Nhật.' }).length,
    1
  );
  assert.equal(
    normalizeExamples([
      { vi_du_tieng_nhat: 'A', vi_du_tieng_viet: 'A' },
      { vi_du_tieng_nhat: 'B', vi_du_tieng_viet: 'B' },
    ]).length,
    2
  );
  assert.equal(normalizeExamples(undefined).length, 0);
});

test('pickNextCardIndex never repeats current index when total > 1', () => {
  assert.equal(pickNextCardIndex(1, 0, () => 0), 0);
  assert.equal(pickNextCardIndex(3, 1, () => 0.4), 2);
  assert.equal(pickNextCardIndex(3, 2, () => 0.9), 0);
});

test('splitKanjiDetailLines splits ## sections cleanly', () => {
  assert.deepEqual(splitKanjiDetailLines('Một.##Cùng.##'), ['Một.', 'Cùng.']);
});

test('extractJsonFromModelText parses direct, markdown-fenced, and wrapped JSON from Gemma', () => {
  assert.deepEqual(extractJsonFromModelText<{ a: number }>('{"a": 1}'), { a: 1 });
  assert.deepEqual(
    extractJsonFromModelText<{ tu: string }>('Đây là kết quả:\n```json\n{"tu": "日本語"}\n```\nChúc bạn học tốt!'),
    { tu: '日本語' }
  );
  assert.deepEqual(
    extractJsonFromModelText<{ msg: string }>('Kết quả: {"msg": "chứa ngoặc } bên trong chuỗi"} xong.'),
    { msg: 'chứa ngoặc } bên trong chuỗi' }
  );
  assert.throws(() => extractJsonFromModelText('không có json nào ở đây'));
  assert.throws(() => extractJsonFromModelText('   '));
});

test('normalizeStudyEntry sanitizes conjugations, sentence tokens, grammar points, and fallbacks', () => {
  const normalized = normalizeStudyEntry(
    {
      loai_dau_vao: 'sentence',
      tu_tieng_nhat: '  図書館で勉強します  ',
      cach_doc: ' としょかん で べんきょう します ',
      tu_loai: 'Câu trần thuật',
      cap_do_jlpt: 'N5',
      nghia_tieng_viet: 'Học ở thư viện',
      chia_the: [{ ten_the: 'Thể ます', dang_chia: '勉強します', cach_doc: 'べんきょうします' }],
      tach_tu_vung: [
        { tu_vung: '図書館', cach_doc: 'としょかん', tu_loai: 'Danh từ', y_nghia: 'Thư viện' },
        { tu_vung: '   ', cach_doc: '', tu_loai: '', y_nghia: '' },
      ],
      ngu_phap: [
        { cau_truc: 'N で', cap_do: 'N5', y_nghia: 'Tại địa điểm', giai_thich: 'Chỉ nơi hành động.' },
      ],
    },
    'fallback'
  );
  assert.equal(normalized.loai_dau_vao, 'sentence');
  assert.equal(normalized.tu_tieng_nhat, '図書館で勉強します');
  assert.equal(normalized.chia_the?.length, 1);
  assert.equal(normalized.tach_tu_vung?.length, 1);
  assert.equal(normalized.ngu_phap?.length, 1);

  const minimal = normalizeStudyEntry({}, '食べる');
  assert.equal(minimal.tu_tieng_nhat, '食べる');
  assert.equal(minimal.am_han_viet, 'Không có');
  assert.equal(minimal.chia_the, undefined);
  assert.equal(minimal.tach_tu_vung, undefined);
  assert.equal(minimal.ngu_phap, undefined);
  assert.equal(minimal.cum_tu_luyen_viet, undefined);
});

test('deriveWritingPracticeItems prefers AI-selected chunks and breaks long sentences into focused phrases', () => {
  const aiSelected = normalizeStudyEntry(
    {
      loai_dau_vao: 'vn_to_jp',
      tu_tieng_nhat: '今日、上野公園でAV女優さんに会いました。彼女はとてもセクシーで魅力的でした。',
      cum_tu_luyen_viet: [
        { cum_tu: '今日', cach_doc: 'きょう', y_nghia: 'Hôm nay' },
        { cum_tu: '上野公園', cach_doc: 'うえのこうえん', y_nghia: 'Công viên Ueno' },
        { cum_tu: '女優', cach_doc: 'じょゆう', y_nghia: 'Nữ diễn viên' },
        { cum_tu: 'AV', cach_doc: '', y_nghia: 'Latin should be filtered out' },
        { cum_tu: '今日', cach_doc: 'きょう', y_nghia: 'Duplicate' },
      ],
    },
    ''
  );
  assert.deepEqual(
    deriveWritingPracticeItems(aiSelected).map((i) => i.cum_tu),
    ['今日', '上野公園', '女優']
  );

  // Fallback from sentence tokenization (skips particles で and を)
  const tokenizedOnly = normalizeStudyEntry(
    {
      loai_dau_vao: 'sentence',
      tu_tieng_nhat: '図書館で日本語を勉強しています',
      tach_tu_vung: [
        { tu_vung: '図書館', cach_doc: 'としょかん', tu_loai: 'Danh từ', y_nghia: 'Thư viện' },
        { tu_vung: 'で', cach_doc: 'で', tu_loai: 'Trợ từ', y_nghia: 'Ở' },
        { tu_vung: '日本語', cach_doc: 'にほんご', tu_loai: 'Danh từ', y_nghia: 'Tiếng Nhật' },
        { tu_vung: 'を', cach_doc: 'を', tu_loai: 'Trợ từ', y_nghia: 'Tân ngữ' },
        { tu_vung: '勉強しています', dang_tu_dien: '勉強する', cach_doc: 'べんきょうしています', tu_loai: 'Động từ', y_nghia: 'Đang học' },
      ],
    },
    ''
  );
  assert.deepEqual(
    deriveWritingPracticeItems(tokenizedOnly).map((i) => i.cum_tu),
    ['図書館', '日本語', '勉強する']
  );

  // Fallback for raw long sentence without AI chunks or tokens: extracts focused Kanji compounds
  const rawLongSentence = normalizeStudyEntry(
    {
      loai_dau_vao: 'sentence',
      tu_tieng_nhat: '今日、上野公園でAV女優さんに会いました。彼女はとてもセクシーで魅力的でした。',
    },
    ''
  );
  assert.deepEqual(
    deriveWritingPracticeItems(rawLongSentence).map((i) => i.cum_tu),
    ['今日', '上野公園', '女優', '会', '彼女', '魅力的']
  );

  // Single short word stays single item
  const shortWord = normalizeStudyEntry({ loai_dau_vao: 'word', tu_tieng_nhat: '食べる' }, '');
  assert.deepEqual(
    deriveWritingPracticeItems(shortWord).map((i) => i.cum_tu),
    ['食べる']
  );
});
