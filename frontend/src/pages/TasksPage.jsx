import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  createProject,
  createTask,
  deleteProject,
  deleteTask,
  getLocalIsoDate,
  listGoals,
  listProjects,
  listTasks,
  updateTask,
} from "../services/lifeos";

const STATUS_TABS = [
  { id: "open", label: "Open" },
  { id: "todo", label: "Todo" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
  { id: "all", label: "All" },
];

const DUE_CHIPS = [
  { id: "all", label: "All Dates" },
  { id: "today", label: "Due Today" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
];

const PRIORITY_BADGES = {
  urgent: "danger",
  high: "warning",
  medium: "indigo",
  low: "neutral",
};

const PROJECT_DOTS = {
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-500",
};

export default function TasksPage() {
  const { refreshShell } = useWorkspace();
  const todayIso = getLocalIsoDate();

  const [projects, setProjects] = useState([]);
  const [goals, setGoals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Selected project scope: "all" | "unassigned" | number
  const [selectedScope, setSelectedScope] = useState("all");
  const [statusFilter, setStatusFilter] = useState("open");
  const [dueFilter, setDueFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [goalFilter, setGoalFilter] = useState("all");
  const [search, setSearch] = useState("");

  // New project inline form
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectColor, setNewProjectColor] = useState("indigo");
  const [creatingProject, setCreatingProject] = useState(false);

  // New task form
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newDueDate, setNewDueDate] = useState("");
  const [newProjectId, setNewProjectId] = useState("");
  const [newGoalId, setNewGoalId] = useState("");
  const [showDescriptionInput, setShowDescriptionInput] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);

  // Inline task editor
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState("todo");
  const [editPriority, setEditPriority] = useState("medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [editProjectId, setEditProjectId] = useState("");
  const [editGoalId, setEditGoalId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectList, goalList, taskList] = await Promise.all([
        listProjects(),
        listGoals({ includeArchived: false }),
        listTasks({
          status: statusFilter,
          priority: priorityFilter,
          projectId: typeof selectedScope === "number" ? selectedScope : null,
          goalId: goalFilter !== "all" ? Number(goalFilter) : null,
          unassigned: selectedScope === "unassigned",
          dueFilter,
          search,
        }),
      ]);
      setProjects(projectList);
      setGoals(goalList);
      setTasks(taskList);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [dueFilter, goalFilter, priorityFilter, search, selectedScope, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep task creation project defaulted to selected project scope when switching
  useEffect(() => {
    if (typeof selectedScope === "number") {
      setNewProjectId(String(selectedScope));
    } else if (selectedScope === "unassigned") {
      setNewProjectId("");
    }
  }, [selectedScope]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    const cleaned = newProjectName.trim();
    if (!cleaned) return;
    setCreatingProject(true);
    try {
      const created = await createProject({
        name: cleaned,
        color: newProjectColor,
      });
      setNewProjectName("");
      setShowNewProject(false);
      setSelectedScope(created.id);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create project.");
    } finally {
      setCreatingProject(false);
    }
  };

  const handleDeleteProject = async (projectId) => {
    try {
      await deleteProject(projectId);
      if (selectedScope === projectId) {
        setSelectedScope("all");
      }
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete project.");
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    setCreatingTask(true);
    try {
      await createTask({
        title: cleaned,
        description: newDescription.trim() || null,
        priority: newPriority,
        due_date: newDueDate || null,
        project_id: newProjectId ? Number(newProjectId) : null,
        goal_id: newGoalId ? Number(newGoalId) : null,
      });
      setNewTitle("");
      setNewDescription("");
      setNewDueDate("");
      setShowDescriptionInput(false);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create task.");
    } finally {
      setCreatingTask(false);
    }
  };

  const handleToggleDone = async (task) => {
    const nextStatus = task.status === "done" ? "todo" : "done";
    try {
      await updateTask(task.id, { status: nextStatus });
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update task.");
    }
  };

  const handleQuickStatusChange = async (taskId, nextStatus) => {
    try {
      await updateTask(taskId, { status: nextStatus });
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update task.");
    }
  };

  const startEditing = (task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDescription(task.description || "");
    setEditStatus(task.status);
    setEditPriority(task.priority);
    setEditDueDate(task.due_date || "");
    setEditProjectId(task.project_id ? String(task.project_id) : "");
    setEditGoalId(task.goal_id ? String(task.goal_id) : "");
  };

  const saveEdit = async (taskId) => {
    const cleaned = editTitle.trim();
    if (!cleaned) return;
    try {
      await updateTask(taskId, {
        title: cleaned,
        description: editDescription.trim() || null,
        status: editStatus,
        priority: editPriority,
        due_date: editDueDate || null,
        project_id: editProjectId ? Number(editProjectId) : null,
        goal_id: editGoalId ? Number(editGoalId) : null,
      });
      setEditingId(null);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save task.");
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await deleteTask(taskId);
      await Promise.all([loadData(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete task.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks &amp; Projects</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Organize actionable work by project, priority, status, and due date.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowNewProject((prev) => !prev)}
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </Button>
      </div>

      {showNewProject && (
        <Card className="p-4">
          <form onSubmit={handleCreateProject} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="Project name (e.g., Health, Career, Home)..."
              maxLength={100}
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <select
              value={newProjectColor}
              onChange={(e) => setNewProjectColor(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
            >
              <option value="indigo">Indigo</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
              <option value="rose">Rose</option>
              <option value="slate">Slate</option>
            </select>
            <div className="flex gap-1.5">
              <Button type="submit" size="sm" disabled={creatingProject || !newProjectName.trim()}>
                Create
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowNewProject(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Projects Scope Column */}
        <Card className="lg:col-span-3 p-3 h-fit">
          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Projects
          </div>
          <div className="mt-1 space-y-0.5">
            <ScopeButton
              active={selectedScope === "all"}
              onClick={() => setSelectedScope("all")}
              label="All Tasks"
            />
            <ScopeButton
              active={selectedScope === "unassigned"}
              onClick={() => setSelectedScope("unassigned")}
              label="No Project"
            />
            {projects.map((project) => (
              <div key={project.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedScope(project.id)}
                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    selectedScope === project.id
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        PROJECT_DOTS[project.color] || PROJECT_DOTS.indigo
                      }`}
                    />
                    <span className="truncate">{project.name}</span>
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {project.open_tasks}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProject(project.id)}
                  title="Delete project (keeps tasks)"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-muted)] hover:text-[var(--accent-danger)] cursor-pointer transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>

        {/* Main Tasks Column */}
        <div className="lg:col-span-9 space-y-4">
          {/* Task Quick-Add Card */}
          <Card className="p-4">
            <form onSubmit={handleCreateTask} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Add a new task..."
                  maxLength={240}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={creatingTask || !newTitle.trim()}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newProjectId}
                  onChange={(e) => setNewProjectId(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="">No Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={newGoalId}
                  onChange={(e) => setNewGoalId(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="">No Goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>

                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="urgent">Urgent</option>
                </select>

                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />

                <button
                  type="button"
                  onClick={() => setShowDescriptionInput((prev) => !prev)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1 cursor-pointer"
                >
                  {showDescriptionInput ? "Hide notes" : "+ Add notes"}
                </button>
              </div>

              {showDescriptionInput && (
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Optional details, links, or acceptance criteria..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              )}
            </form>
          </Card>

          {/* Filters */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-1.5">
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      statusFilter === tab.id
                        ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tasks..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {DUE_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setDueFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    dueFilter === chip.id
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium border-[var(--border-subtle)]"
                      : "bg-transparent text-[var(--text-muted)] border-transparent hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {chip.label}
                </button>
              ))}

              <select
                value={goalFilter}
                onChange={(e) => setGoalFilter(e.target.value)}
                className="ml-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
              >
                <option value="all">All Goals</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
              >
                <option value="all">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Task List */}
          <div className="space-y-2.5">
            {loading ? (
              <Card className="text-sm text-[var(--text-muted)]">Loading tasks...</Card>
            ) : tasks.length === 0 ? (
              <Card className="text-center py-10 text-sm text-[var(--text-muted)]">
                No tasks match the current filters.
              </Card>
            ) : (
              tasks.map((task) => {
                const isOverdue =
                  task.due_date && task.status !== "done" && task.due_date < todayIso;
                const isDueToday =
                  task.due_date && task.status !== "done" && task.due_date === todayIso;

                return (
                  <Card key={task.id} className="p-4">
                    {editingId === task.id ? (
                      <div className="space-y-3">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                        />
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Notes..."
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
                        />
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                          >
                            <option value="todo">Todo</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                          <select
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                          <select
                            value={editProjectId}
                            onChange={(e) => setEditProjectId(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                          >
                            <option value="">No Project</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editGoalId}
                            onChange={(e) => setEditGoalId(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                          >
                            <option value="">No Goal</option>
                            {goals.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.title}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={editDueDate}
                            onChange={(e) => setEditDueDate(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs"
                          />
                          <div className="ml-auto flex gap-1.5">
                            <Button size="xs" onClick={() => saveEdit(task.id)}>
                              Save
                            </Button>
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => setEditingId(null)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleDone(task)}
                          aria-label="Toggle task completion"
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                            task.status === "done"
                              ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                              : "border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                          }`}
                        >
                          {task.status === "done" && <Check className="w-3 h-3" />}
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`text-sm font-medium break-words ${
                                task.status === "done"
                                  ? "line-through text-[var(--text-muted)]"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {task.title}
                            </p>
                          </div>

                          {task.description && (
                            <p className="text-xs text-[var(--text-secondary)] mt-1 whitespace-pre-line">
                              {task.description}
                            </p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <Badge variant={PRIORITY_BADGES[task.priority] || "neutral"}>
                              {task.priority}
                            </Badge>

                            {task.status === "in_progress" && (
                              <Badge variant="indigo">In Progress</Badge>
                            )}

                            {task.project && (
                              <Badge variant="neutral">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    PROJECT_DOTS[task.project.color] || PROJECT_DOTS.indigo
                                  }`}
                                />
                                <span>{task.project.name}</span>
                              </Badge>
                            )}

                            {task.goal && (
                              <Badge variant="indigo">
                                <Target className="w-3 h-3" />
                                <span>{task.goal.title}</span>
                              </Badge>
                            )}

                            {task.due_date && (
                              <Badge
                                variant={
                                  isOverdue
                                    ? "danger"
                                    : isDueToday
                                      ? "warning"
                                      : "neutral"
                                }
                              >
                                <Calendar className="w-3 h-3" />
                                <span>
                                  {isOverdue
                                    ? `Overdue (${task.due_date})`
                                    : isDueToday
                                      ? "Due Today"
                                      : task.due_date}
                                </span>
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            aria-label="Task status"
                            value={task.status}
                            onChange={(e) =>
                              handleQuickStatusChange(task.id, e.target.value)
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                          >
                            <option value="todo">Todo</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => startEditing(task)}
                            title="Edit task"
                            className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            title="Delete task"
                            className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScopeButton({ active, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
        active
          ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
      }`}
    >
      {label}
    </button>
  );
}
