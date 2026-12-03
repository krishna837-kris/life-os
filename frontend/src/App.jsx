import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import DashboardPage from "./pages/DashboardPage";
import InboxPage from "./pages/InboxPage";
import ModulePreviewPage from "./pages/ModulePreviewPage";
import SettingsPage from "./pages/SettingsPage";
import SystemPage from "./pages/SystemPage";

export default function App() {
  return (
    <WorkspaceProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="modules/:moduleId" element={<ModulePreviewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="system" element={<SystemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  );
}
