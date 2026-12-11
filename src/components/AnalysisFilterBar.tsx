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
  {
    key: 'muc_do_lich_su',
    label: 'Kính ngữ',
    description: 'So sánh 3 mức độ: Thân mật, Lịch sự và Kính ngữ công sở',
  },
  {
    key: 'sac_thai',
    label: 'Sắc thái',
    description: 'Từ đồng nghĩa, trái nghĩa và lỗi dùng sai thường gặp',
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
    <div className="space-y-2 border-t border-stone-100 pt-2.5 dark:border-stone-800/80">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-stone-500 dark:text-stone-400">
          <span className="font-medium text-stone-700 dark:text-stone-300">
            Nội dung trả về
          </span>
          <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
            ·
          </span>
          <span>
            {selectedCount === 0
              ? 'Chỉ nghĩa & từ loại (nhanh nhất)'
              : `Nghĩa & từ loại + ${selectedCount} mục`}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={disabled || isFastPreset}
            onClick={() => onSelectPreset('fast')}
            className="text-xs font-medium text-stone-500 transition-colors hover:text-[#C83E2B] disabled:opacity-35 dark:text-stone-400 dark:hover:text-[#E05A47] whitespace-nowrap shrink-0"
          >
            Chỉ nghĩa
          </button>
          <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
            ·
          </span>
          <button
            type="button"
            disabled={disabled || isAllPreset}
            onClick={() => onSelectPreset('all')}
            className="text-xs font-medium text-stone-500 transition-colors hover:text-[#C83E2B] disabled:opacity-35 dark:text-stone-400 dark:hover:text-[#E05A47] whitespace-nowrap shrink-0"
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
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E2B] disabled:opacity-50 whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#1E4068]/35 bg-[#1E4068]/[0.07] text-[#1E4068] dark:border-[#86B3E6]/40 dark:bg-[#86B3E6]/12 dark:text-[#A9CBF2]'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 dark:border-stone-800 dark:bg-[#141413] dark:text-stone-300 dark:hover:bg-stone-800'
              }`}
            >
              {active && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
