import React from 'react';
import { useMasterList } from '@/app/modules/masters/hooks';
import { SearchableSelect } from './SearchableSelect';
import { Loader2 } from 'lucide-react';
import type { MasterListQuery, MasterRecord } from '@/app/modules/masters/types';

interface MasterSelectProps {
  masterName: string;
  value: string;
  onChange: (value: string) => void;
  onOptionChange?: (option: MasterRecord | null) => void;
  valueField?: keyof MasterRecord;
  getOptionLabel?: (option: MasterRecord) => string;
  placeholder?: string;
  searchable?: boolean;
  enabled?: boolean;
  listQuery?: MasterListQuery;
  id?: string;
}

export function MasterSelect({
  masterName,
  value,
  onChange,
  onOptionChange,
  valueField = 'id',
  getOptionLabel,
  placeholder,
  searchable = true,
  enabled = true,
  listQuery,
  id,
}: MasterSelectProps) {
  const { data, isLoading } = useMasterList(
    masterName,
    { is_active: 'true', ...listQuery },
    enabled,
  );

  const options = React.useMemo(() => {
    if (!data?.results) return [];
    return data.results.map((item: MasterRecord) => ({
      value: String(item[valueField] ?? item.id),
      label:
        getOptionLabel?.(item) ||
        item.label ||
        item.name ||
        item.code ||
        String(item.id),
      record: item,
    }));
  }, [data, getOptionLabel, valueField]);

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-between px-3 h-11 text-sm bg-slate-50/50 border border-border/40 rounded-xl animate-pulse">
        <span className="text-muted-foreground italic">Loading {masterName}...</span>
        <Loader2 size={14} className="animate-spin text-muted-foreground/40" />
      </div>
    );
  }

  return (
    <SearchableSelect
      value={value}
      onChange={(nextValue) => {
        onChange(nextValue);
        onOptionChange?.(options.find((option) => option.value === nextValue)?.record ?? null);
      }}
      options={options}
      placeholder={placeholder || `Select ${masterName}...`}
      searchable={searchable}
      disabled={!enabled}
      id={id}
    />
  );
}
