import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  CheckSquare,
  Flame,
  Link2,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  Unlink,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  addGoalMilestone,
  createGoal,
  createTask,
  deleteGoal,
  deleteGoalMilestone,
  getLocalIsoDate,
  listGoals,
  listHabits,
  listTasks,
  updateGoal,
  updateGoalMilestone,
  updateHabit,
  updateTask,
} from "../services/lifeos";

const STATUS_TABS = [
  { id: "active", label: "Active" },
  { id: "in_progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
  { id: "archived", label: "Archived" },
];

const STATUS_LABELS = {
  not_started: "Not Started",
  in_progress: "In Progress",
  paused: "Paused",
  completed: "Completed",
};

const STATUS_BADGES = {
  not_started: "neutral",
  in_progress: "indigo",
  paused: "warning",
  completed: "success",
};

const COLOR_STYLES = {
  indigo: { dot: "bg-indigo-500", bar: "bg-indigo-500" },
  emerald: { dot: "bg-emerald-500", bar: "bg-emerald-500" },
  amber: { dot: "bg-amber-500", bar: "bg-amber-500" },
  rose: { dot: "bg-rose-500", bar: "bg-rose-500" },
  slate: { dot: "bg-slate-500", bar: "bg-slate-500" },
};

export default function GoalsPage() {
  const { refreshShell } = useWorkspace();
  const todayIso = getLocalIsoDate();

  const [goals, setGoals] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [allHabits, setAllHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [statusFilter, setStatusFilter] = useState("active");
  const [search, setSearch] = useState("");

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState("in_progress");
  const [color, setColor] = useState("indigo");
  const [initialMilestones, setInitialMilestones] = useState("");
  const [creating, setCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTimeframe, setEditTimeframe] = useState("");
  const [editTargetDate, setEditTargetDate] = useState("");
  const [editStatus, setEditStatus] = useState("in_progress");
  const [editColor, setEditColor] = useState("indigo");

  // Per-goal inline milestone & link inputs
  const [milestoneInputs, setMilestoneInputs] = useState({});
  const [milestoneDueInputs, setMilestoneDueInputs] = useState({});
  const [linkedTaskInputs, setLinkedTaskInputs] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isArchivedTab = statusFilter === "archived";
      const [goalList, taskList, habitList] = await Promise.all([
        listGoals({
          status: isArchivedTab ? "all" : statusFilter,
          includeArchived: isArchivedTab,
          search,
        }),
        listTasks({ status: "open" }),
        listHabits({ includeArchived: false, historyDays: 7 }),
      ]);
      setGoals(isArchivedTab ? goalList.filter((g) => g.is_archived) : goalList);
      setAllTasks(taskList);
      setAllHabits(habitList);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load goals.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    setCreating(true);
    try {
      const parsedMilestones = initialMilestones
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((mTitle) => ({ title: mTitle }));

      await createGoal({
        title: cleaned,
        description: description.trim() || null,
        timeframe: timeframe.trim() || null,
        target_date: targetDate || null,
        status,
        color,
        milestones: parsedMilestones,
      });

      setTitle("");
      setDescription("");
      setTimeframe("");
      setTargetDate("");
      setStatus("in_progress");
      setInitialMilestones("");
      setShowCreate(false);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create goal.");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (goalId, nextStatus) => {
    try {
      const updated = await updateGoal(goalId, { status: nextStatus });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      await refreshShell();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update goal status.");
    }
  };

  const handleManualProgressChange = async (goalId, nextProgress) => {
    try {
      const updated = await updateGoal(goalId, { progress: Number(nextProgress) });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update progress.");
    }
  };

  const startEditing = (goal) => {
    setEditingId(goal.id);
    setEditTitle(goal.title);
    setEditDescription(goal.description || "");
    setEditTimeframe(goal.timeframe || "");
    setEditTargetDate(goal.target_date || "");
    setEditStatus(goal.status);
    setEditColor(goal.color);
  };

  const saveEdit = async (goalId) => {
    const cleaned = editTitle.trim();
    if (!cleaned) return;
    try {
      const updated = await updateGoal(goalId, {
        title: cleaned,
        description: editDescription.trim() || null,
        timeframe: editTimeframe.trim() || null,
        target_date: editTargetDate || null,
        status: editStatus,
        color: editColor,
      });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setEditingId(null);
      await refreshShell();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save goal.");
    }
  };

  const handleToggleArchive = async (goal) => {
    try {
      await updateGoal(goal.id, { is_archived: !goal.is_archived });
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update goal.");
    }
  };

  const handleDeleteGoal = async (goalId) => {
    try {
      await deleteGoal(goalId);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete goal.");
    }
  };

  const handleAddMilestone = async (e, goalId) => {
    e.preventDefault();
    const mTitle = (milestoneInputs[goalId] || "").trim();
    if (!mTitle) return;
    try {
      const updated = await addGoalMilestone(goalId, {
        title: mTitle,
        due_date: milestoneDueInputs[goalId] || null,
      });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: "" }));
      setMilestoneDueInputs((prev) => ({ ...prev, [goalId]: "" }));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to add milestone.");
    }
  };

  const handleToggleMilestone = async (goalId, milestone) => {
    try {
      const updated = await updateGoalMilestone(goalId, milestone.id, {
        is_completed: !milestone.is_completed,
      });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update milestone.");
    }
  };

  const handleDeleteMilestone = async (goalId, milestoneId) => {
    try {
      const updated = await deleteGoalMilestone(goalId, milestoneId);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete milestone.");
    }
  };

  const handleLinkExistingTask = async (goalId, taskIdValue) => {
    if (!taskIdValue) return;
    try {
      await updateTask(Number(taskIdValue), { goal_id: goalId });
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to link task.");
    }
  };

  const handleCreateLinkedTask = async (e, goalId) => {
    e.preventDefault();
    const taskTitle = (linkedTaskInputs[goalId] || "").trim();
    if (!taskTitle) return;
    try {
      await createTask({ title: taskTitle, goal_id: goalId });
      setLinkedTaskInputs((prev) => ({ ...prev, [goalId]: "" }));
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create linked task.");
    }
  };

  const handleToggleLinkedTask = async (task) => {
    try {
      await updateTask(task.id, { status: task.status === "done" ? "todo" : "done" });
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update task.");
    }
  };

  const handleUnlinkTask = async (taskId) => {
    try {
      await updateTask(taskId, { goal_id: null });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to unlink task.");
    }
  };

  const handleLinkExistingHabit = async (goalId, habitIdValue) => {
    if (!habitIdValue) return;
    try {
      await updateHabit(Number(habitIdValue), { goal_id: goalId });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to link habit.");
    }
  };

  const handleUnlinkHabit = async (habitId) => {
    try {
      await updateHabit(habitId, { goal_id: null });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to unlink habit.");
    }
  };

  const activeNonArchived = goals.filter((g) => !g.is_archived);
  const totalMilestones = activeNonArchived.reduce((acc, g) => acc + g.milestones_total, 0);
  const completedMilestones = activeNonArchived.reduce(
    (acc, g) => acc + g.milestones_completed,
    0
  );
  const avgProgress =
    activeNonArchived.length > 0
      ? Math.round(
          activeNonArchived.reduce((acc, g) => acc + g.progress_pct, 0) /
            activeNonArchived.length
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Goals &amp; Milestones</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Track time-bound objectives, measurable milestones, and linked tasks &amp; habits.
          </p>
        </div>

        <Button size="sm" onClick={() => setShowCreate((prev) => !prev)}>
          <Plus className="w-3.5 h-3.5" />
          <span>{showCreate ? "Close Form" : "New Goal"}</span>
        </Button>
      </div>

      {/* Summary bar */}
      {statusFilter !== "archived" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">Shown Goals</div>
            <div className="text-xl font-semibold tracking-tight mt-1">
              {activeNonArchived.length}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">Milestones Done</div>
            <div className="text-xl font-semibold tracking-tight mt-1">
              {completedMilestones}/{totalMilestones}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">Average Progress</div>
            <div className="text-xl font-semibold tracking-tight mt-1 text-[var(--accent-primary)]">
              {avgProgress}%
            </div>
          </Card>
        </div>
      )}

      {/* Create Goal Form */}
      {showCreate && (
        <Card className="p-5">
          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Create Time-Bound Goal</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Goal title (e.g., Launch LifeOS v1, Run a half marathon)..."
                  maxLength={160}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="sm:col-span-2">
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this matters or definition of success (optional)..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <input
                type="text"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                placeholder="Timeframe (e.g., Q4 2026, 90-Day Sprint)..."
                maxLength={64}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />

              <div className="flex items-center gap-2">
                <label className="text-xs text-[var(--text-muted)] shrink-0">Target Date:</label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                />
              </div>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>

              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                <option value="indigo">Indigo</option>
                <option value="emerald">Emerald</option>
                <option value="amber">Amber</option>
                <option value="rose">Rose</option>
                <option value="slate">Slate</option>
              </select>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Initial Milestones (optional, one per line)
                </label>
                <textarea
                  rows={3}
                  value={initialMilestones}
                  onChange={(e) => setInitialMilestones(e.target.value)}
                  placeholder={"Complete database schema\nShip API endpoints\nRun end-to-end verification"}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={creating || !title.trim()}>
                {creating ? "Creating..." : "Create Goal"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search goals..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      {/* Goals list */}
      <div className="space-y-4">
        {loading ? (
          <Card className="text-sm text-[var(--text-muted)]">Loading goals...</Card>
        ) : goals.length === 0 ? (
          <Card className="text-center py-10 text-sm text-[var(--text-muted)]">
            {statusFilter === "archived"
              ? "No archived goals."
              : "No goals match the current filter. Create your first time-bound goal above."}
          </Card>
        ) : (
          goals.map((goal) => {
            const palette = COLOR_STYLES[goal.color] || COLOR_STYLES.indigo;
            const isOverdue =
              goal.target_date && goal.status !== "completed" && goal.target_date < todayIso;
            const isDueToday =
              goal.target_date && goal.status !== "completed" && goal.target_date === todayIso;

            const unlinkedTasks = allTasks.filter((t) => t.goal_id !== goal.id);
            const unlinkedHabits = allHabits.filter((h) => h.goal_id !== goal.id);

            return (
              <Card key={goal.id} className="p-5 space-y-4">
                {editingId === goal.id ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm font-medium"
                    />
                    <textarea
                      rows={2}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={editTimeframe}
                        onChange={(e) => setEditTimeframe(e.target.value)}
                        placeholder="Timeframe (e.g. Q4 2026)"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      />
                      <input
                        type="date"
                        value={editTargetDate}
                        onChange={(e) => setEditTargetDate(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      />
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="paused">Paused</option>
                        <option value="completed">Completed</option>
                      </select>
                      <select
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      >
                        <option value="indigo">Indigo</option>
                        <option value="emerald">Emerald</option>
                        <option value="amber">Amber</option>
                        <option value="rose">Rose</option>
                        <option value="slate">Slate</option>
                      </select>

                      <div className="ml-auto flex gap-1.5">
                        <Button size="xs" onClick={() => saveEdit(goal.id)}>
                          Save
                        </Button>
                        <Button
                          size="xs"
                          variant="secondary"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Header row */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`} />
                          <h3 className="text-base font-semibold tracking-tight">{goal.title}</h3>
                          <Badge variant={STATUS_BADGES[goal.status] || "neutral"}>
                            {STATUS_LABELS[goal.status] || goal.status}
                          </Badge>
                          {goal.timeframe && <Badge variant="neutral">{goal.timeframe}</Badge>}
                          {goal.target_date && (
                            <Badge
                              variant={
                                isOverdue ? "danger" : isDueToday ? "warning" : "neutral"
                              }
                            >
                              <Calendar className="w-3 h-3" />
                              <span>
                                {isOverdue
                                  ? `Past Target (${goal.target_date})`
                                  : isDueToday
                                    ? "Target Today"
                                    : goal.target_date}
                              </span>
                            </Badge>
                          )}
                        </div>
                        {goal.description && (
                          <p className="text-xs text-[var(--text-secondary)] whitespace-pre-line">
                            {goal.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label="Goal status"
                          value={goal.status}
                          onChange={(e) => handleStatusChange(goal.id, e.target.value)}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                        >
                          <option value="not_started">Not Started</option>
                          <option value="in_progress">In Progress</option>
                          <option value="paused">Paused</option>
                          <option value="completed">Completed</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => startEditing(goal)}
                          title="Edit goal"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(goal)}
                          title={goal.is_archived ? "Restore goal" : "Archive goal"}
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          {goal.is_archived ? (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGoal(goal.id)}
                          title="Delete goal"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          {goal.has_milestones
                            ? `${goal.milestones_completed} of ${goal.milestones_total} milestones completed`
                            : "Manual progress"}
                        </span>
                        <span className="font-semibold">{goal.progress_pct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${palette.bar}`}
                          style={{ width: `${goal.progress_pct}%` }}
                        />
                      </div>
                      {!goal.has_milestones && !goal.is_archived && (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={goal.progress_pct}
                            onChange={(e) => handleManualProgressChange(goal.id, e.target.value)}
                            aria-label={`Progress for ${goal.title}`}
                            className="w-40 accent-[var(--accent-primary)] cursor-pointer"
                          />
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Adjust or add milestones below for automatic tracking
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Two-column bottom: Milestones & Linked Tasks/Habits */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
                      {/* Milestones */}
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Milestones
                        </div>

                        {goal.milestones.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            No milestones yet. Break this goal into measurable steps below.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {goal.milestones.map((ms) => (
                              <div
                                key={ms.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMilestone(goal.id, ms)}
                                    aria-label={`Toggle milestone ${ms.title}`}
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                      ms.is_completed
                                        ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                                        : "border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                                    }`}
                                  >
                                    {ms.is_completed && <Check className="w-3 h-3" />}
                                  </button>
                                  <span
                                    className={`text-xs truncate ${
                                      ms.is_completed
                                        ? "line-through text-[var(--text-muted)]"
                                        : "text-[var(--text-primary)]"
                                    }`}
                                  >
                                    {ms.title}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {ms.due_date && (
                                    <span className="text-[10px] text-[var(--text-muted)]">
                                      {ms.due_date}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMilestone(goal.id, ms.id)}
                                    title="Remove milestone"
                                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--accent-danger)] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {!goal.is_archived && (
                          <form
                            onSubmit={(e) => handleAddMilestone(e, goal.id)}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={milestoneInputs[goal.id] || ""}
                              onChange={(e) =>
                                setMilestoneInputs((prev) => ({
                                  ...prev,
                                  [goal.id]: e.target.value,
                                }))
                              }
                              placeholder="Add milestone..."
                              maxLength={200}
                              className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                            />
                            <input
                              type="date"
                              value={milestoneDueInputs[goal.id] || ""}
                              onChange={(e) =>
                                setMilestoneDueInputs((prev) => ({
                                  ...prev,
                                  [goal.id]: e.target.value,
                                }))
                              }
                              title="Optional milestone due date"
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs"
                            />
                            <Button
                              type="submit"
                              size="xs"
                              variant="secondary"
                              disabled={!(milestoneInputs[goal.id] || "").trim()}
                            >
                              Add
                            </Button>
                          </form>
                        )}
                      </div>

                      {/* Linked Tasks & Habits */}
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Linked Tasks &amp; Habits</span>
                        </div>

                        {goal.linked_tasks.length === 0 && goal.linked_habits.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            No tasks or habits linked yet. Connect daily execution below.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {goal.linked_tasks.map((task) => (
                              <div
                                key={`task-${task.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleLinkedTask(task)}
                                    aria-label={`Toggle task ${task.title}`}
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                      task.status === "done"
                                        ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                                        : "border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                                    }`}
                                  >
                                    {task.status === "done" && <Check className="w-3 h-3" />}
                                  </button>
                                  <CheckSquare className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                                  <span
                                    className={`text-xs truncate ${
                                      task.status === "done"
                                        ? "line-through text-[var(--text-muted)]"
                                        : ""
                                    }`}
                                  >
                                    {task.title}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleUnlinkTask(task.id)}
                                  title="Unlink task from goal"
                                  className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                                >
                                  <Unlink className="w-3 h-3" />
                                </button>
                              </div>
                            ))}

                            {goal.linked_habits.map((habit) => (
                              <div
                                key={`habit-${habit.id}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Flame className="w-3.5 h-3.5 text-[var(--accent-success)] shrink-0" />
                                  <span className="text-xs truncate">{habit.name}</span>
                                  <Badge variant="neutral">{habit.cadence}</Badge>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleUnlinkHabit(habit.id)}
                                  title="Unlink habit from goal"
                                  className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                                >
                                  <Unlink className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {!goal.is_archived && (
                          <div className="space-y-1.5">
                            <form
                              onSubmit={(e) => handleCreateLinkedTask(e, goal.id)}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={linkedTaskInputs[goal.id] || ""}
                                onChange={(e) =>
                                  setLinkedTaskInputs((prev) => ({
                                    ...prev,
                                    [goal.id]: e.target.value,
                                  }))
                                }
                                placeholder="New task for this goal..."
                                maxLength={240}
                                className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                              />
                              <Button
                                type="submit"
                                size="xs"
                                variant="secondary"
                                disabled={!(linkedTaskInputs[goal.id] || "").trim()}
                              >
                                + Task
                              </Button>
                            </form>

                            <div className="flex flex-wrap gap-1.5">
                              {unlinkedTasks.length > 0 && (
                                <select
                                  value=""
                                  onChange={(e) => handleLinkExistingTask(goal.id, e.target.value)}
                                  className="flex-1 min-w-[140px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                                >
                                  <option value="">Link existing task...</option>
                                  {unlinkedTasks.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.title}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {unlinkedHabits.length > 0 && (
                                <select
                                  value=""
                                  onChange={(e) => handleLinkExistingHabit(goal.id, e.target.value)}
                                  className="flex-1 min-w-[140px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                                >
                                  <option value="">Link existing habit...</option>
                                  {unlinkedHabits.map((h) => (
                                    <option key={h.id} value={h.id}>
                                      {h.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
