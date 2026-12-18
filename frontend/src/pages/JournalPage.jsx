import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Calendar,
  Check,
  Columns2,
  Eye,
  FileText,
  Hash,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  carryOverCheckinToJournal,
  createJournalEntry,
  deleteJournalEntry,
  getLocalIsoDate,
  listJournalEntries,
  listJournalTags,
  updateJournalEntry,
} from "../services/lifeos";

const FILTER_TABS = [
  { id: "all", label: "All Active" },
  { id: "daily", label: "Daily" },
  { id: "reflection", label: "Reflections" },
  { id: "note", label: "Notes" },
  { id: "pinned", label: "Pinned" },
  { id: "archived", label: "Archived" },
];

const ENTRY_TYPE_META = {
  daily: { label: "Daily", badge: "indigo" },
  reflection: { label: "Reflection", badge: "success" },
  note: { label: "Note", badge: "neutral" },
};

const MOOD_OPTIONS = ["Focused", "Calm", "Energized", "Tired", "Stressed", "Grateful"];

const JOURNAL_TEMPLATES = [
  {
    id: "blank",
    label: "Blank Note",
    entry_type: "note",
    title: "",
    tags: [],
    content: "",
  },
  {
    id: "daily",
    label: "Daily Log",
    entry_type: "daily",
    title: "Daily Log",
    tags: ["daily"],
    content: [
      "## Morning Intention",
      "- ",
      "",
      "## Key Focus & Progress",
      "- [ ] ",
      "",
      "## Notes & Observations",
      "",
    ].join("\n"),
  },
  {
    id: "reflection",
    label: "Evening Reflection",
    entry_type: "reflection",
    title: "Evening Reflection",
    tags: ["reflection"],
    content: [
      "## What Went Well",
      "- ",
      "",
      "## Challenges & Lessons",
      "- ",
      "",
      "## Tomorrow's Priority",
      "- [ ] ",
    ].join("\n"),
  },
  {
    id: "weekly",
    label: "Weekly Review",
    entry_type: "reflection",
    title: "Weekly Review",
    tags: ["weekly-review"],
    content: [
      "## Biggest Wins",
      "- ",
      "",
      "## Unfinished Threads",
      "- [ ] ",
      "",
      "## Focus for Next Week",
      "1. ",
    ].join("\n"),
  },
  {
    id: "knowledge",
    label: "Knowledge Note",
    entry_type: "note",
    title: "Topic Note",
    tags: ["knowledge"],
    content: [
      "## Summary",
      "",
      "## Key Takeaways",
      "- ",
      "",
      "## Action Items",
      "- [ ] ",
    ].join("\n"),
  },
];

