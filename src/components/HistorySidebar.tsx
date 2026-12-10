import { useMemo, useState } from 'react';
import { Clock, Search, Trash2 } from 'lucide-react';
import type { HistoryItem } from '../types/dictionary';

interface HistorySidebarProps {
  items: HistoryItem[];
  activeTerm: string | null;
  onSelect: (item: HistoryItem) => void;
  onDelete: (term: string) => void;
}

export function HistorySidebar({ items, activeTerm, onSelect, onDelete }: HistorySidebarProps) {
  const [filterText, setFilterText] = useState('');

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    const reversed = [...items].reverse();
    if (!query) return reversed;
    return reversed.filter(
      (item) =>
        item.tu.toLowerCase().includes(query) ||
        item.data.cach_doc.toLowerCase().includes(query) ||
        item.data.nghia_tieng_viet.toLowerCase().includes(query)
    );
  }, [items, filterText]);

  return (
    <aside
      aria-label="Lịch sử tra cứu"
      className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:h-[calc(100vh-5.5rem)]"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Lịch sử tra cứu</h2>
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {items.length} từ
        </span>
      </div>

      {/* Filter input */}
      <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
        <label htmlFor="history-filter" className="sr-only">
          Lọc lịch sử từ vựng
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="history-filter"
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Lọc từ đã lưu..."
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
          />
        </div>
      </div>

      {/* Mobile select shortcut + Desktop scrollable list */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70 max-h-60 lg:max-h-none">
        {filteredItems.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {items.length === 0
              ? 'Chưa có từ nào trong lịch sử. Hãy nhập từ tiếng Nhật để bắt đầu tra cứu.'
              : 'Không tìm thấy từ phù hợp trong lịch sử.'}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isActive = activeTerm === item.tu;
            return (
              <div
                key={item.tu}
                className={`group flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                  isActive
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-jp text-sm font-semibold truncate ${
                        isActive
                          ? 'text-indigo-800 dark:text-indigo-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.tu}
                    </span>
                    {(item.data.nhom_tu || item.data.cap_do_jlpt) && (
                      <span className="shrink-0 font-jp text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {item.data.nhom_tu || item.data.cap_do_jlpt}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                    {item.data.nghia_tieng_viet}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(item.tu)}
                  aria-label={`Xóa '${item.tu}' khỏi lịch sử`}
                  title={`Xóa '${item.tu}'`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 opacity-75 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 group-hover:opacity-100 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
