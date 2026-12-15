"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileText,
  FolderOpen,
  Lock,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { PdfPreviewModal, formatPdfBytes, type PdfPreviewTarget } from "@/components/student/PdfPreviewModal";

type CourseOption = { id: string; title: string; slug: string };
type ModuleOption = { id: string; course_id: string; module_number: string; title: string; sort_order: number };
type LessonOption = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_number: string;
  title: string;
  sort_order: number;
};

type AdminResourceRow = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_id: string | null;
  title?: string;
  resource_name?: string;
  file_name?: string;
  original_file_name?: string;
  storage_bucket: string;
  storage_path: string;
  mime_type?: string;
  file_size?: number;
  file_size_bytes?: number;
  resource_type?: string;
  resource_kind?: string;
  description?: string | null;
  display_order?: number;
  sort_order?: number;
  is_published: boolean;
  created_at?: string;
};

type AdminResourcesPayload = {
  config: {
    bucket: string;
    maxSizeBytes: number;
    maxSizeMb: number;
    allowedMimeTypes: string[];
  };
  courses: CourseOption[];
  modules: ModuleOption[];
  lessons: LessonOption[];
  resources: AdminResourceRow[];
  pagination: { page: number; pageSize: number; total: number };
};

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  module_pdf: "Module PDF",
  lesson_pdf: "Lesson PDF",
  practice_sheet: "Practice Sheet",
  workbook: "Workbook",
  additional_material: "Additional Material",
};

const TOKEN_STORAGE_KEY = "jp_admin_resources_token";

