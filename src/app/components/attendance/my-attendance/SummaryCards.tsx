import { AlarmClock, CalendarCheck2, CalendarX2, Clock3, LucideIcon, Plane, Sparkles } from "lucide-react";
import { KPI_ICON_TONES, type KpiTone } from "@/components/design-system";
import { AttendanceMetrics } from "./utils";

interface SummaryCardsProps {
  metrics: AttendanceMetrics;
}

export function SummaryCards({ metrics }: SummaryCardsProps) {
  const toneMap: Record<number, KpiTone> = {
    0: "purple",
    1: "green",
    2: "red",
    3: "orange",
    4: "purple",
    5: "gray",
  };

  const cards: Array<{
    label: string;
    value: string;
    icon: LucideIcon;
  }> = [
    {
      label: "Avg Work Hours",
      value: metrics.avgWorkHours.toFixed(1) + "h",
      icon: Clock3,
    },
    { 
      label: "Present Days", 
      value: String(metrics.presentDays), 
      icon: CalendarCheck2, 
    },
    { 
      label: "Absent Days", 
      value: String(metrics.absentDays), 
      icon: CalendarX2, 
    },
    { 
      label: "Leave Taken", 
      value: String(metrics.leaveTaken), 
      icon: Plane, 
    },
    { 
      label: "Holidays", 
      value: String(metrics.holidayDays), 
      icon: Sparkles, 
    },
    { 
      label: "Late In", 
      value: String(metrics.lateInCount), 
      icon: AlarmClock, 
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card, idx) => {
        const tone = toneMap[idx] || "purple";
        const iconTone = KPI_ICON_TONES[tone];

        return (
          <div
            key={card.label}
            className="flat-card flat-card-hover bg-card p-5 flex items-start gap-4 relative overflow-hidden"
          >
            <div
              className="w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 text-white [&_svg]:stroke-white"
              style={{
                background: iconTone.background,
                boxShadow: iconTone.boxShadow,
                color: "#FFFFFF",
              }}
            >
              <card.icon className="w-5 h-5" />
            </div>
            
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{card.label}</p>
              <p className="text-2xl font-bold text-foreground mt-0.5">{card.value}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
