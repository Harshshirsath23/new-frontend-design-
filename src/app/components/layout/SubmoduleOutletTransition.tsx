import type { ReactNode } from "react";
import { cn } from "../ui/utils";

interface SubmoduleOutletTransitionProps {
  transitionKey: string;
  children: ReactNode;
  className?: string;
}

export function SubmoduleOutletTransition({
  transitionKey,
  children,
  className,
}: SubmoduleOutletTransitionProps) {
  return (
    <div className={cn("relative h-full overflow-hidden", className)}>
      <div
        key={transitionKey}
        className="h-full"
        style={{
          opacity: 1,
          transform: "translateZ(0)",
          willChange: "auto",
        }}
      >
        {children}
      </div>
    </div>
  );
}
