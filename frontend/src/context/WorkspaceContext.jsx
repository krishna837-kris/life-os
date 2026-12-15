import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  fetchApiHealth,
  fetchDbHealth,
  fetchSettings,
  listInboxItems,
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
  const [systemHealth, setSystemHealth] = useState({
    api: "loading",
    db: "loading",
  });

  const refreshShell = useCallback(async () => {
    const [apiResult, dbResult, settingsResult, inboxResult, tasksResult] =
      await Promise.allSettled([
        fetchApiHealth(),
        fetchDbHealth(),
        fetchSettings(),
        listInboxItems({ archived: false }),
        listTasks({ status: "open" }),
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
