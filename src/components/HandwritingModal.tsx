import { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Sparkles, Undo2, X } from 'lucide-react';
import { MissingApiKeyError, recognizeDrawnKanji } from '../services/api';

interface HandwritingModalProps {
  onInsertChar: (char: string) => void;
  onRequireApiKey: (reason: string) => void;
  onClose: () => void;
}

interface Point {
  x: number;
  y: number;
}

export function HandwritingModal({ onInsertChar, onRequireApiKey, onClose }: HandwritingModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Point[][]>([]);
  const activeStrokeRef = useRef<Point[] | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#faf9f6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle calligraphy guide crosshairs
    ctx.save();
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
    ctx.restore();

    // Sumi ink strokes
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    for (const stroke of allStrokes) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length; i += 1) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
      }
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = getCanvasPoint(e);
    activeStrokeRef.current = [point];
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    const point = getCanvasPoint(e);
    activeStrokeRef.current.push(point);
    redrawCanvas();
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    if (activeStrokeRef.current.length > 0) {
      strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
      setStrokeCount(strokesRef.current.length);
    }
    activeStrokeRef.current = null;
    redrawCanvas();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    setError(null);
    redrawCanvas();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setCandidates([]);
    setError(null);
    redrawCanvas();
  };

  const handleRecognize = async () => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      setError('Hãy vẽ ít nhất một nét trước khi nhận dạng.');
      return;
    }

    setIsRecognizing(true);
    setError(null);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const result = await recognizeDrawnKanji(dataUrl);
      if (result.length === 0) {
        setError('Không nhận dạng được ký tự phù hợp. Hãy thử vẽ rõ nét hơn.');
      } else {
        setCandidates(result);
      }
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        onRequireApiKey('Nhập Google AI API key của bạn để sử dụng nhận dạng chữ viết tay.');
        return;
      }
      setError(err instanceof Error ? err.message : 'Lỗi khi nhận dạng chữ viết tay.');
    } finally {
      setIsRecognizing(false);
    }
  };

  const handlePickCandidate = (char: string) => {
    onInsertChar(char);
    handleClear();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="handwriting-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-[#1A1918]">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5 dark:border-stone-800">
          <div>
            <h2 id="handwriting-modal-title" className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Vẽ chữ Kanji / Kana
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Vẽ chữ vào ô bên dưới rồi nhấn Nhận dạng để chèn vào ô tìm kiếm.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng vẽ chữ viết tay"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Drawing surface */}
          <div className="overflow-hidden rounded-lg border border-stone-200 bg-[#FAF9F6] dark:border-stone-700">
            <canvas
              ref={canvasRef}
              width={360}
              height={260}
              data-testid="handwriting-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="block w-full touch-none cursor-crosshair"
            />
          </div>

          {/* Canvas action bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokeCount === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa nét
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={strokeCount === 0 && candidates.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa hết
              </button>
            </div>

            <button
              type="button"
              onClick={handleRecognize}
              disabled={isRecognizing || strokeCount === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C83E2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] disabled:opacity-40 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRecognizing ? 'Đang nhận dạng...' : 'Nhận dạng'}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#C83E2B] dark:text-[#F4897B]">
              {error}
            </p>
          )}

          {/* Recognized candidates */}
          <div className="border-t border-stone-100 pt-3.5 dark:border-stone-800">
            <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>Kết quả gợi ý (nhấn để chèn)</span>
              <span className="font-mono tabular-nums">{strokeCount} nét</span>
            </div>

            {candidates.length === 0 ? (
              <p className="mt-2.5 text-xs text-stone-400 dark:text-stone-500">
                Các chữ tiếng Nhật tương ứng sẽ hiển thị tại đây sau khi nhấn Nhận dạng.
              </p>
            ) : (
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {candidates.map((char, idx) => (
                  <button
                    key={`${char}-${idx}`}
                    type="button"
                    onClick={() => handlePickCandidate(char)}
                    className="flex h-12 items-center justify-center rounded-lg border border-stone-200 bg-[#FAF9F6] font-jp text-2xl font-medium text-stone-900 transition-colors hover:border-[#C83E2B] hover:bg-[#C83E2B]/[0.06] hover:text-[#A93120] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100 dark:hover:border-[#E05A47] dark:hover:bg-[#E05A47]/15"
                  >
                    {char}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
