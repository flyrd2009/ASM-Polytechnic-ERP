import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMEmptyState } from '../../components/ASMPageTemplate';

/**
 * ASM Timetable - Weekly timetable grid
 * Shows class schedule in a Monday-Friday grid format
 * Uses liquid glass design system
 */
export default function ASMTimetable() {
  const { user } = useAuth();
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);

  const sampleTimetable = [
    { id: 1, day: 'Monday', period: 1, subject: 'Mathematics', teacher: 'Mr. Sharma', room: 'Room 101', time: '8:00 - 8:45' },
    { id: 2, day: 'Monday', period: 2, subject: 'Physics', teacher: 'Ms. Patel', room: 'Lab 2', time: '8:45 - 9:30' },
    { id: 3, day: 'Monday', period: 3, subject: 'Chemistry', teacher: 'Dr. Kumar', room: 'Lab 1', time: '9:45 - 10:30' },
    { id: 4, day: 'Monday', period: 4, subject: 'English', teacher: 'Mrs. Singh', room: 'Room 102', time: '10:45 - 11:30' },
    { id: 5, day: 'Monday', period: 5, subject: 'Biology', teacher: 'Mr. Verma', room: 'Lab 3', time: '11:30 - 12:15' },
    { id: 6, day: 'Monday', period: 6, subject: 'Physical Education', teacher: 'Coach Raj', room: 'Ground', time: '12:15 - 1:00' },
    { id: 7, day: 'Tuesday', period: 1, subject: 'History', teacher: 'Ms. Gupta', room: 'Room 103', time: '8:00 - 8:45' },
    { id: 8, day: 'Tuesday', period: 2, subject: 'Geography', teacher: 'Mr. Rao', room: 'Room 104', time: '8:45 - 9:30' },
    { id: 9, day: 'Tuesday', period: 3, subject: 'Mathematics', teacher: 'Mr. Sharma', room: 'Room 101', time: '9:45 - 10:30' },
    { id: 10, day: 'Tuesday', period: 4, subject: 'Computer Science', teacher: 'Ms. Reddy', room: 'Computer Lab', time: '10:45 - 11:30' },
    { id: 11, day: 'Tuesday', period: 5, subject: 'Physics', teacher: 'Ms. Patel', room: 'Lab 2', time: '11:30 - 12:15' },
    { id: 12, day: 'Tuesday', period: 6, subject: 'Art', teacher: 'Ms. Mehta', room: 'Art Room', time: '12:15 - 1:00' },
    { id: 13, day: 'Wednesday', period: 1, subject: 'Chemistry', teacher: 'Dr. Kumar', room: 'Lab 1', time: '8:00 - 8:45' },
    { id: 14, day: 'Wednesday', period: 2, subject: 'Biology', teacher: 'Mr. Verma', room: 'Lab 3', time: '8:45 - 9:30' },
    { id: 15, day: 'Wednesday', period: 3, subject: 'English', teacher: 'Mrs. Singh', room: 'Room 102', time: '9:45 - 10:30' },
    { id: 16, day: 'Wednesday', period: 4, subject: 'Mathematics', teacher: 'Mr. Sharma', room: 'Room 101', time: '10:45 - 11:30' },
    { id: 17, day: 'Wednesday', period: 5, subject: 'Physical Education', teacher: 'Coach Raj', room: 'Ground', time: '11:30 - 12:15' },
    { id: 18, day: 'Wednesday', period: 6, subject: 'Music', teacher: 'Mr. Joshi', room: 'Music Room', time: '12:15 - 1:00' },
    { id: 19, day: 'Thursday', period: 1, subject: 'Physics', teacher: 'Ms. Patel', room: 'Lab 2', time: '8:00 - 8:45' },
    { id: 20, day: 'Thursday', period: 2, subject: 'History', teacher: 'Ms. Gupta', room: 'Room 103', time: '8:45 - 9:30' },
    { id: 21, day: 'Thursday', period: 3, subject: 'Geography', teacher: 'Mr. Rao', room: 'Room 104', time: '9:45 - 10:30' },
    { id: 22, day: 'Thursday', period: 4, subject: 'English', teacher: 'Mrs. Singh', room: 'Room 102', time: '10:45 - 11:30' },
    { id: 23, day: 'Thursday', period: 5, subject: 'Computer Science', teacher: 'Ms. Reddy', room: 'Computer Lab', time: '11:30 - 12:15' },
    { id: 24, day: 'Thursday', period: 6, subject: 'Library', teacher: 'Ms. Iyer', room: 'Library', time: '12:15 - 1:00' },
    { id: 25, day: 'Friday', period: 1, subject: 'Mathematics', teacher: 'Mr. Sharma', room: 'Room 101', time: '8:00 - 8:45' },
    { id: 26, day: 'Friday', period: 2, subject: 'Chemistry', teacher: 'Dr. Kumar', room: 'Lab 1', time: '8:45 - 9:30' },
    { id: 27, day: 'Friday', period: 3, subject: 'Biology', teacher: 'Mr. Verma', room: 'Lab 3', time: '9:45 - 10:30' },
    { id: 28, day: 'Friday', period: 4, subject: 'Physics', teacher: 'Ms. Patel', room: 'Lab 2', time: '10:45 - 11:30' },
    { id: 29, day: 'Friday', period: 5, subject: 'Sports', teacher: 'Coach Raj', room: 'Ground', time: '11:30 - 12:15' },
    { id: 30, day: 'Friday', period: 6, subject: 'Value Education', teacher: 'Principal', room: 'Auditorium', time: '12:15 - 1:00' },
  ];

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const periods = [1, 2, 3, 4, 5, 6];
  const periodTimes = {
    1: '8:00 - 8:45',
    2: '8:45 - 9:30',
    3: '9:45 - 10:30',
    4: '10:45 - 11:30',
    5: '11:30 - 12:15',
    6: '12:15 - 1:00',
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setTimetable(sampleTimetable);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const getClass = (day, period) => {
    return timetable.find(c => c.day === day && c.period === period);
  };

  // Liquid glass subject styles using laser wavelengths
  const subjectStyles = {
    Mathematics: { background: 'rgba(220, 38, 38, 0.12)', color: 'var(--laser-primary)', borderColor: 'var(--laser-primary)' },
    Physics: { background: 'rgba(74, 166, 227, 0.12)', color: 'var(--laser-calibration)', borderColor: 'var(--laser-calibration)' },
    Chemistry: { background: 'rgba(34, 197, 94, 0.12)', color: 'var(--signal-pass)', borderColor: 'var(--signal-pass)' },
    English: { background: 'rgba(255, 182, 193, 0.15)', color: 'var(--laser-primary)', borderColor: 'var(--laser-primary)' },
    Biology: { background: 'rgba(234, 88, 12, 0.12)', color: 'var(--signal-fail)', borderColor: 'var(--signal-fail)' },
    History: { background: 'rgba(168, 85, 247, 0.12)', color: '#a855f7', borderColor: '#a855f7' },
    Geography: { background: 'rgba(249, 115, 22, 0.12)', color: '#f97316', borderColor: '#f97316' },
    'Computer Science': { background: 'rgba(74, 166, 227, 0.12)', color: 'var(--laser-calibration)', borderColor: 'var(--laser-calibration)' },
    'Physical Education': { background: 'rgba(20, 184, 166, 0.12)', color: '#14b8a6', borderColor: '#14b8a6' },
    Art: { background: 'rgba(236, 72, 153, 0.12)', color: '#ec4899', borderColor: '#ec4899' },
    Music: { background: 'rgba(244, 63, 94, 0.12)', color: '#f43f5e', borderColor: '#f43f5e' },
    Library: { background: 'var(--layer-coating-bg)', color: 'var(--text-secondary)', borderColor: 'var(--layer-coating-border)' },
    Sports: { background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', borderColor: '#10b981' },
    'Value Education': { background: 'rgba(255, 182, 193, 0.15)', color: 'var(--signal-warn)', borderColor: 'var(--signal-warn)' },
  };

  if (loading) {
    return (
      <ASMPageTemplate title="Timetable" subtitle="Your weekly class schedule">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ height: '48px', background: 'var(--layer-coating-border)' }} />
                {days.map(d => <th key={d} style={{ height: '48px', background: 'var(--layer-coating-border)' }} />)}
              </tr>
            </thead>
            <tbody>
              {periods.map(p => (
                <tr key={p}>
                  <td style={{ height: '80px', background: 'var(--layer-coating-border)' }} />
                  {days.map(d => <td key={d} style={{ height: '80px', background: 'var(--layer-coating-border)' }} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Timetable"
      subtitle="Weekly class schedule"
      actions={
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <button className="optical-btn optical-btn-coating optical-btn-sm" onClick={() => setWeekOffset(w => w - 1)} style={{ padding: '6px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span style={{ fontSize: 'var(--scale-sm)', fontWeight: 500, color: 'var(--text-primary)', minWidth: '120px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
            {weekOffset === 0 ? 'This Week' : `Week ${weekOffset > 0 ? '+' : ''}${weekOffset}`}
          </span>
          <button className="optical-btn optical-btn-coating optical-btn-sm" onClick={() => setWeekOffset(w => w + 1)} disabled={weekOffset >= 1} style={{ padding: '6px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      }
    >
      <ASMCard variant="coating">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--scale-sm)' }}>
            <thead>
              <tr style={{ background: 'var(--layer-coating-bg)', borderBottom: '2px solid var(--layer-coating-border)' }}>
                <th style={{
                  padding: 'var(--space-2) var(--space-3)',
                  textAlign: 'left',
                  fontWeight: 600,
                  fontSize: 'var(--scale-xs)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  width: '100px',
                  fontFamily: 'var(--font-display)',
                }}>
                  Period / Time
                </th>
                {days.map((day) => (
                  <th key={day} style={{
                    padding: 'var(--space-2) var(--space-3)',
                    textAlign: 'center',
                    fontWeight: 600,
                    fontSize: 'var(--scale-xs)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    minWidth: '200px',
                    fontFamily: 'var(--font-display)',
                  }}>
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period} style={{ borderBottom: '1px solid var(--layer-card-border)' }}>
                  <td style={{
                    padding: 'var(--space-2) var(--space-3)',
                    fontWeight: 500,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    background: 'var(--layer-coating-bg)',
                    borderRight: '1px solid var(--layer-coating-border)',
                  }}>
                    <div>Period {period}</div>
                    <div style={{ fontSize: 'var(--scale-2xs)', marginTop: '2px', color: 'var(--text-muted)' }}>{periodTimes[period]}</div>
                  </td>
                  {days.map((day) => {
                    const cls = getClass(day, period);
                    return (
                      <td key={day} style={{
                        padding: 'var(--space-2)',
                        textAlign: 'center',
                        color: 'var(--text-primary)',
                        verticalAlign: 'top',
                        minHeight: '80px',
                      }}>
                        {cls ? (
                          <div style={{
                            borderRadius: 'var(--radius-md)',
                            padding: 'var(--space-2)',
                            fontSize: 'var(--scale-xs)',
                            height: '100%',
                            background: subjectStyles[cls.subject]?.background || 'var(--layer-coating-bg)',
                            border: `1px solid ${subjectStyles[cls.subject]?.borderColor || 'var(--layer-coating-border)'}`,
                            boxShadow: 'var(--shadow-sm)',
                          }}>
                            <div style={{ fontWeight: 600, marginBottom: '4px', color: subjectStyles[cls.subject]?.color || 'var(--text-primary)' }}>{cls.subject}</div>
                            <div style={{ fontSize: '10px', marginBottom: '4px', color: 'var(--text-muted)' }}>{cls.teacher}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{cls.room}</div>
                          </div>
                        ) : (
                          <div style={{
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-muted)',
                            border: '1px dashed var(--layer-card-border)',
                            borderRadius: 'var(--radius-md)',
                          }}>
                            <span style={{ fontSize: 'var(--scale-xs)' }}>Free</span>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ASMCard>
    </ASMPageTemplate>
  );
}