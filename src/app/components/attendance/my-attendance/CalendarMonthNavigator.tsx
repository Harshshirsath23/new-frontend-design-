import { format } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../../ui/button";

interface CalendarMonthNavigatorProps {
  currentDate: Date;
  onDateChange: (date: Date) => void;
}

export function CalendarMonthNavigator({ currentDate, onDateChange }: CalendarMonthNavigatorProps) {
  const handlePrev = () => {
    onDateChange(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNext = () => {
    onDateChange(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleToday = () => {
    onDateChange(new Date());
  };

  return (
    <div className="flex items-center gap-2 p-1 rounded-lg bg-slate-100/50 dark:bg-slate-800/50">
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrev}>
        <ChevronLeft className="w-4 h-4" />
      </Button>
      <h3 className="text-sm font-semibold text-foreground min-w-[140px] text-center">
        {format(currentDate, "MMMM yyyy")}
      </h3>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNext}>
        <ChevronRight className="w-4 h-4" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-8 text-[10px] font-bold uppercase tracking-wider"
        onClick={handleToday}
      >
        Today
      </Button>
    </div>
  );
}
