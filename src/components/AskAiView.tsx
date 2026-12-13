import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Brain,
  Check,
  Copy,
  History,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { MissingApiKeyError, askJapaneseTutorStream } from '../services/api';
import type { DictionaryEntry, QaMessage, QaThread } from '../types/dictionary';
import {
  buildQaThreadTitle,
  extractJapaneseSpeechText,
  extractJapaneseTermsFromText,
  parseQaMarkdownBlocks,
  type InlineSegment,
} from '../utils/qaFormatter';
import {
  detectQueryIntelligence,
  isJapaneseBrowserLocale,
} from '../utils/queryIntelligence';
import { speakJapanese } from '../utils/speech';
import { parseThoughtBlocks } from '../utils/thinkingStream';
import { ThinkingTraceDisclosure } from './AgentThinkingPanel';

interface AskAiViewProps {
  threads: QaThread[];
  activeThreadId: string | null;
  activeEntry: DictionaryEntry | null;
  deepThinking: boolean;
  onToggleDeepThinking: () => void;
  prefillDraft?: { text: string; attachContext?: boolean; nonce: number } | null;
  onSelectThread: (threadId: string | null) => void;
  onSaveThread: (thread: QaThread) => void;
  onDeleteThread: (threadId: string) => void;
  onLookupTerm: (term: string) => void;
  onRequireApiKey: (reason: string) => void;
  onNotify: (message: string) => void;
}

const STARTER_PROMPTS: Array<{ topic: string; prompt: string }> = [
  {
    topic: 'Ngữ pháp cốt lõi',
    prompt: 'Phân biệt cách dùng trợ từ は và が trong tiếng Nhật, kèm 3 ví dụ dễ nhớ.',
  },
  {
    topic: 'Công sở & Kính ngữ',
    prompt:
      'Viết lại câu "Tôi sẽ kiểm tra tài liệu và báo lại vào ngày mai" bằng Kính ngữ lịch sự để gửi sếp Nhật.',
  },
  {
    topic: 'Sửa câu tự nhiên',
    prompt:
      'Sửa giúp mình câu sau cho tự nhiên hơn: 昨日、友達と美味しいラーメンを食べに行きましたけど、すごく高かったです。',
  },
  {
    topic: 'Chuyên ngành IT · BrSE',
    prompt: 'Phân biệt 仕様書, 設計書 và 要件定義 trong dự án phần mềm Nhật Bản.',
  },
  {
    topic: 'Đời sống tại Nhật',
    prompt: 'Cách nói lịch sự khi bị sốt muốn xin nghỉ làm hoặc đi khám tại bệnh viện ở Nhật.',
  },
  {
    topic: '日本語で質問',
    prompt: 'ベトナム語の「anh / chị / em」の使い分けと発音のコツを教えてください。',
  },
];

function renderInlineSegments(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-stone-950 dark:text-stone-50">
          {seg.text}
        </strong>
      );
    }
    if (seg.type === 'code') {
      return (
        <code
          key={idx}
          className="rounded bg-stone-100 px-1.5 py-0.5 font-jp text-[14px] font-medium text-[#1E4068] dark:bg-stone-800/90 dark:text-[#86B3E6]"
        >
          {seg.text}
        </code>
      );
    }
    return <span key={idx}>{seg.text}</span>;
  });
}

