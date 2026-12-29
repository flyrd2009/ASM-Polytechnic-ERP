import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";
import Avatar from "../../components/Avatar";

export default function ViewChildrenModal({ parent, onClose }) {
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        const { data } = await api.get(`/parents/${parent.id}`, { params: { includeChildren: true } });
        setChildren(data.parent.children || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [parent.id]);

  function handleLoginAsChild(child) {
    const loginId = child.User?.loginId || child.enrollmentNo;
    if (!loginId) return;
    onClose();
    navigate(`/login?loginId=${encodeURIComponent(loginId)}`);
  }

  if (loading) return (
    <div className="erp-modal-backdrop" role="dialog" aria-modal="true">
      <div className="erp-modal erp-modal-md" style={{ textAlign: 'center' }}>
        <div className="erp-modal-body">
          <div className="spinner mx-auto" style={{ borderColor: 'var(--brand-primary) transparent var(--brand-primary) transparent', width: '32px', height: '32px', borderWidth: '3px' }} />
          <p className="mt-3" style={{ color: 'var(--text-muted)' }}>Loading...</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="erp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="view-children-title">
      <div className="erp-modal erp-modal-lg max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="view-children-title" className="erp-modal-title" style={{ color: 'var(--text-primary)' }}>Children of {parent.fullName}</h2>
          <button onClick={onClose} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          {children.length === 0 ? (
            <p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>No children linked to this parent.</p>
          ) : (
            <div className="space-y-3">
              {children.map((c) => (
                <div key={c.id} className="erp-card-outlined p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar photoUrl={c.User?.photoUrl} name={c.User?.fullName} size="w-10 h-10" text="text-sm" />
                    <div>
                      <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{c.User?.fullName}</p>
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{c.enrollmentNo} • {c.branch} • Sem {c.currentSemester}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded-full erp-badge ${c.User?.status === "active" ? "erp-badge-success" : "erp-badge-neutral"}`}>
                      {c.User?.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLoginAsChild(c)}
                      className="erp-btn erp-btn-secondary erp-btn-sm"
                    >
                      Log in →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}