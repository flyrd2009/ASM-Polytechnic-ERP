import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState } from '../../components/ASMPageTemplate';

/**
 * ASM Leave History - View leave application history
 * Uses liquid glass design system
 */
export default function ASMLeaveHistory() {
  const { user } = useAuth();
  const [leaveHistory, setLeaveHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const sampleHistory = [
    { id: 1, leaveType: 'Sick Leave', startDate: '2024-01-10', endDate: '2024-01-12', days: 3, reason: 'High fever and flu', status: 'Approved', appliedOn: '2024-01-09', approvedBy: 'Class Teacher', approvedOn: '2024-01-09' },
    { id: 2, leaveType: 'Personal Leave', startDate: '2023-12-15', endDate: '2023-12-16', days: 2, reason: 'Family function', status: 'Approved', appliedOn: '2023-12-10', approvedBy: 'Principal', approvedOn: '2023-12-11' },
    { id: 3, leaveType: 'Sick Leave', startDate: '2023-11-20', endDate: '2023-11-21', days: 2, reason: 'Stomach infection', status: 'Rejected', appliedOn: '2023-11-19', approvedBy: 'Class Teacher', approvedOn: '2023-11-19' },
    { id: 4, leaveType: 'Emergency Leave', startDate: '2023-10-05', endDate: '2023-10-05', days: 1, reason: 'Medical emergency', status: 'Approved', appliedOn: '2023-10-05', approvedBy: 'Vice Principal', approvedOn: '2023-10-05' },
    { id: 5, leaveType: 'Vacation Leave', startDate: '2023-09-01', endDate: '2023-09-10', days: 10, reason: 'Family vacation', status: 'Approved', appliedOn: '2023-08-20', approvedBy: 'Principal', approvedOn: '2023-08-22' },
    { id: 6, leaveType: 'Sick Leave', startDate: '2023-07-15', endDate: '2023-07-17', days: 3, reason: 'Viral fever', status: 'Approved', appliedOn: '2023-07-14', approvedBy: 'Class Teacher', approvedOn: '2023-07-14' },
  ];

  const stats = {
    total: sampleHistory.length,
    approved: sampleHistory.filter(h => h.status === 'Approved').length,
    rejected: sampleHistory.filter(h => h.status === 'Rejected').length,
    pending: sampleHistory.filter(h => h.status === 'Pending').length,
    totalDays: sampleHistory.reduce((sum, h) => sum + h.days, 0),
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setLeaveHistory(sampleHistory);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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
    { key: 'approvedOn', header: 'Decision Date', render: (val) => formatDate(val) },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Leave History" subtitle="Your leave application history">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1,2,3].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'var(--blur-md)',
            }}>
              <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '64px', background: 'var(--layer-coating-border)' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <div style={{ height: '16px', borderRadius: 'var(--radius-sm)', width: '75%', background: 'var(--layer-coating-border)' }} />
                  <div style={{ height: '12px', borderRadius: 'var(--radius-sm)', width: '50%', background: 'var(--layer-coating-border)' }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Leave History"
      subtitle="View all your past leave applications"
    >
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        {[
          { label: 'Total Applications', value: stats.total, icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>, color: 'var(--laser-primary)' },
          { label: 'Approved', value: stats.approved, icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>, color: 'var(--signal-pass)' },
          { label: 'Rejected', value: stats.rejected, icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/></svg>, color: 'var(--signal-fail)' },
          { label: 'Total Days', value: stats.totalDays, icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>, color: 'var(--laser-calibration)' },
        ].map((stat) => (
          <ASMCard key={stat.label} variant="coating" style={{ padding: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>{stat.label}</p>
                <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>{stat.value}</p>
              </div>
              <div style={{ width: '44px', height: '44px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: `${stat.color}1A`, color: stat.color }}>
                {stat.icon}
              </div>
            </div>
          </ASMCard>
        ))}
      </div>

      {/* Filter */}
      <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Filter by Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            <option value="all">All Statuses</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* History Table */}
      <ASMCard variant="coating">
        {leaveHistory.length > 0 ? (
          <ASMTable columns={historyColumns} data={leaveHistory} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>}
            title="No leave history"
            description="No leave applications found."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}