function FormattedQaContent({ content }: { content: string }) {
  const blocks = useMemo(() => parseQaMarkdownBlocks(content), [content]);

  if (blocks.length === 0) {
    return (
      <p className="font-jp text-[15px] leading-[1.78] text-stone-800 dark:text-stone-200 whitespace-pre-wrap break-words">
        {content}
      </p>
    );
  }

  return (
    <div className="space-y-3.5 text-[15px] leading-[1.78] text-stone-800 dark:text-stone-200 break-words">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h3
              key={idx}
              className="pt-2 first:pt-0 font-jp text-[15px] sm:text-base font-bold tracking-tight text-stone-950 dark:text-stone-50"
            >
              {block.text}
            </h3>
          );
        }
        if (block.type === 'divider') {
          return (
            <hr
              key={idx}
              className="my-4 border-stone-200/80 dark:border-stone-800"
            />
          );
        }
        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={idx}
              className="rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-4 py-3 font-jp text-[14px] leading-[1.75] text-stone-700 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-300"
            >
              {renderInlineSegments(block.segments)}
            </blockquote>
          );
        }
        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="overflow-x-auto thin-scrollbar rounded-lg border border-stone-200/90 dark:border-stone-800"
            >
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200/90 bg-[#FAF9F6] text-xs font-semibold text-stone-600 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-300">
                    {block.headers.map((headerSegs, hIdx) => (
                      <th
                        key={hIdx}
                        className={`px-3.5 py-2.5 font-jp align-top whitespace-nowrap ${
                          hIdx === 0 ? 'min-w-[104px]' : ''
                        }`}
                      >
                        {renderInlineSegments(headerSegs)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                    >
                      {row.map((cellSegs, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 font-jp text-[14px] leading-relaxed text-stone-800 dark:text-stone-200 align-top ${
                            cIdx === 0 ? 'whitespace-nowrap font-medium' : ''
                          }`}
                        >
                          {renderInlineSegments(cellSegs)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={idx}
              className={`space-y-2 pl-5 ${
                block.ordered ? 'list-decimal' : 'list-disc'
              } marker:text-stone-400`}
            >
              {block.items.map((itemSegs, itemIdx) => (
                <li key={itemIdx} className="font-jp leading-[1.78] pl-0.5">
                  {renderInlineSegments(itemSegs)}
                </li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={idx} className="font-jp leading-[1.78]">
            {renderInlineSegments(block.segments)}
          </p>
        );
      })}
    </div>
  );
}

export function AskAiView({
  threads,
  activeThreadId,
  activeEntry,
  deepThinking,
  onToggleDeepThinking,
  prefillDraft,
  onSelectThread,
  onSaveThread,
  onDeleteThread,
  onLookupTerm,
  onRequireApiKey,
  onNotify,
}: AskAiViewProps) {
  const isJaLocale = isJapaneseBrowserLocale();
  const [input, setInput] = useState('');
  const [attachActiveEntry, setAttachActiveEntry] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamThought, setStreamThought] = useState('');
  const [streamAnswer, setStreamAnswer] = useState('');
  const [streamRetrying, setStreamRetrying] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);

  const activeThread = useMemo(
    () => (activeThreadId ? threads.find((t) => t.id === activeThreadId) ?? null : null),
    [threads, activeThreadId]
  );

  const messages = activeThread?.messages ?? [];
  const trimmedInput = input.trim();
  const liveIntel = useMemo(() => detectQueryIntelligence(trimmedInput), [trimmedInput]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (behavior === 'smooth') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
  }, []);

  const handleConversationScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    isNearBottomRef.current = nearBottom;
    setShowScrollToBottom(!nearBottom && el.scrollHeight > el.clientHeight + 120);
  }, []);

  // Auto-resize composer textarea cleanly between 1 and 5 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  // Apply prefilled prompt when user jumps here from Dictionary "Hỏi AI"
  useEffect(() => {
    if (!prefillDraft) return;
    setInput(prefillDraft.text);
    setAttachActiveEntry(Boolean(prefillDraft.attachContext));
    setError(null);
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  }, [prefillDraft]);

  // When switching saved threads, jump cleanly to the latest message or top of empty state
  useEffect(() => {
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    const el = scrollContainerRef.current;
    if (!el) return;
    if (messages.length > 0) {
      el.scrollTop = el.scrollHeight;
    } else {
      el.scrollTop = 0;
    }
  }, [activeThreadId, messages.length === 0]);

  // During streaming or new messages, keep pinned ONLY if user hasn't scrolled up to read
  useEffect(() => {
    if (!isNearBottomRef.current) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, streamAnswer, streamThought, isStreaming]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('Không thể sao chép vào bảng tạm.');
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleStartNewThread = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setStreamAnswer('');
    setStreamThought('');
    setStreamRetrying(undefined);
    setError(null);
    setMobileHistoryOpen(false);
    onSelectThread(null);
    textareaRef.current?.focus();
  };

  const handleSubmitQuestion = async (overrideText?: string) => {
    const questionText = (overrideText ?? input).trim();
    if (!questionText) {
      onNotify('Vui lòng nhập câu hỏi tiếng Nhật hoặc tiếng Việt.');
      textareaRef.current?.focus();
      return;
    }
    if (isStreaming) return;

    const contextToUse = attachActiveEntry && activeEntry ? activeEntry : null;
    const now = Date.now();
    const userMessage: QaMessage = {
      id: `user-${now}`,
      role: 'user',
      content: questionText,
      createdAt: now,
      ...(contextToUse ? { contextTerm: contextToUse.tu_tieng_nhat } : {}),
    };

    const threadId = activeThread?.id ?? `qa-${now}`;
    const baseMessages = activeThread?.messages ?? [];
    const updatedWithUser: QaThread = {
      id: threadId,
      title: activeThread?.title ?? buildQaThreadTitle(questionText),
      messages: [...baseMessages, userMessage],
      updatedAt: now,
    };

    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    setMobileHistoryOpen(false);
    onSaveThread(updatedWithUser);
    onSelectThread(threadId);
    setInput('');
    setError(null);
    setStreamThought('');
    setStreamAnswer('');
    setStreamRetrying(undefined);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    requestAnimationFrame(() => scrollToBottom('auto'));

    try {
      const result = await askJapaneseTutorStream(baseMessages, questionText, {
        contextEntry: contextToUse,
        deepThinking,
        signal: controller.signal,
        onUpdate: (update) => {
          if (controller.signal.aborted) return;
          setStreamThought(update.thoughtText);
          setStreamAnswer(update.answerBuffer);
          setStreamRetrying(update.retryingNote);
        },
      });

      if (controller.signal.aborted) return;

      const assistantMessage: QaMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: result.answer,
        thoughtText: result.thoughtText,
        durationMs: result.durationMs,
        createdAt: Date.now(),
      };

      onSaveThread({
        ...updatedWithUser,
        messages: [...updatedWithUser.messages, assistantMessage],
        updatedAt: Date.now(),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (streamAnswer.trim()) {
          const partialMsg: QaMessage = {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: streamAnswer.trim(),
            thoughtText: streamThought.trim() || undefined,
            createdAt: Date.now(),
          };
          onSaveThread({
            ...updatedWithUser,
            messages: [...updatedWithUser.messages, partialMsg],
            updatedAt: Date.now(),
          });
        }
        onNotify('Đã dừng phản hồi của AI.');
        return;
      }
      if (err instanceof MissingApiKeyError) {
        onRequireApiKey('Nhập Google AI API key cá nhân để đặt câu hỏi trực tiếp với gia sư AI.');
        return;
      }
      setError(err instanceof Error ? err.message : 'Không thể nhận câu trả lời từ AI.');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsStreaming(false);
        setStreamAnswer('');
        setStreamThought('');
        setStreamRetrying(undefined);
      }
    }
  };

  const liveThoughtBlocks = useMemo(() => parseThoughtBlocks(streamThought), [streamThought]);

  const renderThreadList = () =>
    threads.length === 0 ? (
      <p className="px-4 py-8 text-center text-xs text-stone-400 dark:text-stone-500">
        Chưa có cuộc hỏi đáp nào được lưu.
      </p>
    ) : (
      threads.map((thread) => {
        const isSelected = thread.id === activeThreadId;
        return (
          <div
            key={thread.id}
            className={`group flex items-center justify-between gap-1.5 px-3 py-2.5 transition-colors ${
              isSelected
                ? 'bg-[#C83E2B]/[0.06] dark:bg-[#E05A47]/12'
                : 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (isStreaming) handleStop();
                setError(null);
                setMobileHistoryOpen(false);
                onSelectThread(thread.id);
              }}
              className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm"
            >
              <p
                className={`font-jp text-xs font-medium truncate ${
                  isSelected
                    ? 'text-[#A93120] dark:text-[#F4897B]'
                    : 'text-stone-800 dark:text-stone-200'
                }`}
              >
                {thread.title}
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-stone-400">
                {thread.messages.length} tin nhắn
              </p>
            </button>
            <button
              type="button"
              onClick={() => onDeleteThread(thread.id)}
              aria-label={`Xóa cuộc hỏi đáp '${thread.title}'`}
              title="Xóa cuộc hỏi đáp"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-stone-400 opacity-65 transition-colors hover:bg-[#C83E2B]/10 hover:text-[#C83E2B] group-hover:opacity-100 focus-visible:opacity-100 dark:hover:bg-[#E05A47]/20 dark:hover:text-[#F4897B]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })
    );

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* Desktop Left Sidebar: Full-height synced Saved Q&A Conversations */}
      <aside
        aria-label="Lịch sử hỏi đáp AI"
        className="hidden lg:flex h-full min-h-0 flex-col rounded-xl border border-stone-200/90 bg-white dark:border-stone-800 dark:bg-[#1A1918] overflow-hidden"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-100 px-3.5 py-3 dark:border-stone-800">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="h-4 w-4 text-stone-400 shrink-0" aria-hidden="true" />
            <h2 className="text-xs font-semibold text-stone-900 truncate dark:text-stone-100">
              {isJaLocale ? '質問履歴 · Lịch sử' : 'Lịch sử hỏi đáp'}
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-stone-400">
              {threads.length}
            </span>
          </div>
          <button
            type="button"
            onClick={handleStartNewThread}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2 text-xs font-medium text-stone-700 transition-colors hover:border-[#C83E2B]/40 hover:text-[#C83E2B] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 dark:hover:border-[#E05A47]/50 dark:hover:text-[#F4897B] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mới</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain thin-scrollbar divide-y divide-stone-100 dark:divide-stone-800/70">
          {renderThreadList()}
        </div>
      </aside>

      {/* Main Q&A Workspace: Viewport-locked flex column (only conversation body scrolls) */}
      <section
        aria-label="Không gian hỏi đáp AI"
        className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-stone-200/90 bg-white dark:border-stone-800 dark:bg-[#1A1918]"
      >
        {/* Compact Fixed Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-3 sm:px-6 dark:border-stone-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen((prev) => !prev)}
              aria-expanded={mobileHistoryOpen}
              aria-label="Mở danh sách lịch sử hỏi đáp"
              className="lg:hidden inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-300 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 whitespace-nowrap shrink-0"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">{threads.length}</span>
            </button>

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-stone-950 dark:text-stone-50 truncate">
                {isJaLocale ? 'Hỏi đáp AI · AI質問' : 'Hỏi đáp AI tiếng Nhật ↔ Việt'}
              </h1>
              <p className="hidden sm:block text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                Hỏi ngữ pháp, sửa câu, đổi Kính ngữ, dịch thuật chuyên ngành hoặc hỏi tiếng Việt bằng tiếng Nhật.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeEntry && (
              <button
                type="button"
                aria-pressed={attachActiveEntry}
                onClick={() => setAttachActiveEntry((prev) => !prev)}
                className={`inline-flex h-8 max-w-[190px] sm:max-w-[260px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  attachActiveEntry
                    ? 'border-[#1E4068]/40 bg-[#1E4068]/[0.08] text-[#1E4068] dark:border-[#86B3E6]/45 dark:bg-[#86B3E6]/15 dark:text-[#A9CBF2]'
                    : 'border-stone-200 bg-[#FAF9F6] text-stone-600 hover:border-stone-300 hover:text-stone-950 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300'
                }`}
                title="Đính kèm từ/câu đang xem ở Từ điển làm ngữ cảnh cho câu hỏi"
              >
                <span className="truncate font-jp">
                  {attachActiveEntry
                    ? `Đang gắn từ: ${activeEntry.tu_tieng_nhat}`
                    : `Gắn từ: ${activeEntry.tu_tieng_nhat}`}
                </span>
                {attachActiveEntry && <X className="h-3 w-3 shrink-0" aria-hidden="true" />}
              </button>
            )}

            <button
              type="button"
              onClick={handleStartNewThread}
              aria-label="Bắt đầu cuộc hỏi đáp mới"
              className="lg:hidden inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-stone-700 transition-colors hover:border-[#C83E2B]/40 hover:text-[#C83E2B] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-200 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mới</span>
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Thread History Drawer */}
        {mobileHistoryOpen && (
          <div className="lg:hidden shrink-0 border-b border-stone-200 bg-[#FAF9F6] dark:border-stone-800 dark:bg-[#141413]">
            <div className="flex items-center justify-between px-4 py-2 border-b border-stone-200/70 dark:border-stone-800">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                Lịch sử hỏi đáp ({threads.length})
              </span>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="Đóng lịch sử hỏi đáp"
                className="inline-flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:text-stone-900 dark:text-stone-400"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="max-h-52 overflow-y-auto overscroll-contain thin-scrollbar divide-y divide-stone-200/60 dark:divide-stone-800">
              {renderThreadList()}
            </div>
          </div>
        )}

        {/* Independent Scrollable Reading Pane */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div
            ref={scrollContainerRef}
            onScroll={handleConversationScroll}
            data-testid="qa-scroll-pane"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain thin-scrollbar px-4 py-5 sm:px-8 sm:py-6"
          >
            {messages.length === 0 && !isStreaming ? (
              <div className="mx-auto w-full max-w-[72ch] py-2 sm:py-4 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-[15px] font-semibold text-stone-900 dark:text-stone-100">
                    Bắt đầu với một câu hỏi gợi ý hoặc nhập trực tiếp bên dưới
                  </h2>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
                    Hệ thống tự thích ứng theo nội dung câu hỏi — trả lời trực tiếp, có Hiragana và liên kết tra nhanh sang Từ điển.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.topic}
                      type="button"
                      onClick={() => void handleSubmitQuestion(item.prompt)}
                      className="group rounded-xl border border-stone-200/90 bg-[#FAF9F6]/70 p-3.5 text-left transition-colors hover:border-[#C83E2B]/45 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-800 dark:bg-[#141413] dark:hover:border-[#E05A47]/50 dark:hover:bg-[#1A1918]"
                    >
                      <p className="text-[11px] font-semibold text-[#1E4068] dark:text-[#86B3E6]">
                        {item.topic}
                      </p>
                      <p className="mt-1 font-jp text-[13px] leading-relaxed text-stone-700 group-hover:text-stone-950 dark:text-stone-300 dark:group-hover:text-stone-50">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[72ch] space-y-6 pb-4">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const extractedTerms = isUser
                    ? []
                    : extractJapaneseTermsFromText(msg.content, 6);
                  const jpSpeechText = isUser ? '' : extractJapaneseSpeechText(msg.content);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      {isUser ? (
                        <div className="max-w-[90%] sm:max-w-[82%] rounded-xl border border-[#C83E2B]/20 bg-[#FAF9F6] px-4 py-3 dark:border-[#E05A47]/30 dark:bg-[#141413]">
                          {msg.contextTerm && (
                            <p className="mb-1 text-[11px] font-medium text-[#1E4068] dark:text-[#86B3E6]">
                              Ngữ cảnh từ điển: {msg.contextTerm}
                            </p>
                          )}
                          <p className="font-jp text-[15px] leading-[1.7] text-stone-900 whitespace-pre-wrap break-words dark:text-stone-100">
                            {msg.content}
                          </p>
                        </div>
                      ) : (
                        <article className="w-full border-b border-stone-100 pb-6 last:border-b-0 dark:border-stone-800/80">
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                              Gia sư AI
                            </span>
                            {msg.durationMs ? (
                              <span className="font-mono text-[11px] tabular-nums text-stone-400">
                                {(msg.durationMs / 1000).toFixed(1)}s
                              </span>
                            ) : null}
                          </div>

                          {msg.thoughtText && (
                            <div className="mb-3.5">
                              <ThinkingTraceDisclosure
                                thoughtText={msg.thoughtText}
                                durationMs={msg.durationMs}
                              />
                            </div>
                          )}

                          <FormattedQaContent content={msg.content} />

                          {/* Quiet action row below AI answer */}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 pt-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleCopyMessage(msg.id, msg.content)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-stone-600 transition-colors hover:bg-white hover:text-stone-950 dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300"
                              >
                                {copiedId === msg.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{copiedId === msg.id ? 'Đã chép' : 'Sao chép'}</span>
                              </button>

                              {jpSpeechText && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const ok = speakJapanese(jpSpeechText, 0.9);
                                    if (!ok) {
                                      onNotify('Trình duyệt hiện tại không hỗ trợ phát âm tiếng Nhật.');
                                    }
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-medium text-stone-600 transition-colors hover:border-[#C83E2B]/40 hover:bg-white hover:text-[#C83E2B] dark:border-stone-700 dark:bg-[#141413] dark:text-stone-300"
                                >
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Nghe tiếng Nhật</span>
                                </button>
                              )}
                            </div>

                            {extractedTerms.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                                <span className="inline-flex items-center gap-1">
                                  <Search className="h-3 w-3" aria-hidden="true" />
                                  <span>Tra nhanh:</span>
                                </span>
                                {extractedTerms.map((term) => (
                                  <button
                                    key={term}
                                    type="button"
                                    onClick={() => onLookupTerm(term)}
                                    className="font-jp font-medium text-[#1E4068] underline decoration-[#1E4068]/30 underline-offset-2 transition-colors hover:text-[#C83E2B] hover:decoration-[#C83E2B] dark:text-[#86B3E6] dark:decoration-[#86B3E6]/30 dark:hover:text-[#F4897B]"
                                  >
                                    {term}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </article>
                      )}
                    </div>
                  );
                })}

                {/* Live Streaming Assistant Response */}
                {isStreaming && (
                  <div className="w-full space-y-3.5 pb-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin text-[#C83E2B] dark:text-[#E05A47]"
                        aria-hidden="true"
                      />
                      <span>
                        {streamRetrying
                          ? streamRetrying
                          : streamAnswer.trim()
                            ? 'Gia sư AI đang trả lời…'
                            : streamThought.trim()
                              ? 'Gia sư AI đang suy luận…'
                              : 'Đang kết nối gia sư AI…'}
                      </span>
                    </div>

                    {liveThoughtBlocks.length > 0 && (
                      <div className="rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-stone-500 space-y-1.5 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-400">
                        <p className="font-semibold text-stone-600 dark:text-stone-300">
                          Chuỗi suy luận trực tiếp
                        </p>
                        {liveThoughtBlocks.slice(-3).map((b, idx) => (
                          <p key={idx} className="leading-relaxed">
                            {b.heading ? `${b.heading}: ` : ''}
                            {b.body}
                          </p>
                        ))}
                      </div>
                    )}

                    {streamAnswer.trim() && <FormattedQaContent content={streamAnswer} />}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#C83E2B]/30 bg-[#C83E2B]/[0.06] px-4 py-3 text-sm text-[#A93120] dark:border-[#E05A47]/40 dark:bg-[#E05A47]/15 dark:text-[#F4897B]"
                  >
                    {error}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Floating Scroll-to-Bottom Button (appears only when user scrolled up to read) */}
          {showScrollToBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 inline-flex h-8 items-center gap-1.5 rounded-full border border-stone-200 bg-white/95 px-3.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur transition-colors hover:border-[#C83E2B]/40 hover:text-[#C83E2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:border-stone-700 dark:bg-[#1A1918]/95 dark:text-stone-200 dark:hover:border-[#E05A47]/50 dark:hover:text-[#F4897B] whitespace-nowrap"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cuộn xuống mới nhất</span>
            </button>
          )}
        </div>

        {/* Pinned Auto-Resizing Composer Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmitQuestion();
          }}
          className="shrink-0 border-t border-stone-100 bg-[#FAF9F6]/70 px-4 py-3 sm:px-6 sm:py-3.5 space-y-2 dark:border-stone-800 dark:bg-[#141413]/80"
        >
          <div className="mx-auto w-full max-w-[72ch] space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <label htmlFor="qa-question-input" className="sr-only">
                  Nhập câu hỏi cho gia sư AI
                </label>
                <textarea
                  ref={textareaRef}
                  id="qa-question-input"
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmitQuestion();
                    }
                  }}
                  placeholder={
                    isJaLocale
                      ? '日本語やベトナム語について質問を入力…'
                      : 'Đặt câu hỏi tiếng Nhật hoặc tiếng Việt…'
                  }
                  disabled={isStreaming}
                  className="w-full min-h-[42px] max-h-[140px] resize-none overflow-y-auto thin-scrollbar rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 font-jp text-[15px] leading-snug text-stone-900 placeholder:font-sans placeholder:text-sm placeholder:text-stone-400 focus:border-[#C83E2B] focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/15 disabled:opacity-60 dark:border-stone-700/80 dark:bg-[#1A1918] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-[#E05A47]"
                />
              </div>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#C83E2B]/35 bg-[#C83E2B]/10 px-3.5 sm:px-4 text-xs font-semibold text-[#C83E2B] transition-colors hover:bg-[#C83E2B]/15 dark:border-[#E05A47]/40 dark:bg-[#E05A47]/15 dark:text-[#F4897B] whitespace-nowrap shrink-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Dừng</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!trimmedInput}
                  className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#C83E2B] px-3.5 sm:px-4 text-xs font-semibold text-white transition-colors hover:bg-[#A93120] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] focus-visible:ring-offset-2 dark:bg-[#E05A47] dark:hover:bg-[#CE4A38] whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Gửi câu hỏi</span>
                  <span className="sm:hidden">Gửi</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <p className="truncate min-w-0">
                {trimmedInput ? (
                  <>
                    <span>Tự nhận diện: </span>
                    <span className="font-medium text-[#1E4068] dark:text-[#86B3E6]">
                      {liveIntel.summaryLabel}
                    </span>
                  </>
                ) : (
                  <span>Tự động thích ứng tiếng Việt ↔ tiếng Nhật theo nội dung bạn hỏi.</span>
                )}
              </p>

              <button
                type="button"
                disabled={isStreaming}
                aria-pressed={deepThinking}
                onClick={onToggleDeepThinking}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  deepThinking
                    ? 'border-[#C83E2B]/40 bg-[#C83E2B]/[0.07] text-[#A93120] dark:border-[#E05A47]/45 dark:bg-[#E05A47]/15 dark:text-[#F4897B]'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800 dark:bg-[#1A1918] dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{deepThinking ? 'Suy luận sâu: Bật' : 'Chế độ nhanh'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