export default function AdminCourseResourcesPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [adminToken, setAdminToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authNeeded, setAuthNeeded] = useState(false);

  const [payload, setPayload] = useState<AdminResourcesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterModuleId, setFilterModuleId] = useState("");
  const [filterLessonId, setFilterLessonId] = useState("");

  // Upload form
  const [courseId, setCourseId] = useState("recorded-bhakti-foundation");
  const [moduleId, setModuleId] = useState("module-1");
  const [lessonId, setLessonId] = useState("");
  const [resourceName, setResourceName] = useState("");
  const [resourceType, setResourceType] = useState("module_pdf");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isPublished, setIsPublished] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);

  // Row action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [editingRow, setEditingRow] = useState<AdminResourceRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editOrder, setEditOrder] = useState("1");
  const [editType, setEditType] = useState("module_pdf");
  const [previewPdf, setPreviewPdf] = useState<PdfPreviewTarget | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
      if (saved) {
        setAdminToken(saved);
        setTokenInput(saved);
      }
    } catch {
      // ignore storage unavailable
    }
  }, []);

  const authHeaders = useCallback(
    (tokenOverride?: string): HeadersInit => {
      const token = (tokenOverride ?? adminToken).trim();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    [adminToken],
  );

  const loadResources = useCallback(
    async (tokenOverride?: string) => {
      setLoading(true);
      setStatusError("");
      try {
        const params = new URLSearchParams({ courseId });
        if (filterModuleId) params.set("moduleId", filterModuleId);
        if (filterLessonId) params.set("lessonId", filterLessonId);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/admin/resources?${params.toString()}`, {
          headers: authHeaders(tokenOverride),
          cache: "no-store",
        });

        if (res.status === 401 || res.status === 403) {
          setAuthNeeded(true);
          setPayload(null);
          return;
        }

        const data = (await res.json()) as AdminResourcesPayload & { error?: string };
        if (!res.ok) {
          setStatusError(data.error || "Failed to load course resources.");
          return;
        }

        setAuthNeeded(false);
        setPayload(data);
        if (data.modules.length > 0 && !data.modules.some((m) => m.id === moduleId)) {
          setModuleId(data.modules[0].id);
        }
      } catch {
        setStatusError("Network error while loading course resources.");
      } finally {
        setLoading(false);
      }
    },
    [authHeaders, courseId, filterLessonId, filterModuleId, moduleId, search],
  );

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const unlockWithToken = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    setAdminToken(cleaned);
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
    void loadResources(cleaned);
  };

  const modules = useMemo(() => payload?.modules ?? [], [payload]);
  const lessons = useMemo(() => payload?.lessons ?? [], [payload]);
  const lessonsInSelectedModule = useMemo(
    () => lessons.filter((l) => l.module_id === moduleId),
    [lessons, moduleId],
  );

  const maxSizeMb = payload?.config.maxSizeMb ?? 25;
  const maxSizeBytes = payload?.config.maxSizeBytes ?? 25 * 1024 * 1024;

  const targetStorageFolder = useMemo(() => {
    const mod = modules.find((m) => m.id === moduleId);
    const modNum = (mod?.module_number || moduleId).replace(/\D/g, "").padStart(2, "0") || "01";
    const les = lessonId ? lessons.find((l) => l.id === lessonId) : null;
    const sub = les
      ? `lesson-${les.lesson_number.replace(/\./g, "-")}`
      : "module-resources";
    return `course-materials/108-harmonium/module-${modNum}/${sub}/`;
  }, [lessonId, lessons, moduleId, modules]);

  const validateClientPdf = (file: File): string | null => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return "Only .pdf files are accepted.";
    }
    if (file.type && file.type !== "application/pdf") {
      return `Unsupported file type (${file.type}). Only application/pdf is allowed.`;
    }
    if (file.size <= 0) {
      return "Selected PDF file is empty.";
    }
    if (file.size > maxSizeBytes) {
      return `PDF exceeds maximum upload limit of ${maxSizeMb} MB.`;
    }
    return null;
  };

  const handleFileChosen = (file: File | null) => {
    setStatusError("");
    setStatusSuccess("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const err = validateClientPdf(file);
    if (err) {
      setSelectedFile(null);
      setStatusError(err);
      return;
    }
    setSelectedFile(file);
    if (!resourceName.trim()) {
      setResourceName(file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError("");
    setStatusSuccess("");

    if (!selectedFile) {
      setStatusError("Please choose a PDF file to upload.");
      return;
    }
    const clientErr = validateClientPdf(selectedFile);
    if (clientErr) {
      setStatusError(clientErr);
      return;
    }
    if (!resourceName.trim()) {
      setStatusError("Please enter a resource title.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("courseId", courseId);
    formData.append("moduleId", moduleId);
    if (lessonId) formData.append("lessonId", lessonId);
    formData.append("resourceName", resourceName.trim());
    formData.append("resourceType", resourceType);
    formData.append("description", description.trim());
    formData.append("displayOrder", displayOrder || "1");
    formData.append("isPublished", String(isPublished));

    setUploading(true);
    setUploadPercent(0);

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/admin/resources");
        if (adminToken.trim()) {
          xhr.setRequestHeader("Authorization", `Bearer ${adminToken.trim()}`);
        }

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && evt.total > 0) {
            setUploadPercent(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
          }
        };

        xhr.onload = () => {
          setUploadPercent(100);
          let parsed: { error?: string; resource?: AdminResourceRow } = {};
          try {
            parsed = JSON.parse(xhr.responseText || "{}") as {
              error?: string;
              resource?: AdminResourceRow;
            };
          } catch {
            // ignore
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            setStatusSuccess(
              `Uploaded "${parsed.resource?.resource_name || resourceName.trim()}" to private bucket (${parsed.resource?.storage_path || targetStorageFolder}).`,
            );
            setSelectedFile(null);
            setResourceName("");
            setDescription("");
            if (fileInputRef.current) fileInputRef.current.value = "";
            resolve();
          } else {
            reject(new Error(parsed.error || `Upload failed (${xhr.status}).`));
          }
        };

        xhr.onerror = () => reject(new Error("Network failure during upload."));
        xhr.send(formData);
      });

      await loadResources();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const togglePublish = async (row: AdminResourceRow) => {
    setBusyId(row.id);
    setStatusError("");
    setStatusSuccess("");
    try {
      const res = await fetch(`/api/admin/resources/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ isPublished: !row.is_published }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusError(data.error || "Failed to update publish status.");
        return;
      }
      setStatusSuccess(
        `Resource "${row.resource_name || row.title}" is now ${!row.is_published ? "Published" : "Draft (Hidden)"}.`,
      );
      await loadResources();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setBusyId(editingRow.id);
    setStatusError("");
    setStatusSuccess("");
    try {
      const res = await fetch(`/api/admin/resources/${encodeURIComponent(editingRow.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({
          resourceName: editTitle.trim(),
          description: editDesc.trim() || null,
          displayOrder: Number(editOrder || 1) || 1,
          resourceType: editType,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusError(data.error || "Failed to save changes.");
        return;
      }
      setEditingRow(null);
      setStatusSuccess("Resource metadata updated.");
      await loadResources();
    } finally {
      setBusyId(null);
    }
  };

  const handleReplaceFileSelected = async (file: File | null) => {
    if (!file || !replaceTargetId) return;
    const err = validateClientPdf(file);
    if (err) {
      setStatusError(err);
      setReplaceTargetId(null);
      return;
    }

    setBusyId(replaceTargetId);
    setStatusError("");
    setStatusSuccess("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/admin/resources/${encodeURIComponent(replaceTargetId)}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusError(data.error || "Failed to replace PDF file.");
        return;
      }
      setStatusSuccess(`Replaced PDF file safely with "${file.name}".`);
      await loadResources();
    } finally {
      setBusyId(null);
      setReplaceTargetId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setStatusError("");
    setStatusSuccess("");
    try {
      const res = await fetch(`/api/admin/resources/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusError(data.error || "Failed to delete resource.");
        return;
      }
      setConfirmDeleteId(null);
      setStatusSuccess("PDF deleted from database and private Supabase Storage.");
      await loadResources();
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminPreview = async (row: AdminResourceRow) => {
    setBusyId(row.id);
    setStatusError("");
    try {
      const res = await fetch(`/api/admin/resources/${encodeURIComponent(row.id)}`, {
        headers: authHeaders(),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setStatusError(data.error || "Could not generate admin preview link.");
        return;
      }
      setPreviewPdf({
        url: data.url,
        title: row.resource_name || row.title || "Course PDF",
        fileName: row.original_file_name || row.file_name || "document.pdf",
      });
    } finally {
      setBusyId(null);
    }
  };

  const moduleLookup = useMemo(() => new Map(modules.map((m) => [m.id, m])), [modules]);
  const lessonLookup = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  return (
    <div className="min-h-screen bg-[#f9f6f0] text-[#1c1f1c] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dfd7c9] pb-5">
          <div>
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6c685f] hover:text-[#9c5a3c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Student Portal
            </Link>
            <h1 className="mt-2 font-serif text-3xl text-[#172821]">
              Course PDF Storage Manager
            </h1>
            <p className="mt-1 text-xs text-[#646159]">
              Private Supabase Storage bucket <code className="rounded bg-[#efe9dc] px-1.5 py-0.5">course-materials</code>{" "}
              for the 108 Harmonium Course. Max {maxSizeMb} MB · PDF only.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Link
              href="/admin/videos"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7c9] bg-white px-3 py-1.5 font-medium text-[#172821] hover:border-[#9c5a3c]"
            >
              Manage Course Videos (Bunny Stream) →
            </Link>
            <div className="flex items-center gap-2 text-[#2b5141]">
              <ShieldCheck className="h-4 w-4" />
              <span>Signed URL Delivery · Non-Public Bucket</span>
            </div>
          </div>
        </div>

        {statusError && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {statusError}
          </div>
        )}
        {statusSuccess && (
          <div className="flex items-center gap-2 rounded-lg border border-[#2b5141]/30 bg-[#eaf2ed] px-4 py-3 text-xs text-[#172821]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2b5141]" />
            <span>{statusSuccess}</span>
          </div>
        )}

        {authNeeded ? (
          <form
            onSubmit={unlockWithToken}
            className="mx-auto max-w-lg rounded-xl border border-[#dfd7c9] bg-white p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2.5 text-[#172821]">
              <Lock className="h-5 w-5 text-[#9c5a3c]" />
              <h2 className="font-serif text-xl">Administrator Access Required</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#646159]">
              Sign in with an administrator account (<code className="rounded bg-[#f4efe5] px-1">user_roles.role = admin</code>) or enter your server{" "}
              <code className="rounded bg-[#f4efe5] px-1">ADMIN_ACCESS_TOKEN</code> to manage private course PDFs.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter ADMIN_ACCESS_TOKEN"
                className="h-10 flex-1 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 text-xs outline-none focus:border-[#9c5a3c]"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#244336] px-5 text-xs font-medium text-white hover:opacity-92"
              >
                Unlock
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Upload Panel */}
            <section className="lg:col-span-5 rounded-xl border border-[#dfd7c9] bg-white p-5 sm:p-6 shadow-sm">
              <h2 className="font-serif text-xl text-[#172821]">Upload New Course PDF</h2>
              <p className="mt-1 text-xs text-[#646159]">
                Files are stored privately with unique collision-free names while preserving original filenames for student downloads.
              </p>

              <form onSubmit={handleUploadSubmit} className="mt-5 space-y-4 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-[#303530]">Course</label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                  >
                    {(payload?.courses.length ? payload.courses : [{ id: "recorded-bhakti-foundation", title: "108 Harmonium Course" }]).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Module</label>
                    <select
                      value={moduleId}
                      onChange={(e) => {
                        setModuleId(e.target.value);
                        setLessonId("");
                        setResourceType("module_pdf");
                      }}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                    >
                      {modules.map((m) => (
                        <option key={m.id} value={m.id}>
                          Module {m.module_number}: {m.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Lesson (Optional)</label>
                    <select
                      value={lessonId}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setLessonId(nextVal);
                        setResourceType(nextVal ? "lesson_pdf" : "module_pdf");
                      }}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                    >
                      <option value="">Module-level Material (No specific lesson)</option>
                      {lessonsInSelectedModule.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.lesson_number} {l.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-lg border border-[#e5decf] bg-[#f7f3ea] px-3 py-2 text-[11px] text-[#59564e]">
                  <span className="font-semibold text-[#9c5a3c]">Storage Folder:</span>{" "}
                  <code className="break-all">{targetStorageFolder}</code>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-[#303530]">Resource Title</label>
                  <input
                    type="text"
                    required
                    value={resourceName}
                    onChange={(e) => setResourceName(e.target.value)}
                    placeholder="e.g. Module 01 Workbook: Bhakti & Nada Yoga"
                    className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Resource Type</label>
                    <select
                      value={resourceType}
                      onChange={(e) => setResourceType(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                    >
                      {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#303530]">Display Order</label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-[#303530]">Description (Optional)</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief guidance for students on how to use this PDF..."
                    className="w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] p-3 outline-none focus:border-[#9c5a3c]"
                  />
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0] ?? null;
                    handleFileChosen(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition ${
                    dragActive
                      ? "border-[#9c5a3c] bg-[#f7efe6]"
                      : "border-[#d8cfbe] bg-[#fcfaf5] hover:border-[#9c5a3c]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
                  />
                  <UploadCloud className="mx-auto h-6 w-6 text-[#9c5a3c]" />
                  {selectedFile ? (
                    <div className="mt-2">
                      <p className="font-medium text-[#172821]">{selectedFile.name}</p>
                      <p className="text-[11px] text-[#646159]">{formatPdfBytes(selectedFile.size)} · Ready to upload</p>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <p className="font-medium text-[#172821]">Drop PDF here or click to browse</p>
                      <p className="text-[11px] text-[#646159]">Only .pdf documents up to {maxSizeMb} MB</p>
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#303530]">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-[#dfd7c9] accent-[#244336]"
                  />
                  Publish immediately to enrolled students
                </label>

                {uploading && (
                  <div className="space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe9dc]">
                      <div
                        className="h-full bg-[#244336] transition-all"
                        style={{ width: `${uploadPercent}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#646159]">Uploading to Supabase Storage... {uploadPercent}%</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#244336] px-4 text-xs font-medium uppercase tracking-[0.14em] text-white transition hover:opacity-92 disabled:opacity-50"
                >
                  <UploadCloud className="h-4 w-4" />
                  {uploading ? "Uploading PDF..." : "Upload Course PDF"}
                </button>
              </form>
            </section>

            {/* Managed Files Table */}
            <section className="lg:col-span-7 rounded-xl border border-[#dfd7c9] bg-white p-5 sm:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl text-[#172821]">
                    Uploaded PDFs ({payload?.pagination.total ?? 0})
                  </h2>
                  <p className="text-xs text-[#646159]">
                    Only published items appear inside enrolled student modules and lessons.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadResources()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 text-xs font-medium text-[#172821] hover:border-[#9c5a3c]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {/* Filter Bar */}
              <div className="mt-4 grid gap-2.5 sm:grid-cols-3 text-xs">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#767268]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title or filename..."
                    className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] pl-8 pr-3 outline-none focus:border-[#9c5a3c]"
                  />
                </div>
                <select
                  value={filterModuleId}
                  onChange={(e) => {
                    setFilterModuleId(e.target.value);
                    setFilterLessonId("");
                  }}
                  className="h-9 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-2.5 outline-none focus:border-[#9c5a3c]"
                >
                  <option value="">All Modules</option>
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      Module {m.module_number}
                    </option>
                  ))}
                </select>
                <select
                  value={filterLessonId}
                  onChange={(e) => setFilterLessonId(e.target.value)}
                  className="h-9 rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-2.5 outline-none focus:border-[#9c5a3c]"
                >
                  <option value="">All Scopes &amp; Lessons</option>
                  <option value="__module_only__">Module Materials Only</option>
                  {lessons
                    .filter((l) => !filterModuleId || l.module_id === filterModuleId)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.lesson_number} {l.title}
                      </option>
                    ))}
                </select>
              </div>

              <input
                ref={replaceInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => void handleReplaceFileSelected(e.target.files?.[0] ?? null)}
              />

              <div className="mt-5 space-y-3">
                {loading && !payload ? (
                  <p className="py-8 text-center text-xs text-[#646159]">Loading resources...</p>
                ) : (payload?.resources.length ?? 0) === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#dfd7c9] bg-[#fcfaf5] p-8 text-center">
                    <FolderOpen className="mx-auto h-7 w-7 text-[#8e897f]" />
                    <p className="mt-2 text-sm font-medium text-[#172821]">No matching course PDFs yet</p>
                    <p className="mt-1 text-xs text-[#646159]">
                      Use the upload panel on the left to attach a PDF to a module or lesson.
                    </p>
                  </div>
                ) : (
                  payload?.resources.map((row) => {
                    const mod = moduleLookup.get(row.module_id);
                    const les = row.lesson_id ? lessonLookup.get(row.lesson_id) : null;
                    const title = row.resource_name || row.title || "Untitled PDF";
                    const origName = row.original_file_name || row.file_name || "document.pdf";
                    const size = row.file_size ?? row.file_size_bytes ?? 0;

                    return (
                      <div
                        key={row.id}
                        className="rounded-xl border border-[#e4ddd0] bg-[#fcfaf5] p-4 text-xs transition hover:border-[#c99b7c]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#9c5a3c]" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-serif text-base text-[#172821]">{title}</p>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                    row.is_published
                                      ? "bg-[#e2efe7] text-[#1d4432]"
                                      : "bg-[#eee7da] text-[#6d675c]"
                                  }`}
                                >
                                  {row.is_published ? "Published" : "Draft"}
                                </span>
                                <span className="rounded-full bg-[#efe9dc] px-2 py-0.5 text-[10px] text-[#59544b]">
                                  {RESOURCE_TYPE_LABELS[row.resource_type || ""] || row.resource_type || row.resource_kind}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] font-medium text-[#9c5a3c]">
                                Module {mod?.module_number || row.module_id}
                                {les ? ` -> Lesson ${les.lesson_number}: ${les.title}` : " (Module-level PDF)"}
                              </p>
                              {row.description && (
                                <p className="mt-1 text-xs text-[#57544d]">{row.description}</p>
                              )}
                              <p className="mt-1.5 break-all text-[11px] text-[#736f67]">
                                {origName} · {formatPdfBytes(size)} ·{" "}
                                <code>{row.storage_bucket}/{row.storage_path}</code>
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#ece5d8] pt-3">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void handleAdminPreview(row)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium text-[#172821] hover:border-[#9c5a3c]"
                          >
                            <Eye className="h-3 w-3 text-[#9c5a3c]" />
                            Preview
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => void togglePublish(row)}
                            className="inline-flex h-7 items-center rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium text-[#172821] hover:border-[#244336]"
                          >
                            {row.is_published ? "Unpublish" : "Publish"}
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => {
                              setEditingRow(row);
                              setEditTitle(title);
                              setEditDesc(row.description || "");
                              setEditOrder(String(row.display_order ?? row.sort_order ?? 1));
                              setEditType(row.resource_type || "module_pdf");
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium text-[#172821] hover:border-[#9c5a3c]"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => {
                              setReplaceTargetId(row.id);
                              replaceInputRef.current?.click();
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[#dfd7c9] bg-white px-2.5 text-[11px] font-medium text-[#172821] hover:border-[#9c5a3c]"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Replace PDF
                          </button>

                          {confirmDeleteId === row.id ? (
                            <div className="ml-auto flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => void handleDelete(row.id)}
                                className="inline-flex h-7 items-center rounded bg-red-700 px-2.5 text-[11px] font-medium text-white hover:bg-red-800"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex h-7 items-center rounded border border-[#dfd7c9] bg-white px-2 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              className="ml-auto inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-white px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Inline Metadata Edit Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingRow(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-xl border border-[#dfd7c9] bg-white p-6 text-xs shadow-xl"
          >
            <h3 className="font-serif text-xl text-[#172821]">Edit Resource Details</h3>
            <div>
              <label className="mb-1 block font-medium text-[#303530]">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none focus:border-[#9c5a3c]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#303530]">Type</label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-2.5 outline-none"
                >
                  {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#303530]">Display Order</label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={editOrder}
                  onChange={(e) => setEditOrder(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] px-3 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#303530]">Description</label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-[#dfd7c9] bg-[#fcfaf5] p-3 outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="h-9 rounded-lg border border-[#dfd7c9] px-4 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editingRow.id}
                className="h-9 rounded-lg bg-[#244336] px-4 font-medium text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <PdfPreviewModal target={previewPdf} onClose={() => setPreviewPdf(null)} />
    </div>
  );
}
