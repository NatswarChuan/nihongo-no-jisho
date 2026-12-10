import type { GenerateContentResponse } from '@google/genai';
import type { StudyInputType } from '../types/dictionary';

export type ThinkingPhase =
  | 'connecting'
  | 'thinking'
  | 'structuring'
  | 'finalizing'
  | 'done';

export interface StreamChunkParts {
  thoughtDelta: string;
  answerDelta: string;
}

export interface ThoughtBlock {
  heading?: string;
  body: string;
}

export interface PartialStudyPreview {
  loai_dau_vao?: StudyInputType;
  tu_tieng_nhat?: string;
  cach_doc?: string;
  nghia_tieng_viet?: string;
  tu_loai?: string;
  cap_do_jlpt?: string;
  detectedSections: string[];
}

export interface ThinkingStageItem {
  id: 'identify' | 'reason' | 'structure' | 'writing';
  label: string;
  detail: string;
  status: 'pending' | 'active' | 'done';
}

export interface ThinkingProgressSnapshot {
  query: string;
  phase: ThinkingPhase;
  thoughtText: string;
  answerBuffer: string;
  startedAt: number;
  filters?: Partial<Record<'chia_the' | 'tach_tu_vung' | 'ngu_phap' | 'giai_thich_n5' | 'vi_du' | 'luyen_viet', boolean>>;
  retryingNote?: string;
}

/**
 * Separates official @google/genai thinking parts (`part.thought === true`)
 * from answer text parts inside a streaming GenerateContentResponse chunk.
 */
export function extractPartsFromStreamChunk(
  chunk: Pick<GenerateContentResponse, 'candidates' | 'text'>
): StreamChunkParts {
  const parts = chunk.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts) && parts.length > 0) {
    let thoughtDelta = '';
    let answerDelta = '';
    for (const part of parts) {
      if (typeof part.text !== 'string' || part.text.length === 0) continue;
      if (part.thought === true) {
        thoughtDelta += part.text;
      } else {
        answerDelta += part.text;
      }
    }
    return { thoughtDelta, answerDelta };
  }

  const fallbackText = typeof chunk.text === 'string' ? chunk.text : '';
  return {
    thoughtDelta: '',
    answerDelta: fallbackText,
  };
}

/**
 * Converts raw streamed thought text into clean, readable blocks
 * without raw markdown asterisks or unsafe HTML injection.
 */
