import type { HistoryItem } from '../types/dictionary';
import { normalizeExamples } from './japanese';

function escapeCsvCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

/**
 * Generates an Anki-ready UTF-8 CSV (with BOM for Excel/Anki compatibility).
 * Columns: Front (JP), Reading, HanViet, Back (VN), Example, Tags
 */
export function buildAnkiCsv(items: HistoryItem[]): string {
  const header = ['Front', 'Reading', 'HanViet', 'Back', 'Example', 'Tags'];
  const rows = items.map((item) => {
    const entry = item.data;
    const firstExample = normalizeExamples(entry.vi_du)[0];
    const exampleText = firstExample
      ? `${firstExample.vi_du_tieng_nhat} — ${firstExample.vi_du_tieng_viet}`
      : '';
    const tags = [
      entry.cap_do_jlpt,
      item.tag,
      item.isFavorite ? 'favorite' : undefined,
      'nihongo-jisho',
    ]
      .filter((t): t is string => Boolean(t && t.trim()))
      .map((t) => t.trim().replace(/\s+/g, '_'))
      .join(' ');

    return [
      entry.tu_tieng_nhat || item.tu,
      entry.cach_doc || '',
      entry.am_han_viet && entry.am_han_viet !== 'Không có' ? entry.am_han_viet : '',
      entry.nghia_tieng_viet || '',
      exampleText,
      tags,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
