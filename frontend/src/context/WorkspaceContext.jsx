import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  fetchApiHealth,
  fetchDbHealth,
  fetchHealthSummary,
  fetchSettings,
  listGoals,
  listHabits,
  listInboxItems,
  listJournalEntries,
  listReviews,
  listTasks,
} from "../services/lifeos";

const WorkspaceContext = createContext(null);

const DEFAULT_SETTINGS = {
  workspace_title: "LifeOS",
  display_name: "",
  daily_intention_prompt: "What is the one thing that would make today feel complete?",
  timezone: "UTC",
  default_theme: "light",
};

export function WorkspaceProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [activeInboxCount, setActiveInboxCount] = useState(0);
  const [openTasksCount, setOpenTasksCount] = useState(0);
  const [habitsProgress, setHabitsProgress] = useState({ completed: 0, total: 0 });
  const [activeGoalsCount, setActiveGoalsCount] = useState(0);
  const [journalEntriesCount, setJournalEntriesCount] = useState(0);
  const [workoutsThisWeek, setWorkoutsThisWeek] = useState(0);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [systemHealth, setSystemHealth] = useState({
    api: "loading",
    db: "loading",
  });

  const refreshShell = useCallback(async () => {
    const [
      apiResult,
      dbResult,
      settingsResult,
      inboxResult,
      tasksResult,
      habitsResult,
      goalsResult,
      journalResult,
      healthResult,
      reviewsResult,
    ] = await Promise.allSettled([
      fetchApiHealth(),
      fetchDbHealth(),
      fetchSettings(),
      listInboxItems({ archived: false }),
      listTasks({ status: "open" }),
      listHabits({ includeArchived: false, historyDays: 7 }),
      listGoals({ status: "active", includeArchived: false }),
      listJournalEntries({ includeArchived: false }),
      fetchHealthSummary(),
      listReviews(),
    ]);

    setSystemHealth({
      api: apiResult.status === "fulfilled" ? "ok" : "error",
      db: dbResult.status === "fulfilled" ? "ok" : "error",
    });

    if (settingsResult.status === "fulfilled") {
      setSettings(settingsResult.value);
    }

    if (inboxResult.status === "fulfilled") {
      setActiveInboxCount(inboxResult.value.length);
    }

    if (tasksResult.status === "fulfilled") {
      setOpenTasksCount(tasksResult.value.length);
    }

    if (habitsResult.status === "fulfilled") {
      const list = habitsResult.value;
      setHabitsProgress({
        completed: list.filter((h) => h.completed_today).length,
        total: list.length,
      });
    }

    if (goalsResult.status === "fulfilled") {
      setActiveGoalsCount(goalsResult.value.length);
    }

    if (journalResult.status === "fulfilled") {
      setJournalEntriesCount(journalResult.value.length);
    }

    if (healthResult.status === "fulfilled") {
      setWorkoutsThisWeek(healthResult.value.workouts_this_week || 0);
    }

    if (reviewsResult.status === "fulfilled") {
      setReviewsCount(reviewsResult.value.length);
    }
  }, []);

  useEffect(() => {
    refreshShell();
  }, [refreshShell]);

  return (
    <WorkspaceContext.Provider
      value={{
        settings,
        setSettings,
        activeInboxCount,
        setActiveInboxCount,
        openTasksCount,
        setOpenTasksCount,
        habitsProgress,
        activeGoalsCount,
        journalEntriesCount,
        workoutsThisWeek,
        reviewsCount,
        systemHealth,
        refreshShell,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside a WorkspaceProvider");
  }
  return ctx;
}
