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
  deepThinking?: boolean;
  onCancel?: () => void;
}

export function AgentThinkingPanel({
  progress,
  deepThinking = false,
  onCancel,
}: AgentThinkingPanelProps) {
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

  useEffect(() => {
    if (!isTraceExpanded || !traceContainerRef.current) return;
    traceContainerRef.current.scrollTop = traceContainerRef.current.scrollHeight;
  }, [progress.thoughtText, isTraceExpanded]);

  const hasLivePreview = Boolean(
    preview.tu_tieng_nhat ||
      preview.nghia_tieng_viet ||
      preview.detectedSections.length > 0
  );

  const showThoughtTranscript = deepThinking || thoughtBlocks.length > 0;

  const phaseHeadline =
    progress.phase === 'thinking'
      ? 'AI đang suy luận ngữ học'
      : progress.phase === 'structuring'
        ? 'Đang tổng hợp kết quả tra cứu'
        : progress.phase === 'finalizing'
          ? 'Đang hoàn thiện hiển thị'
          : deepThinking
            ? 'Đang kết nối chế độ suy luận sâu'
            : 'Đang tra cứu nhanh bằng AI';

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Quá trình phân tích trực tiếp của AI"
      className="rounded-xl border border-stone-200/90 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#1A1918]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4 dark:border-stone-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C83E2B]/25 bg-[#C83E2B]/[0.07] text-[#C83E2B] dark:border-[#E05A47]/35 dark:bg-[#E05A47]/15 dark:text-[#F4897B]">
            <Brain className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {phaseHeadline}
              </h2>
              <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                ·
              </span>
              <span className="font-mono text-xs tabular-nums text-[#C83E2B] dark:text-[#F4897B]">
                {formatDurationSeconds(elapsedMs)}
              </span>
            </div>
            <p className="mt-0.5 font-jp text-xs text-stone-500 dark:text-stone-400 break-words">
              Đang tra cứu: &ldquo;{progress.query}&rdquo;
            </p>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700/80 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hủy</span>
          </button>
        )}
      </div>

      {/* Failover / Retry transparency notice */}
      {progress.retryingNote && (
        <div className="mt-4 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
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
                  ? 'border-[#C83E2B]/40 bg-[#C83E2B]/[0.05] dark:border-[#E05A47]/45 dark:bg-[#E05A47]/10'
                  : isDone
                    ? 'border-stone-200/80 bg-[#FAF9F6] dark:border-stone-800 dark:bg-[#141413]'
                    : 'border-stone-200/60 bg-white dark:border-stone-800/70 dark:bg-[#1A1918]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-mono tabular-nums ${
                  isDone
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                    : isActive
                      ? 'bg-[#C83E2B] text-white dark:bg-[#E05A47]'
                      : 'border border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500'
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
                      ? 'text-[#A93120] dark:text-[#F4897B]'
                      : isDone
                        ? 'text-stone-800 dark:text-stone-200'
                        : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {stage.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400 break-words">
                  {stage.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Live Streamed Thinking Transcript (shown in Deep Thinking mode or when thought chunks arrive) */}
      {showThoughtTranscript && (
        <div className="mt-4 rounded-lg border border-stone-200/90 bg-[#FAF9F6] dark:border-stone-800 dark:bg-[#141413]">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 px-3.5 py-2.5 dark:border-stone-800">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Luồng suy nghĩ trực tiếp
              </span>
              <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                ·
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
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
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-200/60 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 whitespace-nowrap shrink-0"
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
              className="max-h-64 overflow-y-auto px-4 py-3.5 space-y-3"
            >
              {thoughtBlocks.length > 0 ? (
                thoughtBlocks.map((block, idx) => {
                  const isLast = idx === thoughtBlocks.length - 1;
                  return (
                    <div key={idx} className="space-y-1">
                      {block.heading && (
                        <p className="text-xs font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                          {block.heading}
                        </p>
                      )}
                      <p className="font-jp text-xs sm:text-[13px] leading-relaxed text-stone-700 dark:text-stone-300 whitespace-pre-line break-words">
                        {block.body}
                        {isLast && progress.phase === 'thinking' && (
                          <span
                            aria-hidden="true"
                            className="ml-1 inline-block h-3.5 w-1.5 align-middle bg-[#C83E2B] dark:bg-[#E05A47] animate-pulse"
                          />
                        )}
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                  Đang phân tích cấu trúc ngữ học và đối chiếu từ vựng...
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Discovered Structured Preview (appears progressively as JSON streams in) */}
      {hasLivePreview && (
        <div className="mt-4 rounded-lg border border-[#1E4068]/20 bg-[#1E4068]/[0.04] px-4 py-3 dark:border-[#86B3E6]/25 dark:bg-[#86B3E6]/[0.06]">
          <p className="text-xs font-semibold text-[#1E4068] dark:text-[#86B3E6]">
            Kết quả đang hiển thị trực tiếp
          </p>

          {preview.tu_tieng_nhat && (
            <p className="mt-1.5 font-jp text-lg font-bold text-stone-900 dark:text-stone-100 break-words">
              {preview.tu_tieng_nhat}
            </p>
          )}

          {(preview.cach_doc || preview.tu_loai || preview.cap_do_jlpt) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-600 dark:text-stone-300">
              {preview.cach_doc && (
                <span className="font-jp font-medium text-[#1E4068] dark:text-[#86B3E6]">
                  {preview.cach_doc}
                </span>
              )}
              {preview.cach_doc && preview.tu_loai && (
                <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                  ·
                </span>
              )}
              {preview.tu_loai && <span>{preview.tu_loai}</span>}
              {preview.cap_do_jlpt && (
                <>
                  <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                    ·
                  </span>
                  <span className="font-mono">JLPT {preview.cap_do_jlpt}</span>
                </>
              )}
            </div>
          )}

          {preview.nghia_tieng_viet && (
            <p className="mt-1.5 text-sm font-medium text-stone-800 dark:text-stone-200">
              {preview.nghia_tieng_viet}
            </p>
          )}

          {preview.detectedSections.length > 0 && (
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              Đã hoàn tất: {preview.detectedSections.join(' · ')}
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
      className="mt-5 rounded-lg border border-stone-200/80 bg-[#FAF9F6] dark:border-stone-800 dark:bg-[#141413]"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-stone-100/70 dark:hover:bg-stone-800/60 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Brain className="h-4 w-4 shrink-0 text-[#C83E2B] dark:text-[#E05A47]" aria-hidden="true" />
          <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
            Quá trình suy luận của AI
          </span>
          {typeof durationMs === 'number' && durationMs > 0 && (
            <>
              <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                ·
              </span>
              <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
                {formatDurationSeconds(durationMs)}
              </span>
            </>
          )}
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="border-t border-stone-200/70 px-4 py-3.5 space-y-3 dark:border-stone-800">
          {blocks.map((block, idx) => (
            <div key={idx} className="space-y-1">
              {block.heading && (
                <p className="text-xs font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                  {block.heading}
                </p>
              )}
              <p className="font-jp text-xs sm:text-[13px] leading-relaxed text-stone-600 dark:text-stone-300 whitespace-pre-line break-words">
                {block.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
