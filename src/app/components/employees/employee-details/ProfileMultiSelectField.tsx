import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "../../ui/utils";

interface ProfileMultiSelectFieldProps {
  label: string;
  values: string[];
  editing?: boolean;
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  onChange?: (values: string[]) => void;
  placeholder?: string;
  error?: string | null;
  loadingOptions?: boolean;
}

export function ProfileMultiSelectField({
  label,
  values,
  editing,
  options,
  onChange,
  placeholder,
  error,
  loadingOptions = false,
}: ProfileMultiSelectFieldProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const selectedLabels = values
    .map((value) => options.find((option) => option.value === value)?.label ?? value)
    .filter(Boolean);
  const display = selectedLabels.length ? selectedLabels.join(", ") : "—";
  const controlClass = cn(
    "w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20",
    error && "hrms-field-error-input",
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const toggleValue = (value: string) => {
    if (values.includes(value)) {
      onChange?.(values.filter((item) => item !== value));
      return;
    }
    onChange?.([...values, value]);
  };

  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">{label}</span>
      {editing ? (
        <>
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              className={cn(controlClass, "flex min-h-10 items-center justify-between text-left")}
            >
              <span className={selectedLabels.length ? "text-foreground" : "text-muted-foreground"}>
                {selectedLabels.length ? display : placeholder ?? `Select ${label}`}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
            {open ? (
              <div className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-background py-1 shadow-lg">
                {loadingOptions ? (
                  <div className="px-3 py-3 text-sm text-muted-foreground">Loading...</div>
                ) : options.length ? (
                  options.map((option) => {
                    const selected = values.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={option.disabled}
                        className={cn(
                          "flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50",
                          selected && "bg-primary/10 font-semibold text-primary",
                        )}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          toggleValue(option.value);
                        }}
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded border border-border",
                            selected && "border-primary bg-primary text-primary-foreground",
                          )}
                        >
                          {selected ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span>{option.label}</span>
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3 py-3 text-sm text-muted-foreground">No options available</div>
                )}
              </div>
            ) : null}
          </div>
          {error ? <p className="hrms-field-error text-xs">{error}</p> : null}
        </>
      ) : (
        <div className="w-full rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-semibold text-foreground min-h-10 flex items-center shadow-sm">
          {display}
        </div>
      )}
    </div>
  );
}