function renderInlineMarkdown(text) {
  const tokens = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--accent-primary)] font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        tokens.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[var(--accent-primary)] underline underline-offset-2"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function MarkdownPreview({ content }) {
  if (!content || !content.trim()) {
    return (
      <div className="text-sm text-[var(--text-muted)] italic py-6 text-center">
        Nothing written yet. Switch to Edit or Split to start writing in Markdown.
      </div>
    );
  }

  const lines = content.split(/\r?\n/);
  const blocks = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key++}
          className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-3 overflow-x-auto text-xs font-mono text-[var(--text-primary)]"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={key++} className="text-sm font-semibold tracking-tight pt-2">
          {renderInlineMarkdown(line.slice(4))}
        </h3>
      );
      i += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={key++}
          className="text-base font-semibold tracking-tight pt-2 pb-1 border-b border-[var(--border-subtle)]"
        >
          {renderInlineMarkdown(line.slice(3))}
        </h2>
      );
      i += 1;
      continue;
    }

    if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={key++} className="text-lg font-semibold tracking-tight pt-1">
          {renderInlineMarkdown(line.slice(2))}
        </h1>
      );
      i += 1;
      continue;
    }

    if (line.startsWith("> ")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].startsWith("> ")) {
        quoteLines.push(lines[i].slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-2 border-[var(--accent-primary)] pl-3 py-0.5 text-sm text-[var(--text-secondary)] italic"
        >
          {quoteLines.map((q, idx) => (
            <p key={idx}>{renderInlineMarkdown(q)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*[-*]\s+/, "");
        const checkMatch = /^\[( |x|X)\]\s*(.*)$/.exec(raw);
        items.push({ raw, checkMatch });
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="space-y-1 text-sm text-[var(--text-secondary)]">
          {items.map((item, idx) =>
            item.checkMatch ? (
              <li key={idx} className="flex items-start gap-2">
                <span
                  className={`mt-1 w-3.5 h-3.5 rounded border inline-flex items-center justify-center shrink-0 ${
                    item.checkMatch[1].toLowerCase() === "x"
                      ? "bg-[var(--accent-success)] border-[var(--accent-success)] text-white"
                      : "border-[var(--border-subtle)]"
                  }`}
                >
                  {item.checkMatch[1].toLowerCase() === "x" && <Check className="w-2.5 h-2.5" />}
                </span>
                <span
                  className={
                    item.checkMatch[1].toLowerCase() === "x"
                      ? "line-through text-[var(--text-muted)]"
                      : ""
                  }
                >
                  {renderInlineMarkdown(item.checkMatch[2])}
                </span>
              </li>
            ) : (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[var(--text-muted)] mt-0.5">•</span>
                <span>{renderInlineMarkdown(item.raw)}</span>
              </li>
            )
          )}
        </ul>
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={key++}
          className="list-decimal list-inside space-y-1 text-sm text-[var(--text-secondary)]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("#") &&
      !lines[i].startsWith("> ") &&
      !lines[i].trim().startsWith("```") &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key++} className="text-sm text-[var(--text-secondary)] leading-relaxed">
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="space-y-3">{blocks}</div>;
}

export default function JournalPage() {
  const { refreshShell } = useWorkspace();
  const todayIso = getLocalIsoDate();
  const editorRef = useRef(null);

  const [entries, setEntries] = useState([]);
  const [tagsSummary, setTagsSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("all");
  const [selectedTag, setSelectedTag] = useState("");
  const [search, setSearch] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState("daily");
  const [newDate, setNewDate] = useState(todayIso);
  const [newMood, setNewMood] = useState("");
  const [newTags, setNewTags] = useState([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [newContent, setNewContent] = useState("");
  const [creating, setCreating] = useState(false);

  // Selected entry editor state
  const [editTitle, setEditTitle] = useState("");
  const [editType, setEditType] = useState("daily");
  const [editDate, setEditDate] = useState(todayIso);
  const [editMood, setEditMood] = useState("");
  const [editTags, setEditTags] = useState([]);
  const [editTagInput, setEditTagInput] = useState("");
  const [editContent, setEditContent] = useState("");
  const [viewMode, setViewMode] = useState("split");
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [carryingOver, setCarryingOver] = useState(false);

  const loadJournal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        search,
        tag: selectedTag || null,
      };
      if (activeTab === "archived") {
        params.archivedOnly = true;
      } else if (activeTab === "pinned") {
        params.pinnedOnly = true;
      } else if (activeTab !== "all") {
        params.entryType = activeTab;
      }

      const [entriesData, tagsData] = await Promise.all([
        listJournalEntries(params),
        listJournalTags({ includeArchived: activeTab === "archived" }),
      ]);
      setEntries(entriesData);
      setTagsSummary(tagsData);
      setSelectedId((prev) => {
        if (prev && entriesData.some((e) => e.id === prev)) return prev;
        return entriesData[0]?.id ?? null;
      });
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load journal entries.");
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedTag, search]);

  useEffect(() => {
    loadJournal();
  }, [loadJournal]);

  const selectedEntry = entries.find((e) => e.id === selectedId) || null;

  useEffect(() => {
    if (!selectedEntry) return;
    setEditTitle(selectedEntry.title);
    setEditType(selectedEntry.entry_type);
    setEditDate(selectedEntry.entry_date);
    setEditMood(selectedEntry.mood || "");
    setEditTags(selectedEntry.tags || []);
    setEditTagInput("");
    setEditContent(selectedEntry.content || "");
    setSavedFlag(false);
  }, [selectedEntry]);

  const applyTemplate = (template) => {
    const label = template.title ? `${template.title} — ${todayIso}` : "";
    setNewType(template.entry_type);
    setNewTitle(label);
    setNewTags(template.tags);
    setNewContent(template.content);
  };

  const handleOpenNewModal = (template = JOURNAL_TEMPLATES[1]) => {
    setNewDate(todayIso);
    setNewMood("");
    setNewTagInput("");
    applyTemplate(template);
    setShowNewModal(true);
  };

  const addTagToList = (rawValue, list, setter, inputSetter) => {
    const parts = rawValue
      .split(",")
      .map((s) => s.trim().replace(/^#/, "").toLowerCase())
      .filter(Boolean);
    if (parts.length === 0) {
      inputSetter("");
      return;
    }
    const next = [...list];
    for (const p of parts) {
      if (!next.includes(p) && next.length < 12) {
        next.push(p);
      }
    }
    setter(next);
    inputSetter("");
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    const cleanedTitle = newTitle.trim();
    if (!cleanedTitle) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createJournalEntry({
        title: cleanedTitle,
        content: newContent,
        entry_type: newType,
        entry_date: newDate || todayIso,
        mood: newMood || null,
        tags: newTags,
      });
      setShowNewModal(false);
      setActiveTab("all");
      setSelectedTag("");
      await Promise.all([loadJournal(), refreshShell()]);
      setSelectedId(created.id);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to create journal entry.");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEntry = async (e) => {
    if (e) e.preventDefault();
    if (!selectedEntry || !editTitle.trim()) return;
    setSaving(true);
    setSavedFlag(false);
    setError(null);
    try {
      const updated = await updateJournalEntry(selectedEntry.id, {
        title: editTitle.trim(),
        content: editContent,
        entry_type: editType,
        entry_date: editDate,
        mood: editMood || null,
        tags: editTags,
      });
      setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2000);
      await Promise.all([loadJournal(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (entry) => {
    try {
      await updateJournalEntry(entry.id, { is_pinned: !entry.is_pinned });
      await loadJournal();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update pin.");
    }
  };

  const handleToggleArchive = async (entry) => {
    try {
      await updateJournalEntry(entry.id, { is_archived: !entry.is_archived });
      await Promise.all([loadJournal(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update archive state.");
    }
  };

  const handleDeleteEntry = async (entry) => {
    try {
      await deleteJournalEntry(entry.id);
      if (selectedId === entry.id) {
        setSelectedId(null);
      }
      await Promise.all([loadJournal(), refreshShell()]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete entry.");
    }
  };

  const handleCarryOverToday = async () => {
    setCarryingOver(true);
    setError(null);
    try {
      const entry = await carryOverCheckinToJournal({}, todayIso);
      setActiveTab("all");
      setSelectedTag("");
      await Promise.all([loadJournal(), refreshShell()]);
      setSelectedId(entry.id);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "No check-in reflection found for today. Add one on the Dashboard first."
      );
    } finally {
      setCarryingOver(false);
    }
  };

  const insertMarkdownSnippet = (snippet) => {
    const el = editorRef.current;
    if (!el) {
      setEditContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
      return;
    }
    const start = el.selectionStart ?? editContent.length;
    const end = el.selectionEnd ?? editContent.length;
    const updated = editContent.slice(0, start) + snippet + editContent.slice(end);
    setEditContent(updated);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const hasUnsavedChanges =
    selectedEntry &&
    (editTitle.trim() !== selectedEntry.title ||
      editContent !== (selectedEntry.content || "") ||
      editType !== selectedEntry.entry_type ||
      editDate !== selectedEntry.entry_date ||
      (editMood || "") !== (selectedEntry.mood || "") ||
      JSON.stringify(editTags) !== JSON.stringify(selectedEntry.tags || []));

  const liveWordCount = editContent.trim() ? editContent.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[var(--accent-primary)]" />
            <span>Journal &amp; Notes</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Markdown daily logs, structured reflection templates, tags, and searchable knowledge notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCarryOverToday}
            disabled={carryingOver}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{carryingOver ? "Importing..." : "Carry Over Check-in"}</span>
          </Button>
          <Button size="sm" onClick={() => handleOpenNewModal(JOURNAL_TEMPLATES[1])}>
            <Plus className="w-3.5 h-3.5" />
            <span>New Entry</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--accent-danger)]/30 bg-[var(--accent-danger)]/5 px-4 py-3 flex items-center justify-between gap-3 text-sm text-[var(--accent-danger)]">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <Card className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[var(--accent-primary)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, markdown, tags..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {tagsSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
            <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1 mr-1">
              <Hash className="w-3 h-3" />
              Tags:
            </span>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag("")}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Clear filter
              </button>
            )}
            {tagsSummary.map((item) => (
              <button
                key={item.tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === item.tag ? "" : item.tag)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                  selectedTag === item.tag
                    ? "bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border-[var(--accent-primary)]/30"
                    : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                #{item.tag} <span className="opacity-70">({item.count})</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Master-detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Entry List */}
        <div className="lg:col-span-4 space-y-2.5">
          {loading ? (
            <Card className="py-8 text-center text-xs text-[var(--text-muted)]">
              Loading journal entries...
            </Card>
          ) : entries.length === 0 ? (
            <Card className="py-10 text-center space-y-3">
              <FileText className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <div>
                <p className="text-sm font-medium">No matching entries</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Start from a template or carry over today&apos;s check-in reflection.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button size="xs" onClick={() => handleOpenNewModal(JOURNAL_TEMPLATES[1])}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Entry</span>
                </Button>
              </div>
            </Card>
          ) : (
            entries.map((entry) => {
              const isSelected = entry.id === selectedId;
              const typeMeta = ENTRY_TYPE_META[entry.entry_type] || ENTRY_TYPE_META.note;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--bg-surface)] border-[var(--accent-primary)] shadow-xs"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold truncate flex items-center gap-1.5">
                      {entry.is_pinned && (
                        <Pin className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      )}
                      <span className="truncate">{entry.title}</span>
                    </span>
                    <Badge variant={typeMeta.badge}>{typeMeta.label}</Badge>
                  </div>

                  {entry.excerpt && (
                    <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
                      {entry.excerpt}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {entry.entry_date}
                    </span>
                    <span>· {entry.word_count}w</span>
                    {entry.mood && <span>· {entry.mood}</span>}
                    {entry.tags.slice(0, 2).map((tag) => (
                      <Badge key={tag} variant="neutral">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Markdown Editor & Reader */}
        <div className="lg:col-span-8">
          {!selectedEntry ? (
            <Card className="py-16 text-center space-y-4">
              <BookOpen className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
              <div>
                <h2 className="text-base font-semibold">Select or create a journal entry</h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Choose a quick template below to start writing right away.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {JOURNAL_TEMPLATES.map((tpl) => (
                  <Button
                    key={tpl.id}
                    variant="secondary"
                    size="xs"
                    onClick={() => handleOpenNewModal(tpl)}
                  >
                    <Plus className="w-3 h-3" />
                    <span>{tpl.label}</span>
                  </Button>
                ))}
              </div>
            </Card>
          ) : (
            <Card className="space-y-4">
              <form onSubmit={handleSaveEntry} className="space-y-4">
                {/* Title & Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    maxLength={200}
                    placeholder="Entry title..."
                    className="flex-1 text-lg font-semibold tracking-tight bg-transparent border-b border-transparent focus:border-[var(--accent-primary)] focus:outline-none py-1"
                  />

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => handleTogglePin(selectedEntry)}
                      title={selectedEntry.is_pinned ? "Unpin entry" : "Pin entry"}
                    >
                      <Pin
                        className={`w-3.5 h-3.5 ${
                          selectedEntry.is_pinned ? "text-[var(--accent-primary)]" : ""
                        }`}
                      />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => handleToggleArchive(selectedEntry)}
                      title={selectedEntry.is_archived ? "Restore entry" : "Archive entry"}
                    >
                      {selectedEntry.is_archived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => handleDeleteEntry(selectedEntry)}
                      title="Delete entry"
                      className="text-[var(--accent-danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="submit"
                      size="xs"
                      disabled={saving || !editTitle.trim() || !hasUnsavedChanges}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{saving ? "Saving..." : savedFlag ? "Saved" : "Save"}</span>
                    </Button>
                  </div>
                </div>

                {/* Metadata Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Type
                    </label>
                    <select
                      value={editType}
                      onChange={(e) => setEditType(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="daily">Daily Log</option>
                      <option value="reflection">Reflection</option>
                      <option value="note">Knowledge Note</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Entry Date
                    </label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Mood
                    </label>
                    <select
                      value={editMood}
                      onChange={(e) => setEditMood(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="">None</option>
                      {MOOD_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tags Editor */}
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Tags
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                    {editTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setEditTags(editTags.filter((t) => t !== tag))}
                          className="hover:opacity-75 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={editTagInput}
                      onChange={(e) => setEditTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addTagToList(editTagInput, editTags, setEditTags, setEditTagInput);
                        }
                      }}
                      onBlur={() => {
                        if (editTagInput.trim()) {
                          addTagToList(editTagInput, editTags, setEditTags, setEditTagInput);
                        }
                      }}
                      placeholder="Add tag + Enter..."
                      className="flex-1 min-w-[120px] bg-transparent text-xs focus:outline-none py-0.5"
                    />
                  </div>
                </div>

                {/* Markdown Toolbar & View Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-1">
                    {[
                      { label: "H2", snippet: "\n## Heading\n" },
                      { label: "Bold", snippet: "**bold**" },
                      { label: "Italic", snippet: "*italic*" },
                      { label: "List", snippet: "\n- Item" },
                      { label: "Checklist", snippet: "\n- [ ] Task" },
                      { label: "Quote", snippet: "\n> Quote" },
                      { label: "Code", snippet: "`code`" },
                    ].map((tool) => (
                      <button
                        key={tool.label}
                        type="button"
                        onClick={() => insertMarkdownSnippet(tool.snippet)}
                        className="px-2 py-1 rounded text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {tool.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] p-0.5">
                    {[
                      { id: "edit", label: "Edit", icon: Pencil },
                      { id: "split", label: "Split", icon: Columns2 },
                      { id: "preview", label: "Preview", icon: Eye },
                    ].map((mode) => {
                      const ModeIcon = mode.icon;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setViewMode(mode.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            viewMode === mode.id
                              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <ModeIcon className="w-3 h-3" />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editor / Preview Area */}
                <div
                  className={`grid gap-4 ${
                    viewMode === "split" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {viewMode !== "preview" && (
                    <textarea
                      ref={editorRef}
                      rows={14}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Write in Markdown (# headings, **bold**, - [ ] checklists, > quotes, `code`)..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm font-mono leading-relaxed resize-y focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                  )}
                  {viewMode !== "edit" && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 min-h-[280px] overflow-y-auto">
                      <MarkdownPreview content={editContent} />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <div className="flex items-center gap-3">
                    <span>{liveWordCount} words</span>
                    {selectedEntry.source_checkin_date && (
                      <Badge variant="success">
                        Synced from {selectedEntry.source_checkin_date} check-in
                      </Badge>
                    )}
                  </div>
                  {hasUnsavedChanges && (
                    <span className="text-[var(--accent-warning)] font-medium">
                      Unsaved changes
                    </span>
                  )}
                </div>
              </form>
            </Card>
          )}
        </div>
      </div>

      {/* New Entry Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">New Journal Entry</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Pick a structured template or start from a blank note.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Templates
              </div>
              <div className="flex flex-wrap gap-1.5">
                {JOURNAL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]/40 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Entry title..."
                  maxLength={200}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Type
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                  >
                    <option value="daily">Daily Log</option>
                    <option value="reflection">Reflection</option>
                    <option value="note">Knowledge Note</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Mood
                  </label>
                  <select
                    value={newMood}
                    onChange={(e) => setNewMood(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                  >
                    <option value="">None</option>
                    {MOOD_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Tags
                </label>
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                  {newTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => setNewTags(newTags.filter((t) => t !== tag))}
                        className="cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addTagToList(newTagInput, newTags, setNewTags, setNewTagInput);
                      }
                    }}
                    placeholder="Add tag + Enter..."
                    className="flex-1 min-w-[120px] bg-transparent text-xs focus:outline-none py-0.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Content (Markdown)
                </label>
                <textarea
                  rows={8}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Write your thoughts, notes, or reflections in Markdown..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm font-mono focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowNewModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={creating || !newTitle.trim()}>
                  {creating ? "Creating..." : "Create Entry"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
