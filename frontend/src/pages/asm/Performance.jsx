import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Performance - Academic performance analysis
 * Uses liquid glass design system
 */
export default function ASMPerformance() {
  const { user } = useAuth();
  const [performance, setPerformance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const samplePerformance = [
    { id: 1, subject: 'Mathematics', exam: 'Mid Term', marks: 72, maxMarks: 80, percentage: 90, grade: 'A1', classAvg: 65, rank: 2 },
    { id: 2, subject: 'Physics', exam: 'Mid Term', marks: 68, maxMarks: 80, percentage: 85, grade: 'A2', classAvg: 60, rank: 4 },
    { id: 3, subject: 'Chemistry', exam: 'Mid Term', marks: 70, maxMarks: 80, percentage: 87.5, grade: 'A2', classAvg: 62, rank: 3 },
    { id: 4, subject: 'English', exam: 'Mid Term', marks: 75, maxMarks: 80, percentage: 93.75, grade: 'A1', classAvg: 68, rank: 1 },
    { id: 5, subject: 'Biology', exam: 'Mid Term', marks: 65, maxMarks: 80, percentage: 81.25, grade: 'A2', classAvg: 58, rank: 5 },
    { id: 6, subject: 'Computer Science', exam: 'Mid Term', marks: 78, maxMarks: 80, percentage: 97.5, grade: 'A1', classAvg: 70, rank: 1 },
  ];

  const subjects = ['all', 'Mathematics', 'Physics', 'Chemistry', 'English', 'Biology', 'Computer Science'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setPerformance(samplePerformance);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'overview', label: 'Overview', badge: null },
    { id: 'detailed', label: 'Subject Analysis', badge: performance.length },
  ];

  const getGradeVariant = (grade) => {
    if (grade.startsWith('A1')) return 'pass';
    if (grade.startsWith('A2')) return 'primary';
    if (grade.startsWith('B1')) return 'info';
    return 'neutral';
  };

  const performanceColumns = [
    { key: 'subject', header: 'Subject' },
    { key: 'exam', header: 'Exam', render: (val) => <ASMBadge variant="info" size="sm">{val}</ASMBadge> },
    { key: 'marks', header: 'Marks', render: (val, row) => (
      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{val} / {row.maxMarks}</span>
    )},
    { key: 'percentage', header: 'Percentage', render: (val) => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <div style={{ flex: 1, height: '6px', background: 'var(--layer-coating-border)', borderRadius: '3px', overflow: 'hidden' }}>
          <div style={{
            width: `${val}%`, height: '100%',
            background: val >= 90 ? 'var(--signal-pass)' : val >= 80 ? 'var(--laser-primary)' : val >= 70 ? 'var(--signal-info)' : 'var(--signal-warn)',
            borderRadius: '3px', transition: 'width 0.3s'
          }} />
        </div>
        <span style={{
          fontWeight: 600, minWidth: '50px',
          color: val >= 90 ? 'var(--signal-pass)' : val >= 80 ? 'var(--laser-primary)' : val >= 70 ? 'var(--signal-info)' : 'var(--signal-warn)'
        }}>{val}%</span>
      </div>
    )},
    { key: 'classAvg', header: 'Class Avg', render: (val) => <span style={{ color: 'var(--text-secondary)' }}>{val}%</span> },
    { key: 'grade', header: 'Grade', render: (val) => <ASMBadge variant={getGradeVariant(val)} size="sm">{val}</ASMBadge> },
    { key: 'rank', header: 'Rank', render: (val) => <span style={{ fontWeight: 600, color: val <= 3 ? 'var(--signal-warn)' : 'var(--text-primary)' }}>#{val}</span> },
  ];

  const avgPercentage = performance.length > 0 ? Math.round(performance.reduce((sum, p) => sum + p.percentage, 0) / performance.length) : 0;
  const avgRank = performance.length > 0 ? Math.round(performance.reduce((sum, p) => sum + p.rank, 0) / performance.length) : 0;
  const subjectsAboveAvg = performance.filter(p => p.percentage > p.classAvg).length;

  if (loading) {
    return (
      <ASMPageTemplate title="Performance" subtitle="Your academic performance analysis">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
          {[1,2,3,4].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'var(--blur-md)',
            }}>
              <div style={{ height: '16px', borderRadius: 'var(--radius-sm)', width: '75%', marginBottom: 'var(--space-2)', background: 'var(--layer-coating-border)' }} />
              <div style={{ height: '32px', borderRadius: 'var(--radius-sm)', width: '50%', background: 'var(--layer-coating-border)' }} />
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Performance"
      subtitle="Track your academic performance across subjects"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <ASMStatCard
          label="Average Percentage"
          value={avgPercentage + '%'}
          change={`Class Avg: ${Math.round(performance.reduce((s, p) => s + p.classAvg, 0) / performance.length)}%`}
          trend={avgPercentage > Math.round(performance.reduce((s, p) => s + p.classAvg, 0) / performance.length) ? 'up' : 'down'}
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>}
        />
        <ASMStatCard
          label="Average Rank"
          value={`#${avgRank}`}
          change={`Out of ${Math.max(...performance.map(p => p.rank) || [0])}`}
          trend="up"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12"/></svg>}
        />
        <ASMStatCard
          label="Above Class Avg"
          value={`${subjectsAboveAvg}/${performance.length}`}
          change="Subjects performing above average"
          trend="up"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M18 15l-6-6-6 6"/></svg>}
        />
        <ASMStatCard
          label="Top Subject"
          value={performance.reduce((max, p) => p.percentage > max.percentage ? p : max, performance[0])?.subject || '-'}
          change={Math.round(Math.max(...performance.map(p => p.percentage) || [0])) + '%'}
          trend="up"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>}
        />
      </div>

      {/* Filter */}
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
      </ASMFilterBar>

      {/* Performance Table */}
      <ASMCard variant="coating" title="Subject-wise Performance" subtitle="Detailed marks and analysis">
        {performance.length > 0 ? (
          <ASMTable columns={performanceColumns} data={performance} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>}
            title="No performance data"
            description="No performance records available."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}