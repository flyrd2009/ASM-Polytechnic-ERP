import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Apply Leave - Leave application form and history
 * Uses liquid glass design system
 */
export default function ASMApplyLeave() {
  const { user } = useAuth();
  const [leaveHistory, setLeaveHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('apply');
  const [formData, setFormData] = useState({
    leaveType: 'sick',
    startDate: '',
    endDate: '',
    reason: '',
    contactDuringLeave: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const sampleHistory = [
    { id: 1, leaveType: 'Sick Leave', startDate: '2024-01-10', endDate: '2024-01-12', days: 3, reason: 'High fever and flu', status: 'Approved', appliedOn: '2024-01-09', approvedBy: 'Class Teacher' },
    { id: 2, leaveType: 'Personal Leave', startDate: '2023-12-15', endDate: '2023-12-16', days: 2, reason: 'Family function', status: 'Approved', appliedOn: '2023-12-10', approvedBy: 'Principal' },
    { id: 3, leaveType: 'Sick Leave', startDate: '2023-11-20', endDate: '2023-11-21', days: 2, reason: 'Stomach infection', status: 'Rejected', appliedOn: '2023-11-19', approvedBy: 'Class Teacher' },
    { id: 4, leaveType: 'Emergency Leave', startDate: '2023-10-05', endDate: '2023-10-05', days: 1, reason: 'Medical emergency', status: 'Approved', appliedOn: '2023-10-05', approvedBy: 'Vice Principal' },
  ];

  const leaveTypes = [
    { value: 'sick', label: 'Sick Leave' },
    { value: 'personal', label: 'Personal Leave' },
    { value: 'emergency', label: 'Emergency Leave' },
    { value: 'vacation', label: 'Vacation Leave' },
    { value: 'other', label: 'Other' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setLeaveHistory(sampleHistory);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'apply', label: 'Apply Leave', badge: null },
    { id: 'history', label: 'Leave History', badge: leaveHistory.length },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSubmitting(false);
    setSubmitSuccess(true);
    setFormData({ leaveType: 'sick', startDate: '', endDate: '', reason: '', contactDuringLeave: '' });
    setTimeout(() => setSubmitSuccess(false), 3000);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const calculateDays = (start, end) => {
    if (!start || !end) return 0;
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffTime = endDate - startDate;
    return Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);
  };

  const historyColumns = [
    { key: 'leaveType', header: 'Leave Type', render: (val) => <ASMBadge variant="info" size="sm">{val}</ASMBadge> },
    { key: 'startDate', header: 'From', render: (val) => formatDate(val) },
    { key: 'endDate', header: 'To', render: (val) => formatDate(val) },
    { key: 'days', header: 'Days' },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { Approved: 'pass', Pending: 'warn', Rejected: 'fail' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val}</ASMBadge>;
    }},
    { key: 'appliedOn', header: 'Applied On', render: (val) => formatDate(val) },
    { key: 'approvedBy', header: 'Approved By' },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Apply Leave" subtitle="Submit and track leave applications">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[1,2,3].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'var(--blur-md)',
            }}>
              <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '25%', marginBottom: 'var(--space-4)', background: 'var(--layer-coating-border)' }} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--space-4)' }}>
                <div style={{ height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '40px', borderRadius: 'var(--radius-sm)', background: 'var(--layer-coating-border)' }} />
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Apply Leave"
      subtitle="Submit leave applications and view history"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Apply Leave Form */}
      {activeTab === 'apply' && (
        <ASMCard variant="coating" title="New Leave Application" subtitle="Fill in the details to apply for leave">
          {submitSuccess && (
            <div style={{
              marginBottom: 'var(--space-4)', padding: 'var(--space-4)',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              color: '#22c55e',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Leave application submitted successfully! You will be notified once reviewed.</span>
              </div>
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Leave Type <span style={{ color: 'var(--signal-fail)' }}>*</span></label>
                <select
                  value={formData.leaveType}
                  onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
                  className="optical-input"
                  style={{ width: '100%' }}
                  required
                >
                  {leaveTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Contact During Leave</label>
                <input
                  type="tel"
                  value={formData.contactDuringLeave}
                  onChange={(e) => setFormData({ ...formData, contactDuringLeave: e.target.value })}
                  placeholder="Phone number for emergencies"
                  className="optical-input"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Start Date <span style={{ color: 'var(--signal-fail)' }}>*</span></label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  min={new Date().toISOString().split('T')[0]}
                  className="optical-input"
                  style={{ width: '100%' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>End Date <span style={{ color: 'var(--signal-fail)' }}>*</span></label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  min={formData.startDate || new Date().toISOString().split('T')[0]}
                  className="optical-input"
                  style={{ width: '100%' }}
                  required
                />
              </div>
            </div>

            {formData.startDate && formData.endDate && (
              <div style={{
                padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)',
                background: 'rgba(14, 165, 233, 0.1)',
                border: '1px solid rgba(14, 165, 233, 0.3)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: '#0ea5e9' }}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  <span style={{ fontSize: 'var(--scale-sm)', color: '#0ea5e9' }}>
                    Total Days: <strong>{calculateDays(formData.startDate, formData.endDate)}</strong>
                  </span>
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Reason <span style={{ color: 'var(--signal-fail)' }}>*</span></label>
              <textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Explain the reason for leave..."
                rows={4}
                className="optical-input"
                style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit' }}
                required
              />
            </div>

            <div style={{
              display: 'flex', gap: 'var(--space-3)', paddingTop: 'var(--space-4)',
              borderTop: '1px solid var(--layer-coating-border)',
            }}>
              <button
                type="submit"
                disabled={submitting}
                className="optical-btn optical-btn-primary"
                style={{ padding: 'var(--space-3) var(--space-6)' }}
              >
                {submitting ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" strokeOpacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1"/></svg>
                    Submitting...
                  </span>
                ) : (
                  'Submit Application'
                )}
              </button>
              <button
                type="button"
                onClick={() => setFormData({ leaveType: 'sick', startDate: '', endDate: '', reason: '', contactDuringLeave: '' })}
                className="optical-btn optical-btn-coating"
                style={{ padding: 'var(--space-3) var(--space-6)' }}
              >
                Clear Form
              </button>
            </div>
          </form>
        </ASMCard>
      )}

      {/* Leave History */}
      {activeTab === 'history' && (
        <ASMCard variant="coating" title="Leave History" subtitle="Your past leave applications">
          <ASMFilterBar>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Status</label>
              <select className="optical-input" style={{ width: '100%' }}>
                <option value="all">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </ASMFilterBar>

          {leaveHistory.length > 0 ? (
            <ASMTable columns={historyColumns} data={leaveHistory} keyField="id" />
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>}
              title="No leave history"
              description="Your leave applications will appear here once submitted."
            />
          )}
        </ASMCard>
      )}
    </ASMPageTemplate>
  );
}