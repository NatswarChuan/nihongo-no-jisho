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

/**
 * Computes real-time linguistic agent stages strictly from actual streaming progress.
 */
export function computeThinkingStages(
  phase: ThinkingPhase,
  thoughtText: string,
  answerBuffer: string,
  preview: PartialStudyPreview
): ThinkingStageItem[] {
  const hasThought = thoughtText.trim().length > 0;
  const hasAnswer = answerBuffer.trim().length > 0;
  const hasWritingChunks = preview.detectedSections.includes('Cụm từ luyện viết Kanji');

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
        ? `Đang suy luận sâu (${thoughtBlockCount} luận điểm)`
        : 'Đang phân tích ngữ nghĩa, từ loại và ngữ pháp'
      : reasonStatus === 'done'
        ? hasThought
          ? `Hoàn tất chuỗi suy luận (${thoughtBlockCount} luận điểm)`
          : 'Đã phân tích ngữ nghĩa và cấu trúc'
        : 'Chờ luồng suy luận bắt đầu';

  const structureDetail =
    preview.detectedSections.length > 0
      ? `Đã tạo: ${preview.detectedSections.join(', ')}`
      : structureStatus === 'active'
        ? 'Đang dựng bảng chia thể, từ vựng và ví dụ'
        : structureStatus === 'done'
          ? 'Đã hoàn tất dữ liệu học tập có cấu trúc'
          : 'Định dạng bảng chia thể, tách từ và ngữ pháp';

  const writingDetail =
    writingStatus === 'done'
      ? 'Sẵn sàng hiển thị tài liệu & nét viết Kanji'
      : hasWritingChunks || writingStatus === 'active'
        ? 'Đang lọc các cụm từ Kanji trọng tâm để luyện viết'
        : 'Chọn lọc cụm từ Kanji phù hợp để viết theo nét';

  return [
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
      label: 'Tổng hợp tài liệu học',
      detail: structureDetail,
      status: structureStatus,
    },
    {
      id: 'writing',
      label: 'Chọn cụm luyện viết Kanji',
      detail: writingDetail,
      status: writingStatus,
    },
  ];
}

export function formatDurationSeconds(ms: number): string {
  const safeMs = Math.max(0, ms);
  const tenths = Math.round(safeMs / 100) / 10;
  return `${tenths.toFixed(1)}s`;
}
