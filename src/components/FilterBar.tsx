import { useState, type ReactNode } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';

export interface ActiveFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  activeFilters: ActiveFilterChip[];
  onClearAll: () => void;
  summaryText?: ReactNode;
  quickFilters?: ReactNode;
  advancedFilters?: ReactNode;
  defaultExpanded?: boolean;
}

export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  activeFilters,
  onClearAll,
  summaryText,
  quickFilters,
  advancedFilters,
  defaultExpanded = false,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const filterCount = activeFilters.length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border-2 border-slate-900 rounded-lg shadow-[2px_2px_0_#0f172a] focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {quickFilters}

          {advancedFilters && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] transition-all cursor-pointer ${
                expanded || filterCount > 0
                  ? 'bg-[#ecad0a] text-slate-900'
                  : 'bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {filterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                  {filterCount}
                </span>
              )}
            </button>
          )}
        </div>

        {summaryText && (
          <div className="text-xs font-semibold text-slate-700 bg-white border-2 border-slate-900 px-3 py-1.5 rounded-full tabular-nums">
            {summaryText}
          </div>
        )}
      </div>

      {expanded && advancedFilters && (
        <div className="quirky-card-sm p-4">{advancedFilters}</div>
      )}

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Active:
          </span>
          {activeFilters.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ecad0a]/25 text-slate-900 border-2 border-slate-900"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label} filter`}
                onClick={chip.onRemove}
                className="p-0.5 rounded-full hover:bg-slate-900/10 text-slate-900 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-semibold text-[#209dd7] hover:underline ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
