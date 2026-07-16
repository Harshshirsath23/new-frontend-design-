import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { Database, Palette, ChevronRight } from "lucide-react";

// ─── Settings Landing Page ────────────────────────────────────────────────────

interface SettingCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}

function SettingCard({ icon, title, description, onClick }: SettingCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="
        group w-full text-left
        rounded-xl border border-border bg-card
        p-5 transition-all duration-150
        hover:border-primary/40 hover:bg-secondary/40
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
        active:scale-[0.99]
      "
    >
      <div className="flex items-start gap-4">
        <div className="
          flex-shrink-0 flex items-center justify-center
          h-11 w-11 rounded-lg bg-secondary
          text-foreground
          group-hover:bg-primary/10 group-hover:text-primary
          transition-colors duration-150
        ">
          {icon}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-foreground leading-snug">
            {title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>

        <ChevronRight className="
          flex-shrink-0 h-4 w-4 text-muted-foreground mt-0.5
          group-hover:text-primary group-hover:translate-x-0.5
          transition-all duration-150
        " />
      </div>
    </button>
  );
}

export function AdminSettingsPage() {
  const navigate = useNavigate();

  return (
    <div className="portal-page admin-dashboard">
      {/* Page header */}
      <div>
        <h1 className="text-lg font-semibold text-foreground">Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage system configuration and preferences
        </p>
      </div>

      {/* Card grid */}
      <div className="mt-2 grid gap-3 sm:grid-cols-1 md:grid-cols-2 max-w-2xl">
        <SettingCard
          icon={<Database className="h-5 w-5" />}
          title="Master Management"
          description="Manage all masters used across the HRMS system — departments, designations, locations, leave types, and more."
          onClick={() => navigate("/superadmin/masters")}
        />

        <SettingCard
          icon={<Palette className="h-5 w-5" />}
          title="Theme Settings"
          description="Manage theme and branding preferences — customize primary color, sidebar, background, and card surfaces."
          onClick={() => navigate("/admin/settings/theme")}
        />
      </div>
    </div>
  );
}
