import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Requests - Student/Parent requests and applications
 * Uses liquid glass design system
 */
export default function ASMRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('my-requests');
  const [statusFilter, setStatusFilter] = useState('all');

  const sampleRequests = [
    { id: 1, type: 'Certificate', title: 'Bonafide Certificate', description: 'Required for passport application', date: '2024-01-10', status: 'Approved', processedBy: 'Admin Office', processedOn: '2024-01-12' },
    { id: 2, type: 'Certificate', title: 'Character Certificate', description: 'For college admission', date: '2024-01-08', status: 'In Progress', processedBy: 'Class Teacher', processedOn: null },
    { id: 3, type: 'Leave', title: 'Medical Leave Extension', description: 'Additional 3 days for recovery', date: '2024-01-05', status: 'Approved', processedBy: 'Principal', processedOn: '2024-01-06' },
    { id: 4, type: 'Document', title: 'Mark Sheet Copy', description: 'Term 1 mark sheet for scholarship', date: '2024-01-03', status: 'Completed', processedBy: 'Exam Dept', processedOn: '2024-01-04' },
    { id: 5, type: 'Change', title: 'Address Change Request', description: 'Updated residential address', date: '2023-12-28', status: 'Pending', processedBy: null, processedOn: null },
    { id: 6, type: 'Certificate', title: 'Transfer Certificate', description: 'For school transfer', date: '2023-12-20', status: 'Rejected', processedBy: 'Principal', processedOn: '2023-12-22' },
    { id: 7, type: 'Leave', title: 'Emergency Leave', description: 'Family medical emergency', date: '2023-11-15', status: 'Approved', processedBy: 'Vice Principal', processedOn: '2023-11-15' },
    { id: 8, type: 'Document', title: 'Fee Receipt Copy', description: 'Duplicate receipt for tax purpose', date: '2023-11-10', status: 'Completed', processedBy: 'Accounts', processedOn: '2023-11-11' },
  ];

  const types = ['all', 'Certificate', 'Leave', 'Document', 'Change'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setRequests(sampleRequests);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'my-requests', label: 'My Requests', badge: requests.length },
    { id: 'new', label: 'New Request', badge: null },
    { id: 'history', label: 'History', badge: 25 },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const statusVariants = { Approved: 'pass', 'In Progress': 'info', Completed: 'pass', Pending: 'warn', Rejected: 'fail' };

  const requestColumns = [
    { key: 'type', header: 'Type', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'title', header: 'Request', render: (val, row) => (
      <div>
        <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{val}</p>
        <p style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>{row.description}</p>
      </div>
    )},
    { key: 'date', header: 'Submitted', render: (val) => formatDate(val) },
    { key: 'status', header: 'Status', render: (val) => <ASMBadge variant={statusVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'processedBy', header: 'Processed By', render: (val) => val || <span style={{ color: 'var(--text-muted)' }}>—</span> },
    { key: 'processedOn', header: 'Processed On', render: (val) => formatDate(val) },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
        {row.status === 'Pending' || row.status === 'In Progress' ? 'Track' : 'View'}
      </button>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Requests" subtitle="Submit and track your requests">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1,2,3,4,5].map(i => (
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
      title="Requests"
      subtitle="Submit and track your requests and applications"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Request
        </button>
      }
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* My Requests Tab */}
      {activeTab === 'my-requests' && (
        <>
          {/* Filter */}
          <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ flex: 1, maxWidth: '240px' }}>
              <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="optical-input"
                style={{ width: '100%' }}
              >
                <option value="all">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </ASMFilterBar>

          {/* Requests Table */}
          <ASMCard variant="coating" title="Your Requests" subtitle="Track the status of your submitted requests">
            {requests.length > 0 ? (
              <ASMTable columns={requestColumns} data={requests} keyField="id" />
            ) : (
              <ASMEmptyState
                icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>}
                title="No requests found"
                description="You haven't submitted any requests yet."
              />
            )}
          </ASMCard>
        </>
      )}

      {/* New Request Tab */}
      {activeTab === 'new' && (
        <ASMCard variant="coating" title="Submit New Request" subtitle="Choose a request type to get started">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
            {[
              { type: 'Certificate', title: 'Bonafide Certificate', desc: 'Proof of student enrollment', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg> },
              { type: 'Certificate', title: 'Character Certificate', desc: 'Conduct and character proof', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/></svg> },
              { type: 'Certificate', title: 'Transfer Certificate', desc: 'For school transfer', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg> },
              { type: 'Leave', title: 'Leave Application', desc: 'Apply for leave', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
              { type: 'Document', title: 'Mark Sheet Copy', desc: 'Duplicate mark sheet', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg> },
              { type: 'Document', title: 'Fee Receipt Copy', desc: 'Duplicate fee receipt', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg> },
              { type: 'Change', title: 'Address Change', desc: 'Update residential address', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/></svg> },
              { type: 'Change', title: 'Contact Update', desc: 'Update phone/email', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> },
            ].map((req) => (
              <div key={req.title} style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
                transition: 'all var(--transition-fast)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                  <div style={{
                    width: '40px', height: '40px',
                    borderRadius: 'var(--radius-lg)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'var(--laser-primary)',
                    color: 'var(--bg-primary)',
                  }}>
                    {req.icon}
                  </div>
                  <ASMBadge variant="primary" size="sm">{req.type}</ASMBadge>
                </div>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{req.title}</p>
                <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>{req.desc}</p>
              </div>
            ))}
          </div>
        </ASMCard>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <ASMCard variant="coating" title="Request History" subtitle="All your past requests">
          <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>Complete request history with 25 total requests. <a href="#" style={{ color: 'var(--laser-primary)' }}>View all</a></p>
        </ASMCard>
      )}
    </ASMPageTemplate>
  );
}