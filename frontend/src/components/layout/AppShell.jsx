import { Suspense, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  BookOpen,
  CalendarRange,
  CheckSquare,
  Flame,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  Target,
  X,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useWorkspace } from "../../context/WorkspaceContext";
import { Button } from "../ui/Button";

const WORKSPACE_NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/inbox", label: "Quick Inbox", icon: Inbox, countKey: "inbox" },
  { to: "/tasks", label: "Tasks & Projects", icon: CheckSquare, countKey: "tasks" },
  { to: "/habits", label: "Habits & Routines", icon: Flame, countKey: "habits" },
  { to: "/goals", label: "Goals & Milestones", icon: Target, countKey: "goals" },
  { to: "/journal", label: "Journal & Notes", icon: BookOpen, countKey: "journal" },
  { to: "/health", label: "Health & Fitness", icon: HeartPulse, countKey: "health" },
  { to: "/reviews", label: "Reviews", icon: CalendarRange, countKey: "reviews" },
];

const SYSTEM_NAV = [
  { to: "/system", label: "System Health", icon: Activity, showHealthDot: true },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const {
    settings,
    activeInboxCount,
    openTasksCount,
    habitsProgress,
    activeGoalsCount,
    journalEntriesCount,
    workoutsThisWeek,
    reviewsCount,
    systemHealth,
  } = useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const title = settings.workspace_title || "LifeOS";
  const initials = title.trim().slice(0, 1).toUpperCase() || "L";
  const allHealthy = systemHealth.api === "ok" && systemHealth.db === "ok";
  const anyError = systemHealth.api === "error" || systemHealth.db === "error";

  const closeMobile = () => setMobileMenuOpen(false);

  const getNavCount = (countKey) => {
    if (countKey === "inbox" && activeInboxCount > 0) return String(activeInboxCount);
    if (countKey === "tasks" && openTasksCount > 0) return String(openTasksCount);
    if (countKey === "habits" && habitsProgress.total > 0) {
      return `${habitsProgress.completed}/${habitsProgress.total}`;
    }
    if (countKey === "goals" && activeGoalsCount > 0) return String(activeGoalsCount);
    if (countKey === "journal" && journalEntriesCount > 0) return String(journalEntriesCount);
    if (countKey === "health" && workoutsThisWeek > 0) return `${workoutsThisWeek}w`;
    if (countKey === "reviews" && reviewsCount > 0) return String(reviewsCount);
    return null;
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-14 px-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-[var(--accent-primary)] text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight truncate">{title}</div>
              <div className="text-[11px] text-[var(--text-muted)] leading-none mt-0.5">
                Personal OS
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeMobile}
            className="lg:hidden p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <NavSection title="Workspace">
            {WORKSPACE_NAV.map((item) => (
              <SidebarLink
                key={item.to}
                to={item.to}
                end={item.end}
                icon={item.icon}
                label={item.label}
                badge={getNavCount(item.countKey)}
                onClick={closeMobile}
              />
            ))}
          </NavSection>

          <NavSection title="System">
            {SYSTEM_NAV.map((item) => (
              <SidebarLink
                key={item.to}
                to={item.to}
                icon={item.icon}
                label={item.label}
                healthDot={
                  item.showHealthDot
                    ? allHealthy
                      ? "ok"
                      : anyError
                        ? "error"
                        : "loading"
                    : null
                }
                onClick={closeMobile}
              />
            ))}
          </NavSection>
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="text-xs text-[var(--text-muted)] truncate pl-1">
            {settings.display_name ? settings.display_name : "Local Workspace"}
          </div>
          <Button
            variant="secondary"
            size="xs"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === "light" ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </>
            )}
          </Button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
            <span>{title}</span>
          </button>

          <Button
            variant="ghost"
            size="xs"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </Button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                Loading view...
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function NavSection({ title, children }) {
  return (
    <div>
      <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {title}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function SidebarLink({
  to,
  end = false,
  icon: Icon,
  label,
  badge = null,
  subtleBadge = null,
  healthDot = null,
  onClick,
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors duration-150 ${
          isActive
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium shadow-xs border border-[var(--border-subtle)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent"
        }`
      }
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
        <span className="truncate">{label}</span>
      </span>

      {badge && (
        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
          {badge}
        </span>
      )}

      {subtleBadge && (
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
          {subtleBadge}
        </span>
      )}

      {healthDot && (
        <span
          className={`w-2 h-2 rounded-full ${
            healthDot === "ok"
              ? "bg-[var(--accent-success)]"
              : healthDot === "error"
                ? "bg-[var(--accent-danger)]"
                : "bg-[var(--accent-warning)]"
          }`}
          title={`System status: ${healthDot}`}
        />
      )}
    </NavLink>
  );
}
