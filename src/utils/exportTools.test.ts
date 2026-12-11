import test from 'node:test';
import assert from 'node:assert/strict';
import type { HistoryItem } from '../types/dictionary';
import { buildAnkiCsv } from './exportTools';

test('buildAnkiCsv outputs UTF-8 BOM, headers, escaped quotes, and tags', () => {
  const items: HistoryItem[] = [
    {
      tu: '静か',
      isFavorite: true,
      tag: 'Bài 1',
      data: {
        tu_tieng_nhat: '静か',
        cach_doc: 'しずか',
        am_han_viet: 'TĨNH',
        nghia_tieng_viet: 'Yên tĩnh, "êm ả"',
        cap_do_jlpt: 'N5',
        giai_thich: [],
        vi_du: [
          {
            vi_du_tieng_nhat: 'ここは静かです。',
            vi_du_tieng_viet: 'Ở đây yên tĩnh.',
          },
        ],
      },
    },
  ];

  const csv = buildAnkiCsv(items);
  assert.ok(csv.startsWith('\uFEFFFront,Reading,HanViet,Back,Example,Tags\n'));
  assert.ok(csv.includes('"Yên tĩnh, ""êm ả"""'));
  assert.ok(csv.includes('N5 Bài_1 favorite nihongo-jisho'));
});
