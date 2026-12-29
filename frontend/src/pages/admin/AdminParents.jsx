import { useEffect, useState, useCallback } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import Avatar from "../../components/Avatar";
import DeleteParentModal from "../../components/admin/DeleteParentModal";
import ViewChildrenModal from "../../components/admin/ViewChildrenModal";
import CreateParentModal from "../../components/admin/CreateParentModal";
import EditParentModal from "../../components/admin/EditParentModal";

export default function AdminParents() {
  const [parents, setParents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [viewChildrenTarget, setViewChildrenTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      const { data } = await api.get("/parents", { params });
      setParents(data.parents);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load parents.") || "Could not load parents.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete(parentId) {
    try {
      const { data } = await api.delete(`/parents/${parentId}`);
      setActionMsg(data.message);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Delete failed.") || "Delete failed.");
      setDeleteTarget(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Parent Management</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="erp-btn erp-btn-primary"
        >
          + Add Parent
        </button>
      </div>

      <div className="flex gap-3 mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, email..."
          className="glass-input flex-1"
        />
      </div>

      {actionMsg && (
        <div className="erp-alert erp-alert-info mb-4" role="status">
          <span className="erp-alert-icon">ℹ</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{actionMsg}</div>
          </div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger mb-4" role="alert">
          <span className="erp-alert-icon">⚠</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{error}</div>
          </div>
        </div>
      )}

      <div className="erp-card">
        <div className="erp-table-container" role="grid">
          <table className="erp-table">
            <thead>
            <tr>
              <th scope="col">Parent Name</th>
              <th scope="col">Phone</th>
              <th scope="col">Email</th>
              <th scope="col">Children</th>
              <th scope="col">Relation</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="erp-table-empty"><div className="flex items-center justify-center gap-2" style={{ color: 'var(--text-muted)' }}><span className="spinner" style={{ borderColor: 'var(--brand-primary) transparent var(--brand-primary) transparent', width: '20px', height: '20px', borderWidth: '2px' }} />Loading...</div></td></tr>
            ) : parents.length === 0 ? (
              <tr><td colSpan={7} className="erp-table-empty"><div className="text-center" style={{ color: 'var(--text-muted)' }}>No parents found.</div></td></tr>
            ) : (
              parents.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <Avatar photoUrl={p.user?.photoUrl} name={p.fullName} size="w-7 h-7" text="text-xs" />
                      <span style={{ color: 'var(--text-primary)' }}>{p.fullName}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{p.phone}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{p.email || "—"}</td>
                  <td><span className="font-medium" style={{ color: 'var(--brand-primary)' }}>{p.childrenCount || 0}</span></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{p.relationToStudent || "Parent"}</td>
                  <td>
                    <span className={`erp-badge ${p.user?.status === "active" ? "erp-badge-success" : "erp-badge-neutral"}`}>
                      {p.user?.status}
                    </span>
                  </td>
                  <td className="space-x-2">
                    <button onClick={() => setViewChildrenTarget(p)} className="text-xs hover:underline" style={{ color: 'var(--brand-primary)' }}>View Children</button>
                    <button onClick={() => setEditTarget(p)} className="text-xs hover:underline" style={{ color: 'var(--brand-primary)' }}>Edit</button>
                    <button onClick={() => setDeleteTarget(p)} className="text-xs hover:underline font-medium" style={{ color: 'var(--danger-text)' }}>Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <CreateParentModal
          onClose={() => setShowCreate(false)}
          onCreated={(msg) => {
            setActionMsg(msg);
            setShowCreate(false);
            load();
          }}
        />
      )}

      {deleteTarget && (
        <DeleteParentModal
          parent={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => handleDelete(deleteTarget.id)}
        />
      )}

      {editTarget && (
        <EditParentModal
          parent={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={(msg) => {
            setActionMsg(msg);
            setEditTarget(null);
            load();
          }}
        />
      )}

      {viewChildrenTarget && (
        <ViewChildrenModal
          parent={viewChildrenTarget}
          onClose={() => setViewChildrenTarget(null)}
        />
      )}
    </div>
  </div>
  );
}