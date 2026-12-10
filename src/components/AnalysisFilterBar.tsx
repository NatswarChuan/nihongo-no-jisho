import { Check } from 'lucide-react';
import type { AnalysisFilterKey, AnalysisFilters } from '../types/dictionary';

export interface FilterOptionMeta {
  key: AnalysisFilterKey;
  label: string;
  description: string;
}

export const ANALYSIS_FILTER_OPTIONS: readonly FilterOptionMeta[] = [
  {
    key: 'chia_the',
    label: 'Chia thể',
    description: 'Bảng chia thể động từ / tính từ',
  },
  {
    key: 'tach_tu_vung',
    label: 'Tách từ',
    description: 'Tách câu thành từng từ vựng nhỏ',
  },
  {
    key: 'ngu_phap',
    label: 'Ngữ pháp',
    description: 'Giải thích cấu trúc ngữ pháp trong câu',
  },
  {
    key: 'giai_thich_n5',
    label: 'Giải thích',
    description: 'Giải thích ngắn gọn bằng tiếng Nhật kèm bản dịch',
  },
  {
    key: 'vi_du',
    label: 'Ví dụ',
    description: '1–2 câu ví dụ kèm Hiragana & nghĩa',
  },
  {
    key: 'luyen_viet',
    label: 'AI chọn nét viết',
    description: 'AI tự chọn cụm Kanji kèm cách đọc để luyện viết',
  },
] as const;

interface AnalysisFilterBarProps {
  filters: AnalysisFilters;
  disabled?: boolean;
  onToggleFilter: (key: AnalysisFilterKey) => void;
  onSelectPreset: (preset: 'fast' | 'all') => void;
}

export function AnalysisFilterBar({
  filters,
  disabled = false,
  onToggleFilter,
  onSelectPreset,
}: AnalysisFilterBarProps) {
  const selectedCount = ANALYSIS_FILTER_OPTIONS.filter((opt) => filters[opt.key]).length;
  const isFastPreset = selectedCount === 0;
  const isAllPreset = selectedCount === ANALYSIS_FILTER_OPTIONS.length;

  return (
    <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Nội dung trả về
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            {selectedCount === 0
              ? 'Chỉ nghĩa & từ loại (nhanh nhất)'
              : `Nghĩa & từ loại + ${selectedCount} mục đã chọn`}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={disabled || isFastPreset}
            onClick={() => onSelectPreset('fast')}
            className="text-xs font-medium text-slate-500 transition-colors hover:text-indigo-700 disabled:opacity-40 dark:text-slate-400 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
          >
            Chỉ nghĩa
          </button>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <button
            type="button"
            disabled={disabled || isAllPreset}
            onClick={() => onSelectPreset('all')}
            className="text-xs font-medium text-slate-500 transition-colors hover:text-indigo-700 disabled:opacity-40 dark:text-slate-400 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
          >
            Chọn tất cả
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Bộ lọc nội dung AI trả về"
        className="flex flex-wrap items-center gap-1.5"
      >
        {ANALYSIS_FILTER_OPTIONS.map((option) => {
          const active = filters[option.key];
          return (
            <button
              key={option.key}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              title={option.description}
              onClick={() => onToggleFilter(option.key)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:opacity-50 whitespace-nowrap shrink-0 ${
                active
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
