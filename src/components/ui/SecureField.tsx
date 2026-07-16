import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";

interface SecureFieldProps {
  permission: string;
  value: string | number | null | undefined;
  maskedValue?: ReactNode;
  className?: string;
}

export function SecureField({
  permission,
  value,
  maskedValue = "••••••••",
  className,
}: SecureFieldProps) {
  const { hasPermission, isSuperAdmin } = usePermission();

  if (!isSuperAdmin && !hasPermission(permission)) {
    return (
      <span className={cn("text-muted-foreground select-none", className)}>
        {maskedValue}
      </span>
    );
  }

  return <span className={className}>{value ?? "—"}</span>;
}
