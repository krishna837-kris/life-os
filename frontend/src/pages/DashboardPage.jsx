import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Pin,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  createInboxItem,
  fetchDashboard,
  getLocalIsoDate,
  updateInboxItem,
  updateTask,
  upsertTodayCheckin,
} from "../services/lifeos";

const MOOD_OPTIONS = ["Focused", "Calm", "Energized", "Tired", "Stressed"];

const CATEGORY_BADGES = {
  task: "indigo",
  idea: "warning",
  note: "neutral",
};

const PRIORITY_BADGES = {
  urgent: "danger",
  high: "warning",
  medium: "indigo",
  low: "neutral",
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatTodayLabel() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

export default function DashboardPage() {
  const { settings, systemHealth, refreshShell } = useWorkspace();
  const todayIso = getLocalIsoDate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [topPriority, setTopPriority] = useState("");
  const [priorityCompleted, setPriorityCompleted] = useState(false);
  const [energyLevel, setEnergyLevel] = useState(null);
  const [mood, setMood] = useState("");
  const [reflection, setReflection] = useState("");
  const [savingCheckin, setSavingCheckin] = useState(false);
  const [checkinSaved, setCheckinSaved] = useState(false);

  const [captureContent, setCaptureContent] = useState("");
  const [captureCategory, setCaptureCategory] = useState("note");
  const [capturing, setCapturing] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboard();
      setOverview(data);
      setTopPriority(data.today_checkin.top_priority || "");
      setPriorityCompleted(Boolean(data.today_checkin.priority_completed));
      setEnergyLevel(data.today_checkin.energy_level ?? null);
      setMood(data.today_checkin.mood || "");
      setReflection(data.today_checkin.reflection || "");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Could not load dashboard data. Verify backend and PostgreSQL are running."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveCheckin = async (e) => {
    e.preventDefault();
    setSavingCheckin(true);
    setCheckinSaved(false);
    try {
      const updated = await upsertTodayCheckin({
        top_priority: topPriority,
        priority_completed: priorityCompleted,
        energy_level: energyLevel,
        mood: mood || null,
        reflection,
      });
      setOverview((prev) => (prev ? { ...prev, today_checkin: updated } : prev));
      setCheckinSaved(true);
      setTimeout(() => setCheckinSaved(false), 2500);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save check-in.");
    } finally {
      setSavingCheckin(false);
    }
  };

  const handleTogglePriorityDone = async () => {
    const nextValue = !priorityCompleted;
    setPriorityCompleted(nextValue);
    try {
      await upsertTodayCheckin({
        top_priority: topPriority,
        priority_completed: nextValue,
        energy_level: energyLevel,
        mood: mood || null,
        reflection,
      });
    } catch (err) {
      setPriorityCompleted(!nextValue);
      setError(err.response?.data?.detail || err.message || "Failed to update priority.");
    }
  };

  const handleQuickCapture = async (e) => {
    e.preventDefault();
    const cleaned = captureContent.trim();
    if (!cleaned) return;
    setCapturing(true);
    try {
      await createInboxItem({
        content: cleaned,
        category: captureCategory,
      });
      setCaptureContent("");
      await Promise.all([loadDashboard(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to capture item.");
    } finally {
      setCapturing(false);
    }
  };

  const handleToggleInboxDone = async (item) => {
    try {
      await updateInboxItem(item.id, { is_done: !item.is_done });
      await Promise.all([loadDashboard(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update item.");
    }
  };

  const handleToggleInboxPin = async (item) => {
    try {
      await updateInboxItem(item.id, { is_pinned: !item.is_pinned });
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update pin.");
    }
  };

  const handleToggleTaskDone = async (task) => {
    try {
      await updateTask(task.id, { status: task.status === "done" ? "todo" : "done" });
      await Promise.all([loadDashboard(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update task.");
    }
  };

  const displayName = overview?.settings?.display_name || settings.display_name;
  const intentionPrompt =
    overview?.settings?.daily_intention_prompt || settings.daily_intention_prompt;
  const inboxMetrics = overview?.inbox_metrics || {
    active_total: 0,
    open_tasks: 0,
    pinned_count: 0,
    archived_count: 0,
  };
  const taskMetrics = overview?.task_metrics || {
    total_open: 0,
    in_progress: 0,
    due_today: 0,
    overdue: 0,
    completed_total: 0,
  };
  const recentItems = overview?.recent_inbox_items || [];
  const upcomingTasks = overview?.upcoming_tasks || [];
  const modules = overview?.modules || [];
  const systemOk = systemHealth.api === "ok" && systemHealth.db === "ok";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {formatTodayLabel()}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-1">
            {getGreeting()}
            {displayName ? `, ${displayName}` : ""}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Your daily LifeOS command center for focus, tasks, habits, and quick captures.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadDashboard} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
          <Link to="/settings">
            <Button variant="secondary" size="sm">
              Personalize
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 flex items-start gap-2.5 text-sm text-[var(--accent-danger)]">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Today's Focus"
          value={
            topPriority.trim()
              ? priorityCompleted
                ? "Completed"
                : "In Progress"
              : "Not Set"
          }
          hint={topPriority.trim() ? topPriority : "Set your top priority below"}
        />
        <Link to="/tasks" className="block">
          <MetricCard
            label="Open Tasks"
            value={`${taskMetrics.total_open}`}
            hint={
              taskMetrics.overdue > 0
                ? `${taskMetrics.overdue} overdue · ${taskMetrics.due_today} due today`
                : `${taskMetrics.due_today} due today · ${taskMetrics.in_progress} active`
            }
            accent={taskMetrics.overdue > 0 ? "warning" : null}
          />
        </Link>
        <Link to="/inbox" className="block">
          <MetricCard
            label="Quick Inbox"
            value={`${inboxMetrics.active_total}`}
            hint={`${inboxMetrics.open_tasks} open tasks · ${inboxMetrics.pinned_count} pinned`}
          />
        </Link>
        <Link to="/system" className="block">
          <MetricCard
            label="System Health"
            value={systemOk ? "Healthy" : "Check"}
            hint={systemOk ? "FastAPI & PostgreSQL online" : "Inspect /system diagnostics"}
            accent={systemOk ? "success" : "warning"}
          />
        </Link>
      </div>

      {/* Main two-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Today's Focus & Check-in */}
        <Card className="lg:col-span-7">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Today&apos;s Focus &amp; Check-in</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">{intentionPrompt}</p>
            </div>
            {checkinSaved && (
              <Badge variant="success">
                <Check className="w-3 h-3" />
                Saved
              </Badge>
            )}
          </div>

          <form onSubmit={handleSaveCheckin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Top Priority
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePriorityDone}
                  aria-label="Toggle top priority completion"
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    priorityCompleted
                      ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                      : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--accent-primary)]"
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={topPriority}
                  onChange={(e) => setTopPriority(e.target.value)}
                  placeholder="Define today's single most important outcome..."
                  maxLength={280}
                  className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)] ${
                    priorityCompleted ? "line-through text-[var(--text-muted)]" : ""
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Energy Level
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setEnergyLevel(energyLevel === level ? null : level)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        energyLevel === level
                          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                          : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Current Mood
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setMood(mood === option ? "" : option)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        mood === option
                          ? "bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border-[var(--accent-primary)]/30"
                          : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Quick Reflection / Notes
              </label>
              <textarea
                rows={3}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Capture context, wins, or blockers for today..."
                maxLength={2000}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm resize-y focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={savingCheckin}>
                {savingCheckin ? "Saving..." : "Save Check-in"}
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Quick Capture Inbox */}
        <Card className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Quick Capture</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Drop tasks, ideas, or notes straight into PostgreSQL.
              </p>
            </div>
            <Link
              to="/inbox"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
            >
              <span>All</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <form onSubmit={handleQuickCapture} className="space-y-2.5 mb-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={captureContent}
                onChange={(e) => setCaptureContent(e.target.value)}
                placeholder="Capture a thought or task..."
                maxLength={500}
                className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <Button type="submit" size="sm" disabled={capturing || !captureContent.trim()}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              {["note", "task", "idea"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCaptureCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize border transition-colors cursor-pointer ${
                    captureCategory === cat
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)]"
                      : "bg-transparent text-[var(--text-muted)] border-transparent hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </form>

          <div className="flex-1 space-y-2">
            {recentItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                Your Quick Inbox is clear. Capture your first item above.
              </div>
            ) : (
              recentItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleInboxDone(item)}
                    aria-label="Toggle item completion"
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      item.is_done
                        ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                        : "border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                    }`}
                  >
                    {item.is_done && <Check className="w-3 h-3" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm break-words ${
                        item.is_done
                          ? "line-through text-[var(--text-muted)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {item.content}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge variant={CATEGORY_BADGES[item.category] || "neutral"}>
                        {item.category}
                      </Badge>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleInboxPin(item)}
                    aria-label={item.is_pinned ? "Unpin item" : "Pin item"}
                    className={`p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer ${
                      item.is_pinned
                        ? "text-[var(--accent-primary)]"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Priority Tasks */}
      <Card>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">Priority Tasks</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Next open tasks sorted by priority and due date.
              </p>
            </div>
          </div>
          <Link
            to="/tasks"
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Tasks</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {upcomingTasks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
            No open tasks yet.{" "}
            <Link to="/tasks" className="text-[var(--accent-primary)] hover:underline">
              Create your first task
            </Link>{" "}
            or promote one from Quick Inbox.
          </div>
        ) : (
          <div className="space-y-2">
            {upcomingTasks.map((task) => {
              const isOverdue = task.due_date && task.due_date < todayIso;
              const isDueToday = task.due_date && task.due_date === todayIso;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTaskDone(task)}
                      aria-label="Complete task"
                      className="w-4 h-4 rounded border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] flex items-center justify-center shrink-0 cursor-pointer"
                    />
                    <span className="text-sm font-medium truncate">{task.title}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.project && <Badge variant="neutral">{task.project.name}</Badge>}
                    <Badge variant={PRIORITY_BADGES[task.priority] || "neutral"}>
                      {task.priority}
                    </Badge>
                    {task.due_date && (
                      <Badge
                        variant={isOverdue ? "danger" : isDueToday ? "warning" : "neutral"}
                      >
                        <Calendar className="w-3 h-3" />
                        <span>{isDueToday ? "Today" : task.due_date}</span>
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* LifeOS Modules Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold tracking-tight">LifeOS Modules</h2>
          <span className="text-xs text-[var(--text-muted)]">
            Core shell ready for modular expansion
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => (
            <Link key={mod.id} to={mod.route} className="block group">
              <Card className="h-full hover:border-[var(--accent-primary)]/50">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold group-hover:text-[var(--accent-primary)] transition-colors">
                    {mod.name}
                  </h3>
                  <Badge variant={mod.status === "active" ? "success" : "neutral"}>
                    {mod.status === "active" ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{mod.count_label || "Active"}</span>
                      </>
                    ) : (
                      <span>{mod.count_label || "Planned"}</span>
                    )}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
                  {mod.description}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, hint, accent = null }) {
  const accentColor =
    accent === "success"
      ? "text-[var(--accent-success)]"
      : accent === "warning"
        ? "text-[var(--accent-warning)]"
        : "text-[var(--text-primary)]";

  return (
    <Card className="p-4">
      <div className="text-xs font-medium text-[var(--text-muted)]">{label}</div>
      <div className={`text-xl font-semibold tracking-tight mt-1 ${accentColor}`}>
        {value}
      </div>
      <div className="text-xs text-[var(--text-secondary)] mt-1 truncate">{hint}</div>
    </Card>
  );
}
