import { ReactNode } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "../../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";

export type ExportMenuItem = {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
};

interface AttendanceExportMenuProps {
  items: ExportMenuItem[];
  disabled?: boolean;
  label?: string;
}

export function AttendanceExportMenu({
  items,
  disabled,
  label = "EXPORT",
}: AttendanceExportMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 font-bold text-[10px] px-3 rounded-lg border-slate-200 dark:border-slate-800"
          disabled={disabled}
        >
          <FileSpreadsheet className="w-3 h-3 text-blue-500" />
          {label}
          <ChevronDown className="w-2.5 h-2.5 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        className="z-[120] w-48 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            className="gap-2 text-xs font-bold py-2.5 rounded-lg cursor-pointer"
            onClick={item.onClick}
          >
            {item.icon ?? <Download className="w-4 h-4 text-blue-500" />}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const defaultExportItems = {
  excel: (onClick: () => void): ExportMenuItem => ({
    label: "Export to Excel (.xlsx)",
    icon: <FileSpreadsheet className="w-4 h-4 text-emerald-500" />,
    onClick,
  }),
  csv: (onClick: () => void): ExportMenuItem => ({
    label: "Download CSV (.csv)",
    icon: <Download className="w-4 h-4 text-blue-500" />,
    onClick,
  }),
  pdf: (onClick: () => void): ExportMenuItem => ({
    label: "Export PDF (.pdf)",
    icon: <FileText className="w-4 h-4 text-slate-500" />,
    onClick,
  }),
};
