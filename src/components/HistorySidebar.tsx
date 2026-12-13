import { useMemo, useState } from 'react';
import { Clock, PanelLeftClose, PanelLeftOpen, Search, Star, Trash2 } from 'lucide-react';
import type { HistoryItem } from '../types/dictionary';

interface HistorySidebarProps {
  items: HistoryItem[];
  activeTerm: string | null;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onSelect: (item: HistoryItem) => void;
  onDelete: (term: string) => void;
  onToggleFavorite: (term: string) => void;
}

export function HistorySidebar({
  items,
  activeTerm,
  isCollapsed = false,
  onToggleCollapse,
  onSelect,
  onDelete,
  onToggleFavorite,
}: HistorySidebarProps) {
  const [filterText, setFilterText] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const favoriteCount = useMemo(
    () => items.filter((item) => item.isFavorite).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    const reversed = [...items].reverse();
    return reversed.filter((item) => {
      if (onlyFavorites && !item.isFavorite) return false;
      if (!query) return true;
      return (
        item.tu.toLowerCase().includes(query) ||
        item.data.cach_doc.toLowerCase().includes(query) ||
        item.data.nghia_tieng_viet.toLowerCase().includes(query) ||
        (item.tag ?? '').toLowerCase().includes(query)
      );
    });
  }, [items, filterText, onlyFavorites]);

  if (isCollapsed) {
    return (
      <aside
        aria-label="Thanh lịch sử thu gọn"
        className="hidden lg:flex flex-col items-center gap-3 rounded-xl border border-stone-200/90 bg-white py-3 dark:border-stone-800 dark:bg-[#1A1918]"
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Mở rộng lịch sử tra cứu"
          title="Mở lịch sử tra cứu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
        >
          <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center gap-1 text-stone-400 dark:text-stone-500">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-mono text-[11px] tabular-nums">{items.length}</span>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Lịch sử tra cứu"
      className="flex flex-col rounded-xl border border-stone-200/90 bg-white dark:border-stone-800 dark:bg-[#1A1918] lg:h-[calc(100dvh-5.75rem)] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3 dark:border-stone-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-stone-900 truncate dark:text-stone-100">
            Sổ tay từ vựng
          </h2>
          <span className="font-mono text-xs tabular-nums text-stone-400 dark:text-stone-500">
            {items.length}
          </span>
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Thu gọn cột lịch sử"
            title="Thu gọn cột lịch sử"
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filter input + All / Favorites switcher */}
      <div className="border-b border-stone-100 px-3 py-2.5 space-y-2 dark:border-stone-800/80">
        <label htmlFor="history-filter" className="sr-only">
          Lọc lịch sử từ vựng
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            id="history-filter"
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Lọc từ, nghĩa hoặc nhãn..."
            className="h-8 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] pl-8 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#C83E2B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#C83E2B]/30 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:bg-[#1A1918]"
          />
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            aria-pressed={!onlyFavorites}
            className={`flex-1 rounded-md py-1 font-medium transition-colors ${
              !onlyFavorites
                ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900 dark:bg-[#141413] dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            Tất cả ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites(true)}
            aria-pressed={onlyFavorites}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md py-1 font-medium transition-colors ${
              onlyFavorites
                ? 'bg-[#C83E2B] text-white dark:bg-[#E05A47]'
                : 'bg-stone-100 text-stone-600 hover:text-stone-900 dark:bg-[#141413] dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Star className="h-3 w-3" aria-hidden="true" />
            <span>Yêu thích ({favoriteCount})</span>
          </button>
        </div>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain thin-scrollbar divide-y divide-stone-100 dark:divide-stone-800/70 max-h-60 lg:max-h-none">
        {filteredItems.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-stone-500 dark:text-stone-400">
            {onlyFavorites
              ? 'Chưa có từ yêu thích nào. Nhấn biểu tượng ngôi sao để ghim từ quan trọng.'
              : items.length === 0
                ? 'Chưa có từ nào trong sổ tay. Hãy nhập từ tiếng Nhật để bắt đầu tra cứu.'
                : 'Không tìm thấy từ phù hợp.'}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isActive = activeTerm === item.tu;
            return (
              <div
                key={item.tu}
                className={`group flex items-center justify-between gap-1.5 px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? 'bg-[#C83E2B]/[0.07] dark:bg-[#E05A47]/15'
                    : 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-jp text-sm font-semibold truncate ${
                        isActive
                          ? 'text-[#A93120] dark:text-[#F4897B]'
                          : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {item.tu}
                    </span>
                    {(item.tag || item.data.cap_do_jlpt) && (
                      <span className="shrink-0 font-mono text-[10px] font-medium text-stone-400 dark:text-stone-500">
                        {item.tag || item.data.cap_do_jlpt}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                    {item.data.nghia_tieng_viet}
                  </p>
                </button>

                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.tu)}
                    aria-label={
                      item.isFavorite
                        ? `Bỏ đánh dấu yêu thích '${item.tu}'`
                        : `Đánh dấu yêu thích '${item.tu}'`
                    }
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                      item.isFavorite
                        ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                        : 'text-stone-300 opacity-0 group-hover:opacity-100 hover:text-amber-500 focus-visible:opacity-100 dark:text-stone-600'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${item.isFavorite ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(item.tu)}
                    aria-label={`Xóa '${item.tu}' khỏi lịch sử`}
                    title={`Xóa '${item.tu}'`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 opacity-70 transition-colors hover:bg-[#C83E2B]/10 hover:text-[#C83E2B] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] group-hover:opacity-100 dark:hover:bg-[#E05A47]/20 dark:hover:text-[#F4897B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