export function parseThoughtBlocks(thoughtText: string): ThoughtBlock[] {
  const cleaned = thoughtText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const rawParagraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: ThoughtBlock[] = [];

  for (const paragraph of rawParagraphs) {
    const lines = paragraph
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // Match standalone bold heading line: **Heading** or ### Heading
    const firstLine = lines[0];
    const boldHeadingOnly = firstLine.match(/^\*\*(.+?)\*\*:?$/);
    const mdHeading = firstLine.match(/^#{1,4}\s+(.+)$/);
    const inlineBoldLead = firstLine.match(/^\*\*(.+?)\*\*\s*[:：\-–]\s*(.+)$/);

    if ((boldHeadingOnly || mdHeading) && lines.length > 1) {
      const heading = (boldHeadingOnly?.[1] ?? mdHeading?.[1] ?? '').trim();
      const body = stripInlineMarkdown(lines.slice(1).join('\n'));
      if (body) {
        blocks.push({ heading, body });
      }
      continue;
    }

    if (inlineBoldLead) {
      const heading = inlineBoldLead[1].trim();
      const restFirst = stripInlineMarkdown(inlineBoldLead[2]);
      const restLines = lines.slice(1).map(stripInlineMarkdown);
      blocks.push({
        heading,
        body: [restFirst, ...restLines].filter(Boolean).join('\n'),
      });
      continue;
    }

    blocks.push({
      body: lines.map(stripInlineMarkdown).join('\n'),
    });
  }

  return blocks;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/^[-*•]\s+/, '• ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

/**
 * Safely reads completed JSON string values from an incomplete streamed JSON buffer
 * so the UI can show real extracted insights as they arrive.
 */
function readCompletedJsonStringField(buffer: string, key: string): string | undefined {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`"${escapedKey}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`);
  const match = buffer.match(pattern);
  if (!match) return undefined;
  try {
    const decoded = JSON.parse(`"${match[1]}"`) as string;
    const trimmed = decoded.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  } catch {
    return match[1].trim() || undefined;
  }
}

export function extractPartialStudyPreview(answerBuffer: string): PartialStudyPreview {
  if (!answerBuffer.trim()) {
    return { detectedSections: [] };
  }

  const rawType = readCompletedJsonStringField(answerBuffer, 'loai_dau_vao');
  const loai_dau_vao: StudyInputType | undefined =
    rawType === 'word' || rawType === 'sentence' || rawType === 'vn_to_jp'
      ? rawType
      : undefined;

  const detectedSections: string[] = [];
  if (/"chia_the"\s*:\s*\[\s*\{/.test(answerBuffer)) {
    detectedSections.push('Bảng chia thể');
  }
  if (/"tach_tu_vung"\s*:\s*\[\s*\{/.test(answerBuffer)) {
    detectedSections.push('Tách từ vựng');
  }
  if (/"ngu_phap"\s*:\s*\[\s*\{/.test(answerBuffer)) {
    detectedSections.push('Phân tích ngữ pháp');
  }
  if (/"cum_tu_luyen_viet"\s*:\s*\[\s*\{/.test(answerBuffer)) {
    detectedSections.push('Cụm từ luyện viết Kanji');
  }
  if (/"vi_du"\s*:\s*\[\s*\{/.test(answerBuffer)) {
    detectedSections.push('Ví dụ thực tế');
  }

  return {
    loai_dau_vao,
    tu_tieng_nhat: readCompletedJsonStringField(answerBuffer, 'tu_tieng_nhat'),
    cach_doc: readCompletedJsonStringField(answerBuffer, 'cach_doc'),
    nghia_tieng_viet: readCompletedJsonStringField(answerBuffer, 'nghia_tieng_viet'),
    tu_loai: readCompletedJsonStringField(answerBuffer, 'tu_loai'),
    cap_do_jlpt: readCompletedJsonStringField(answerBuffer, 'cap_do_jlpt'),
    detectedSections,
  };
}

const FILTER_STAGE_LABELS: Record<string, string> = {
  chia_the: 'Chia thể',
  tach_tu_vung: 'Tách từ',
  ngu_phap: 'Ngữ pháp',
  giai_thich_n5: 'Giải thích',
  vi_du: 'Ví dụ',
  luyen_viet: 'Nét viết Kanji',
};

/**
 * Computes real-time linguistic agent stages strictly from actual streaming progress
 * and the user's selected analysis filters.
 */
export function computeThinkingStages(
  phase: ThinkingPhase,
  thoughtText: string,
  answerBuffer: string,
  preview: PartialStudyPreview,
  filters?: Partial<Record<'chia_the' | 'tach_tu_vung' | 'ngu_phap' | 'giai_thich_n5' | 'vi_du' | 'luyen_viet', boolean>>
): ThinkingStageItem[] {
  const hasThought = thoughtText.trim().length > 0;
  const hasAnswer = answerBuffer.trim().length > 0;
  const hasWritingChunks = preview.detectedSections.includes('Cụm từ luyện viết Kanji');
  const includeWritingStep = filters ? Boolean(filters.luyen_viet) : true;

  const requestedLabels = filters
    ? Object.entries(filters)
        .filter(([, enabled]) => Boolean(enabled))
        .map(([key]) => FILTER_STAGE_LABELS[key] ?? key)
    : [];

  const inputTypeLabel =
    preview.loai_dau_vao === 'sentence'
      ? 'Đã nhận diện: Câu tiếng Nhật'
      : preview.loai_dau_vao === 'vn_to_jp'
        ? 'Đã nhận diện: Tiếng Việt → Tiếng Nhật'
        : preview.loai_dau_vao === 'word'
          ? 'Đã nhận diện: Từ vựng tiếng Nhật'
          : hasThought || hasAnswer
            ? 'Đã tiếp nhận và phân loại đầu vào'
            : 'Đang kết nối và nhận diện ngôn ngữ';

  const identifyStatus: ThinkingStageItem['status'] =
    phase === 'connecting' && !hasThought && !hasAnswer ? 'active' : 'done';

  let reasonStatus: ThinkingStageItem['status'] = 'pending';
  if (phase === 'thinking') {
    reasonStatus = 'active';
  } else if (phase === 'structuring' || phase === 'finalizing' || phase === 'done') {
    reasonStatus = 'done';
  }

  let structureStatus: ThinkingStageItem['status'] = 'pending';
  if (phase === 'structuring') {
    structureStatus = 'active';
  } else if (phase === 'finalizing' || phase === 'done') {
    structureStatus = 'done';
  }

  let writingStatus: ThinkingStageItem['status'] = 'pending';
  if (phase === 'finalizing' || (phase === 'structuring' && hasWritingChunks)) {
    writingStatus = 'active';
  } else if (phase === 'done') {
    writingStatus = 'done';
  }

  const thoughtBlockCount = parseThoughtBlocks(thoughtText).length;

  const reasonDetail =
    reasonStatus === 'active'
      ? thoughtBlockCount > 0
        ? `Đang suy luận nhanh (${thoughtBlockCount} luận điểm)`
        : 'Đang xác định nghĩa, từ loại và cấu trúc'
      : reasonStatus === 'done'
        ? hasThought
          ? `Hoàn tất chuỗi suy luận (${thoughtBlockCount} luận điểm)`
          : 'Đã phân tích nghĩa và cấu trúc'
        : 'Chờ luồng suy luận bắt đầu';

  const requestedSummary =
    requestedLabels.length > 0
      ? `Theo bộ lọc: ${requestedLabels.join(', ')}`
      : 'Chế độ nhanh: chỉ nghĩa, cách đọc & từ loại';

  const structureDetail =
    preview.detectedSections.length > 0
      ? `Đã tạo: ${preview.detectedSections.join(', ')}`
      : structureStatus === 'active'
        ? requestedSummary
        : structureStatus === 'done'
          ? 'Đã hoàn tất dữ liệu theo bộ lọc'
          : requestedSummary;

  const stages: ThinkingStageItem[] = [
    {
      id: 'identify',
      label: 'Nhận diện đầu vào',
      detail: inputTypeLabel,
      status: identifyStatus,
    },
    {
      id: 'reason',
      label: 'Suy luận ngữ học (Thinking)',
      detail: reasonDetail,
      status: reasonStatus,
    },
    {
      id: 'structure',
      label: requestedLabels.length === 0 ? 'Trả nghĩa & từ loại' : 'Tổng hợp theo bộ lọc',
      detail: structureDetail,
      status: structureStatus,
    },
  ];

  if (includeWritingStep) {
    const writingDetail =
      writingStatus === 'done'
        ? 'Sẵn sàng hiển thị tài liệu & nét viết Kanji'
        : hasWritingChunks || writingStatus === 'active'
          ? 'Đang lọc các cụm từ Kanji trọng tâm để luyện viết'
          : 'Chọn lọc cụm từ Kanji phù hợp để viết theo nét';

    stages.push({
      id: 'writing',
      label: 'Chọn cụm luyện viết Kanji',
      detail: writingDetail,
      status: writingStatus,
    });
  }

  return stages;
}

export function formatDurationSeconds(ms: number): string {
  const safeMs = Math.max(0, ms);
  const tenths = Math.round(safeMs / 100) / 10;
  return `${tenths.toFixed(1)}s`;
}

export interface RepetitionLoopDetection {
  detected: boolean;
  pattern?: string;
  repeats?: number;
}

/**
 * Detects degenerate LLM token repetition loops (such as Gemma 4 MoE emitting
 * "_api_api_api_api..." or repeated punctuation/phrases) in a streaming buffer
 * so the client can abort and recover in < 1s instead of hanging for minutes.
 */
export function detectRepetitionLoop(text: string): RepetitionLoopDetection {
  if (!text || text.length < 40) {
    return { detected: false };
  }

  // Inspect only the tail window so per-chunk checks stay O(1) and fast
  const tail = text.length > 320 ? text.slice(-320) : text;

  // Catch extreme whitespace-only runaways (e.g., 100+ spaces/newlines in a row)
  if (/\s{100,}$/.test(tail)) {
    return { detected: true, pattern: '<whitespace>', repeats: 100 };
  }

  const maxPatternLen = Math.min(48, Math.floor(tail.length / 5));

  for (let len = 1; len <= maxPatternLen; len += 1) {
    const pattern = tail.slice(tail.length - len);
    // Ignore pure whitespace patterns here (handled above with a higher threshold)
    if (pattern.trim().length === 0) continue;

    // Count consecutive occurrences of `pattern` working backwards from the end of `tail`
    let repeats = 1;
    let cursor = tail.length - len * 2;
    while (cursor >= 0 && tail.slice(cursor, cursor + len) === pattern) {
      repeats += 1;
      cursor -= len;
    }

    const coveredChars = repeats * len;
    const minRepeats = len <= 2 ? 14 : len <= 8 ? 7 : 5;
    const minCoveredChars = len <= 2 ? 16 : 28;

    if (repeats >= minRepeats && coveredChars >= minCoveredChars) {
      return {
        detected: true,
        pattern,
        repeats,
      };
    }
  }

  return { detected: false };
}
