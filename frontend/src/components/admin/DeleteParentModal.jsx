import { useState } from "react";

export default function DeleteParentModal({ parent, onCancel, onConfirm }) {
  const [confirmText, setConfirmText] = useState("");
  const canDelete = confirmText.trim() === parent.fullName;

  return (
    <div className="erp-modal-backdrop" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="delete-parent-title">
      <div className="erp-modal erp-modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="delete-parent-title" className="erp-modal-title" style={{ color: 'var(--danger-text)' }}>Delete Parent Profile</h2>
          <button onClick={onCancel} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
            This permanently deletes <span className="font-medium">{parent.fullName}</span>'s parent profile
            and unlinks all children. Their student accounts remain active. This cannot be undone.
          </p>
          <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            Type <span className="font-mono font-medium">{parent.fullName}</span> to confirm:
          </label>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className="glass-input mb-4"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={onConfirm}
              disabled={!canDelete}
              className="erp-btn erp-btn-danger flex-1"
            >
              Delete permanently
            </button>
            <button onClick={onCancel} className="erp-btn erp-btn-secondary flex-1">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}