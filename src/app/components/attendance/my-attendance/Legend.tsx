export function Legend() {
  const items = [
    { label: "Present", color: "#10B981", bgColor: "bg-emerald-500" },
    { label: "Absent", color: "#EF4444", bgColor: "bg-red-500" },
    { label: "Half Day", color: "#F97316", bgColor: "bg-orange-500" },
    { label: "Leave", color: "#9ca3af", bgColor: "bg-blue-500" },
    { label: "Holiday", color: "#3B82F6", bgColor: "bg-blue-500" },
    { label: "Week Off", color: "#9CA3AF", bgColor: "bg-gray-400" },
    { label: "Late In", color: "#FACC15", bgColor: "bg-yellow-400" },
  ];

  return (
    <div className="attendance-legend flex flex-wrap items-center justify-center gap-6 p-5">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-2">
          <div
            className="attendance-status-dot w-2.5 h-2.5 rounded-full shadow-sm border border-black/10 dark:border-white/10"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-[10px] font-semibold text-muted-foreground dark:text-muted-foreground uppercase tracking-widest">
            {item.label}
          </span>
        </div>
      ))}

      {/* Regularized flag legend entry */}
      <div className="flex items-center gap-2">
        <svg
          width="13"
          height="13"
          viewBox="0 0 14 14"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="flex-shrink-0"
        >
          <line x1="2.5" y1="1" x2="2.5" y2="13" stroke="#EAB308" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M2.5 2 L11 4.5 L2.5 7 Z" fill="#FACC15" />
        </svg>
        <span className="text-[10px] font-semibold text-muted-foreground dark:text-muted-foreground uppercase tracking-widest">
          Regularized
        </span>
      </div>
    </div>
  );
}