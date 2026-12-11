import { useEffect, useRef } from 'react';
import { Download, Upload, X } from 'lucide-react';

interface GuideModalProps {
  historyCount: number;
  onExportHistory: () => void;
  onExportAnkiCsv: () => void;
  onImportHistory: (file: File) => void;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keyLabel: string; description: string }> = [
  { keyLabel: 'Enter', description: 'AI tự nhận diện từ, câu tiếng Nhật hoặc tiếng Việt để tra cứu nhanh' },
  { keyLabel: 'Shift + Enter', description: 'Làm mới và yêu cầu AI phân tích lại mục hiện tại' },
  { keyLabel: 's', description: 'Bôi đen từ tiếng Nhật rồi nhấn S (hoặc chọn trên thanh nổi) để tra cứu nhanh' },
  { keyLabel: 'd', description: 'Bôi đen chữ tiếng Nhật rồi nhấn D để xem thứ tự nét viết' },
  { keyLabel: 'l', description: 'Bôi đen chữ tiếng Nhật rồi nhấn L để nghe phát âm' },
  { keyLabel: 'k', description: 'Bôi đen chữ Kanji rồi nhấn K để mở chi tiết Hán-Việt' },
  { keyLabel: 'Esc', description: 'Dừng tra cứu đang chạy hoặc đóng hộp thoại đang mở' },
];

export function GuideModal({
  historyCount,
  onExportHistory,
  onExportAnkiCsv,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 dark:border-stone-800">
          <h2 id="guide-modal-title" className="text-base font-semibold text-stone-900 dark:text-stone-100">
            Hướng dẫn sử dụng &amp; Sao lưu dữ liệu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Phím tắt &amp; thao tác nhanh
            </h3>
            <dl className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
              {SHORTCUTS.map((item) => (
                <div key={item.keyLabel} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-stone-700 dark:text-stone-300">{item.description}</dt>
                  <dd className="shrink-0">
                    <kbd className="rounded border border-stone-200 bg-[#FAF9F6] px-2 py-0.5 font-mono text-xs text-stone-700 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200">
                      {item.keyLabel}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="border-t border-stone-100 pt-5 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                Sao lưu &amp; Khôi phục lịch sử từ vựng
              </h3>
              <span className="font-mono text-xs tabular-nums text-stone-400">
                Hiện có {historyCount} từ
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Tương thích hoàn toàn với tệp sao lưu <span className="font-mono">lichSuTimKiem.json</span>. Dữ liệu nhập vào sẽ tự động gộp mà không ghi đè từ trùng lặp.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportHistory}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất file JSON
              </button>

              <button
                type="button"
                onClick={onExportAnkiCsv}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất Anki CSV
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
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Nhập file JSON
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-stone-100 px-6 py-3.5 dark:border-stone-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-lg bg-stone-900 px-4 text-xs font-medium text-white transition-colors hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 whitespace-nowrap shrink-0"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
