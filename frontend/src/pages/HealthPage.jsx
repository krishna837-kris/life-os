import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Droplets,
  Dumbbell,
  Footprints,
  HeartPulse,
  Moon,
  Pencil,
  Plus,
  Scale,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  createWorkout,
  deleteHealthLog,
  deleteWorkout,
  fetchHealthSummary,
  getLocalIsoDate,
  listHealthLogs,
  listWorkouts,
  updateWorkout,
  upsertHealthLog,
} from "../services/lifeos";

const WORKOUT_TYPES = [
  { id: "strength", label: "Strength" },
  { id: "cardio", label: "Cardio" },
  { id: "walk", label: "Walk" },
  { id: "mobility", label: "Mobility" },
  { id: "sport", label: "Sport" },
  { id: "other", label: "Other" },
];

const INTENSITY_VARIANT = {
  low: "neutral",
  moderate: "indigo",
  high: "warning",
};

function toNullableNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export default function HealthPage() {
  const { refreshShell } = useWorkspace();
  const today = getLocalIsoDate();

  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Daily log form state
  const [logDate, setLogDate] = useState(today);
  const [sleepHours, setSleepHours] = useState("");
  const [sleepQuality, setSleepQuality] = useState("");
  const [steps, setSteps] = useState("");
  const [waterMl, setWaterMl] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [restingHr, setRestingHr] = useState("");
  const [energyRating, setEnergyRating] = useState("");
  const [logNotes, setLogNotes] = useState("");
  const [savingLog, setSavingLog] = useState(false);

  // Workout create state
  const [workoutDate, setWorkoutDate] = useState(today);
  const [workoutTitle, setWorkoutTitle] = useState("");
  const [workoutType, setWorkoutType] = useState("strength");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [intensity, setIntensity] = useState("moderate");
  const [caloriesBurned, setCaloriesBurned] = useState("");
  const [workoutNotes, setWorkoutNotes] = useState("");
  const [creatingWorkout, setCreatingWorkout] = useState(false);

  // Workout edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState(today);
  const [editType, setEditType] = useState("strength");
  const [editDuration, setEditDuration] = useState("45");
  const [editIntensity, setEditIntensity] = useState("moderate");
  const [editCalories, setEditCalories] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const populateLogForm = useCallback((entry) => {
    setSleepHours(entry?.sleep_hours ?? "");
    setSleepQuality(entry?.sleep_quality ?? "");
    setSteps(entry?.steps ?? "");
    setWaterMl(entry?.water_ml ?? "");
    setWeightKg(entry?.weight_kg ?? "");
    setRestingHr(entry?.resting_hr ?? "");
    setEnergyRating(entry?.energy_rating ?? "");
    setLogNotes(entry?.notes ?? "");
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, logList, workoutList] = await Promise.all([
        fetchHealthSummary(today),
        listHealthLogs({ limit: 14 }),
        listWorkouts({ workoutType: typeFilter, limit: 100 }),
      ]);
      setSummary(summaryData);
      setLogs(logList);
      setWorkouts(workoutList);
      const match = logList.find((l) => l.log_date === logDate);
      populateLogForm(match || null);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load health data.");
    } finally {
      setLoading(false);
    }
  }, [today, typeFilter, logDate, populateLogForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectLogDate = (nextDate) => {
    setLogDate(nextDate);
    setNotice(null);
    const match = logs.find((l) => l.log_date === nextDate);
    populateLogForm(match || null);
  };

  const handleSaveLog = async (e) => {
    e.preventDefault();
    setSavingLog(true);
    setError(null);
    setNotice(null);
    try {
      await upsertHealthLog(logDate, {
        sleep_hours: toNullableNumber(sleepHours),
        sleep_quality: toNullableNumber(sleepQuality),
        steps: toNullableNumber(steps),
        water_ml: toNullableNumber(waterMl),
        weight_kg: toNullableNumber(weightKg),
        resting_hr: toNullableNumber(restingHr),
        energy_rating: toNullableNumber(energyRating),
        notes: logNotes.trim() || null,
      });
      setNotice(`Saved daily metrics for ${logDate}.`);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save daily log.");
    } finally {
      setSavingLog(false);
    }
  };

  const handleDeleteLog = async (targetDate) => {
    try {
      await deleteHealthLog(targetDate);
      if (targetDate === logDate) {
        populateLogForm(null);
      }
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete log.");
    }
  };

  const handleCreateWorkout = async (e) => {
    e.preventDefault();
    const cleaned = workoutTitle.trim();
    if (!cleaned) return;
    setCreatingWorkout(true);
    setError(null);
    try {
      await createWorkout({
        workout_date: workoutDate,
        title: cleaned,
        workout_type: workoutType,
        duration_minutes: Number(durationMinutes) || 30,
        intensity,
        calories_burned: toNullableNumber(caloriesBurned),
        notes: workoutNotes.trim() || null,
      });
      setWorkoutTitle("");
      setCaloriesBurned("");
      setWorkoutNotes("");
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to log workout.");
    } finally {
      setCreatingWorkout(false);
    }
  };

  const startEditingWorkout = (w) => {
    setEditingId(w.id);
    setEditTitle(w.title);
    setEditDate(w.workout_date);
    setEditType(w.workout_type);
    setEditDuration(String(w.duration_minutes));
    setEditIntensity(w.intensity);
    setEditCalories(w.calories_burned ?? "");
    setEditNotes(w.notes ?? "");
  };

  const saveEditWorkout = async (workoutId) => {
    const cleaned = editTitle.trim();
    if (!cleaned) return;
    try {
      await updateWorkout(workoutId, {
        title: cleaned,
        workout_date: editDate,
        workout_type: editType,
        duration_minutes: Number(editDuration) || 30,
        intensity: editIntensity,
        calories_burned: toNullableNumber(editCalories),
        notes: editNotes.trim() || null,
      });
      setEditingId(null);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update workout.");
    }
  };

  const handleDeleteWorkout = async (workoutId) => {
    try {
      await deleteWorkout(workoutId);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete workout.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Health &amp; Fitness</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Track workouts, sleep quality, steps, hydration, and daily wellness metrics.
        </p>
      </div>

      {/* KPI summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          icon={Dumbbell}
          label="Workouts (This Week)"
          value={summary ? `${summary.workouts_this_week}` : "—"}
          hint={
            summary
              ? `${summary.workout_minutes_this_week} min · ${summary.workouts_last_30_days} in 30d`
              : "Loading..."
          }
        />
        <SummaryCard
          icon={Moon}
          label="Avg Sleep (7d)"
          value={summary?.avg_sleep_hours_7d != null ? `${summary.avg_sleep_hours_7d}h` : "—"}
          hint={summary?.today_log_exists ? "Logged today" : "No log yet today"}
        />
        <SummaryCard
          icon={Footprints}
          label="Avg Steps (7d)"
          value={
            summary?.avg_steps_7d != null ? summary.avg_steps_7d.toLocaleString() : "—"
          }
          hint={summary?.avg_energy_7d != null ? `Avg energy ${summary.avg_energy_7d}/5` : "Log daily steps"}
        />
        <SummaryCard
          icon={Scale}
          label="Latest Weight"
          value={summary?.latest_weight_kg != null ? `${summary.latest_weight_kg} kg` : "—"}
          hint={summary?.latest_resting_hr != null ? `Resting HR ${summary.latest_resting_hr} bpm` : "No vitals yet"}
        />
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[var(--accent-success)]/30 bg-[var(--accent-success)]/5 px-4 py-2.5 text-sm text-[var(--accent-success)]">
          {notice}
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Sleep & Biometrics */}
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold">Daily Sleep &amp; Metrics</h2>
            </div>
            <input
              type="date"
              value={logDate}
              onChange={(e) => handleSelectLogDate(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
            />
          </div>

          <form onSubmit={handleSaveLog} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Sleep (hrs)">
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="24"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  placeholder="7.5"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </Field>
              <Field label="Sleep Quality (1–5)">
                <select
                  value={sleepQuality}
                  onChange={(e) => setSleepQuality(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Steps">
                <input
                  type="number"
                  min="0"
                  max="200000"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  placeholder="8500"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </Field>
              <Field label="Water (mL)">
                <input
                  type="number"
                  min="0"
                  max="20000"
                  step="100"
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                  placeholder="2500"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </Field>

              <Field label="Weight (kg)">
                <input
                  type="number"
                  step="0.1"
                  min="10"
                  max="500"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="72.4"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </Field>
              <Field label="Resting HR (bpm)">
                <input
                  type="number"
                  min="25"
                  max="240"
                  value={restingHr}
                  onChange={(e) => setRestingHr(e.target.value)}
                  placeholder="58"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </Field>
            </div>

            <Field label="Physical Energy (1–5)">
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setEnergyRating(Number(energyRating) === n ? "" : n)}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      Number(energyRating) === n
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Notes">
              <textarea
                rows={2}
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="Sleep notes, soreness, recovery check-in..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </Field>

            <Button type="submit" size="sm" disabled={savingLog} className="w-full">
              {savingLog ? "Saving..." : `Save Metrics for ${logDate}`}
            </Button>
          </form>
        </Card>

        {/* Workout Logger & List */}
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold">Workouts</h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{workouts.length} logged</span>
          </div>

          <form onSubmit={handleCreateWorkout} className="space-y-2.5 rounded-xl bg-[var(--bg-subtle)] p-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={workoutTitle}
                onChange={(e) => setWorkoutTitle(e.target.value)}
                placeholder="Log workout (e.g., Upper Body Strength, 5K Run)..."
                maxLength={160}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <Button type="submit" size="sm" disabled={creatingWorkout || !workoutTitle.trim()}>
                <Plus className="w-3.5 h-3.5" />
                <span>Log</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={workoutDate}
                onChange={(e) => setWorkoutDate(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
              />
              <select
                value={workoutType}
                onChange={(e) => setWorkoutType(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
              >
                {WORKOUT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                max="720"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="Min"
                className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
              />
              <select
                value={intensity}
                onChange={(e) => setIntensity(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
              <input
                type="number"
                min="0"
                max="10000"
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(e.target.value)}
                placeholder="kcal (opt)"
                className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
              />
            </div>
            <input
              type="text"
              value={workoutNotes}
              onChange={(e) => setWorkoutNotes(e.target.value)}
              placeholder="Optional session notes (sets, pace, distance)..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </form>

          {/* Filter pills */}
          <div className="flex flex-wrap gap-1.5">
            {[{ id: "all", label: "All" }, ...WORKOUT_TYPES].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  typeFilter === t.id
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="text-sm text-[var(--text-muted)] py-6 text-center">
              Loading workouts...
            </div>
          ) : workouts.length === 0 ? (
            <div className="text-sm text-[var(--text-muted)] py-8 text-center">
              No workouts logged yet. Add your first session above.
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {workouts.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  {editingId === w.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                        />
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                        >
                          {WORKOUT_TYPES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          max="720"
                          value={editDuration}
                          onChange={(e) => setEditDuration(e.target.value)}
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                        />
                        <select
                          value={editIntensity}
                          onChange={(e) => setEditIntensity(e.target.value)}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                        >
                          <option value="low">Low</option>
                          <option value="moderate">Moderate</option>
                          <option value="high">High</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          value={editCalories}
                          onChange={(e) => setEditCalories(e.target.value)}
                          placeholder="kcal"
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Notes..."
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <Button size="xs" onClick={() => saveEditWorkout(w.id)}>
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
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold">{w.title}</span>
                          <Badge variant="neutral" className="capitalize">
                            {w.workout_type}
                          </Badge>
                          <Badge variant={INTENSITY_VARIANT[w.intensity] || "neutral"} className="capitalize">
                            {w.intensity}
                          </Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--text-muted)]">
                          <span>{w.workout_date}</span>
                          <span>{w.duration_minutes} min</span>
                          {w.calories_burned != null && <span>{w.calories_burned} kcal</span>}
                        </div>
                        {w.notes && (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">{w.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditingWorkout(w)}
                          title="Edit workout"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWorkout(w.id)}
                          title="Delete workout"
                          className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent 14-day sleep & activity log table */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-semibold">Recent Daily Logs</h2>
        </div>

        {logs.length === 0 ? (
          <div className="text-sm text-[var(--text-muted)] py-6 text-center">
            No daily health logs recorded yet. Use the form above to capture sleep, steps, and energy.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 px-3 font-medium">Sleep</th>
                  <th className="py-2 px-3 font-medium">Steps</th>
                  <th className="py-2 px-3 font-medium">Water</th>
                  <th className="py-2 px-3 font-medium">Weight</th>
                  <th className="py-2 px-3 font-medium">RHR</th>
                  <th className="py-2 px-3 font-medium">Energy</th>
                  <th className="py-2 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {logs.map((entry) => (
                  <tr
                    key={entry.log_date}
                    className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                  >
                    <td className="py-2 pr-3 font-medium whitespace-nowrap">{entry.log_date}</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.sleep_hours != null ? (
                        <div className="flex items-center gap-2">
                          <span>{entry.sleep_hours}h</span>
                          <div className="w-14 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent-primary)]"
                              style={{ width: `${Math.min(100, (entry.sleep_hours / 9) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.steps != null ? entry.steps.toLocaleString() : "—"}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.water_ml != null ? (
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3 text-sky-500" />
                          {entry.water_ml} mL
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.weight_kg != null ? `${entry.weight_kg} kg` : "—"}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.resting_hr != null ? `${entry.resting_hr} bpm` : "—"}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.energy_rating != null ? `${entry.energy_rating}/5` : "—"}
                    </td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSelectLogDate(entry.log_date)}
                          title="Load into editor"
                          className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(entry.log_date)}
                          title="Delete log"
                          className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, hint }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>
        <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
      </div>
      <div className="text-xl font-semibold tracking-tight mt-1">{value}</div>
      <div className="text-xs text-[var(--text-secondary)] mt-1 truncate">{hint}</div>
    </Card>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-[var(--text-muted)]">{label}</span>
      {children}
    </label>
  );
}
