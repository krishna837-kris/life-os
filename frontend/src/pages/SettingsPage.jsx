import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useTheme } from "../context/ThemeContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { fetchSettings, updateSettings } from "../services/lifeos";

const TIMEZONE_OPTIONS = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export default function SettingsPage() {
  const { setTheme } = useTheme();
  const { settings, setSettings, refreshShell } = useWorkspace();

  const [workspaceTitle, setWorkspaceTitle] = useState(settings.workspace_title || "LifeOS");
  const [displayName, setDisplayName] = useState(settings.display_name || "");
  const [dailyPrompt, setDailyPrompt] = useState(settings.daily_intention_prompt || "");
  const [timezone, setTimezone] = useState(settings.timezone || "UTC");
  const [defaultTheme, setDefaultTheme] = useState(settings.default_theme || "light");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    fetchSettings()
      .then((data) => {
        if (!active) return;
        setSettings(data);
        setWorkspaceTitle(data.workspace_title);
        setDisplayName(data.display_name);
        setDailyPrompt(data.daily_intention_prompt);
        setTimezone(data.timezone);
        setDefaultTheme(data.default_theme);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.detail || err.message || "Failed to load settings.");
      });
    return () => {
      active = false;
    };
  }, [setSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await updateSettings({
        workspace_title: workspaceTitle,
        display_name: displayName,
        daily_intention_prompt: dailyPrompt,
        timezone,
        default_theme: defaultTheme,
      });
      setSettings(updated);
      setTheme(updated.default_theme);
      setSaved(true);
      await refreshShell();
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspace Settings</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Personalize your LifeOS shell, daily prompt, timezone, and theme.
          </p>
        </div>
        {saved && (
          <Badge variant="success">
            <Check className="w-3 h-3" />
            Saved
          </Badge>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Workspace Title
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={workspaceTitle}
              onChange={(e) => setWorkspaceTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Optional name used in your dashboard greeting"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Daily Intention Prompt
            </label>
            <input
              type="text"
              required
              maxLength={240}
              value={dailyPrompt}
              onChange={(e) => setDailyPrompt(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              >
                {!TIMEZONE_OPTIONS.includes(timezone) && (
                  <option value={timezone}>{timezone}</option>
                )}
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Default Theme
              </label>
              <select
                value={defaultTheme}
                onChange={(e) => setDefaultTheme(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
