/**
 * AsyncSearchSelect - Reusable Async-Loading Searchable Dropdown
 * Supports loading data asynchronously with search filtering
 */

import React, { useState, useRef, useLayoutEffect, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Loader2, AlertCircle } from 'lucide-react';
import { SearchInput } from './SearchInput';

interface AsyncSearchSelectProps {
  value: string;
  onChange: (value: string) => void;
  options?: { value: string; label: string }[];
  placeholder?: string;
  searchable?: boolean;
  className?: string;
  buttonClassName?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  onSearch?: (searchTerm: string) => void;
  clearable?: boolean;
}

export function AsyncSearchSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  searchable = true,
  className,
  buttonClassName,
  disabled = false,
  loading = false,
  error,
  onSearch,
  clearable = true,
}: AsyncSearchSelectProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = React.useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    bottom: number;
    left: number;
    width: number;
    placement: 'top' | 'bottom';
  }>({ top: 0, bottom: 0, left: 0, width: 0, placement: 'bottom' });
  const [activeIndex, setActiveIndex] = useState(-1);
  const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const filtered = searchable
    ? options.filter((opt) =>
      opt.label.toLowerCase().includes(search.toLowerCase())
    )
    : options;

  const selectedLabel = options.find((opt) => opt.value === value)?.label;

  const getMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return { top: 0, bottom: 0, left: 0, width: 0, placement: 'bottom' as const };

    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placement = spaceBelow < 256 && spaceAbove > spaceBelow ? 'top' : 'bottom';

    return {
      top: rect.bottom + 8,
      bottom: window.innerHeight - rect.top + 8,
      left: rect.left,
      width: rect.width,
      placement,
    };
  }, []);

  const updateMenuPosition = useCallback(() => {
    setMenuPosition(getMenuPosition());
  }, [getMenuPosition]);

  useLayoutEffect(() => {
    if (!open) return;

    const handleReposition = () => updateMenuPosition();
    const handleScroll = (event: Event) => {
      const target = event.target as Node;
      const listbox = document.getElementById(listboxId);
      if (
        (triggerRef.current && triggerRef.current.contains(target)) ||
        (listbox && listbox.contains(target))
      ) {
        return;
      }
      closeMenu();
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, updateMenuPosition, listboxId]);

  const closeMenu = () => {
    setOpen(false);
    setSearch('');
    setActiveIndex(-1);
  };

  const openMenu = (preferredIndex?: number) => {
    if (disabled || loading) return;
    setMenuPosition(getMenuPosition());
    setOpen(true);
    const selectedIndex = options.findIndex((option) => option.value === value);
    setActiveIndex(
      preferredIndex ?? (selectedIndex >= 0 ? selectedIndex : options.length ? 0 : -1)
    );
  };

  const handleToggle = () => {
    if (open) {
      closeMenu();
      return;
    }
    openMenu();
  };

  useEffect(() => {
    if (!open) return;
    const selectedIndex = filtered.findIndex((option) => option.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : filtered.length ? 0 : -1);
  }, [open, filtered, value]);

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    closeMenu();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = Math.min(activeIndex + 1, filtered.length - 1);
      setActiveIndex(nextIndex);
      optionRefs.current[nextIndex]?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIndex = Math.max(activeIndex - 1, -1);
      setActiveIndex(nextIndex);
      if (nextIndex >= 0) {
        optionRefs.current[nextIndex]?.scrollIntoView?.({ block: 'nearest' });
      }
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(filtered[activeIndex].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
    }
  };

  const handleSearchChange = (nextSearch: string) => {
    setSearch(nextSearch);
    onSearch?.(nextSearch);
    setActiveIndex(0);
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(event.target as Node)
      ) {
        closeMenu();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div className={className}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        disabled={disabled || loading}
        className={`
          relative w-full h-11 flex items-center justify-between px-4 rounded-xl text-sm font-medium
          bg-white dark:bg-gray-800 border border-border/40 
          hover:border-primary/50 hover:bg-primary/5 
          focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary
          disabled:opacity-50 disabled:cursor-not-allowed
          transition-all duration-200
          ${open ? 'ring-4 ring-primary/10 border-primary/50 bg-primary/5' : ''}
          ${buttonClassName || ''}
        `}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`flex-1 text-left truncate ${selectedLabel ? 'text-foreground' : 'text-muted-foreground'}`}>
          {loading ? (
            <span className="flex items-center gap-2 italic">
              <Loader2 size={12} className="animate-spin" />
              Loading...
            </span>
          ) : selectedLabel || placeholder}
        </span>

        <div className="flex items-center gap-1.5 ml-2">
          {clearable && selectedLabel && !disabled && !loading && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-colors"
              aria-label="Clear selection"
            >
              <AlertCircle size={14} strokeWidth={2.5} />
            </button>
          )}
          <ChevronDown
            size={16}
            strokeWidth={2.5}
            className={`transition-transform duration-300 ${open ? 'rotate-180' : ''} text-muted-foreground`}
          />
        </div>
      </button>

      {error && (
        <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-red-500 font-bold">
          <AlertCircle size={12} strokeWidth={3} />
          {error}
        </div>
      )}

      {open && createPortal(
        <div
          id={listboxId}
          className="fixed z-50 bg-white dark:bg-gray-900 rounded-xl border border-border/40 shadow-lg shadow-black/10 backdrop-blur-sm max-h-64 overflow-hidden flex flex-col"
          style={{
            top: menuPosition.placement === 'bottom' ? menuPosition.top : undefined,
            bottom: menuPosition.placement === 'top' ? menuPosition.bottom : undefined,
            left: menuPosition.left,
            width: menuPosition.width,
          }}
        >
          {searchable && (
            <div className="p-2 border-b border-border/20">
              <SearchInput
                ref={searchInputRef}
                placeholder="Search..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                className="h-9 px-3 text-xs"
              />
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <p className="text-xs font-medium">No options found</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              {filtered.map((option, index) => (
                <button
                  key={option.value}
                  ref={(el) => (optionRefs.current[index] = el)}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`
                    w-full text-left px-4 py-2.5 text-sm font-medium truncate flex items-center justify-between
                    transition-all duration-150
                    ${activeIndex === index
                      ? 'bg-primary/10 text-primary'
                      : value === option.value
                        ? 'bg-primary/5 text-foreground'
                        : 'text-foreground hover:bg-secondary'
                    }
                  `}
                >
                  <span>{option.label}</span>
                  {value === option.value && <Check size={16} strokeWidth={3} className="text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
