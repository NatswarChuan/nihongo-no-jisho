import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Check, ChevronDown, Loader2, X } from 'lucide-react';
import {
  computeThinkingStages,
  extractPartialStudyPreview,
  formatDurationSeconds,
  parseThoughtBlocks,
  type ThinkingProgressSnapshot,
} from '../utils/thinkingStream';

interface AgentThinkingPanelProps {
  progress: ThinkingProgressSnapshot;
  onCancel?: () => void;
}

export function AgentThinkingPanel({ progress, onCancel }: AgentThinkingPanelProps) {
  const [elapsedMs, setElapsedMs] = useState<number>(() =>
    Math.max(0, Date.now() - progress.startedAt)
  );
  const [isTraceExpanded, setIsTraceExpanded] = useState(true);
  const traceContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setElapsedMs(Math.max(0, Date.now() - progress.startedAt));
    const timer = window.setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - progress.startedAt));
    }, 100);
    return () => window.clearInterval(timer);
  }, [progress.startedAt]);

  const preview = useMemo(
    () => extractPartialStudyPreview(progress.answerBuffer),
    [progress.answerBuffer]
  );

  const stages = useMemo(
    () =>
      computeThinkingStages(
        progress.phase,
        progress.thoughtText,
        progress.answerBuffer,
        preview,
        progress.filters
      ),
    [progress.phase, progress.thoughtText, progress.answerBuffer, preview, progress.filters]
  );

  const thoughtBlocks = useMemo(
    () => parseThoughtBlocks(progress.thoughtText),
    [progress.thoughtText]
  );

  // Smoothly keep the latest streamed reasoning visible
  useEffect(() => {
    if (!isTraceExpanded || !traceContainerRef.current) return;
    traceContainerRef.current.scrollTop = traceContainerRef.current.scrollHeight;
  }, [progress.thoughtText, isTraceExpanded]);

  const hasLivePreview = Boolean(
    preview.tu_tieng_nhat ||
      preview.nghia_tieng_viet ||
      preview.detectedSections.length > 0
  );

  const phaseHeadline =
    progress.phase === 'thinking'
      ? 'AI đang suy luận ngữ học'
      : progress.phase === 'structuring'
        ? 'AI đang tổng hợp tài liệu học tập'
        : progress.phase === 'finalizing'
          ? 'Đang hoàn thiện kết quả hiển thị'
          : 'Đang kết nối Gemma Thinking Mode';

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Quá trình suy luận trực tiếp của AI"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Brain className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {phaseHeadline}
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-mono text-xs tabular-nums text-indigo-700 dark:text-indigo-400">
                {formatDurationSeconds(elapsedMs)}
              </span>
            </div>
            <p className="mt-0.5 font-jp text-xs text-slate-500 dark:text-slate-400 break-words">
              Đang phân tích: &ldquo;{progress.query}&rdquo;
            </p>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hủy</span>
          </button>
        )}
      </div>

      {/* Failover / Retry transparency notice */}
      {progress.retryingNote && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          {progress.retryingNote}
        </div>
      )}

      {/* Dynamic Linguistic Agent Pipeline */}
      <ol
        aria-label="Các bước phân tích của AI"
        className={`mt-4 grid grid-cols-1 gap-2.5 ${
          stages.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        }`}
      >
        {stages.map((stage, index) => {
          const isActive = stage.status === 'active';
          const isDone = stage.status === 'done';

          return (
            <li
              key={stage.id}
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors ${
                isActive
                  ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-700/70 dark:bg-indigo-950/30'
                  : isDone
                    ? 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40'
                    : 'border-slate-200/60 bg-white dark:border-slate-800/70 dark:bg-slate-900/60'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-mono tabular-nums ${
                  isDone
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                    : isActive
                      ? 'bg-indigo-700 text-white dark:bg-indigo-500'
                      : 'border border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500'
                }`}
              >
                {isDone ? (
                  <Check className="h-3 w-3" />
                ) : isActive ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  index + 1
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold ${
                    isActive
                      ? 'text-indigo-900 dark:text-indigo-200'
                      : isDone
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {stage.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-words">
                  {stage.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Live Streamed Thinking Transcript */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-3.5 py-2.5 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Luồng suy nghĩ trực tiếp
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {thoughtBlocks.length > 0
                ? `${thoughtBlocks.length} luận điểm`
                : progress.phase === 'structuring'
                  ? 'Đang tạo dữ liệu'
                  : 'Đang khởi tạo'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsTraceExpanded((prev) => !prev)}
            aria-expanded={isTraceExpanded}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            <span>{isTraceExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                isTraceExpanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {isTraceExpanded && (
          <div
            ref={traceContainerRef}
            className="max-h-72 overflow-y-auto px-4 py-3.5 space-y-3"
          >
            {thoughtBlocks.length > 0 ? (
              thoughtBlocks.map((block, idx) => {
                const isLast = idx === thoughtBlocks.length - 1;
                return (
                  <div key={idx} className="space-y-1">
                    {block.heading && (
                      <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
                        {block.heading}
                      </p>
                    )}
                    <p className="font-jp text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line break-words">
                      {block.body}
                      {isLast && progress.phase === 'thinking' && (
                        <span
                          aria-hidden="true"
                          className="ml-1 inline-block h-3.5 w-1.5 align-middle bg-indigo-600/80 dark:bg-indigo-400/80 animate-pulse"
                        />
                      )}
                    </p>
                  </div>
                );
              })
            ) : progress.phase === 'structuring' || progress.phase === 'finalizing' ? (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                AI đã hoàn tất phân tích nội bộ và đang trực tiếp tổng hợp bảng chia thể, tách từ vựng, giải thích ngữ pháp và cụm từ luyện viết Kanji.
              </p>
            ) : (
              <div className="space-y-2.5 py-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Đang mở luồng suy luận chuyên sâu để phân loại từ, kiểm tra ngữ pháp và tách cụm viết Kanji...
                </p>
                <div className="space-y-2" aria-hidden="true">
                  <div className="h-2.5 w-11/12 rounded bg-slate-200/80 dark:bg-slate-800 animate-pulse" />
                  <div className="h-2.5 w-4/5 rounded bg-slate-200/70 dark:bg-slate-800/80 animate-pulse" />
                  <div className="h-2.5 w-3/5 rounded bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Discovered Structured Preview (appears progressively as JSON streams in) */}
      {hasLivePreview && (
        <div className="mt-4 rounded-lg border border-indigo-200/70 bg-indigo-50/30 px-4 py-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
          <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
            Kết quả đang được tổng hợp
          </p>

          {preview.tu_tieng_nhat && (
            <p className="mt-1.5 font-jp text-base font-bold text-slate-900 dark:text-slate-100 break-words">
              {preview.tu_tieng_nhat}
            </p>
          )}

          {(preview.cach_doc || preview.tu_loai || preview.cap_do_jlpt) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
              {preview.cach_doc && (
                <span className="font-jp font-medium text-indigo-700 dark:text-indigo-400">
                  {preview.cach_doc}
                </span>
              )}
              {preview.cach_doc && preview.tu_loai && (
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
              )}
              {preview.tu_loai && <span>{preview.tu_loai}</span>}
              {preview.cap_do_jlpt && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="font-mono">JLPT {preview.cap_do_jlpt}</span>
                </>
              )}
            </div>
          )}

          {preview.nghia_tieng_viet && (
            <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              {preview.nghia_tieng_viet}
            </p>
          )}

          {preview.detectedSections.length > 0 && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Đã hoàn tất phần: {preview.detectedSections.join(' · ')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

interface ThinkingTraceDisclosureProps {
  thoughtText: string;
  durationMs?: number;
}

export function ThinkingTraceDisclosure({
  thoughtText,
  durationMs,
}: ThinkingTraceDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);
  const blocks = useMemo(() => parseThoughtBlocks(thoughtText), [thoughtText]);

  if (blocks.length === 0) return null;

  return (
    <section
      aria-label="Quá trình suy luận của AI"
      className="mt-5 rounded-lg border border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-900/70 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Brain className="h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Quá trình suy luận của AI
          </span>
          {typeof durationMs === 'number' && durationMs > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {formatDurationSeconds(durationMs)}
              </span>
            </>
          )}
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="border-t border-slate-200/70 px-4 py-3.5 space-y-3 dark:border-slate-800">
          {blocks.map((block, idx) => (
            <div key={idx} className="space-y-1">
              {block.heading && (
                <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
                  {block.heading}
                </p>
              )}
              <p className="font-jp text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line break-words">
                {block.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
