import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { WorkspaceProvider } from "./context/WorkspaceContext";

const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const GoalsPage = lazy(() => import("./pages/GoalsPage"));
const HabitsPage = lazy(() => import("./pages/HabitsPage"));
const HealthPage = lazy(() => import("./pages/HealthPage"));
const InboxPage = lazy(() => import("./pages/InboxPage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const ModulePreviewPage = lazy(() => import("./pages/ModulePreviewPage"));
const ReviewsPage = lazy(() => import("./pages/ReviewsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const SystemPage = lazy(() => import("./pages/SystemPage"));
const TasksPage = lazy(() => import("./pages/TasksPage"));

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
          <Route path="health" element={<HealthPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="modules/tasks" element={<Navigate to="/tasks" replace />} />
          <Route path="modules/habits" element={<Navigate to="/habits" replace />} />
          <Route path="modules/goals" element={<Navigate to="/goals" replace />} />
          <Route path="modules/journal" element={<Navigate to="/journal" replace />} />
          <Route path="modules/health" element={<Navigate to="/health" replace />} />
          <Route path="modules/reviews" element={<Navigate to="/reviews" replace />} />
          <Route path="modules/:moduleId" element={<ModulePreviewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="system" element={<SystemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  );
}
