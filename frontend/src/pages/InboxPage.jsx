import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Check,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  createInboxItem,
  deleteInboxItem,
  listInboxItems,
  promoteInboxItemToTask,
  updateInboxItem,
} from "../services/lifeos";

const FILTER_TABS = [
  { id: "all", label: "All Active", archived: false, category: "all" },
  { id: "task", label: "Tasks", archived: false, category: "task" },
  { id: "idea", label: "Ideas", archived: false, category: "idea" },
  { id: "note", label: "Notes", archived: false, category: "note" },
  { id: "archived", label: "Archived", archived: true, category: "all" },
];

const CATEGORY_BADGES = {
  task: "indigo",
  idea: "warning",
  note: "neutral",
};

export default function InboxPage() {
  const { refreshShell } = useWorkspace();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState("note");
  const [newPinned, setNewPinned] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState("note");

  const currentFilter = FILTER_TABS.find((t) => t.id === activeTab) || FILTER_TABS[0];

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listInboxItems({
        category: currentFilter.category,
        archived: currentFilter.archived,
        search,
      });
      setItems(data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load inbox items.");
    } finally {
      setLoading(false);
    }
  }, [currentFilter.archived, currentFilter.category, search]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const cleaned = newContent.trim();
    if (!cleaned) return;
    setCreating(true);
    try {
      await createInboxItem({
        content: cleaned,
        category: newCategory,
        is_pinned: newPinned,
      });
      setNewContent("");
      setNewPinned(false);
      await Promise.all([loadItems(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create item.");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (itemId, patch) => {
    try {
      await updateInboxItem(itemId, patch);
      await Promise.all([loadItems(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update item.");
    }
  };

  const handlePromote = async (item) => {
    setError(null);
    setNotice(null);
    try {
      const result = await promoteInboxItemToTask(item.id, {
        priority: "medium",
        archive_inbox_item: true,
      });
      setNotice(`Promoted "${result.task.title}" to Tasks.`);
      await Promise.all([loadItems(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to promote item.");
    }
  };

  const handleDelete = async (itemId) => {
    try {
      await deleteInboxItem(itemId);
      await Promise.all([loadItems(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete item.");
    }
  };

  const startEditing = (item) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setEditCategory(item.category);
  };

  const saveEdit = async (itemId) => {
    const cleaned = editContent.trim();
    if (!cleaned) return;
    await handleUpdate(itemId, { content: cleaned, category: editCategory });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Quick Inbox</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Capture, pin, triage, or promote items directly into Tasks &amp; Projects.
        </p>
      </div>

      <Card>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write a task, idea, or note..."
              maxLength={500}
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="note">Note</option>
              <option value="task">Task</option>
              <option value="idea">Idea</option>
            </select>
            <Button
              type="button"
              variant={newPinned ? "primary" : "secondary"}
              size="sm"
              onClick={() => setNewPinned((prev) => !prev)}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{newPinned ? "Pinned" : "Pin"}</span>
            </Button>
            <Button type="submit" size="sm" disabled={creating || !newContent.trim()}>
              <Plus className="w-3.5 h-3.5" />
              <span>Capture</span>
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inbox..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[var(--accent-success)]/30 bg-[var(--accent-success)]/5 px-4 py-3 text-sm text-[var(--accent-success)] flex items-center justify-between gap-3">
          <span>{notice}</span>
          <Link to="/tasks" className="text-xs font-medium underline shrink-0">
            View Tasks
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 text-sm text-[var(--accent-danger)]">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        {loading ? (
          <Card className="text-sm text-[var(--text-muted)]">Loading inbox items...</Card>
        ) : items.length === 0 ? (
          <Card className="text-center py-10 text-sm text-[var(--text-muted)]">
            No items match this view.
          </Card>
        ) : (
          items.map((item) => (
            <Card key={item.id} className="p-4">
              {editingId === item.id ? (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-sm"
                  >
                    <option value="note">Note</option>
                    <option value="task">Task</option>
                    <option value="idea">Idea</option>
                  </select>
                  <div className="flex gap-1.5">
                    <Button size="xs" onClick={() => saveEdit(item.id)}>
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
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
              ) : (
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => handleUpdate(item.id, { is_done: !item.is_done })}
                    aria-label="Toggle item completion"
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      item.is_done
                        ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                        : "border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
                    }`}
                  >
                    {item.is_done && <Check className="w-3 h-3" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm break-words ${
                        item.is_done
                          ? "line-through text-[var(--text-muted)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {item.content}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Badge variant={CATEGORY_BADGES[item.category] || "neutral"}>
                        {item.category}
                      </Badge>
                      {item.is_pinned && <Badge variant="indigo">Pinned</Badge>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!item.is_archived && (
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => handlePromote(item)}
                        title="Promote to Tasks & archive from Inbox"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Move to Tasks</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdate(item.id, { is_pinned: !item.is_pinned })}
                      title={item.is_pinned ? "Unpin" : "Pin"}
                      className={`p-1.5 rounded-md hover:bg-[var(--bg-subtle)] cursor-pointer ${
                        item.is_pinned
                          ? "text-[var(--accent-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing(item)}
                      title="Edit"
                      className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdate(item.id, { is_archived: !item.is_archived })}
                      title={item.is_archived ? "Restore" : "Archive"}
                      className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                    >
                      {item.is_archived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      title="Delete permanently"
                      className="p-1.5 rounded-md hover:bg-[var(--bg-subtle)] text-[var(--accent-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
