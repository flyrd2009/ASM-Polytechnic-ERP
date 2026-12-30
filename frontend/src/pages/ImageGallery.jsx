import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { useFeedback } from "../components/FeedbackProvider";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const API_ORIGIN = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001/api`).replace(/\/api\/?$/, "");

const CATEGORIES = [
  "Campus",
  "Events & Festivals",
  "Workshops & Labs",
  "Sports & Cultural",
  "Exams & Practicals",
  "Achievements",
  "Other",
];

const CATEGORY_BADGE = {
  Campus: "erp-badge-primary",
  "Events & Festivals": "erp-badge-success",
  "Workshops & Labs": "erp-badge-info",
  "Sports & Cultural": "erp-badge-warning",
  "Exams & Practicals": "erp-badge-neutral",
  Achievements: "erp-badge-primary",
  Other: "erp-badge-neutral",
};

function resolveImageUrl(url) {
  if (!url) return "";
  return url.startsWith("http") ? url : `${API_ORIGIN}${url}`;
}

function formatSize(bytes) {
  const num = Number(bytes || 0);
  if (!num) return "";
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 *
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000); 1024)).toFixed(1)} MB`;
}

export default function ImageGallery() {
  const { user } = useAuth();
  const { confirmDialog, toast } = useFeedback();
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const fileInputRef = useRef(null);

  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [lightboxIdx, setLightboxIdx] = useState(-1);

  // Admin upload form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Campus");
  const [albumName, setAlbumName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/gallery");
      setPhotos(Array.isArray(data?.photos) ? data.photos : []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load image gallery."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  useRealtimeSync(["GalleryPhoto"], loadGallery);

  // Create & revoke temporary thumbnail preview URLs safely
  useEffect(() => {
    const items = files.map((file) => ({
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
    }));
    setPreviews(items);
    return () => {
      items.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [files]);

  const filteredPhotos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photos.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.title || ""} ${p.albumName || ""} ${p.description || ""} ${p.category || ""}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [photos, categoryFilter, search]);

  // Keep lightbox index safe if photos change in real time
  useEffect(() => {
    if (lightboxIdx >= filteredPhotos.length) {
      setLightboxIdx(filteredPhotos.length - 1);
    }
  }, [filteredPhotos.length, lightboxIdx]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIdx < 0) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setLightboxIdx(-1);
      if (e.key === "ArrowLeft") {
        setLightboxIdx((i) => (i > 0 ? i - 1 : filteredPhotos.length - 1));
      }
      if (e.key === "ArrowRight") {
        setLightboxIdx((i) => (i < filteredPhotos.length - 1 ? i + 1 : 0));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, filteredPhotos.length]);

  function handleFilePick(e) {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 12) {
      setError("You can select up to 12 photos at a time.");
      setFiles(picked.slice(0, 12));
      return;
    }
    setError("");
    setFiles(picked);
  }

  function handleRemoveSelectedFile(removeIdx) {
    setFiles((prev) => prev.filter((_, idx) => idx !== removeIdx));
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a photo title or caption.");
      return;
    }
    if (files.length === 0) {
      setError("Please select at least one photo to upload.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMsg("");

    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("category", category);
      if (albumName.trim()) fd.append("albumName", albumName.trim());
      if (eventDate) fd.append("eventDate", eventDate);
      if (description.trim()) fd.append("description", description.trim());
      for (const file of files) {
        fd.append("photos", file);
      }

      const { data } = await api.post("/gallery", fd);
      setTitle("");
      setAlbumName("");
      setEventDate("");
      setDescription("");
      setFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setMsg(data?.message || "Photos uploaded and synced in real time.");
      notifyLocalTabs("GalleryPhoto");
      loadGallery();
    } catch (err) {
      setError(getErrorMessage(err, "Photo upload failed."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(photo) {
    if (!photo) return;
    if (!(await confirmDialog({ title: "Confirm Delete", message: `Delete "${photo.title}" from the image gallery?`, confirmText: "Delete", danger: true }))) return;
    setError("");
    setMsg("");

    try {
      await api.delete(`/gallery/${photo.id}`);
      setMsg("Photo deleted from gallery.");
      notifyLocalTabs("GalleryPhoto");
      setLightboxIdx(-1);
      loadGallery();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete photo."));
    }
  }

  const activePhoto = lightboxIdx >= 0 ? filteredPhotos[lightboxIdx] : null;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="erp-card p-4 mb-4" data-role-chart="ImageGallery">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = [];
          if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>Waiting for live records...</p>;
          const bucketSize = Math.max(1, Math.ceil(rows.length / 6));
          const pts = [];
          for (let i = 0; i < rows.length && pts.length < 6; i += bucketSize) {
            const slice = rows.slice(i, i + bucketSize);
            const numeric = slice
              .map((r) => Number(r?.marksObtained ?? r?.marks ?? r?.score ?? r?.amount ?? NaN))
              .filter((n) => Number.isFinite(n));
            const val = numeric.length
              ? Math.round(numeric.reduce((a, b) => a + b, 0) / numeric.length)
              : slice.length;
            pts.push({ label: `#${i + 1}`, value: val });
          }
          return <ErpTrendChart points={pts} />;
        })()}
      </div>
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Image Gallery
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isAdmin
              ? "Upload campus, lab, sports, and event photos (visible to all roles in real time)"
              : "Campus life, events, workshops, and institute photo gallery (Read-Only)"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or album..."
            className="glass-input w-48"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="glass-input w-auto"
          >
            <option value="ALL">All Categories ({photos.length})</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info" role="status">
          <span>i</span>
          <div>{msg}</div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span>!</span>
          <div>{error}</div>
        </div>
      )}

      {/* Admin Only: Upload Photos Form */}
      {isAdmin && (
        <form onSubmit={handleUpload} className="erp-card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
            + Upload Photos to Gallery
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="erp-label">Title / Caption *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Annual Tech Fest 2026 Highlights"
                className="glass-input"
                required
              />
            </div>

            <div>
              <label className="erp-label">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">Event Date (Optional)</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="glass-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="erp-label">Album Name (Optional)</label>
              <input
                value={albumName}
                onChange={(e) => setAlbumName(e.target.value)}
                placeholder="e.g., Orientation 2026"
                className="glass-input"
              />
            </div>

            <div className="md:col-span-2">
              <label className="erp-label">Description (Optional)</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short note about these photos..."
                className="glass-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <label className="erp-label">Select Photos (JPG, PNG, WebP, GIF — Max 12 files, 10 MB each)</label>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFilePick}
                className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || files.length === 0}
              className="erp-btn erp-btn-primary"
            >
              {submitting
                ? "Uploading..."
                : `Upload ${files.length > 0 ? `${files.length} Photo(s)` : "Photos"}`}
            </button>
          </div>

          {/* Live Thumbnail Preview Strip */}
          {previews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-2">
              {previews.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="relative rounded-xl overflow-hidden border"
                  style={{ borderColor: "var(--glass-surface-border)" }}
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-full h-24 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSelectedFile(idx)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white text-[10px] leading-none flex items-center justify-center"
                    title="Remove photo"
                  >
                    x
                  </button>
                  <div className="p-1 text-[10px] truncate" style={{ color: "var(--text-secondary)" }}>
                    {item.name} ({formatSize(item.size)})
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="erp-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          Loading gallery photos...
        </div>
      ) : filteredPhotos.length === 0 ? (
        <div className="erp-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          {isAdmin
            ? "No photos uploaded yet. Use the form above to add campus or event photos."
            : "No photos available in the gallery right now."}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredPhotos.map((photo, idx) => (
            <div
              key={photo.id}
              className="erp-card overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="block w-full h-48 overflow-hidden bg-slate-100 focus:outline-none"
                title="Click to view full photo"
              >
                <img
                  src={resolveImageUrl(photo.thumbUrl || photo.imageUrl)}
                  alt={photo.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-200 hover:scale-105"
                />
              </button>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`erp-badge ${CATEGORY_BADGE[photo.category] || "erp-badge-neutral"}`}>
                      {photo.category}
                    </span>
                    {photo.albumName && (
                      <span className="text-[10px] font-medium truncate" style={{ color: "var(--text-muted)" }}>
                        {photo.albumName}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold line-clamp-1" style={{ color: "var(--text-primary)" }}>
                    {photo.title}
                  </h3>
                  {photo.description && (
                    <p className="text-xs line-clamp-2" style={{ color: "var(--text-secondary)" }}>
                      {photo.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t text-[11px]" style={{ borderColor: "var(--glass-surface-border)", color: "var(--text-muted)" }}>
                  <span>{photo.eventDate || new Date(photo.createdAt).toLocaleDateString()}</span>
                  <div className="flex items-center gap-2">
                    <a
                      href={resolveImageUrl(photo.imageUrl)}
                      target="_blank"
                      rel="noreferrer"
                      download={photo.fileName || undefined}
                      className="hover:underline font-medium"
                      style={{ color: "var(--brand-primary)" }}
                    >
                      Open
                    </a>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(photo)}
                        className="hover:underline font-medium"
                        style={{ color: "var(--danger-text)" }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {activePhoto && (
        <div
          className="erp-modal-backdrop"
          onClick={() => setLightboxIdx(-1)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="erp-modal"
            style={{ maxWidth: "900px", width: "100%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="erp-modal-header">
              <div className="min-w-0">
                <h3 className="erp-modal-title truncate">{activePhoto.title}</h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  {activePhoto.category}
                  {activePhoto.albumName ? ` - ${activePhoto.albumName}` : ""}
                  {activePhoto.eventDate ? ` - ${activePhoto.eventDate}` : ""}
                  {` (${lightboxIdx + 1} / ${filteredPhotos.length})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(-1)}
                className="erp-modal-close"
                aria-label="Close preview"
              >
                x
              </button>
            </div>

            <div className="erp-modal-body space-y-3">
              <div className="flex items-center justify-center rounded-xl overflow-hidden bg-slate-900 max-h-[62vh]">
                <img
                  src={resolveImageUrl(activePhoto.imageUrl)}
                  alt={activePhoto.title}
                  className="max-h-[62vh] w-auto object-contain"
                />
              </div>
              {activePhoto.description && (
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  {activePhoto.description}
                </p>
              )}
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Uploaded by {activePhoto.uploadedByName || "Admin"} - {activePhoto.fileName || "Image"}
                {activePhoto.fileSize ? ` (${formatSize(activePhoto.fileSize)})` : ""}
              </div>
            </div>

            <div className="erp-modal-footer flex-wrap justify-between">
              <div className="flex items-center gap-2">
                {filteredPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIdx((i) => (i > 0 ? i - 1 : filteredPhotos.length - 1))
                      }
                      className="erp-btn erp-btn-secondary erp-btn-sm"
                    >
                      &lt; Prev
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIdx((i) => (i < filteredPhotos.length - 1 ? i + 1 : 0))
                      }
                      className="erp-btn erp-btn-secondary erp-btn-sm"
                    >
                      Next &gt;
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={resolveImageUrl(activePhoto.imageUrl)}
                  target="_blank"
                  rel="noreferrer"
                  download={activePhoto.fileName || undefined}
                  className="erp-btn erp-btn-primary erp-btn-sm"
                >
                  Open / Download
                </a>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(activePhoto)}
                    className="erp-btn erp-btn-secondary erp-btn-sm"
                    style={{ color: "var(--danger-text)" }}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}