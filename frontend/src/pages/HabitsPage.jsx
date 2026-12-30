import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Pencil,
  Plus,
  Target,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  createHabit,
  deleteHabit,
  listGoals,
  listHabits,
  toggleHabitCheckIn,
  updateHabit,
} from "../services/lifeos";

const COLOR_STYLES = {
  emerald: {
    dot: "bg-emerald-500",
    cell: "bg-emerald-500 border-emerald-500",
    button: "bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white",
  },
  indigo: {
    dot: "bg-indigo-500",
    cell: "bg-indigo-500 border-indigo-500",
    button: "bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white",
  },
  amber: {
    dot: "bg-amber-500",
    cell: "bg-amber-500 border-amber-500",
    button: "bg-amber-600 hover:bg-amber-700 border-amber-600 text-white",
  },
  rose: {
    dot: "bg-rose-500",
    cell: "bg-rose-500 border-rose-500",
    button: "bg-rose-600 hover:bg-rose-700 border-rose-600 text-white",
  },
  slate: {
    dot: "bg-slate-500",
    cell: "bg-slate-500 border-slate-500",
    button: "bg-slate-600 hover:bg-slate-700 border-slate-600 text-white",
  },
};

export default function HabitsPage() {
  const { refreshShell } = useWorkspace();

  const [habits, setHabits] = useState([]);
  const [goals, setGoals] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [historyDays, setHistoryDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Create form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cadence, setCadence] = useState("daily");
  const [targetPerWeek, setTargetPerWeek] = useState(3);
  const [color, setColor] = useState("emerald");
  const [goalId, setGoalId] = useState("");
  const [creating, setCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCadence, setEditCadence] = useState("daily");
  const [editTargetPerWeek, setEditTargetPerWeek] = useState(7);
  const [editColor, setEditColor] = useState("emerald");
  const [editGoalId, setEditGoalId] = useState("");

  const loadHabits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, goalList] = await Promise.all([
        listHabits({
          includeArchived: showArchived,
          historyDays,
        }),
        listGoals({ includeArchived: false }),
      ]);
      setHabits(data);
      setGoals(goalList);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load habits.");
    } finally {
      setLoading(false);
    }
  }, [showArchived, historyDays]);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    setCreating(true);
    try {
      await createHabit({
        name: cleaned,
        description: description.trim() || null,
        cadence,
        target_per_week: cadence === "daily" ? 7 : Number(targetPerWeek),
        color,
        goal_id: goalId ? Number(goalId) : null,
      });
      setName("");
      setDescription("");
      setGoalId("");
      await Promise.all([loadHabits(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create habit.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleDate = async (habitId, logDate = null) => {
    try {
      const updated = await toggleHabitCheckIn(
        habitId,
        logDate ? { log_date: logDate } : {},
        undefined,
        historyDays
      );
      if (updated.recent_days?.length === historyDays) {
        setHabits((prev) => prev.map((h) => (h.id === habitId ? updated : h)));
      } else {
        await loadHabits();
      }
      await refreshShell();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update check-in.");
    }
  };

  const startEditing = (habit) => {
    setEditingId(habit.id);
    setEditName(habit.name);
    setEditDescription(habit.description || "");
    setEditCadence(habit.cadence);
    setEditTargetPerWeek(habit.target_per_week);
    setEditColor(habit.color);
    setEditGoalId(habit.goal_id ? String(habit.goal_id) : "");
  };

  const saveEdit = async (habitId) => {
    const cleaned = editName.trim();
    if (!cleaned) return;
    try {
      await updateHabit(habitId, {
        name: cleaned,
        description: editDescription.trim() || null,
        cadence: editCadence,
        target_per_week: editCadence === "daily" ? 7 : Number(editTargetPerWeek),
        color: editColor,
        goal_id: editGoalId ? Number(editGoalId) : null,
      });
      setEditingId(null);
      await Promise.all([loadHabits(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save habit.");
    }
  };

  const handleToggleArchive = async (habit) => {
    try {
      await updateHabit(habit.id, { is_archived: !habit.is_archived });
      await Promise.all([loadHabits(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update habit.");
    }
  };

  const handleDelete = async (habitId) => {
    try {
      await deleteHabit(habitId);
      await Promise.all([loadHabits(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete habit.");
    }
  };

  const visibleHabits = showArchived
    ? habits.filter((h) => h.is_archived)
    : habits.filter((h) => !h.is_archived);
  const activeHabits = habits.filter((h) => !h.is_archived);
  const completedTodayCount = activeHabits.filter((h) => h.completed_today).length;
  const completionPct =
    activeHabits.length > 0 ? Math.round((completedTodayCount / activeHabits.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Habits &amp; Routines</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Build daily and weekly consistency with streaks and 30-day heatmap tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            {[14, 30].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setHistoryDays(days)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  historyDays === days
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {days}d
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              !showArchived
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showArchived
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            Archived
          </button>
          </div>
        </div>
      </div>

      {/* Today's progress summary */}
      {!showArchived && (
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium mb-2">
            <span className="text-[var(--text-secondary)]">Today&apos;s Habit Progress</span>
            <span className="text-[var(--text-primary)]">
              {completedTodayCount} / {activeHabits.length} completed ({completionPct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent-success)] transition-all duration-200"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </Card>
      )}

      {/* Create habit card */}
      {!showArchived && (
        <Card className="p-4">
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="New habit (e.g., 30m Morning Walk, Read 20 pages)..."
                maxLength={120}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <Button type="submit" size="sm" disabled={creating || !name.trim()}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Habit</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional cue or short description..."
                maxLength={300}
                className="flex-1 min-w-[200px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
              />

              <select
                value={cadence}
                onChange={(e) => setCadence(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>

              {cadence === "weekly" && (
                <select
                  value={targetPerWeek}
                  onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}x / week
                    </option>
                  ))}
                </select>
              )}

              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
              >
                <option value="emerald">Emerald</option>
                <option value="indigo">Indigo</option>
                <option value="amber">Amber</option>
                <option value="rose">Rose</option>
                <option value="slate">Slate</option>
              </select>

              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
              >
                <option value="">No Goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </form>
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      {/* Habits list */}
      <div className="space-y-3">
        {loading ? (
          <Card className="text-sm text-[var(--text-muted)]">Loading habits...</Card>
        ) : visibleHabits.length === 0 ? (
          <Card className="text-center py-10 text-sm text-[var(--text-muted)]">
            {showArchived
              ? "No archived habits."
              : "No active habits yet. Add your first daily or weekly routine above."}
          </Card>
        ) : (
          visibleHabits.map((habit) => {
            const palette = COLOR_STYLES[habit.color] || COLOR_STYLES.emerald;
            const unit = habit.cadence === "weekly" ? "w" : "d";

            return (
              <Card key={habit.id} className="p-4">
                {editingId === habit.id ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={editCadence}
                        onChange={(e) => setEditCadence(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                      </select>
                      {editCadence === "weekly" && (
                        <select
                          value={editTargetPerWeek}
                          onChange={(e) => setEditTargetPerWeek(Number(e.target.value))}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              {n}x / week
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      >
                        <option value="emerald">Emerald</option>
                        <option value="indigo">Indigo</option>
                        <option value="amber">Amber</option>
                        <option value="rose">Rose</option>
                        <option value="slate">Slate</option>
                      </select>
                      <select
                        value={editGoalId}
                        onChange={(e) => setEditGoalId(e.target.value)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                      >
                        <option value="">No Goal</option>
                        {goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))}
                      </select>

                      <div className="ml-auto flex gap-1.5">
                        <Button size="xs" onClick={() => saveEdit(habit.id)}>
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
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {!habit.is_archived && (
                          <button
                            type="button"
                            onClick={() => handleToggleDate(habit.id)}
                            aria-label={`Check in ${habit.name} for today`}
                            className={`mt-0.5 px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                              habit.completed_today
                                ? palette.button
                                : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{habit.completed_today ? "Done Today" : "Check In"}</span>
                          </button>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${palette.dot}`} />
                            <h3 className="text-sm font-semibold truncate">{habit.name}</h3>
                          </div>
                          {habit.description && (
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                              {habit.description}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Badge variant="neutral">
                              {habit.cadence === "weekly"
                                ? `${habit.weekly_completions}/${habit.target_per_week} this week`
                                : "Daily"}
                            </Badge>
                            <Badge variant={habit.current_streak > 0 ? "success" : "neutral"}>
                              <Flame className="w-3 h-3" />
                              <span>
                                {habit.current_streak}
                                {unit} streak
                              </span>
                            </Badge>
                            <Badge variant="neutral">
                              <Trophy className="w-3 h-3" />
                              <span>
                                Best: {habit.best_streak}
                                {unit}
                              </span>
                            </Badge>
                            {habit.goal && (
                              <Badge variant="indigo">
                                <Target className="w-3 h-3" />
                                <span>{habit.goal.title}</span>
                              </Badge>
                            )}
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {habit.completions_last_30_days}/30d
                              {habit.cadence === "daily"
                                ? ` (${Math.round((habit.completions_last_30_days / 30) * 100)}%)`
                                : ""}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditing(habit)}
                          title="Edit habit"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(habit)}
                          title={habit.is_archived ? "Restore habit" : "Archive habit"}
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          {habit.is_archived ? (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(habit.id)}
                          title="Delete habit"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive 14-day / 30-day consistency heatmap */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                        Last {habit.recent_days.length} days
                      </span>
                      <div
                        className={`grid gap-1 ${
                          habit.recent_days.length > 14
                            ? "grid-cols-10 sm:grid-cols-15"
                            : "grid-cols-7 sm:grid-cols-14"
                        }`}
                      >
                        {habit.recent_days.map((day) => (
                          <button
                            key={day.log_date}
                            type="button"
                            disabled={habit.is_archived}
                            onClick={() => handleToggleDate(habit.id, day.log_date)}
                            title={`${day.log_date}: ${day.completed ? "Completed" : "Not completed"} (click to toggle)`}
                            className={`w-4.5 h-4.5 rounded-[4px] border transition-colors cursor-pointer disabled:cursor-default ${
                              day.completed
                                ? palette.cell
                                : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
