import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeThinkingStages,
  detectRepetitionLoop,
  extractPartialStudyPreview,
  extractPartsFromStreamChunk,
  formatDurationSeconds,
  parseThoughtBlocks,
} from './thinkingStream';

test('extractPartsFromStreamChunk separates thought parts from answer text parts', () => {
  const chunk = {
    candidates: [
      {
        content: {
          parts: [
            { text: 'Bước 1: Xác định đây là câu tiếng Nhật.\n', thought: true },
            { text: '{"tu_tieng_nhat": "食べる"', thought: false },
          ],
        },
      },
    ],
    text: '{"tu_tieng_nhat": "食べる"',
  };

  const result = extractPartsFromStreamChunk(chunk);
  assert.equal(result.thoughtDelta, 'Bước 1: Xác định đây là câu tiếng Nhật.\n');
  assert.equal(result.answerDelta, '{"tu_tieng_nhat": "食べる"');
});

test('extractPartsFromStreamChunk falls back to chunk.text when candidates parts are absent', () => {
  const result = extractPartsFromStreamChunk({ text: '{"tu_tieng_nhat":"勉強"}' });
  assert.equal(result.thoughtDelta, '');
  assert.equal(result.answerDelta, '{"tu_tieng_nhat":"勉強"}');
});

test('parseThoughtBlocks splits headings and strips inline markdown cleanly', () => {
  const raw = `**Phân loại đầu vào**
Đây là một câu tiếng Nhật hoàn chỉnh ở thể lịch sự.

**Cấu trúc ngữ pháp**: Xác định trợ từ \`で\` chỉ địa điểm và mẫu \`〜ています\`.

- Tách cụm từ luyện viết Kanji: **図書館**, **日本語**, **勉強**.`;

  const blocks = parseThoughtBlocks(raw);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].heading, 'Phân loại đầu vào');
  assert.equal(blocks[0].body, 'Đây là một câu tiếng Nhật hoàn chỉnh ở thể lịch sự.');
  assert.equal(blocks[1].heading, 'Cấu trúc ngữ pháp');
  assert.equal(blocks[1].body, 'Xác định trợ từ で chỉ địa điểm và mẫu 〜ています.');
  assert.equal(blocks[2].heading, undefined);
  assert.equal(blocks[2].body, '• Tách cụm từ luyện viết Kanji: 図書館, 日本語, 勉強.');
});

test('extractPartialStudyPreview extracts completed JSON fields mid-stream without throwing', () => {
  const partialJson = `{
    "loai_dau_vao": "sentence",
    "tu_tieng_nhat": "今日、上野公園で会いました。",
    "cach_doc": "きょう、うえのこうえんで あいました。",
    "nghia_tieng_viet": "Hôm nay tôi đã gặp ở công viên Ueno.",
    "tu_loai": "Câu trần thuật",
    "cap_do_jlpt": "N4",
    "tach_tu_vung": [{"tu_vung": "今日", "cach_doc": "きょう"}],
    "cum_tu_luyen_viet": [{"cum_tu": "上野公園"`;

  const preview = extractPartialStudyPreview(partialJson);
  assert.equal(preview.loai_dau_vao, 'sentence');
  assert.equal(preview.tu_tieng_nhat, '今日、上野公園で会いました。');
  assert.equal(preview.nghia_tieng_viet, 'Hôm nay tôi đã gặp ở công viên Ueno.');
  assert.equal(preview.cap_do_jlpt, 'N4');
  assert.ok(preview.detectedSections.includes('Tách từ vựng'));
  assert.ok(preview.detectedSections.includes('Cụm từ luyện viết Kanji'));
});

