import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Input } from "./input";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

type SelectOption = {
  value: string;
  label: string;
};

function resolveCollisionBoundary(trigger: HTMLElement | null) {
  if (!trigger) return undefined;
  return (
    trigger.closest('[data-slot="dialog-content"]')
    ?? trigger.closest('[role="dialog"]')
    ?? undefined
  );
}

export function InlineSearchSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  searchable = true,
  disabled = false,
  className,
  buttonClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [collisionBoundary, setCollisionBoundary] = useState<Element | undefined>(undefined);

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query || !searchable) return options;
    return options.filter((option) => option.label.toLowerCase().includes(query));
  }, [options, search, searchable]);

  const selectedLabel = options.find((option) => option.value === value)?.label ?? "";
  const isFiltering = searchable && search.trim().length > 0;

  const closeMenu = useCallback(() => {
    setOpen(false);
    setSearch("");
    setActiveIndex(-1);
  }, []);

  const handleSelect = useCallback(
    (nextValue: string) => {
      onChange(nextValue);
      closeMenu();
    },
    [closeMenu, onChange],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (disabled) return;
      if (!nextOpen) {
        closeMenu();
        return;
      }
      setCollisionBoundary(resolveCollisionBoundary(triggerRef.current));
      const selectedIndex = options.findIndex((option) => option.value === value);
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : options.length ? 0 : -1);
      setOpen(true);
    },
    [closeMenu, disabled, options, value],
  );

  useEffect(() => {
    if (!open) return;
    triggerRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = filteredOptions.findIndex((option) => option.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : filteredOptions.length ? 0 : -1);
  }, [filteredOptions, open, search, value]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const selectActiveOption = () => {
    const option = filteredOptions[activeIndex];
    if (!option) return;
    handleSelect(option.value);
  };

  const handleListKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!filteredOptions.length) return;
      setActiveIndex((current) => (current + 1) % filteredOptions.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!filteredOptions.length) return;
      setActiveIndex((current) => (current - 1 + filteredOptions.length) % filteredOptions.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      selectActiveOption();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
      <div className={`relative ${open ? "z-20" : ""} ${className ?? ""}`}>
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            aria-haspopup="listbox"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!open) handleOpenChange(true);
              }
              if (open) handleListKeyDown(event);
            }}
            className={`flex h-11 w-full items-center justify-between rounded-lg border bg-card px-3 text-left text-sm shadow-sm transition-all hover:bg-secondary/30 disabled:cursor-not-allowed disabled:opacity-60 ${
              open
                ? "border-primary/40 ring-2 ring-primary/15"
                : "border-border"
            } ${buttonClassName ?? ""}`}
          >
            <span className={selectedLabel ? "truncate font-medium text-foreground" : "truncate text-muted-foreground"}>
              {selectedLabel || placeholder}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180 text-primary" : ""}`}
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          side="bottom"
          sideOffset={4}
          avoidCollisions
          collisionPadding={16}
          collisionBoundary={collisionBoundary}
          className="z-[70] flex w-[var(--radix-popover-trigger-width)] max-h-[min(13rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden rounded-xl border border-border/80 bg-popover p-0 shadow-lg ring-1 ring-black/5"
          onOpenAutoFocus={(event) => {
            if (!searchable) return;
            event.preventDefault();
            searchRef.current?.focus();
          }}
        >
          {searchable ? (
            <div className="shrink-0 border-b border-border/60 bg-muted/20 px-2.5 py-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={handleListKeyDown}
                  placeholder="Search..."
                  className="h-9 border-border/60 bg-background pl-8 text-sm shadow-none"
                />
              </div>
              {options.length > 8 ? (
                <p className="mt-1.5 px-0.5 text-[11px] text-muted-foreground">
                  {isFiltering
                    ? `${filteredOptions.length} of ${options.length} results`
                    : `${options.length} options`}
                </p>
              ) : null}
            </div>
          ) : null}
          <div
            role="listbox"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 py-1.5 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border"
            onKeyDown={handleListKeyDown}
            onWheel={(event) => event.stopPropagation()}
            tabIndex={-1}
          >
            {filteredOptions.length ? (
              filteredOptions.map((option, index) => {
                const isSelected = value === option.value;
                const isActive = activeIndex === index;
                return (
                  <button
                    key={option.value}
                    ref={(node) => {
                      optionRefs.current[index] = node;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelect(option.value)}
                    className={`mb-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors last:mb-0 ${
                      isSelected
                        ? "bg-primary/10 font-medium text-primary"
                        : isActive
                          ? "bg-muted text-foreground"
                          : "text-foreground hover:bg-muted/70"
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No matches found</p>
                <p className="mt-1 text-xs text-muted-foreground">Try a different search term</p>
              </div>
            )}
          </div>
        </PopoverContent>
      </div>
    </Popover>
  );
}
