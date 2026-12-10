import type { RelatedVocabItem } from '../types/dictionary';

interface RelatedVocabTableProps {
  items: RelatedVocabItem[];
  onLookupWord: (word: string) => void;
}

export function RelatedVocabTable({ items, onLookupWord }: RelatedVocabTableProps) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Chưa có từ vựng liên quan cho mục này.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <th scope="col" className="py-2 pr-2 font-mono font-medium w-8">#</th>
            <th scope="col" className="py-2 pr-3 font-medium">Từ vựng</th>
            <th scope="col" className="py-2 pr-3 font-medium">Cách đọc</th>
            <th scope="col" className="py-2 font-medium">Ý nghĩa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {items.map((vocab, idx) => (
            <tr
              key={`${vocab.tu_vung}-${idx}`}
              className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <td className="py-2.5 pr-2 font-mono text-xs tabular-nums text-slate-400">
                {idx + 1}
              </td>
              <td className="py-2.5 pr-3">
                <button
                  type="button"
                  onClick={() => onLookupWord(vocab.tu_vung)}
                  className="font-jp font-semibold text-indigo-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-sm dark:text-indigo-400 text-left"
                >
                  {vocab.tu_vung}
                </button>
              </td>
              <td className="py-2.5 pr-3 font-jp text-xs text-slate-600 dark:text-slate-300">
                {vocab.cach_doc}
              </td>
              <td className="py-2.5 text-xs text-slate-700 dark:text-slate-300">
                {vocab.y_nghia}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
