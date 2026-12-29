import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard } from '../../components/ASMPageTemplate';

/**
 * ASM Attendance - Attendance tracking page
 * Shows attendance percentage, daily records, and monthly summary
 * Uses liquid glass design system
 */
export default function ASMAttendance() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [classFilter, setClassFilter] = useState('all');

  const sampleRecords = [
    { id: 1, date: '2024-01-15', day: 'Monday', subject: 'Mathematics', status: 'Present', time: '8:00 AM' },
    { id: 2, date: '2024-01-15', day: 'Monday', subject: 'Physics', status: 'Present', time: '9:00 AM' },
    { id: 3, date: '2024-01-15', day: 'Monday', subject: 'Chemistry', status: 'Present', time: '10:00 AM' },
    { id: 4, date: '2024-01-16', day: 'Tuesday', subject: 'English', status: 'Present', time: '8:00 AM' },
    { id: 5, date: '2024-01-16', day: 'Tuesday', subject: 'Biology', status: 'Absent', time: '9:00 AM' },
    { id: 6, date: '2024-01-16', day: 'Tuesday', subject: 'History', status: 'Present', time: '10:00 AM' },
    { id: 7, date: '2024-01-17', day: 'Wednesday', subject: 'Mathematics', status: 'Present', time: '8:00 AM' },
    { id: 8, date: '2024-01-17', day: 'Wednesday', subject: 'Physics', status: 'Late', time: '9:15 AM' },
    { id: 9, date: '2024-01-17', day: 'Wednesday', subject: 'Chemistry', status: 'Present', time: '10:00 AM' },
    { id: 10, date: '2024-01-18', day: 'Thursday', subject: 'English', status: 'Present', time: '8:00 AM' },
    { id: 11, date: '2024-01-18', day: 'Thursday', subject: 'Geography', status: 'Present', time: '9:00 AM' },
    { id: 12, date: '2024-01-18', day: 'Thursday', subject: 'Computer Science', status: 'Present', time: '10:00 AM' },
  ];

  const classes = ['all', 'Grade 10', 'Grade 11', 'Grade 12'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setRecords(sampleRecords);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const totalClasses = records.length;
  const presentClasses = records.filter(r => r.status === 'Present').length;
  const absentClasses = records.filter(r => r.status === 'Absent').length;
  const lateClasses = records.filter(r => r.status === 'Late').length;
  const attendancePercentage = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 0;

  const attendanceColumns = [
    { key: 'date', header: 'Date', render: (val) => <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{val}</span> },
    { key: 'day', header: 'Day' },
    { key: 'subject', header: 'Subject' },
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { Present: 'success', Absent: 'fail', Late: 'warn' };
      return <ASMBadge variant={variants[val] || 'neutral'>{val}</ASMBadge>;
    }},
    { key: 'time', header: 'Time' },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Attendance" subtitle="Track your class attendance">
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
      title="Attendance"
      subtitle={`Your overall attendance is ${attendancePercentage}%`}
    >
      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <ASMStatCard
          label="Overall Attendance"
          value={`${attendancePercentage}%`}
          change={absentClasses > 0 ? `-${absentClasses} absent` : 'Perfect'}
          trend={attendancePercentage >= 75 ? 'up' : 'down'}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          }
        />
        <ASMStatCard
          label="Present"
          value={presentClasses}
          change="classes attended"
          trend="up"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          }
        />
        <ASMStatCard
          label="Absent"
          value={absentClasses}
          change="classes missed"
          trend={absentClasses > 0 ? 'down' : 'up'}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/>
            </svg>
          }
        />
        <ASMStatCard
          label="Late"
          value={lateClasses}
          change="late arrivals"
          trend={lateClasses > 0 ? 'down' : 'up'}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          }
        />
      </div>

      {/* Filter & Monthly Selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Month</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Class</label>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {classes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Attendance Table */}
      <ASMCard variant="coating">
        {records.length > 0 ? (
          <ASMTable columns={attendanceColumns} data={records} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
            title="No attendance records"
            description="No attendance data available for the selected month."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}