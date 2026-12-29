import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar } from '../../components/ASMPageTemplate';

/**
 * ASM Syllabus - Course syllabus and curriculum
 * Uses liquid glass design system
 */
export default function ASMSyllabus() {
  const { user } = useAuth();
  const [syllabus, setSyllabus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const sampleSyllabus = [
    { id: 1, subject: 'Mathematics', topic: 'Chapter 1: Real Numbers', status: 'Completed', completionDate: '2023-08-15', teacher: 'Mr. Sharma' },
    { id: 2, subject: 'Mathematics', topic: 'Chapter 2: Polynomials', status: 'Completed', completionDate: '2023-09-01', teacher: 'Mr. Sharma' },
    { id: 3, subject: 'Mathematics', topic: 'Chapter 3: Pair of Linear Equations', status: 'In Progress', completionDate: null, teacher: 'Mr. Sharma' },
    { id: 4, subject: 'Mathematics', topic: 'Chapter 4: Quadratic Equations', status: 'Pending', completionDate: null, teacher: 'Mr. Sharma' },
    { id: 5, subject: 'Physics', topic: 'Chapter 1: Physical World', status: 'Completed', completionDate: '2023-08-10', teacher: 'Ms. Patel' },
    { id: 6, subject: 'Physics', topic: 'Chapter 2: Units & Measurements', status: 'Completed', completionDate: '2023-08-25', teacher: 'Ms. Patel' },
    { id: 7, subject: 'Physics', topic: 'Chapter 3: Motion in a Straight Line', status: 'In Progress', completionDate: null, teacher: 'Ms. Patel' },
    { id: 8, subject: 'Physics', topic: 'Chapter 4: Motion in a Plane', status: 'Pending', completionDate: null, teacher: 'Ms. Patel' },
    { id: 9, subject: 'Chemistry', topic: 'Chapter 1: Some Basic Concepts', status: 'Completed', completionDate: '2023-08-12', teacher: 'Dr. Kumar' },
    { id: 10, subject: 'Chemistry', topic: 'Chapter 2: Structure of Atom', status: 'In Progress', completionDate: null, teacher: 'Dr. Kumar' },
    { id: 11, subject: 'English', topic: 'Prose: The Portrait of a Lady', status: 'Completed', completionDate: '2023-08-20', teacher: 'Mrs. Singh' },
    { id: 12, subject: 'English', topic: 'Poetry: A Photograph', status: 'Completed', completionDate: '2023-09-05', teacher: 'Mrs. Singh' },
    { id: 13, subject: 'Biology', topic: 'Chapter 1: The Living World', status: 'Completed', completionDate: '2023-08-18', teacher: 'Mr. Verma' },
    { id: 14, subject: 'Biology', topic: 'Chapter 2: Biological Classification', status: 'In Progress', completionDate: null, teacher: 'Mr. Verma' },
    { id: 15, subject: 'Computer Science', topic: 'Chapter 1: Computer Systems', status: 'Completed', completionDate: '2023-08-22', teacher: 'Ms. Reddy' },
    { id: 16, subject: 'Computer Science', topic: 'Chapter 2: Python Basics', status: 'In Progress', completionDate: null, teacher: 'Ms. Reddy' },
  ];

  const subjects = ['all', 'Mathematics', 'Physics', 'Chemistry', 'English', 'Biology', 'Computer Science'];
  const statuses = ['all', 'Completed', 'In Progress', 'Pending'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setSyllabus(sampleSyllabus);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const statusVariants = { Completed: 'pass', 'In Progress': 'warn', Pending: 'info' };

  const syllabusColumns = [
    { key: 'subject', header: 'Subject', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'topic', header: 'Topic / Chapter' },
    { key: 'status', header: 'Status', render: (val) => <ASMBadge variant={statusVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'completionDate', header: 'Completed On', render: (val) => formatDate(val) },
    { key: 'teacher', header: 'Teacher' },
  ];

  // Progress calculation
  const subjectProgress = {};
  subjects.filter(s => s !== 'all').forEach(sub => {
    const subTopics = sampleSyllabus.filter(s => s.subject === sub);
    const completed = subTopics.filter(s => s.status === 'Completed').length;
    const total = subTopics.length;
    subjectProgress[sub] = { completed, total, percentage: total > 0 ? Math.round((completed / total) * 100) : 0 };
  });

  if (loading) {
    return (
      <ASMPageTemplate title="Syllabus" subtitle="Course curriculum and progress tracking">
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
      title="Syllabus"
      subtitle="Track your course curriculum and topic completion"
    >
      {/* Subject Progress Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        {Object.entries(subjectProgress).map(([subject, progress]) => (
          <ASMCard key={subject} variant="coating" style={{ padding: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>{subject}</p>
                <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>{progress.percentage}%</p>
                <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>{progress.completed}/{progress.total} topics completed</p>
              </div>
              <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--laser-primary-bg)', color: 'var(--laser-primary)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>
              </div>
            </div>
            <div style={{ marginTop: 'var(--space-3)', height: '6px', background: 'var(--layer-coating-border)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{ width: `${progress.percentage}%`, height: '100%', background: 'var(--laser-primary)', borderRadius: '3px', transition: 'width 0.3s' }} />
            </div>
          </ASMCard>
        ))}
      </div>

      {/* Filter Bar */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Subject</label>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {subjects.map(s => <option key={s} value={s}>{s === 'all' ? 'All Subjects' : s}</option>)}
          </select>
        </div>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {statuses.map(s => <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s}</option>)}
          </select>
        </div>
      </ASMFilterBar>

      {/* Syllabus Table */}
      <ASMCard variant="coating">
        {syllabus.length > 0 ? (
          <ASMTable columns={syllabusColumns} data={syllabus} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>}
            title="No syllabus data"
            description="No curriculum topics found for the selected filters."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}