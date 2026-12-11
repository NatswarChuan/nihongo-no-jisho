import type { RelatedVocabItem } from '../types/dictionary';

interface RelatedVocabTableProps {
  items: RelatedVocabItem[];
  onLookupWord: (word: string) => void;
}

export function RelatedVocabTable({ items, onLookupWord }: RelatedVocabTableProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-stone-200/90 text-xs font-semibold text-stone-500 dark:border-stone-800 dark:text-stone-400">
            <th scope="col" className="py-2 pr-2 font-mono font-medium w-8">#</th>
            <th scope="col" className="py-2 pr-3 font-medium">Từ vựng</th>
            <th scope="col" className="py-2 pr-3 font-medium">Cách đọc</th>
            <th scope="col" className="py-2 font-medium">Ý nghĩa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
          {items.map((vocab, idx) => (
            <tr
              key={`${vocab.tu_vung}-${idx}`}
              className="transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/40"
            >
              <td className="py-2.5 pr-2 font-mono text-xs tabular-nums text-stone-400">
                {idx + 1}
              </td>
              <td className="py-2.5 pr-3">
                <button
                  type="button"
                  onClick={() => onLookupWord(vocab.tu_vung)}
                  className="font-jp font-semibold text-[#1E4068] hover:text-[#C83E2B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] rounded-sm dark:text-[#86B3E6] dark:hover:text-[#F4897B] text-left"
                >
                  {vocab.tu_vung}
                </button>
              </td>
              <td className="py-2.5 pr-3 font-jp text-xs text-stone-600 dark:text-stone-300">
                {vocab.cach_doc}
              </td>
              <td className="py-2.5 text-xs text-stone-700 dark:text-stone-300">
                {vocab.y_nghia}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
