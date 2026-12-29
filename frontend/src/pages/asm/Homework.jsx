import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMTabs, ASMFilterBar } from '../../components/ASMPageTemplate';

/**
 * ASM Homework - Homework management page
 * Shows assigned homework, submissions, and allows filtering by status/subject
 * Uses liquid glass design system
 */
export default function ASMHomework() {
  const { user } = useAuth();
  const [homework, setHomework] = useState([]);
  const [filteredHomework, setFilteredHomework] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Sample homework data
  const sampleHomework = [
    { id: 1, subject: 'Mathematics', title: 'Chapter 5: Quadratic Equations - Exercise 5.3', assignedDate: '2024-01-10', dueDate: '2024-01-15', status: 'pending', teacher: 'Mr. Sharma', priority: 'high' },
    { id: 2, subject: 'Physics', title: 'Lab Report: Pendulum Experiment', assignedDate: '2024-01-08', dueDate: '2024-01-12', status: 'submitted', teacher: 'Ms. Patel', priority: 'medium' },
    { id: 3, subject: 'Chemistry', title: 'Periodic Table Trends Worksheet', assignedDate: '2024-01-12', dueDate: '2024-01-18', status: 'pending', teacher: 'Dr. Kumar', priority: 'low' },
    { id: 4, subject: 'English', title: 'Essay: "My Future Aspirations" (500 words)', assignedDate: '2024-01-05', dueDate: '2024-01-10', status: 'overdue', teacher: 'Mrs. Singh', priority: 'high' },
    { id: 5, subject: 'Biology', title: 'Cell Structure Diagram Labeling', assignedDate: '2024-01-11', dueDate: '2024-01-16', status: 'pending', teacher: 'Mr. Verma', priority: 'medium' },
    { id: 6, subject: 'History', title: 'Chapter 3: Industrial Revolution Notes', assignedDate: '2024-01-09', dueDate: '2024-01-14', status: 'submitted', teacher: 'Ms. Gupta', priority: 'low' },
    { id: 7, subject: 'Geography', title: 'Map Work: Major Rivers of India', assignedDate: '2024-01-13', dueDate: '2024-01-20', status: 'pending', teacher: 'Mr. Rao', priority: 'low' },
    { id: 8, subject: 'Computer Science', title: 'Python Programming - Functions Assignment', assignedDate: '2024-01-12', dueDate: '2024-01-17', status: 'pending', teacher: 'Ms. Reddy', priority: 'high' },
  ];

  const subjects = ['all', 'Mathematics', 'Physics', 'Chemistry', 'English', 'Biology', 'History', 'Geography', 'Computer Science'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setHomework(sampleHomework);
      setFilteredHomework(sampleHomework);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  // Filter homework based on tab, search, subject, and status
  useEffect(() => {
    let filtered = homework;

    // Tab filter
    if (activeTab !== 'all') {
      filtered = filtered.filter(h => h.status === activeTab);
    }

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(h =>
        h.title.toLowerCase().includes(term) ||
        h.subject.toLowerCase().includes(term) ||
        h.teacher.toLowerCase().includes(term)
      );
    }

    // Subject filter
    if (subjectFilter !== 'all') {
      filtered = filtered.filter(h => h.subject === subjectFilter);
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(h => h.status === statusFilter);
    }

    setFilteredHomework(filtered);
  }, [homework, activeTab, searchTerm, subjectFilter, statusFilter]);

  const tabs = [
    { id: 'all', label: 'All', badge: homework.length },
    { id: 'pending', label: 'Pending', badge: homework.filter(h => h.status === 'pending').length },
    { id: 'submitted', label: 'Submitted', badge: homework.filter(h => h.status === 'submitted').length },
    { id: 'overdue', label: 'Overdue', badge: homework.filter(h => h.status === 'overdue').length },
  ];

  const getDaysUntilDue = (dueDate) => {
    const today = new Date();
    const due = new Date(dueDate);
    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const homeworkColumns = [
    { key: 'subject', header: 'Subject', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'title', header: 'Homework Title', render: (val, row) => (
      <div>
        <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{val}</p>
        <p style={{ fontSize: 'var(--scale-2xs)', marginTop: '2px', color: 'var(--text-muted)' }}>By {row.teacher}</p>
      </div>
    )},
    { key: 'assignedDate', header: 'Assigned', render: (val) => formatDate(val) },
    { key: 'dueDate', header: 'Due Date', render: (val, row) => {
      const days = getDaysUntilDue(val);
      const isOverdue = days < 0 && row.status !== 'submitted';
      return (
        <span style={{
          color: isOverdue ? 'var(--signal-fail)' : days <= 2 ? 'var(--signal-warn)' : 'var(--text-primary)',
          fontWeight: isOverdue || days <= 2 ? 600 : 400,
        }}>
          {formatDate(val)}
          {days >= 0 && !isOverdue && <span style={{ marginLeft: '4px', fontSize: 'var(--scale-2xs)', color: 'var(--text-muted)' }}>({days} days)</span>}
          {isOverdue && <span style={{ marginLeft: '4px', fontSize: 'var(--scale-2xs)', color: 'var(--signal-fail)' }}>(OVERDUE)</span>}
        </span>
      );
    }},
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { pending: 'warn', submitted: 'success', overdue: 'fail' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val.charAt(0).toUpperCase() + val.slice(1)}</ASMBadge>;
    }},
    { key: 'priority', header: 'Priority', render: (val) => {
      const variants = { high: 'fail', medium: 'warn', low: 'info' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val.charAt(0).toUpperCase() + val.slice(1)}</ASMBadge>;
    }},
    { key: 'actions', header: 'Actions', render: (val, row) => (
      <div style={{ display: 'flex', gap: '4px' }}>
        {row.status === 'pending' && (
          <button className="optical-btn optical-btn-primary" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
            Submit
          </button>
        )}
        {row.status === 'submitted' && (
          <button className="optical-btn optical-btn-coating" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
            View
          </button>
        )}
        <button className="optical-btn optical-btn-coating" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
          Details
        </button>
      </div>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Homework" subtitle="Manage your assignments and submissions">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1,2,3,4,5].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
            }}>
              <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                <div style={{ height: '24px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '80px' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <div style={{ height: '16px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '75%' }} />
                  <div style={{ height: '12px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '50%' }} />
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
      title="Homework"
      subtitle="View and manage your assignments"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Assignment
        </button>
      }
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs.map(t => ({ ...t, content: null }))} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter Bar */}
      <ASMFilterBar>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
          <input
            type="text"
            placeholder="Search by title, subject, teacher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Subject</label>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {subjects.map(s => (
              <option key={s} value={s}>{s === 'all' ? 'All Subjects' : s}</option>
            ))}
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="submitted">Submitted</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>
      </ASMFilterBar>

      {/* Homework Table */}
      <ASMCard variant="coating">
        {filteredHomework.length > 0 ? (
          <ASMTable columns={homeworkColumns} data={filteredHomework} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13"/></svg>}
            title="No homework found"
            description={activeTab !== 'all' ? `No ${activeTab} homework assignments.` : 'No homework assignments match your filters.'}
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}