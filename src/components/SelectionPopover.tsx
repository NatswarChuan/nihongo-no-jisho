import { useEffect, useState } from 'react';
import { BookOpen, PenTool, Search, Volume2 } from 'lucide-react';
import { extractKanjiChars, isJapaneseText } from '../utils/japanese';

interface SelectionPopoverProps {
  enabled: boolean;
  onLookup: (text: string) => void;
  onShowStroke: (text: string) => void;
  onSpeak: (text: string) => void;
  onOpenKanji: (kanjiChars: string[]) => void;
}

interface PopoverState {
  text: string;
  kanjiChars: string[];
  top: number;
  left: number;
}

export function SelectionPopover({
  enabled,
  onLookup,
  onShowStroke,
  onSpeak,
  onOpenKanji,
}: SelectionPopoverProps) {
  const [popover, setPopover] = useState<PopoverState | null>(null);

  useEffect(() => {
    if (!enabled) {
      setPopover(null);
      return;
    }

    const updateSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setPopover(null);
        return;
      }

      const activeEl = document.activeElement;
      if (
        activeEl &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName) ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        setPopover(null);
        return;
      }

      const text = sel.toString().trim();
      if (!text || text.length > 60 || !isJapaneseText(text)) {
        setPopover(null);
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPopover(null);
        return;
      }

      const clampedLeft = Math.min(
        window.innerWidth - 160,
        Math.max(160, rect.left + rect.width / 2)
      );
      const top = Math.max(64, rect.top - 10);

      setPopover({
        text,
        kanjiChars: extractKanjiChars(text),
        top,
        left: clampedLeft,
      });
    };

    const handleMouseUp = () => {
      window.setTimeout(updateSelection, 10);
    };

    const handleDismiss = () => {
      setPopover(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);

  if (!popover) return null;

  const runAction = (fn: () => void) => {
    window.getSelection()?.removeAllRanges();
    setPopover(null);
    fn();
  };

  return (
    <div
      role="toolbar"
      aria-label="Thao tác nhanh cho đoạn tiếng Nhật đang chọn"
      style={{ top: popover.top, left: popover.left }}
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-40 -translate-x-1/2 -translate-y-full flex items-center gap-0.5 rounded-lg border border-stone-700 bg-stone-900 p-1 text-xs font-medium text-stone-100 shadow-lg dark:border-stone-700 dark:bg-stone-800"
    >
      <button
        type="button"
        onClick={() => runAction(() => onLookup(popover.text))}
        className="inline-flex h-7 items-center gap-1 rounded-md px-2 transition-colors hover:bg-stone-800 dark:hover:bg-stone-700 whitespace-nowrap"
      >
        <Search className="h-3 w-3 text-[#E05A47]" aria-hidden="true" />
        <span>Tra từ</span>
      </button>

      <button
        type="button"
        onClick={() => runAction(() => onShowStroke(popover.text))}
        className="inline-flex h-7 items-center gap-1 rounded-md px-2 transition-colors hover:bg-stone-800 dark:hover:bg-stone-700 whitespace-nowrap"
      >
        <PenTool className="h-3 w-3 text-stone-300" aria-hidden="true" />
        <span>Xem nét</span>
      </button>

      <button
        type="button"
        onClick={() => runAction(() => onSpeak(popover.text))}
        className="inline-flex h-7 items-center gap-1 rounded-md px-2 transition-colors hover:bg-stone-800 dark:hover:bg-stone-700 whitespace-nowrap"
      >
        <Volume2 className="h-3 w-3 text-stone-300" aria-hidden="true" />
        <span>Nghe</span>
      </button>

      {popover.kanjiChars.length > 0 && (
        <button
          type="button"
          onClick={() => runAction(() => onOpenKanji(popover.kanjiChars))}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 transition-colors hover:bg-stone-800 dark:hover:bg-stone-700 whitespace-nowrap"
        >
          <BookOpen className="h-3 w-3 text-stone-300" aria-hidden="true" />
          <span>Kanji</span>
        </button>
      )}
    </div>
  );
}
