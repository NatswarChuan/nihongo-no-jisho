import { useEffect, useMemo, useRef, useState } from 'react';
import { Hash, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { ParsedKanjiSvg } from '../types/dictionary';
import { fetchKanjiSvgText } from '../services/api';
import { charToKanjiVgCode, extractDrawableChars, parseKanjiVgSvg } from '../utils/japanese';

interface KanjiStrokeAnimatorProps {
  text: string;
  size?: number;
  compact?: boolean;
  autoplay?: boolean;
  onSelectChar?: (char: string) => void;
}

interface CharSvgEntry {
  char: string;
  code: string;
  parsed: ParsedKanjiSvg | null;
  status: 'loading' | 'ready' | 'missing';
}

const clientSvgCache = new Map<string, ParsedKanjiSvg | null>();

export function KanjiStrokeAnimator({
  text,
  size = 120,
  compact = false,
  autoplay = true,
  onSelectChar,
}: KanjiStrokeAnimatorProps) {
  const chars = useMemo(() => extractDrawableChars(text).slice(0, 8), [text]);
  const [entries, setEntries] = useState<CharSvgEntry[]>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showNumbers, setShowNumbers] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const timerRef = useRef<number | null>(null);

  const totalStrokes = useMemo(
    () => entries.reduce((sum, entry) => sum + (entry.parsed?.strokes.length ?? 0), 0),
    [entries]
  );

  // Load SVG stroke data for all drawable characters in the term
  useEffect(() => {
    let cancelled = false;
    if (chars.length === 0) {
      setEntries([]);
      setVisibleCount(0);
      setIsPlaying(false);
      return;
    }

    const initial: CharSvgEntry[] = chars.map((ch) => {
      const code = charToKanjiVgCode(ch);
      const cached = clientSvgCache.get(code);
      if (cached !== undefined) {
        return {
          char: ch,
          code,
          parsed: cached,
          status: cached ? 'ready' : 'missing',
        };
      }
      return { char: ch, code, parsed: null, status: 'loading' };
    });

    setEntries(initial);
    setVisibleCount(0);
    setIsPlaying(false);

    Promise.all(
      initial.map(async (item): Promise<CharSvgEntry> => {
        if (item.status !== 'loading') return item;
        try {
          const svgText = await fetchKanjiSvgText(item.code);
          const parsed = svgText ? parseKanjiVgSvg(svgText) : null;
          clientSvgCache.set(item.code, parsed);
          return {
            ...item,
            parsed,
            status: parsed && parsed.strokes.length > 0 ? 'ready' : 'missing',
          };
        } catch {
          return { ...item, parsed: null, status: 'missing' };
        }
      })
    ).then((resolved) => {
      if (cancelled) return;
      setEntries(resolved);
      const strokesSum = resolved.reduce((acc, item) => acc + (item.parsed?.strokes.length ?? 0), 0);
      if (strokesSum > 0 && autoplay) {
        setVisibleCount(1);
        setIsPlaying(true);
      } else {
        setVisibleCount(strokesSum);
        setIsPlaying(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [chars, autoplay]);

  // Step-by-step playback loop
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!isPlaying || totalStrokes === 0) return;

    if (visibleCount >= totalStrokes) {
      setIsPlaying(false);
      return;
    }

    const stepDelayMs = slowMode ? 780 : 460;
    timerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + 1, totalStrokes));
    }, stepDelayMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, visibleCount, totalStrokes, slowMode]);

  const handlePlayPause = () => {
    if (totalStrokes === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (visibleCount >= totalStrokes) {
      setVisibleCount(1);
    } else if (visibleCount === 0) {
      setVisibleCount(1);
    }
    setIsPlaying(true);
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    setVisibleCount((prev) => Math.max(0, prev - 1));
  };

  const handleStepNext = () => {
    setIsPlaying(false);
    setVisibleCount((prev) => Math.min(totalStrokes, prev + 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setVisibleCount(0);
  };

  if (chars.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Chọn hoặc tra cứu một từ tiếng Nhật để xem hướng dẫn thứ tự nét viết.
      </div>
    );
  }

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col gap-3" data-testid="kanji-stroke-animator">
      {/* SVG Characters Stage */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {entries.map((entry, charIdx) => {
          const strokeOffset = cumulativeOffset;
          const charStrokeCount = entry.parsed?.strokes.length ?? 0;
          cumulativeOffset += charStrokeCount;
          const isKanjiChar = /[\u3400-\u4dbf\u4e00-\u9faf]/.test(entry.char);

          const tileContent = (
            <div
              style={{ width: size, height: size }}
              className="relative flex items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Traditional Japanese calligraphy quadrant guide lines */}
              <svg
                viewBox="0 0 109 109"
                className="pointer-events-none absolute inset-0 h-full w-full text-slate-200 dark:text-slate-800"
                aria-hidden="true"
              >
                <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 3" />
                <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="currentColor" strokeWidth="0.75" strokeDasharray="3 3" />
              </svg>

              {entry.status === 'loading' && (
                <span className="font-jp text-3xl text-slate-300 dark:text-slate-700">{entry.char}</span>
              )}

              {entry.status === 'missing' && (
                <span className="font-jp text-5xl font-medium text-slate-800 dark:text-slate-100">
                  {entry.char}
                </span>
              )}

              {entry.status === 'ready' && entry.parsed && (
                <svg
                  viewBox={entry.parsed.viewBox}
                  className="relative z-10 h-full w-full p-1.5"
                  role="img"
                  aria-label={`Thứ tự nét viết chữ ${entry.char}`}
                >
                  {/* Ghost guide strokes */}
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    {entry.parsed.strokes.map((stroke) => (
                      <path
                        key={`guide-${stroke.id}`}
                        d={stroke.d}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth={3.5}
                      />
                    ))}
                  </g>

                  {/* Active & completed strokes */}
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    {entry.parsed.strokes.map((stroke, sIdx) => {
                      const globalIndex = strokeOffset + sIdx + 1;
                      if (globalIndex > visibleCount) return null;
                      const isCurrent = globalIndex === visibleCount;
                      return (
                        <path
                          key={`draw-${stroke.id}`}
                          d={stroke.d}
                          strokeWidth={4.2}
                          strokeDasharray={isCurrent ? 320 : undefined}
                          className={
                            isCurrent
                              ? 'kanji-stroke-animate stroke-rose-700 dark:stroke-rose-400'
                              : 'stroke-slate-900 dark:stroke-slate-100'
                          }
                          style={
                            isCurrent
                              ? ({
                                  '--stroke-len': '320',
                                  '--stroke-dur': slowMode ? '640ms' : '380ms',
                                } as React.CSSProperties)
                              : undefined
                          }
                        />
                      );
                    })}
                  </g>

                  {/* Stroke numbers */}
                  {showNumbers && (
                    <g>
                      {entry.parsed.numbers.map((num, nIdx) => {
                        const globalIndex = strokeOffset + nIdx + 1;
                        if (globalIndex > visibleCount) return null;
                        const isCurrent = globalIndex === visibleCount;
                        return (
                          <text
                            key={`num-${charIdx}-${nIdx}`}
                            x={num.x}
                            y={num.y}
                            fontSize="7.5"
                            className={`font-mono font-semibold select-none ${
                              isCurrent
                                ? 'fill-rose-700 dark:fill-rose-400'
                                : 'fill-slate-400 dark:fill-slate-500'
                            }`}
                          >
                            {num.label}
                          </text>
                        );
                      })}
                    </g>
                  )}
                </svg>
              )}
            </div>
          );

          if (onSelectChar && isKanjiChar) {
            return (
              <button
                key={`${entry.char}-${charIdx}`}
                type="button"
                onClick={() => onSelectChar(entry.char)}
                title={`Xem chi tiết Kanji ${entry.char}`}
                aria-label={`Xem chi tiết Kanji ${entry.char}`}
                className="group rounded-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                {tileContent}
              </button>
            );
          }

          return <div key={`${entry.char}-${charIdx}`}>{tileContent}</div>;
        })}
      </div>

      {/* Controls Bar */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePlayPause}
              disabled={totalStrokes === 0}
              aria-label={isPlaying ? 'Tạm dừng vẽ nét' : 'Phát thứ tự nét viết'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-indigo-700 px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-800 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isPlaying ? 'Dừng' : 'Phát'}</span>
            </button>

            <button
              type="button"
              onClick={handleStepBack}
              disabled={visibleCount <= 0}
              aria-label="Lùi một nét"
              title="Lùi 1 nét"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleStepNext}
              disabled={visibleCount >= totalStrokes}
              aria-label="Tiến một nét"
              title="Tiến 1 nét"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={totalStrokes === 0}
              aria-label="Xóa và đặt lại nét vẽ"
              title="Đặt lại"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums" data-testid="stroke-progress">
              {visibleCount}/{totalStrokes} nét
            </span>

            <button
              type="button"
              onClick={() => setShowNumbers((v) => !v)}
              aria-pressed={showNumbers}
              aria-label="Ẩn hoặc hiện số thứ tự nét"
              className={`inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showNumbers
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Hash className="h-3 w-3" aria-hidden="true" />
              <span>Số nét</span>
            </button>

            <button
              type="button"
              onClick={() => setSlowMode((v) => !v)}
              aria-pressed={slowMode}
              aria-label="Chuyển tốc độ vẽ nét"
              className="inline-flex h-7 items-center rounded px-2 font-mono text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              {slowMode ? '0.6x' : '1.0x'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
