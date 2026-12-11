import { useEffect, useRef, useState } from 'react';
import { Crop, ScanText, Upload, X } from 'lucide-react';
import { MissingApiKeyError, recognizeImageText } from '../services/api';

interface ImageOcrModalProps {
  onApplyText: (text: string) => void;
  onRequireApiKey: (reason: string) => void;
  onClose: () => void;
}

interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function ImageOcrModal({ onApplyText, onRequireApiKey, onClose }: ImageOcrModalProps) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageSrc(reader.result);
        setCropRect(null);
        setExtractedText('');
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            loadImageFile(file);
            break;
          }
        }
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const getRelativePos = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getRelativePos(e);
    setDragStart(pos);
    setCropRect({ x: pos.x, y: pos.y, width: 0, height: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart || !containerRef.current) return;
    const pos = getRelativePos(e);
    setCropRect({
      x: Math.min(dragStart.x, pos.x),
      y: Math.min(dragStart.y, pos.y),
      width: Math.abs(pos.x - dragStart.x),
      height: Math.abs(pos.y - dragStart.y),
    });
  };

  const handlePointerUp = () => {
    setDragStart(null);
    setCropRect((prev) => (prev && (prev.width < 12 || prev.height < 12) ? null : prev));
  };

  const handleRecognize = async () => {
    const img = imageRef.current;
    if (!img || !imageSrc) return;

    setIsScanning(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Không thể khởi tạo bộ xử lý ảnh.');

      const displayedW = img.clientWidth || img.naturalWidth;
      const displayedH = img.clientHeight || img.naturalHeight;
      const scaleX = img.naturalWidth / displayedW;
      const scaleY = img.naturalHeight / displayedH;

      const sx = cropRect ? Math.round(cropRect.x * scaleX) : 0;
      const sy = cropRect ? Math.round(cropRect.y * scaleY) : 0;
      const sw = cropRect ? Math.round(cropRect.width * scaleX) : img.naturalWidth;
      const sh = cropRect ? Math.round(cropRect.height * scaleY) : img.naturalHeight;

      canvas.width = Math.max(1, sw);
      canvas.height = Math.max(1, sh);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const croppedDataUrl = canvas.toDataURL('image/png');
      const result = await recognizeImageText(croppedDataUrl);
      if (!result.text) {
        setError('Không tìm thấy chữ tiếng Nhật trong vùng ảnh đã chọn.');
      } else {
        setExtractedText(result.text);
      }
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        onRequireApiKey('Nhập Google AI API key của bạn để trích xuất chữ từ hình ảnh (OCR).');
        return;
      }
      setError(err instanceof Error ? err.message : 'Lỗi khi nhận dạng văn bản từ ảnh.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ocr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5 dark:border-stone-800">
          <div>
            <h2 id="ocr-modal-title" className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Trích xuất chữ tiếng Nhật từ ảnh (OCR)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Tải ảnh lên hoặc dán trực tiếp (Ctrl+V), kéo chọn vùng chữ cần đọc rồi nhấn Nhận dạng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng công cụ trích xuất chữ từ ảnh"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!imageSrc ? (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-200 bg-[#FAF9F6] px-6 py-12 text-center transition-colors hover:border-[#C83E2B]/50 hover:bg-[#C83E2B]/[0.03] dark:border-stone-700 dark:bg-[#141413] dark:hover:border-[#E05A47]/60">
              <Upload className="h-7 w-7 text-stone-400" aria-hidden="true" />
              <span className="text-sm font-medium text-stone-700 dark:text-stone-200">
                Chọn hình ảnh từ máy tính hoặc dán ảnh (Ctrl + V)
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Hỗ trợ PNG, JPG, WebP — nhận dạng tốt cả chữ ngang và chữ dọc
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) loadImageFile(file);
                }}
              />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span className="inline-flex items-center gap-1.5">
                  <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                  {cropRect ? 'Đã khoanh vùng cắt ảnh' : 'Kéo chuột trên ảnh để khoanh vùng (hoặc quét toàn bộ)'}
                </span>
                <label className="cursor-pointer font-medium text-[#C83E2B] hover:underline dark:text-[#E05A47]">
                  Đổi ảnh khác
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) loadImageFile(file);
                    }}
                  />
                </label>
              </div>

              <div
                ref={containerRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="relative mx-auto w-fit max-w-full overflow-hidden rounded-lg border border-stone-200 bg-stone-950/5 select-none touch-none cursor-crosshair dark:border-stone-700"
              >
                <img
                  ref={imageRef}
                  src={imageSrc}
                  alt="Ảnh cần trích xuất chữ tiếng Nhật"
                  draggable={false}
                  className="block max-h-72 w-auto max-w-full object-contain"
                />
                {cropRect && (
                  <div
                    style={{
                      left: cropRect.x,
                      top: cropRect.y,
                      width: cropRect.width,
                      height: cropRect.height,
                    }}
                    className="pointer-events-none absolute border-2 border-[#C83E2B] bg-[#C83E2B]/15"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                {cropRect ? (
                  <button
                    type="button"
                    onClick={() => setCropRect(null)}
                    className="text-xs font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
                  >
                    Bỏ vùng chọn (quét toàn ảnh)
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={handleRecognize}
                  disabled={isScanning}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] disabled:opacity-40 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
                >
                  <ScanText className="h-4 w-4" aria-hidden="true" />
                  {isScanning ? 'Đang trích xuất...' : 'Nhận dạng chữ'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#C83E2B] dark:text-[#F4897B]">
              {error}
            </p>
          )}

          {extractedText && (
            <div className="space-y-2 border-t border-stone-100 pt-4 dark:border-stone-800">
              <label htmlFor="ocr-result-input" className="block text-xs font-medium text-stone-600 dark:text-stone-300">
                Văn bản đã nhận dạng (có thể chỉnh sửa trước khi tra cứu)
              </label>
              <input
                id="ocr-result-input"
                type="text"
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 font-jp text-sm text-stone-900 focus:border-[#C83E2B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#C83E2B] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onApplyText(extractedText.trim());
                    onClose();
                  }}
                  className="inline-flex h-9 items-center rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
                >
                  Dùng văn bản này
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
