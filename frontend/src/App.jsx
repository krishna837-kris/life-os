import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import DashboardPage from "./pages/DashboardPage";
import GoalsPage from "./pages/GoalsPage";
import HabitsPage from "./pages/HabitsPage";
import InboxPage from "./pages/InboxPage";
import JournalPage from "./pages/JournalPage";
import ModulePreviewPage from "./pages/ModulePreviewPage";
import SettingsPage from "./pages/SettingsPage";
import SystemPage from "./pages/SystemPage";
import TasksPage from "./pages/TasksPage";

export default function App() {
  return (
    <WorkspaceProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="habits" element={<HabitsPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="journal" element={<JournalPage />} />
          <Route path="modules/tasks" element={<Navigate to="/tasks" replace />} />
          <Route path="modules/habits" element={<Navigate to="/habits" replace />} />
          <Route path="modules/goals" element={<Navigate to="/goals" replace />} />
          <Route path="modules/journal" element={<Navigate to="/journal" replace />} />
          <Route path="modules/:moduleId" element={<ModulePreviewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="system" element={<SystemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  );
}
