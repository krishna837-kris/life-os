import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Compass, Inbox } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export default function ModulePreviewPage() {
  const { moduleId } = useParams();

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2">
        <Link to="/">
          <Button variant="ghost" size="xs">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Button>
        </Link>
      </div>

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight capitalize">
                {moduleId || "LifeOS Module"}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">Future LifeOS Expansion</p>
            </div>
          </div>
          <Badge variant="neutral">Planned</Badge>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          This module slot is reserved for future LifeOS expansion. All core modules (Inbox,
          Tasks, Habits, Goals, Journal, Health &amp; Fitness, and Reviews) are active in the sidebar.
        </p>

        <div className="pt-2 flex flex-wrap gap-2">
          <Link to="/inbox">
            <Button size="sm">
              <Inbox className="w-3.5 h-3.5" />
              <span>Capture ideas in Quick Inbox</span>
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary" size="sm">
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
