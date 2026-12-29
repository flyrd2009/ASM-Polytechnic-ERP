import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM SMS History - SMS communication history
 * Uses liquid glass design system
 */
export default function ASMSmsHistory() {
  const { user } = useAuth();
  const [smsHistory, setSmsHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');

  const sampleSms = [
    { id: 1, date: '2024-01-12', time: '09:30', type: 'Attendance', recipient: 'Parent', message: 'Your child Aarav Sharma was marked Present for all periods today.', status: 'Delivered' },
    { id: 2, date: '2024-01-11', time: '14:15', type: 'Fee Reminder', recipient: 'Parent', message: 'Reminder: Term 2 fee of ₹25,000 is due by January 15. Please pay to avoid late charges.', status: 'Delivered' },
    { id: 3, date: '2024-01-10', time: '10:00', type: 'Exam Alert', recipient: 'Student', message: 'Mid-term Mathematics exam scheduled for January 15, 9:00 AM. Please be prepared.', status: 'Delivered' },
    { id: 4, date: '2024-01-09', time: '16:20', type: 'General', recipient: 'Parent', message: 'School timing changes effective Jan 15: 8:00 AM - 2:00 PM due to winter schedule.', status: 'Delivered' },
    { id: 5, date: '2024-01-08', time: '08:45', type: 'Attendance', recipient: 'Parent', message: 'Your child Aarav Sharma was marked Absent for Period 2 (Physics) today.', status: 'Delivered' },
    { id: 6, date: '2024-01-05', time: '12:30', type: 'Fee Receipt', recipient: 'Parent', message: 'Fee receipt RCPT-2024-045 generated for ₹15,000 (Term 2 partial payment).', status: 'Delivered' },
    { id: 7, date: '2024-01-03', time: '11:00', type: 'Event', recipient: 'Student', message: 'Science Exhibition on Jan 25. Project submission deadline: Jan 20.', status: 'Delivered' },
    { id: 8, date: '2024-01-01', time: '09:00', type: 'General', recipient: 'Parent', message: 'Happy New Year! School reopens on Jan 8. Wishing you a prosperous 2024.', status: 'Delivered' },
    { id: 9, date: '2023-12-28', time: '15:30', type: 'Exam Alert', recipient: 'Student', message: 'Unit Test 2 timetable released. Check portal for schedule.', status: 'Delivered' },
    { id: 10, date: '2023-12-25', time: '10:00', type: 'Event', recipient: 'Parent', message: 'Christmas celebration on Dec 24. Students to wear red/white. School ends at 12 PM.', status: 'Delivered' },
  ];

  const types = ['all', 'Attendance', 'Fee Reminder', 'Exam Alert', 'Fee Receipt', 'Event', 'General'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setSmsHistory(sampleSms);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: smsHistory.length },
    { id: 'attendance', label: 'Attendance', badge: smsHistory.filter(s => s.type === 'Attendance').length },
    { id: 'fees', label: 'Fees', badge: smsHistory.filter(s => s.type.includes('Fee')).length },
    { id: 'exams', label: 'Exams', badge: smsHistory.filter(s => s.type === 'Exam Alert').length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const typeVariants = { Attendance: 'info', 'Fee Reminder': 'warn', 'Exam Alert': 'fail', 'Fee Receipt': 'pass', Event: 'primary', General: 'neutral' };

  const smsColumns = [
    { key: 'date', header: 'Date', render: (val, row) => (
      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(val)}</div>
        <div style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>{row.time}</div>
      </div>
    )},
    { key: 'type', header: 'Type', render: (val) => <ASMBadge variant={typeVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'recipient', header: 'Recipient' },
    { key: 'message', header: 'Message', render: (val) => <p style={{ fontSize: 'var(--scale-sm)', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-secondary)' }}>{val}</p> },
    { key: 'status', header: 'Status', render: (val) => <ASMBadge variant={val === 'Delivered' ? 'pass' : 'warn'} size="sm">{val}</ASMBadge> },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="SMS History" subtitle="View SMS communication history">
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
      title="SMS History"
      subtitle="View all SMS communications sent by the school"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Message Type</label>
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

      {/* SMS Table */}
      <ASMCard variant="coating" title="SMS History" subtitle={`Showing ${smsHistory.length} messages`}>
        {smsHistory.length > 0 ? (
          <ASMTable columns={smsColumns} data={smsHistory} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>}
            title="No SMS history"
            description="No SMS messages found."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}