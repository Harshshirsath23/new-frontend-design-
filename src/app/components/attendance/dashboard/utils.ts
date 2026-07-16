import { format, parseISO, subDays } from "date-fns";
import type { IntelligenceTrendPointApi } from "../../../modules/attendance/apiTypes";

function toNum(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export type TrendRange = "week" | "month" | "quarter";

export interface TrendPoint {
  date: string;
  presentPct: number;
  latePct: number;
  absentPct: number;
}

export function mapTrendPoints(points: IntelligenceTrendPointApi[] | undefined): TrendPoint[] {
  return (points ?? [])
    .filter((p) => p.date)
    .map((p) => {
      const total =
        toNum(p.total_employees) ||
        toNum(p.present) + toNum(p.absent) + toNum(p.late) ||
        1;
      return {
        date: format(parseISO(p.date), "MMM d"),
        presentPct: Math.round((toNum(p.present) / total) * 1000) / 10,
        latePct: Math.round((toNum(p.late) / total) * 1000) / 10,
        absentPct: Math.round((toNum(p.absent) / total) * 1000) / 10,
      };
    });
}

export function filterTrendRange(points: TrendPoint[], range: TrendRange): TrendPoint[] {
  const limits = { week: 7, month: 30, quarter: 90 };
  return points.slice(-limits[range]);
}

export function pct(count: number, total: number) {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function sparklinePath(values: number[], width = 64, height = 24): string {
  if (values.length < 2) return "";
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  return values
    .map((v, i) => {
      const x = i * step;
      const y = height - ((v - min) / span) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function trendDelta(current: number, previous: number) {
  const diff = current - previous;
  return {
    diff,
    label:
      diff === 0
        ? "No change"
        : `${diff > 0 ? "↑" : "↓"} ${Math.abs(diff)} from yesterday`,
    positive: diff >= 0,
  };
}

export function daysAgoLabel(days: number) {
  return format(subDays(new Date(), days), "yyyy-MM-dd");
}
