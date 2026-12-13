export interface InlineSegment {
  type: 'text' | 'bold' | 'code';
  text: string;
}

export type QaContentBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'list'; ordered: boolean; items: InlineSegment[][] }
  | { type: 'blockquote'; segments: InlineSegment[] }
  | { type: 'table'; headers: InlineSegment[][]; rows: InlineSegment[][][] }
  | { type: 'divider' };

/**
 * Safely tokenizes inline **bold** and `code` spans without raw HTML injection.
 */
export function parseInlineSegments(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(\*\*(.+?)\*\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: line.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      segments.push({ type: 'bold', text: match[2] });
    } else if (match[3] !== undefined) {
      segments.push({ type: 'code', text: match[3] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ type: 'text', text: line.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', text: line }];
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitMarkdownTableRow(trimmed);
  return cells.length >= 2 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function isMarkdownTableRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitMarkdownTableRow(trimmed);
  return cells.length >= 2 && cells.some((cell) => cell.length > 0);
}

/**
 * Parses streamed AI markdown-like text into clean editorial blocks
 * (headings, bullet/numbered lists, tables, blockquotes, dividers, and paragraphs)
 * for safe React rendering.
 */
export function parseQaMarkdownBlocks(rawText: string): QaContentBlock[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks: QaContentBlock[] = [];

  let paragraphLines: string[] = [];
  let listItems: InlineSegment[][] = [];
  let listOrdered = false;
  let quoteLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const joined = paragraphLines.join(' ').trim();
    if (joined) {
      blocks.push({ type: 'paragraph', segments: parseInlineSegments(joined) });
    }
    paragraphLines = [];
  };

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push({ type: 'list', ordered: listOrdered, items: listItems });
    listItems = [];
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    const joined = quoteLines.join(' ').trim();
    if (joined) {
      blocks.push({ type: 'blockquote', segments: parseInlineSegments(joined) });
    }
    quoteLines = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) {
      flushParagraph();
      flushList();
      flushQuote();
      continue;
    }

    if (/^[-*_]{3,}$/.test(line)) {
      flushParagraph();
      flushList();
      flushQuote();
      blocks.push({ type: 'divider' });
      continue;
    }

    // Markdown table: header row + separator row + 0..N body rows
    if (
      isMarkdownTableRow(line) &&
      i + 1 < lines.length &&
      isMarkdownTableSeparator(lines[i + 1])
    ) {
      flushParagraph();
      flushList();
      flushQuote();

      const headers = splitMarkdownTableRow(line).map((cell) => parseInlineSegments(cell));
      const rows: InlineSegment[][][] = [];
      i += 1; // skip separator

      while (i + 1 < lines.length && isMarkdownTableRow(lines[i + 1])) {
        i += 1;
        const rawCells = splitMarkdownTableRow(lines[i]);
        const paddedCells = headers.map((_, idx) => parseInlineSegments(rawCells[idx] ?? ''));
        rows.push(paddedCells);
      }

      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      flushQuote();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].replace(/\*\*/g, '').trim(),
      });
      continue;
    }

    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      if (quoteMatch[1].trim()) {
        quoteLines.push(quoteMatch[1].trim());
      }
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      flushQuote();
      if (listItems.length > 0 && listOrdered) {
        flushList();
      }
      listOrdered = false;
      listItems.push(parseInlineSegments(bulletMatch[1].trim()));
      continue;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      flushQuote();
      if (listItems.length > 0 && !listOrdered) {
        flushList();
      }
      listOrdered = true;
      listItems.push(parseInlineSegments(orderedMatch[1].trim()));
      continue;
    }

    flushList();
    flushQuote();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();
  flushQuote();

  return blocks;
}

const JAPANESE_CHUNK_REGEX =
  /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf][\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fafー・々〆ヵヶ]{0,18}/g;

/**
 * Extracts unique, meaningful Japanese words/phrases from an AI answer so users can
 * click any term to look it up in the Dictionary or listen to Japanese pronunciation.
 */
export function extractJapaneseTermsFromText(text: string, limit = 6): string[] {
  if (!text) return [];
  const matches = text.match(JAPANESE_CHUNK_REGEX) ?? [];
  const seen = new Set<string>();
  const results: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.replace(/^[・ー]+|[・ー]+$/g, '').trim();
    if (!cleaned || cleaned.length < 2) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    results.push(cleaned);
    if (results.length >= limit) break;
  }

  return results;
}

/**
 * Extracts clean Japanese sentences/lines from an AI answer for TTS audio playback.
 */
export function extractJapaneseSpeechText(text: string): string {
  const chunks = extractJapaneseTermsFromText(text, 12);
  return chunks.join('。');
}

export function buildQaThreadTitle(firstMessage: string): string {
  const singleLine = firstMessage.replace(/\s+/g, ' ').trim();
  if (!singleLine) return 'Cuộc hỏi đáp mới';
  if (singleLine.length <= 48) return singleLine;
  return `${singleLine.slice(0, 47).trimEnd()}…`;
}
