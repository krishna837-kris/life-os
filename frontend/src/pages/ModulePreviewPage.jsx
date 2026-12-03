import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckSquare, Flame, Inbox, Target } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const MODULE_META = {
  tasks: {
    name: "Tasks & Projects",
    icon: CheckSquare,
    summary:
      "Structured to-do lists, priorities, due dates, project grouping, and promoting items directly from your Quick Inbox.",
    plannedItems: [
      "Projects & status columns (Todo, In Progress, Done)",
      "Priority levels, due dates, and Today view filtering",
      "One-click promotion of Quick Inbox tasks",
    ],
  },
  habits: {
    name: "Habits & Routines",
    icon: Flame,
    summary:
      "Track daily and weekly routines with effortless check-ins, streak calculations, and consistency trends.",
    plannedItems: [
      "Daily / weekly cadence targets",
      "Streak & 30-day consistency view",
      "Dashboard Today widget integration",
    ],
  },
  goals: {
    name: "Goals & Milestones",
    icon: Target,
    summary:
      "Connect quarterly objectives and key milestones directly to your daily actions and habits.",
    plannedItems: [
      "Time-bound goals with measurable milestones",
      "Progress percentage & status tracking",
      "Link tasks and habits to overarching goals",
    ],
  },
  journal: {
    name: "Journal & Notes",
    icon: BookOpen,
    summary:
      "Long-form daily reflections, structured templates, tags, and a searchable personal knowledge base.",
    plannedItems: [
      "Markdown-friendly daily entries & tags",
      "Carry-over from Dashboard Daily Check-in reflections",
      "Full-text search across notes",
    ],
  },
};

export default function ModulePreviewPage() {
  const { moduleId } = useParams();
  const mod = MODULE_META[moduleId] || MODULE_META.tasks;
  const Icon = mod.icon;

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
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{mod.name}</h1>
              <p className="text-xs text-[var(--text-muted)]">Upcoming LifeOS Module</p>
            </div>
          </div>
          <Badge variant="neutral">Planned</Badge>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{mod.summary}</p>

        <div className="rounded-lg bg-[var(--bg-subtle)] p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Planned Capabilities
          </div>
          <ul className="space-y-1.5 text-sm text-[var(--text-secondary)] list-disc list-inside">
            {mod.plannedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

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
