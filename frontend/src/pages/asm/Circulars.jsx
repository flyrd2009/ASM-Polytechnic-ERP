import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Circulars - School circulars and announcements
 * Uses liquid glass design system
 */
export default function ASMCirculars() {
  const { user } = useAuth();
  const [circulars, setCirculars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const sampleCirculars = [
    { id: 1, title: 'Parent-Teacher Meeting Schedule - Term 2', category: 'Academic', date: '2024-01-12', priority: 'high', read: false, attachment: true },
    { id: 2, title: 'Annual Sports Day - Event Details & Registration', category: 'Events', date: '2024-01-10', priority: 'medium', read: false, attachment: true },
    { id: 3, title: 'Fee Payment Reminder - Term 2 Due Date', category: 'Fees', date: '2024-01-08', priority: 'high', read: true, attachment: false },
    { id: 4, title: 'School Timing Changes - Winter Schedule', category: 'General', date: '2024-01-05', priority: 'medium', read: true, attachment: false },
    { id: 5, title: 'Science Exhibition - Project Submission Guidelines', category: 'Academic', date: '2024-01-03', priority: 'low', read: false, attachment: true },
    { id: 6, title: 'Library Books Return - End of Term Notice', category: 'General', date: '2024-01-01', priority: 'medium', read: true, attachment: false },
    { id: 7, title: 'COVID-19 Safety Protocols - Updated Guidelines', category: 'Health', date: '2023-12-28', priority: 'high', read: true, attachment: true },
    { id: 8, title: 'Mid-term Examination Timetable', category: 'Exams', date: '2023-12-25', priority: 'high', read: false, attachment: true },
  ];

  const categories = ['all', 'Academic', 'Events', 'Fees', 'General', 'Health', 'Exams'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setCirculars(sampleCirculars);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: circulars.length },
    { id: 'unread', label: 'Unread', badge: circulars.filter(c => !c.read).length },
    { id: 'important', label: 'Important', badge: circulars.filter(c => c.priority === 'high').length },
    { id: 'with-attachment', label: 'Attachments', badge: circulars.filter(c => c.attachment).length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const circularColumns = [
    { key: 'category', header: 'Category', render: (val) => {
      const variants = { Academic: 'primary', Events: 'info', Fees: 'warn', Health: 'fail', Exams: 'fail', General: 'neutral' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val}</ASMBadge>;
    }},
    { key: 'title', header: 'Circular Title', render: (val, row) => (
      <div style={{ fontWeight: row.read ? 400 : 600 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {!row.read && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }} />}
          <span style={{ color: row.read ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{val}</span>
          {row.attachment && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--text-muted)' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>}
        </div>
      </div>
    )},
    { key: 'date', header: 'Date', render: (val) => formatDate(val) },
    { key: 'priority', header: 'Priority', render: (val) => <ASMBadge variant={val === 'high' ? 'fail' : val === 'medium' ? 'warn' : 'info'} size="sm">{val}</ASMBadge> },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
        {!row.read && (
          <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Mark Read</button>
        )}
        {row.attachment && (
          <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Download</button>
        )}
        <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>View</button>
      </div>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Circulars" subtitle="School announcements and notices">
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
      title="Circulars"
      subtitle="School announcements, notices, and important updates"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter Bar */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
          <input
            type="text"
            placeholder="Search circulars..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Category</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {categories.map(c => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>)}
          </select>
        </div>
      </ASMFilterBar>

      {/* Circulars Table */}
      <ASMCard variant="coating" title="Circulars" subtitle={`Showing ${circulars.length} circulars`}>
        {circulars.length > 0 ? (
          <ASMTable columns={circularColumns} data={circulars} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,16 2,6"/></svg>}
            title="No circulars found"
            description="No circulars match your current filters."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}