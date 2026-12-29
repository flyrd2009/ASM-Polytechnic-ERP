import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Mailbox - Internal messaging system
 * Uses liquid glass design system
 */
export default function ASMMailbox() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('inbox');
  const [searchTerm, setSearchTerm] = useState('');

  const sampleMessages = [
    { id: 1, from: 'Class Teacher', subject: 'Parent-Teacher Meeting Schedule', date: '2024-01-12', read: false, priority: 'high', hasAttachment: true },
    { id: 2, from: 'Principal', subject: 'School Timing Changes - Winter', date: '2024-01-10', read: false, priority: 'high', hasAttachment: false },
    { id: 3, from: 'Admin Office', subject: 'Fee Payment Reminder', date: '2024-01-08', read: true, priority: 'medium', hasAttachment: true },
    { id: 4, from: 'Sports Teacher', subject: 'Sports Team Selection', date: '2024-01-05', read: true, priority: 'low', hasAttachment: false },
    { id: 5, from: 'Librarian', subject: 'Book Return Deadline', date: '2024-01-03', read: false, priority: 'medium', hasAttachment: false },
    { id: 6, from: 'Exam Coordinator', subject: 'Mid-term Exam Timetable', date: '2024-01-01', read: true, priority: 'high', hasAttachment: true },
    { id: 7, from: 'Class Teacher', subject: 'Holiday Homework Assignment', date: '2023-12-28', read: true, priority: 'medium', hasAttachment: true },
    { id: 8, from: 'Transport Dept', subject: 'Bus Route Changes', date: '2023-12-25', read: true, priority: 'low', hasAttachment: false },
  ];

  const tabs = [
    { id: 'inbox', label: 'Inbox', badge: messages.filter(m => !m.read).length },
    { id: 'sent', label: 'Sent', badge: 12 },
    { id: 'drafts', label: 'Drafts', badge: 2 },
    { id: 'trash', label: 'Trash', badge: 5 },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setMessages(sampleMessages);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const priorityVariants = { high: 'fail', medium: 'warn', low: 'info' };

  const messageColumns = [
    { key: 'from', header: 'From' },
    { key: 'subject', header: 'Subject', render: (val, row) => (
      <div style={{ fontWeight: row.read ? 400 : 600 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {!row.read && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }} />}
          <span style={{ color: row.read ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{val}</span>
          {row.hasAttachment && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--text-muted)' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>}
        </div>
      </div>
    )},
    { key: 'date', header: 'Date', render: (val) => formatDate(val) },
    { key: 'priority', header: 'Priority', render: (val) => <ASMBadge variant={priorityVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
        {!row.read && (
          <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Read</button>
        )}
        <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>View</button>
      </div>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Mailbox" subtitle="Internal school messaging system">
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
      title="Mailbox"
      subtitle="Send and receive internal messages"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,16 2,6"/></svg>
          Compose
        </button>
      }
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Search */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
          <input
            type="text"
            placeholder="Search messages..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          />
        </div>
      </ASMFilterBar>

      {/* Messages Table */}
      <ASMCard variant="coating" title="Messages" subtitle={`Showing ${messages.length} messages`}>
        {messages.length > 0 ? (
          <ASMTable columns={messageColumns} data={messages} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,16 2,6"/></svg>}
            title="No messages"
            description="No messages in this folder."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}