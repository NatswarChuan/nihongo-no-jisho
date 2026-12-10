import { useEffect, useRef } from 'react';
import { Download, Upload, X } from 'lucide-react';

interface GuideModalProps {
  historyCount: number;
  onExportHistory: () => void;
  onImportHistory: (file: File) => void;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keyLabel: string; description: string }> = [
  { keyLabel: 'Enter', description: 'AI tự nhận diện từ, câu tiếng Nhật hoặc tiếng Việt để phân tích chi tiết' },
  { keyLabel: 'Shift + Enter', description: 'Làm mới và yêu cầu AI phân tích lại từ hiện tại' },
  { keyLabel: 's', description: 'Bôi đen từ tiếng Nhật bất kỳ rồi nhấn S để tra cứu nhanh' },
  { keyLabel: 'd', description: 'Bôi đen chữ tiếng Nhật rồi nhấn D để xem thứ tự nét viết' },
  { keyLabel: 'l', description: 'Bôi đen chữ tiếng Nhật rồi nhấn L để nghe phát âm' },
  { keyLabel: 'k', description: 'Bôi đen chữ Kanji rồi nhấn K để mở chi tiết Hán-Việt' },
  { keyLabel: 'Esc', description: 'Đóng hộp thoại đang mở' },
];

export function GuideModal({
  historyCount,
  onExportHistory,
  onImportHistory,
  onClose,
}: GuideModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h2 id="guide-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Hướng dẫn sử dụng & Sao lưu dữ liệu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Phím tắt tra cứu nhanh
            </h3>
            <dl className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {SHORTCUTS.map((item) => (
                <div key={item.keyLabel} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-slate-700 dark:text-slate-300">{item.description}</dt>
                  <dd className="shrink-0">
                    <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {item.keyLabel}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sao lưu & Khôi phục lịch sử từ vựng
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-400">
                Hiện có {historyCount} từ
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Tương thích hoàn toàn với tệp sao lưu <span className="font-mono">lichSuTimKiem.json</span> từ phiên bản trước. Dữ liệu nhập vào sẽ tự động gộp mà không ghi đè từ trùng lặp.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportHistory}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất file JSON
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportHistory(file);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-700 px-4 text-xs font-medium text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Nhập file JSON
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
