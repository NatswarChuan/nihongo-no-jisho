import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQaThreadTitle,
  extractJapaneseSpeechText,
  extractJapaneseTermsFromText,
  parseInlineSegments,
  parseQaMarkdownBlocks,
} from './qaFormatter';

test('parseInlineSegments splits bold and inline code cleanly', () => {
  const segs = parseInlineSegments('Dùng **敬語** hoặc `承知しました` với sếp.');
  assert.deepEqual(segs, [
    { type: 'text', text: 'Dùng ' },
    { type: 'bold', text: '敬語' },
    { type: 'text', text: ' hoặc ' },
    { type: 'code', text: '承知しました' },
    { type: 'text', text: ' với sếp.' },
  ]);
});

test('parseQaMarkdownBlocks parses headings, paragraphs, bullet lists, and numbered lists', () => {
  const md = `### Phân biệt は và が
Trợ từ **は** đánh dấu chủ đề.

- **は**: nhấn mạnh thông tin phía sau.
- **が**: nhấn mạnh chủ thể phía trước.

1. 私は学生です。
2. 誰が来ましたか。`;

  const blocks = parseQaMarkdownBlocks(md);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[0].type === 'heading' ? blocks[0].text : '', 'Phân biệt は và が');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');
  assert.equal(blocks[2].type === 'list' ? blocks[2].ordered : true, false);
  assert.equal(blocks[3].type, 'list');
  assert.equal(blocks[3].type === 'list' ? blocks[3].ordered : false, true);
});

test('extractJapaneseTermsFromText deduplicates Japanese phrases and builds TTS text', () => {
  const answer =
    'Với sếp hãy dùng 承知しました (しょうちしました) thay vì 了解しました. Trong email dùng ご確認ください và 承知しました.';
  const terms = extractJapaneseTermsFromText(answer, 5);
  assert.deepEqual(terms, ['承知しました', 'しょうちしました', '了解しました', 'ご確認ください']);
  assert.equal(
    extractJapaneseSpeechText(answer),
    '承知しました。しょうちしました。了解しました。ご確認ください'
  );
});

test('buildQaThreadTitle normalizes whitespace and truncates long questions', () => {
  assert.equal(buildQaThreadTitle('  Phân biệt は và が  '), 'Phân biệt は và が');
  const long =
    'Giúp mình sửa câu tiếng Nhật này sao cho tự nhiên và lịch sự khi gửi email cho khách hàng Nhật Bản';
  const title = buildQaThreadTitle(long);
  assert.ok(title.endsWith('…'));
  assert.ok(title.length <= 49);
});
