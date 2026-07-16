import { Textarea } from "../../ui/textarea";
import { cn } from "../../ui/utils";

export const LEAVE_REASON_MAX_LENGTH = 500;

type BoundedReasonTextareaProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  className?: string;
};

export function BoundedReasonTextarea({
  id,
  value,
  onChange,
  placeholder,
  required,
  maxLength = LEAVE_REASON_MAX_LENGTH,
  className,
}: BoundedReasonTextareaProps) {
  const atLimit = value.length >= maxLength;

  return (
    <div className="space-y-1.5">
      <Textarea
        id={id}
        value={value}
        required={required}
        maxLength={maxLength}
        rows={4}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.slice(0, maxLength))}
        className={cn(
          "field-sizing-fixed min-h-[6.5rem] max-h-[9rem] resize-none overflow-y-auto break-words",
          className,
        )}
      />
      <div className="flex justify-end text-xs text-muted-foreground">
        <span className={atLimit ? "font-medium text-amber-600" : undefined}>
          {value.length}/{maxLength}
        </span>
      </div>
    </div>
  );
}
