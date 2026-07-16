import * as React from "react";
import { cn } from "@/app/components/ui/utils";
import { SETUP_ACTION_BTN } from "./setupUi";
import "./setupActionButton.css";

type SetupActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

/** Setup-only action button — styles in setupActionButton.css (loads after global theme) */
export function SetupActionButton({
  className,
  type = "button",
  children,
  ...props
}: SetupActionButtonProps) {
  return (
    <button type={type} className={cn(SETUP_ACTION_BTN, className)} {...props}>
      {children}
    </button>
  );
}
