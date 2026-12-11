import { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import type { HistoryItem } from '../types/dictionary';
import { buildAnkiCsv, downloadTextFile } from '../utils/exportTools';

interface WorksheetModalProps {
  items: HistoryItem[];
  onClose: () => void;
  onNotify: (message: string) => void;
}

type WorksheetMode = 'hide_meaning' | 'hide_reading' | 'answer_key';

export function WorksheetModal({ items, onClose, onNotify }: WorksheetModalProps) {
  const [mode, setMode] = useState<WorksheetMode>('hide_meaning');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleExportCsv = () => {
    const csv = buildAnkiCsv(items);
    downloadTextFile(csv, 'nihongo-jisho-anki.csv', 'text/csv;charset=utf-8');
    onNotify(`Đã xuất ${items.length} từ sang file Anki CSV.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="worksheet-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="printable-worksheet flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
        {/* Header toolbar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-6 py-4 dark:border-stone-800">
          <div>
            <h2
              id="worksheet-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-stone-100"
            >
              Phiếu bài tập &amp; Kiểm tra từ vựng
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Dành cho giảng viên soạn đề nhanh hoặc học viên tự kiểm tra trên giấy ({items.length} mục)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anki CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C83E2B] px-3.5 text-xs font-semibold text-white hover:bg-[#A93120] dark:bg-[#E05A47]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>In phiếu</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng phiếu bài tập"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mode toggle bar */}
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-stone-100 bg-[#FAF9F6] px-6 py-2.5 dark:border-stone-800 dark:bg-[#141413]">
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Chế độ phiếu:
          </span>
          {(
            [
              { id: 'hide_meaning', label: 'Ẩn nghĩa (Kiểm tra dịch)' },
              { id: 'hide_reading', label: 'Ẩn Hiragana (Kiểm tra đọc)' },
              { id: 'answer_key', label: 'Hiện đáp án đầy đủ' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={mode === opt.id}
              onClick={() => setMode(opt.id)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === opt.id
                  ? 'border-[#1E4068]/40 bg-[#1E4068]/[0.08] text-[#1E4068] dark:border-[#86B3E6]/40 dark:text-[#A9CBF2]'
                  : 'border-stone-200 bg-white text-stone-600 hover:text-stone-900 dark:border-stone-700 dark:bg-[#1A1918] dark:text-stone-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Printable Table Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between border-b border-stone-200 pb-3 dark:border-stone-700">
            <div>
              <h3 className="text-lg font-bold text-stone-950 dark:text-stone-50">
                BÀI KIỂM TRA TỪ VỰNG TIẾNG NHẬT · 日本語単語テスト
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Họ và tên: __________________________ · Ngày: ___/___/_____ · Điểm: ____/{items.length}
              </p>
            </div>
            <span className="font-mono text-xs text-stone-400">
              {mode === 'answer_key' ? 'ĐÁP ÁN' : 'ĐỀ THI'}
            </span>
          </div>

          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-stone-300 text-xs font-semibold text-stone-600 dark:border-stone-700 dark:text-stone-300">
                <th className="py-2 pr-2 w-8">#</th>
                <th className="py-2 px-2">Từ tiếng Nhật</th>
                <th className="py-2 px-2">Cách đọc (Hiragana)</th>
                <th className="py-2 px-2">Hán Việt</th>
                <th className="py-2 pl-2">Nghĩa tiếng Việt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {items.map((item, idx) => (
                <tr key={item.tu}>
                  <td className="py-3 pr-2 font-mono text-xs text-stone-400">{idx + 1}</td>
                  <td className="py-3 px-2 font-jp text-base font-bold text-stone-900 dark:text-stone-100">
                    {item.data.tu_tieng_nhat}
                  </td>
                  <td className="py-3 px-2 font-jp text-sm text-stone-700 dark:text-stone-300">
                    {mode === 'hide_reading' ? (
                      <span className="inline-block w-28 border-b border-dashed border-stone-400" />
                    ) : (
                      item.data.cach_doc || '—'
                    )}
                  </td>
                  <td className="py-3 px-2 text-xs font-medium uppercase text-stone-500 dark:text-stone-400">
                    {mode === 'hide_meaning'
                      ? '______'
                      : item.data.am_han_viet !== 'Không có'
                        ? item.data.am_han_viet
                        : '—'}
                  </td>
                  <td className="py-3 pl-2 text-sm text-stone-800 dark:text-stone-200">
                    {mode === 'hide_meaning' ? (
                      <span className="inline-block w-44 border-b border-dashed border-stone-400" />
                    ) : (
                      item.data.nghia_tieng_viet
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
