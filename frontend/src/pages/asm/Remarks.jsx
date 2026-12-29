import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Remarks - Teacher remarks and feedback
 * Uses liquid glass design system
 */
export default function ASMRemarks() {
  const { user } = useAuth();
  const [remarks, setRemarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const sampleRemarks = [
    { id: 1, date: '2024-01-12', subject: 'Mathematics', teacher: 'Mr. Sharma', type: 'Positive', title: 'Excellent Problem Solving', remark: 'Aarav demonstrates exceptional understanding of quadratic equations. His approach to solving complex problems is commendable.', read: false },
    { id: 2, date: '2024-01-10', subject: 'Physics', teacher: 'Ms. Patel', type: 'Improvement', title: 'Lab Report Needs Detail', remark: 'The pendulum experiment report lacks detailed observations. Please include error analysis in future submissions.', read: false },
    { id: 3, date: '2024-01-08', subject: 'English', teacher: 'Mrs. Singh', type: 'Positive', title: 'Creative Writing Excellence', remark: 'Outstanding essay on "My Future Aspirations". Great vocabulary and structure. Keep up the good work!', read: true },
    { id: 4, date: '2024-01-05', subject: 'Chemistry', teacher: 'Dr. Kumar', type: 'Neutral', title: 'Periodic Table Worksheet', remark: 'Worksheet completed satisfactorily. Could improve on explaining trends with more specific examples.', read: true },
    { id: 5, date: '2024-01-03', subject: 'Biology', teacher: 'Mr. Verma', type: 'Improvement', title: 'Diagram Labeling', remark: 'Cell structure diagram needs more accurate labeling. Review organelle functions before next class.', read: false },
    { id: 6, date: '2023-12-28', subject: 'Computer Science', teacher: 'Ms. Reddy', type: 'Positive', title: 'Python Assignment', remark: 'Excellent implementation of functions. Code is clean and well-commented. Great progress!', read: true },
  ];

  const types = ['all', 'Positive', 'Improvement', 'Neutral'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setRemarks(sampleRemarks);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: remarks.length },
    { id: 'unread', label: 'Unread', badge: remarks.filter(r => !r.read).length },
    { id: 'positive', label: 'Positive', badge: remarks.filter(r => r.type === 'Positive').length },
    { id: 'improvement', label: 'Improvement', badge: remarks.filter(r => r.type === 'Improvement').length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const typeVariants = { Positive: 'pass', Improvement: 'warn', Neutral: 'info' };

  const remarkColumns = [
    { key: 'date', header: 'Date', render: (val) => formatDate(val) },
    { key: 'subject', header: 'Subject', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'teacher', header: 'Teacher' },
    { key: 'type', header: 'Type', render: (val) => <ASMBadge variant={typeVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'title', header: 'Remark', render: (val, row) => (
      <div style={{ fontWeight: row.read ? 400 : 600 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-2)' }}>
          {!row.read && <span style={{ width: '8px', height: '8px', borderRadius: '50%', marginTop: '6px', background: 'var(--laser-primary)' }} />}
          <div>
            <p style={{ color: row.read ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{val}</p>
            <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>{row.remark}</p>
          </div>
        </div>
      </div>
    )},
    { key: 'actions', header: 'Action', render: (val, row) => (
      !row.read && (
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Mark Read</button>
      )
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Remarks" subtitle="Teacher feedback and remarks">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1,2,3,4].map(i => (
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
      title="Remarks"
      subtitle="Teacher feedback, remarks, and observations"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Type</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {types.map(t => <option key={t} value={t}>{t === 'all' ? 'All Types' : t}</option>)}
          </select>
        </div>
      </ASMFilterBar>

      {/* Remarks Table */}
      <ASMCard variant="coating" title="Teacher Remarks" subtitle={`Showing ${remarks.length} remarks`}>
        {remarks.length > 0 ? (
          <ASMTable columns={remarkColumns} data={remarks} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>}
            title="No remarks found"
            description="No teacher remarks match your current filters."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}