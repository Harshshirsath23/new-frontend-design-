import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../../ui/utils";
import { leaveAdminCard } from "./adminLeaveShell";

interface LeaveStatCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  color: string;
  bg: string;
  delay?: number;
}

export function LeaveStatCard({
  title,
  value,
  icon: Icon,
  color,
  bg,
  delay = 0,
}: LeaveStatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: [0.23, 1, 0.32, 1] }}
      whileHover={{ y: -2 }}
      className={cn(
        leaveAdminCard,
        "p-3 flex items-center gap-3 min-w-0 hover:border-primary/50 transition-colors duration-200"
      )}
    >
      <div
        className={cn(
          "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
          bg,
          color
        )}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-muted-foreground text-[10px] font-medium uppercase tracking-wide truncate">
          {title}
        </p>
        <p className="text-xl font-bold text-foreground">{value}</p>
      </div>
    </motion.div>
  );
}
