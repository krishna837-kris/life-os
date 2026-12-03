import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Database, RefreshCw, Server } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import { fetchApiHealth, fetchDbHealth } from "../services/lifeos";

export default function SystemPage() {
  const { refreshShell } = useWorkspace();
  const [apiStatus, setApiStatus] = useState({ state: "loading", data: null, error: null });
  const [dbStatus, setDbStatus] = useState({ state: "loading", data: null, error: null });

  const checkConnections = useCallback(async () => {
    setApiStatus({ state: "loading", data: null, error: null });
    setDbStatus({ state: "loading", data: null, error: null });

    try {
      const data = await fetchApiHealth();
      setApiStatus({ state: "ok", data, error: null });
    } catch (err) {
      setApiStatus({
        state: "error",
        data: null,
        error: err.message || "Could not reach backend API",
      });
    }

    try {
      const data = await fetchDbHealth();
      setDbStatus({ state: "ok", data, error: null });
    } catch (err) {
      setDbStatus({
        state: "error",
        data: null,
        error: err.response?.data?.detail || err.message || "Database unreachable",
      });
    }

    await refreshShell();
  }, [refreshShell]);

  useEffect(() => {
    checkConnections();
  }, [checkConnections]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">System &amp; Design Foundation</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Live connectivity diagnostics for React, FastAPI, PostgreSQL, and theme tokens.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={checkConnections}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Re-check Connections</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatusCard
          icon={<Server className="w-4 h-4 text-[var(--text-muted)]" />}
          title="FastAPI Backend"
          endpoint="GET /health"
          status={apiStatus}
        />
        <StatusCard
          icon={<Database className="w-4 h-4 text-[var(--text-muted)]" />}
          title="PostgreSQL Database"
          endpoint="GET /health/db"
          status={dbStatus}
        />
      </div>

      <Card>
        <h2 className="text-sm font-semibold">Design System Tokens</h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Restrained neutral surfaces with indigo primary, muted green, and amber accents.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Swatch label="Canvas" color="var(--bg-canvas)" bordered />
          <Swatch label="Sidebar" color="var(--bg-sidebar)" bordered />
          <Swatch label="Surface" color="var(--bg-surface)" bordered />
          <Swatch label="Indigo Accent" color="var(--accent-primary)" />
          <Swatch label="Success" color="var(--accent-success)" />
          <Swatch label="Warning" color="var(--accent-warning)" />
        </div>
      </Card>
    </div>
  );
}

function StatusCard({ icon, title, endpoint, status }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <h2 className="text-sm font-semibold">{title}</h2>
            <code className="text-xs text-[var(--text-muted)]">{endpoint}</code>
          </div>
        </div>

        {status.state === "loading" && (
          <span className="text-xs text-[var(--text-muted)]">Checking...</span>
        )}
        {status.state === "ok" && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-success)]">
            <CheckCircle2 className="w-4 h-4" />
            Connected
          </span>
        )}
        {status.state === "error" && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-danger)]">
            <AlertCircle className="w-4 h-4" />
            Error
          </span>
        )}
      </div>

      <div className="mt-4 text-xs rounded-lg bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[var(--text-secondary)] overflow-x-auto">
        {status.state === "loading" && "Waiting for response..."}
        {status.state === "ok" && JSON.stringify(status.data)}
        {status.state === "error" && status.error}
      </div>
    </Card>
  );
}

function Swatch({ label, color, bordered = false }) {
  return (
    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5">
      <span
        className={`w-3.5 h-3.5 rounded ${bordered ? "border border-[var(--border-subtle)]" : ""}`}
        style={{ backgroundColor: color }}
      />
      <span>{label}</span>
    </div>
  );
}
