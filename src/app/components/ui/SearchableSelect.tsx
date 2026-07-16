import React, { useState, useRef, useLayoutEffect, useCallback, useEffect } from 'react';

import { createPortal } from 'react-dom';

import { ChevronDown, Check, X } from 'lucide-react';

import { SearchInput } from './SearchInput';
 
interface SearchableSelectProps {

  value: string;

  onChange: (value: string) => void;

  options: { value: string; label: string }[];

  placeholder?: string;

  searchable?: boolean;

  className?: string;

  buttonClassName?: string;

  disabled?: boolean;

  id?: string;

}
 
export function SearchableSelect({

  value,

  onChange,

  options,

  placeholder = 'Select...',

  searchable = true,

  className,

  buttonClassName,

  disabled = false,

  id,

}: SearchableSelectProps) {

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

    if (disabled) return;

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

  }, [filtered.length, open, search, value]);
 
  useEffect(() => {

    if (!open || activeIndex < 0) return;

    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });

  }, [activeIndex, open]);
 
  const handleOptionSelect = (nextValue: string) => {

    onChange(nextValue);

    closeMenu();

    requestAnimationFrame(() => triggerRef.current?.focus());

  };

  const selectActiveOption = () => {

    const option = filtered[activeIndex];

    if (!option) return;

    handleOptionSelect(option.value);

  };
 
  const handleKeyDown = (event: React.KeyboardEvent) => {

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {

      event.preventDefault();

      if (!open) {

        openMenu(event.key === 'ArrowDown' ? 0 : Math.max(options.length - 1, 0));

        return;

      }

      setActiveIndex((current) => {

        if (!filtered.length) return -1;

        const next = event.key === 'ArrowDown' ? current + 1 : current - 1;

        return (next + filtered.length) % filtered.length;

      });

      return;

    }

    if (event.key === 'Enter' || event.key === ' ') {

      if (!open) {

        event.preventDefault();

        openMenu();

      } else if (event.key === 'Enter' || !searchable) {

        event.preventDefault();

        selectActiveOption();

      }

      return;

    }

    if (event.key === 'Escape' && open) {

      event.preventDefault();

      closeMenu();

      requestAnimationFrame(() => triggerRef.current?.focus());

    }

  };
 
  const dropdownMenu =

    open &&

    menuPosition.width > 0 &&

    createPortal(
<>
<div

          className="fixed inset-0 z-[9998]"

          onMouseDown={closeMenu}

          aria-hidden="true"

        />
<div

          role="listbox"

          id={listboxId}

          aria-activedescendant={

            activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined

          }

          onKeyDown={handleKeyDown}

          className="fixed z-[9999] overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg"

          style={{

            top: menuPosition.placement === 'bottom' ? menuPosition.top : undefined,

            bottom: menuPosition.placement === 'top' ? menuPosition.bottom : undefined,

            left: menuPosition.left,

            width: menuPosition.width,

          }}
>

          {searchable && (
<div className="border-b border-border bg-card p-3">
<SearchInput

                ref={searchInputRef}

                placeholder="Search..."

                value={search}

                onChange={(e) => setSearch(e.target.value)}

                containerClassName="h-8"

                className="text-xs"

                autoFocus

              />
</div>

          )}
<div className="max-h-64 overflow-y-auto p-1.5">

            {filtered.length > 0 ? (

              filtered.map((opt, index) => (
<button

                  ref={(node) => {

                    optionRefs.current[index] = node;

                  }}

                  id={`${listboxId}-option-${index}`}

                  role="option"

                  aria-selected={value === opt.value}

                  key={opt.value}

                  type="button"

                  onClick={(e) => {

                    e.preventDefault();

                    e.stopPropagation();

                    handleOptionSelect(opt.value);

                  }}

                  onMouseEnter={() => setActiveIndex(index)}

                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors duration-150 ${value === opt.value

                    ? 'bg-secondary font-semibold text-foreground'

                    : activeIndex === index

                      ? 'bg-secondary text-foreground'

                      : 'text-foreground hover:bg-secondary'

                    }`}
>
<span className="truncate">{opt.label}</span>

                  {value === opt.value && <Check size={16} className="shrink-0" />}
</button>

              ))

            ) : (
<div className="px-3 py-8 text-center text-xs font-medium text-muted-foreground">

                No options found
</div>

            )}
</div>
</div>
</>,

      document.body

    );
 
  return (
<div className={className}>
<button

        ref={triggerRef}

        id={id}

        type="button"

        onClick={handleToggle}

        onKeyDown={handleKeyDown}

        aria-haspopup="listbox"

        aria-expanded={open}

        aria-controls={open ? listboxId : undefined}

        disabled={disabled}

        className={`flex h-11 w-full items-center justify-between rounded-lg border border-border bg-card px-3 text-left text-sm shadow-sm transition-colors duration-150 hover:bg-secondary/40 focus:border-border focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName || ''}`}
>
<span

          className={`truncate pr-2 ${selectedLabel

            ? 'font-semibold text-foreground'

            : 'text-muted-foreground'

            }`}
>

          {selectedLabel || placeholder}
</span>
<div className="flex items-center gap-1">

          {value ? (
<div

              role="button"

              tabIndex={0}

              onClick={(e) => {

                e.stopPropagation();

                onChange('');

                requestAnimationFrame(() => triggerRef.current?.focus());

              }}

              onKeyDown={(e) => {

                if (e.key === 'Enter' || e.key === ' ') {

                  e.stopPropagation();

                  onChange('');

                  requestAnimationFrame(() => triggerRef.current?.focus());

                }

              }}

              className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-secondary/80 focus:outline-none focus:ring-2 focus:ring-ring"
>
<X className="size-3.5 text-muted-foreground transition-colors hover:text-foreground" />
</div>

          ) : null}
<ChevronDown

            size={16}

            className={`shrink-0 text-muted-foreground transition-transform duration-300 ${open ? 'rotate-180' : ''

              }`}

          />
</div>
</button>
 
      {dropdownMenu}
</div>

  );

}


 