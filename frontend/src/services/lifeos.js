import api from "./api";

export function getLocalIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function fetchApiHealth() {
  const res = await api.get("/health");
  return res.data;
}

export async function fetchDbHealth() {
  const res = await api.get("/health/db");
  return res.data;
}

export async function fetchDashboard(targetDate = getLocalIsoDate()) {
  const res = await api.get("/api/v1/dashboard", {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function fetchSettings() {
  const res = await api.get("/api/v1/settings");
  return res.data;
}

export async function updateSettings(payload) {
  const res = await api.patch("/api/v1/settings", payload);
  return res.data;
}

export async function upsertTodayCheckin(payload, targetDate = getLocalIsoDate()) {
  const res = await api.put("/api/v1/daily/today", payload, {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function listInboxItems({ category = null, archived = false, search = "" } = {}) {
  const params = { archived };
  if (category && category !== "all") {
    params.category = category;
  }
  if (search.trim()) {
    params.search = search.trim();
  }
  const res = await api.get("/api/v1/inbox", { params });
  return res.data;
}

export async function createInboxItem(payload) {
  const res = await api.post("/api/v1/inbox", payload);
  return res.data;
}

export async function updateInboxItem(itemId, payload) {
  const res = await api.patch(`/api/v1/inbox/${itemId}`, payload);
  return res.data;
}

export async function promoteInboxItemToTask(itemId, payload = {}) {
  const res = await api.post(`/api/v1/inbox/${itemId}/promote`, payload);
  return res.data;
}

export async function deleteInboxItem(itemId) {
  await api.delete(`/api/v1/inbox/${itemId}`);
}

export async function listProjects({ includeArchived = false } = {}) {
  const res = await api.get("/api/v1/projects", {
    params: { include_archived: includeArchived },
  });
  return res.data;
}

export async function createProject(payload) {
  const res = await api.post("/api/v1/projects", payload);
  return res.data;
}

export async function updateProject(projectId, payload) {
  const res = await api.patch(`/api/v1/projects/${projectId}`, payload);
  return res.data;
}

export async function deleteProject(projectId) {
  await api.delete(`/api/v1/projects/${projectId}`);
}

export async function listTasks({
  status = null,
  priority = null,
  projectId = null,
  goalId = null,
  unassigned = false,
  dueFilter = null,
  search = "",
  targetDate = getLocalIsoDate(),
} = {}) {
  const params = { target_date: targetDate };
  if (status && status !== "all") params.status = status;
  if (priority && priority !== "all") params.priority = priority;
  if (unassigned) {
    params.unassigned = true;
  } else if (projectId !== null && projectId !== undefined) {
    params.project_id = projectId;
  }
  if (goalId !== null && goalId !== undefined) {
    params.goal_id = goalId;
  }
  if (dueFilter && dueFilter !== "all") params.due_filter = dueFilter;
  if (search.trim()) params.search = search.trim();

  const res = await api.get("/api/v1/tasks", { params });
  return res.data;
}

export async function createTask(payload) {
  const res = await api.post("/api/v1/tasks", payload);
  return res.data;
}

export async function updateTask(taskId, payload) {
  const res = await api.patch(`/api/v1/tasks/${taskId}`, payload);
  return res.data;
}

export async function deleteTask(taskId) {
  await api.delete(`/api/v1/tasks/${taskId}`);
}

export async function listHabits({
  includeArchived = false,
  goalId = null,
  historyDays = 14,
  targetDate = getLocalIsoDate(),
} = {}) {
  const params = {
    include_archived: includeArchived,
    history_days: historyDays,
    target_date: targetDate,
  };
  if (goalId !== null && goalId !== undefined) {
    params.goal_id = goalId;
  }
  const res = await api.get("/api/v1/habits", { params });
  return res.data;
}

export async function createHabit(payload, targetDate = getLocalIsoDate()) {
  const res = await api.post("/api/v1/habits", payload, {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function updateHabit(habitId, payload, targetDate = getLocalIsoDate()) {
  const res = await api.patch(`/api/v1/habits/${habitId}`, payload, {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function toggleHabitCheckIn(
  habitId,
  payload = {},
  targetDate = getLocalIsoDate(),
  historyDays = 14
) {
  const res = await api.post(`/api/v1/habits/${habitId}/check-in`, payload, {
    params: { target_date: targetDate, history_days: historyDays },
  });
  return res.data;
}

export async function deleteHabit(habitId) {
  await api.delete(`/api/v1/habits/${habitId}`);
}

export async function listGoals({
  status = null,
  includeArchived = false,
  search = "",
} = {}) {
  const params = { include_archived: includeArchived };
  if (status && status !== "all") params.status = status;
  if (search.trim()) params.search = search.trim();
  const res = await api.get("/api/v1/goals", { params });
  return res.data;
}

export async function createGoal(payload) {
  const res = await api.post("/api/v1/goals", payload);
  return res.data;
}

export async function getGoal(goalId) {
  const res = await api.get(`/api/v1/goals/${goalId}`);
  return res.data;
}

export async function updateGoal(goalId, payload) {
  const res = await api.patch(`/api/v1/goals/${goalId}`, payload);
  return res.data;
}

export async function deleteGoal(goalId) {
  await api.delete(`/api/v1/goals/${goalId}`);
}

export async function addGoalMilestone(goalId, payload) {
  const res = await api.post(`/api/v1/goals/${goalId}/milestones`, payload);
  return res.data;
}

export async function updateGoalMilestone(goalId, milestoneId, payload) {
  const res = await api.patch(`/api/v1/goals/${goalId}/milestones/${milestoneId}`, payload);
  return res.data;
}

export async function deleteGoalMilestone(goalId, milestoneId) {
  const res = await api.delete(`/api/v1/goals/${goalId}/milestones/${milestoneId}`);
  return res.data;
}

export async function listJournalEntries({
  entryType = null,
  tag = null,
  includeArchived = false,
  archivedOnly = false,
  pinnedOnly = false,
  search = "",
} = {}) {
  const params = {
    include_archived: includeArchived,
    archived_only: archivedOnly,
    pinned_only: pinnedOnly,
  };
  if (entryType && entryType !== "all") params.entry_type = entryType;
  if (tag) params.tag = tag;
  if (search.trim()) params.search = search.trim();
  const res = await api.get("/api/v1/journal", { params });
  return res.data;
}

export async function listJournalTags({ includeArchived = false } = {}) {
  const res = await api.get("/api/v1/journal/tags", {
    params: { include_archived: includeArchived },
  });
  return res.data;
}

export async function createJournalEntry(payload) {
  const res = await api.post("/api/v1/journal", payload);
  return res.data;
}

export async function updateJournalEntry(entryId, payload) {
  const res = await api.patch(`/api/v1/journal/${entryId}`, payload);
  return res.data;
}

export async function deleteJournalEntry(entryId) {
  await api.delete(`/api/v1/journal/${entryId}`);
}

export async function carryOverCheckinToJournal(
  payload = {},
  targetDate = getLocalIsoDate()
) {
  const res = await api.post("/api/v1/journal/carry-over", {
    target_date: targetDate,
    ...payload,
  });
  return res.data;
}

// --- Phase 7: Health & Fitness ---

export async function fetchHealthSummary(targetDate = getLocalIsoDate()) {
  const res = await api.get("/api/v1/health-fitness/summary", {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function listHealthLogs({ startDate = null, endDate = null, limit = 14 } = {}) {
  const params = { limit };
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  const res = await api.get("/api/v1/health-fitness/logs", { params });
  return res.data;
}

export async function upsertHealthLog(logDate, payload) {
  const res = await api.put(`/api/v1/health-fitness/logs/${logDate}`, payload);
  return res.data;
}

export async function deleteHealthLog(logDate) {
  await api.delete(`/api/v1/health-fitness/logs/${logDate}`);
}

export async function listWorkouts({
  workoutType = null,
  startDate = null,
  endDate = null,
  limit = 100,
} = {}) {
  const params = { limit };
  if (workoutType && workoutType !== "all") params.workout_type = workoutType;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  const res = await api.get("/api/v1/health-fitness/workouts", { params });
  return res.data;
}

export async function createWorkout(payload) {
  const res = await api.post("/api/v1/health-fitness/workouts", payload);
  return res.data;
}

export async function updateWorkout(workoutId, payload) {
  const res = await api.patch(`/api/v1/health-fitness/workouts/${workoutId}`, payload);
  return res.data;
}

export async function deleteWorkout(workoutId) {
  await api.delete(`/api/v1/health-fitness/workouts/${workoutId}`);
}

// --- Phase 8: Weekly & Monthly Reviews ---

export async function listReviews({ periodType = null, status = null } = {}) {
  const params = {};
  if (periodType && periodType !== "all") params.period_type = periodType;
  if (status && status !== "all") params.status = status;
  const res = await api.get("/api/v1/reviews", { params });
  return res.data;
}

export async function previewReviewSnapshot({
  periodType = "weekly",
  referenceDate = getLocalIsoDate(),
} = {}) {
  const res = await api.get("/api/v1/reviews/preview", {
    params: { period_type: periodType, reference_date: referenceDate },
  });
  return res.data;
}

export async function generateReview({
  periodType = "weekly",
  referenceDate = getLocalIsoDate(),
} = {}) {
  const res = await api.post("/api/v1/reviews/generate", {
    period_type: periodType,
    reference_date: referenceDate,
  });
  return res.data;
}

export async function updateReview(reviewId, payload) {
  const res = await api.patch(`/api/v1/reviews/${reviewId}`, payload);
  return res.data;
}

export async function deleteReview(reviewId) {
  await api.delete(`/api/v1/reviews/${reviewId}`);
}
