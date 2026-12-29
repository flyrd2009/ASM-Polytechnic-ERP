import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMStatCard, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Results - Exam results and grades
 * Uses liquid glass design system
 */
export default function ASMResults() {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [examFilter, setExamFilter] = useState('all');

  const sampleSummary = {
    overallPercentage: 87.5,
    rank: 3,
    totalStudents: 45,
    grade: 'A',
    passedSubjects: 6,
    totalSubjects: 6,
  };

  const sampleResults = [
    { id: 1, exam: 'Mid Term Exam', subject: 'Mathematics', maxMarks: 80, obtained: 72, percentage: 90, grade: 'A1', rank: 2 },
    { id: 2, exam: 'Mid Term Exam', subject: 'Physics', maxMarks: 80, obtained: 68, percentage: 85, grade: 'A2', rank: 4 },
    { id: 3, exam: 'Mid Term Exam', subject: 'Chemistry', maxMarks: 80, obtained: 70, percentage: 87.5, grade: 'A2', rank: 3 },
    { id: 4, exam: 'Mid Term Exam', subject: 'English', maxMarks: 80, obtained: 75, percentage: 93.75, grade: 'A1', rank: 1 },
    { id: 5, exam: 'Mid Term Exam', subject: 'Biology', maxMarks: 80, obtained: 65, percentage: 81.25, grade: 'A2', rank: 5 },
    { id: 6, exam: 'Mid Term Exam', subject: 'Computer Science', maxMarks: 80, obtained: 78, percentage: 97.5, grade: 'A1', rank: 1 },
    { id: 7, exam: 'Unit Test 1', subject: 'Mathematics', maxMarks: 40, obtained: 35, percentage: 87.5, grade: 'A2', rank: 3 },
    { id: 8, exam: 'Unit Test 1', subject: 'Physics', maxMarks: 40, obtained: 32, percentage: 80, grade: 'B1', rank: 6 },
    { id: 9, exam: 'Unit Test 1', subject: 'Chemistry', maxMarks: 40, obtained: 36, percentage: 90, grade: 'A1', rank: 2 },
    { id: 10, exam: 'Unit Test 1', subject: 'English', maxMarks: 40, obtained: 38, percentage: 95, grade: 'A1', rank: 1 },
    { id: 11, exam: 'Unit Test 1', subject: 'Biology', maxMarks: 40, obtained: 30, percentage: 75, grade: 'B1', rank: 8 },
    { id: 12, exam: 'Unit Test 1', subject: 'Computer Science', maxMarks: 40, obtained: 39, percentage: 97.5, grade: 'A1', rank: 1 },
  ];

  const exams = ['all', 'Mid Term Exam', 'Unit Test 1', 'Unit Test 2', 'Pre-Board', 'Final Exam'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setResults(sampleResults);
      setSummary(sampleSummary);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'overview', label: 'Overview', badge: null },
    { id: 'detailed', label: 'Subject Wise', badge: results.length },
    { id: 'trends', label: 'Trends', badge: exams.length - 1 },
  ];

  const getGradeVariant = (grade) => {
    if (grade.startsWith('A1')) return 'success';
    if (grade.startsWith('A2')) return 'primary';
    if (grade.startsWith('B1')) return 'info';
    if (grade.startsWith('B2')) return 'warn';
    return 'neutral';
  };

  const resultColumns = [
    { key: 'exam', header: 'Exam', render: (val) => <ASMBadge variant="info" size="sm">{val}</ASMBadge> },
    { key: 'subject', header: 'Subject' },
    { key: 'maxMarks', header: 'Max Marks' },
    { key: 'obtained', header: 'Obtained', render: (val, row) => (
      <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{val} / {row.maxMarks}</span>
    )},
    { key: 'percentage', header: 'Percentage', render: (val) => (
      <span style={{ fontWeight: 600, color: val >= 90 ? 'var(--signal-pass)' : val >= 80 ? 'var(--laser-primary)' : val >= 70 ? 'var(--laser-calibration)' : 'var(--signal-warn)' }}>
        {val}%
      </span>
    )},
    { key: 'grade', header: 'Grade', render: (val) => <ASMBadge variant={getGradeVariant(val)} size="sm">{val}</ASMBadge> },
    { key: 'rank', header: 'Rank', render: (val) => (
      <span style={{ fontWeight: 600, color: val <= 3 ? 'var(--signal-warn)' : 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>#{val}</span>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Results" subtitle="View your exam results and grades">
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
              <div style={{ height: '16px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-2)', width: '75%' }} />
              <div style={{ height: '32px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '50%' }} />
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Results"
      subtitle="Your academic performance and exam results"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Summary Cards */}
      {activeTab === 'overview' && summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
          <ASMStatCard
            label="Overall Percentage"
            value={summary.overallPercentage + '%'}
            change={`Rank ${summary.rank} of ${summary.totalStudents}`}
            trend="up"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>
            }
          />
          <ASMStatCard
            label="Grade"
            value={summary.grade}
            change={`${summary.passedSubjects}/${summary.totalSubjects} subjects passed`}
            trend="up"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12"/></svg>
            }
          />
          <ASMStatCard
            label="Subjects Passed"
            value={`${summary.passedSubjects}/${summary.totalSubjects}`}
            change="All subjects cleared"
            trend="up"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            }
          />
          <ASMStatCard
            label="Class Rank"
            value={`#${summary.rank}`}
            change={`Out of ${summary.totalStudents} students`}
            trend="up"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            }
          />
        </div>
      )}

      {/* Filter Bar */}
      <ASMFilterBar>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Exam</label>
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {exams.map(e => <option key={e} value={e}>{e === 'all' ? 'All Exams' : e}</option>)}
          </select>
        </div>
      </ASMFilterBar>

      {/* Results Table */}
      <ASMCard variant="coating" title="Subject-wise Results" subtitle="Detailed breakdown of all exams">
        {results.length > 0 ? (
          <ASMTable columns={resultColumns} data={results} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg>}
            title="No results found"
            description="No exam results available for the selected filter."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}