test('computeThinkingStages transitions cleanly from connecting -> thinking -> structuring -> done', () => {
  const emptyPreview = extractPartialStudyPreview('');
  const connectingStages = computeThinkingStages('connecting', '', '', emptyPreview);
  assert.equal(connectingStages[0].status, 'active');
  assert.equal(connectingStages[1].status, 'pending');

  const thinkingStages = computeThinkingStages(
    'thinking',
    'Đang xác định nhóm động từ 食べる (nhóm II).\n\nKiểm tra các thể chia cơ bản.',
    '',
    emptyPreview
  );
  assert.equal(thinkingStages[0].status, 'done');
  assert.equal(thinkingStages[1].status, 'active');
  assert.match(thinkingStages[1].detail, /2 luận điểm/);

  const previewWithWriting = extractPartialStudyPreview(
    '{"loai_dau_vao":"word","chia_the":[{"ten_the":"て形"}],"cum_tu_luyen_viet":[{"cum_tu":"食べる"}]}'
  );
  const structuringStages = computeThinkingStages(
    'structuring',
    'Suy luận xong.',
    '{"loai_dau_vao":"word"}',
    previewWithWriting
  );
  assert.equal(structuringStages[1].status, 'done');
  assert.equal(structuringStages[2].status, 'active');
  assert.equal(structuringStages[3].status, 'active');

  const doneStages = computeThinkingStages('done', 'Suy luận xong.', '{}', previewWithWriting);
  assert.ok(doneStages.every((s) => s.status === 'done'));
});

test('computeThinkingStages adapts to user-selected filters (3 stages when luyen_viet is off)', () => {
  const emptyPreview = extractPartialStudyPreview('');
  const fastStages = computeThinkingStages('thinking', 'Nhận diện Nữ diễn viên -> 女優', '', emptyPreview, {
    chia_the: false,
    tach_tu_vung: false,
    ngu_phap: false,
    giai_thich_n5: false,
    vi_du: false,
    luyen_viet: false,
  });
  assert.equal(fastStages.length, 3);
  assert.equal(fastStages[2].label, 'Trả nghĩa & từ loại');
  assert.match(fastStages[2].detail, /Chế độ nhanh/);
});

test('formatDurationSeconds renders 1-decimal tabular seconds', () => {
  assert.equal(formatDurationSeconds(0), '0.0s');
  assert.equal(formatDurationSeconds(1450), '1.5s');
  assert.equal(formatDurationSeconds(3210), '3.2s');
});

test('detectRepetitionLoop catches Gemma 4 _api_api_api collapse and ignores valid Japanese JSON', () => {
  const apiLoop =
    '{"tu_tieng_nhat": "女優", "ghi_chu_hoc_tap": "_api_api_api_api_api_api_api_api_api_api_api_api_api';
  const apiRes = detectRepetitionLoop(apiLoop);
  assert.equal(apiRes.detected, true);
  assert.equal(apiRes.pattern, '_api');

  const charLoop = '{"tu_tieng_nhat": "のののののののののののののののののののののののの';
  const charRes = detectRepetitionLoop(charLoop);
  assert.equal(charRes.detected, true);

  const phraseLoop =
    '{"vi_du": [{"vi_du_tieng_nhat": "食べます。食べます。食べます。食べます。食べます。食べます。食べます。';
  const phraseRes = detectRepetitionLoop(phraseLoop);
  assert.equal(phraseRes.detected, true);

  const validJson = JSON.stringify({
    loai_dau_vao: 'word',
    tu_tieng_nhat: '食べる',
    cach_doc: 'たべる',
    romaji: 'taberu',
    am_han_viet: 'THỰC',
    tu_loai: 'Động từ nhóm II (Ichidan)',
    nhom_tu: 'Nhóm II (一段)',
    cap_do_jlpt: 'N5',
    nghia_tieng_viet: 'Ăn',
    ghi_chu_hoc_tap: 'Bỏ る để chia thể ます, て, ない, た.',
    chia_the: [
      { ten_the: '辞書形', dang_chia: '食べる', cach_doc: 'たべる', y_nghia: 'Ăn' },
      { ten_the: 'ます形', dang_chia: '食べます', cach_doc: 'たべます', y_nghia: 'Ăn (lịch sự)' },
      { ten_the: 'て形', dang_chia: '食べて', cach_doc: 'たべて', y_nghia: 'Ăn rồi' },
      { ten_the: 'ない形', dang_chia: '食べない', cach_doc: 'たべない', y_nghia: 'Không ăn' },
      { ten_the: 'た形', dang_chia: '食べた', cach_doc: 'たべた', y_nghia: 'Đã ăn' },
    ],
  });
  assert.equal(detectRepetitionLoop(validJson).detected, false);
});
