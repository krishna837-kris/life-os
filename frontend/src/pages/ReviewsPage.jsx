import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Flame,
  HeartPulse,
  RefreshCw,
  Sparkles,
  Star,
  Target,
  Trash2,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  deleteReview,
  generateReview,
  getLocalIsoDate,
  listReviews,
  previewReviewSnapshot,
  updateReview,
} from "../services/lifeos";

function shiftIsoDate(isoDate, periodType, direction) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (periodType === "monthly") {
    dt.setMonth(dt.getMonth() + direction);
  } else {
    dt.setDate(dt.getDate() + direction * 7);
  }
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, "0");
  const nd = String(dt.getDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export default function ReviewsPage() {
  const { refreshShell } = useWorkspace();

  const [periodType, setPeriodType] = useState("weekly");
  const [referenceDate, setReferenceDate] = useState(getLocalIsoDate());
  const [archiveFilter, setArchiveFilter] = useState("all");

  const [reviews, setReviews] = useState([]);
  const [previewSnapshot, setPreviewSnapshot] = useState(null);
  const [activeReview, setActiveReview] = useState(null);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Editor state
  const [editTitle, setEditTitle] = useState("");
  const [editStatus, setEditStatus] = useState("draft");
  const [editRating, setEditRating] = useState(null);
  const [editHighlights, setEditHighlights] = useState("");
  const [editChallenges, setEditChallenges] = useState("");
  const [editLessons, setEditLessons] = useState("");
  const [editNextFocus, setEditNextFocus] = useState("");

  const loadEditorFromReview = useCallback((review) => {
    setActiveReview(review);
    if (!review) return;
    setEditTitle(review.title);
    setEditStatus(review.status);
    setEditRating(review.overall_rating);
    setEditHighlights(review.highlights || "");
    setEditChallenges(review.challenges || "");
    setEditLessons(review.lessons_learned || "");
    setEditNextFocus(review.next_focus || "");
  }, []);

  const loadReviews = useCallback(async () => {
    const data = await listReviews({ periodType: archiveFilter });
    setReviews(data);
    return data;
  }, [archiveFilter]);

  const loadPreview = useCallback(async () => {
    const snap = await previewReviewSnapshot({ periodType, referenceDate });
    setPreviewSnapshot(snap);
  }, [periodType, referenceDate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await Promise.all([loadReviews(), loadPreview()]);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.detail || err.message || "Failed to load reviews.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadReviews, loadPreview]);

  const handleGenerateOrOpen = async () => {
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const review = await generateReview({ periodType, referenceDate });
      loadEditorFromReview(review);
      await Promise.all([loadReviews(), refreshShell()]);
      setNotice(
        `Opened ${review.period_type} review for ${review.period_start} to ${review.period_end}.`
      );
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to generate review.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async ({ refreshSnapshot = false, markStatus = null } = {}) => {
    if (!activeReview) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const nextStatus = markStatus || editStatus;
      const updated = await updateReview(activeReview.id, {
        title: editTitle.trim() || activeReview.title,
        status: nextStatus,
        overall_rating: editRating,
        highlights: editHighlights,
        challenges: editChallenges,
        lessons_learned: editLessons,
        next_focus: editNextFocus,
        refresh_snapshot: refreshSnapshot,
      });
      loadEditorFromReview(updated);
      await Promise.all([loadReviews(), refreshShell()]);
      setNotice(
        refreshSnapshot
          ? "Roll-up snapshot refreshed and review saved."
          : nextStatus === "completed"
            ? "Review marked as completed."
            : "Review draft saved."
      );
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save review.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (reviewId) => {
    try {
      await deleteReview(reviewId);
      if (activeReview?.id === reviewId) {
        setActiveReview(null);
      }
      await Promise.all([loadReviews(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete review.");
    }
  };

  const displayedSnapshot = activeReview ? activeReview.snapshot : previewSnapshot;

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Weekly &amp; Monthly Reviews</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Roll up check-ins, tasks, habits, goals, journal notes, and health logs into focused
            retrospectives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            {["weekly", "monthly"].map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => {
                  setPeriodType(pt);
                  setActiveReview(null);
                  setNotice(null);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  periodType === pt
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {pt}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5">
            <button
              type="button"
              onClick={() => {
                setReferenceDate((prev) => shiftIsoDate(prev, periodType, -1));
                setActiveReview(null);
              }}
              className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Previous period"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setReferenceDate(getLocalIsoDate());
                setActiveReview(null);
              }}
              className="px-2 py-1 text-xs font-medium hover:bg-[var(--bg-subtle)] rounded cursor-pointer"
            >
              {previewSnapshot
                ? `${previewSnapshot.period_start} → ${previewSnapshot.period_end}`
                : referenceDate}
            </button>
            <button
              type="button"
              onClick={() => {
                setReferenceDate((prev) => shiftIsoDate(prev, periodType, 1));
                setActiveReview(null);
              }}
              className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Next period"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <Button size="sm" onClick={handleGenerateOrOpen} disabled={generating}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>{generating ? "Generating..." : "Open / Generate Review"}</span>
          </Button>
        </div>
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

      {/* Roll-up Snapshot Grid */}
      {displayedSnapshot && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold">
                {activeReview ? "Review Roll-Up Snapshot" : "Live Period Preview"} (
                {displayedSnapshot.period_start} to {displayedSnapshot.period_end})
              </h2>
              <Badge variant="neutral">{displayedSnapshot.days_in_period} days</Badge>
            </div>
            {activeReview && (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => handleSave({ refreshSnapshot: true })}
                disabled={saving}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh Snapshot</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <RollupStat
              icon={CheckCircle2}
              label="Check-ins"
              value={`${displayedSnapshot.checkins_completed}/${displayedSnapshot.days_in_period}`}
              hint={
                displayedSnapshot.avg_checkin_energy != null
                  ? `Avg energy ${displayedSnapshot.avg_checkin_energy}/5`
                  : `${displayedSnapshot.priorities_completed} priorities done`
              }
            />
            <RollupStat
              icon={CheckSquare}
              label="Tasks Done"
              value={String(displayedSnapshot.tasks_completed)}
              hint={`${displayedSnapshot.tasks_created} created · ${displayedSnapshot.tasks_open_due} open due`}
            />
            <RollupStat
              icon={Flame}
              label="Habits"
              value={`${displayedSnapshot.habit_completion_rate}%`}
              hint={`${displayedSnapshot.habit_checkins_total} check-ins (${displayedSnapshot.active_habits_count} active)`}
            />
            <RollupStat
              icon={Target}
              label="Goals"
              value={`${displayedSnapshot.avg_goal_progress_pct}%`}
              hint={`${displayedSnapshot.milestones_completed} milestones · ${displayedSnapshot.goals_completed} done`}
            />
            <RollupStat
              icon={BookOpen}
              label="Journal"
              value={String(displayedSnapshot.journal_entries_count)}
              hint={`${displayedSnapshot.journal_words_total.toLocaleString()} words`}
            />
            <RollupStat
              icon={HeartPulse}
              label="Health"
              value={`${displayedSnapshot.workouts_count} wkouts`}
              hint={
                displayedSnapshot.avg_sleep_hours != null
                  ? `${displayedSnapshot.workout_minutes_total}m · ${displayedSnapshot.avg_sleep_hours}h sleep`
                  : `${displayedSnapshot.workout_minutes_total} min active`
              }
            />
          </div>

          {displayedSnapshot.top_journal_tags?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[var(--text-muted)]">Top tags:</span>
              {displayedSnapshot.top_journal_tags.map((tag) => (
                <Badge key={tag} variant="indigo">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Main Split: Reflection Editor + Saved Archive */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 space-y-4">
          {!activeReview ? (
            <div className="py-12 text-center space-y-3">
              <CalendarRange className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Select a saved review or generate one for this period
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                The preview above updates live as you log check-ins, tasks, habits, goals, journal
                notes, and workouts. Click &ldquo;Open / Generate Review&rdquo; to write your
                reflection and save a snapshot.
              </p>
              <Button size="sm" onClick={handleGenerateOrOpen} disabled={generating}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Start {periodType === "monthly" ? "Monthly" : "Weekly"} Review</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-semibold focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <Badge variant={editStatus === "completed" ? "success" : "neutral"} className="capitalize self-start sm:self-center">
                  {editStatus}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--text-muted)]">Overall Rating:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setEditRating(editRating === n ? null : n)}
                    className={`px-2.5 py-1 rounded-lg border text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      editRating === n
                        ? "bg-amber-500 text-white border-amber-500"
                        : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <Star className="w-3 h-3" />
                    <span>{n}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <ReflectionBox
                  label="Highlights & Wins"
                  value={editHighlights}
                  onChange={setEditHighlights}
                  placeholder="What went well? What are you proud of finishing?"
                />
                <ReflectionBox
                  label="Challenges & Blockers"
                  value={editChallenges}
                  onChange={setEditChallenges}
                  placeholder="Where did you stall, lose energy, or get distracted?"
                />
                <ReflectionBox
                  label="Lessons Learned"
                  value={editLessons}
                  onChange={setEditLessons}
                  placeholder="What pattern or insight should you carry forward?"
                />
                <ReflectionBox
                  label="Focus for Next Period"
                  value={editNextFocus}
                  onChange={setEditNextFocus}
                  placeholder="Top 1–3 priorities or habit adjustments for next week/month..."
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSave({ markStatus: "draft" })}
                  disabled={saving}
                >
                  Save Draft
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleSave({ markStatus: "completed", refreshSnapshot: true })}
                  disabled={saving}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{editStatus === "completed" ? "Update Completed Review" : "Complete Review"}</span>
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Saved Reviews List */}
        <Card className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Saved Reviews</h2>
            <div className="flex gap-1">
              {["all", "weekly", "monthly"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setArchiveFilter(f)}
                  className={`px-2 py-0.5 rounded text-[11px] capitalize cursor-pointer ${
                    archiveFilter === f
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="text-xs text-[var(--text-muted)] py-6 text-center">Loading...</div>
          ) : reviews.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)] py-6 text-center">
              No saved reviews yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
              {reviews.map((review) => {
                const selected = activeReview?.id === review.id;
                return (
                  <div
                    key={review.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/5"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPeriodType(review.period_type);
                          setReferenceDate(review.period_start);
                          loadEditorFromReview(review);
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs font-semibold truncate">{review.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {review.period_start} → {review.period_end}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <Badge
                            variant={review.status === "completed" ? "success" : "neutral"}
                            className="capitalize"
                          >
                            {review.status}
                          </Badge>
                          <Badge variant="indigo" className="capitalize">
                            {review.period_type}
                          </Badge>
                          {review.overall_rating != null && (
                            <Badge variant="warning">{review.overall_rating}/5</Badge>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(review.id)}
                        title="Delete review"
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function RollupStat({ icon: Icon, label, value, hint }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[var(--text-muted)]">
        <span>{label}</span>
        <Icon className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
      </div>
      <div className="text-lg font-semibold tracking-tight mt-1">{value}</div>
      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">{hint}</div>
    </div>
  );
}

function ReflectionBox({ label, value, onChange, placeholder }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      <textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed focus:outline-none focus:border-[var(--accent-primary)]"
      />
    </label>
  );
}
