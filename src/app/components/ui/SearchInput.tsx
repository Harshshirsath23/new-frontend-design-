import * as React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from './utils';

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  containerClassName?: string;
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, containerClassName, onClear, value, ...props }, ref) => {
    const hasValue = String(value ?? '').length > 0;

    return (
      <div className={cn('flat-input-group h-10 w-full min-w-0', containerClassName)}>
        <input
          ref={ref}
          type="search"
          value={value}
          className={cn('flat-input-field min-h-0 w-full min-w-0 text-sm', className)}
          {...props}
        />
        {onClear && hasValue ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary/60 hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <Search className="flat-input-group__icon h-4 w-4 shrink-0" aria-hidden />
      </div>
    );
  }
);

SearchInput.displayName = 'SearchInput';
