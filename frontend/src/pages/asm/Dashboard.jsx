import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMStatCard, ASMTable, ASMBadge, ASMEmptyState } from '../../components/ASMPageTemplate';

/**
 * ASM Dashboard - Main dashboard for Student/Parent portal
 * Shows key metrics, upcoming events, recent activity, and quick actions
 * Uses liquid glass design system
 */
export default function ASMDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sample stats data (would come from API)
  const sampleStats = [
    { label: 'Attendance', value: '94%', change: '+2%', trend: 'up', icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    )},
    { label: 'Homework Pending', value: '7', change: '3 new', trend: 'down', icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13"/></svg>
    )},
    { label: 'Upcoming Exams', value: '3', change: 'Next: Math', trend: null, icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
    )},
    { label: 'Fee Balance', value: '₹12,500', change: 'Due: 15th', trend: 'down', icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
    )},
  ];

  // Sample recent activity
  const sampleActivity = [
    { id: 1, type: 'homework', title: 'Mathematics - Chapter 5 Exercise', time: '2 hours ago', status: 'pending' },
    { id: 2, type: 'attendance', title: 'Present - Science Period 3', time: 'Today 10:30 AM', status: 'completed' },
    { id: 3, type: 'circular', title: 'New circular: Parent-Teacher Meeting', time: 'Yesterday', status: 'unread' },
    { id: 4, type: 'fee', title: 'Fee payment received - ₹5,000', time: '2 days ago', status: 'completed' },
    { id: 5, type: 'exam', title: 'Mid-term timetable published', time: '3 days ago', status: 'unread' },
  ];

  // Sample upcoming events
  const sampleEvents = [
    { id: 1, title: 'Mathematics Mid-term Exam', date: '2024-01-15', time: '9:00 AM - 12:00 PM', type: 'exam' },
    { id: 2, title: 'Parent-Teacher Meeting', date: '2024-01-18', time: '4:00 PM - 6:00 PM', type: 'meeting' },
    { id: 3, title: 'Science Project Submission', date: '2024-01-20', time: '11:59 PM', type: 'assignment' },
    { id: 4, title: 'Annual Sports Day', date: '2024-01-25', time: '8:00 AM - 2:00 PM', type: 'event' },
  ];

  useEffect(() => {
    // Simulate API call
    const timer = setTimeout(() => {
      setStats(sampleStats);
      setRecentActivity(sampleActivity);
      setUpcomingEvents(sampleEvents);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const activityColumns = [
    { key: 'type', header: 'Type', render: (val) => (
      <ASMBadge variant={val === 'homework' ? 'info' : val === 'attendance' ? 'success' : val === 'circular' ? 'warn' : val === 'fee' ? 'primary' : 'neutral'}>
        {val.charAt(0).toUpperCase() + val.slice(1)}
      </ASMBadge>
    )},
    { key: 'title', header: 'Activity' },
    { key: 'time', header: 'Time' },
    { key: 'status', header: 'Status', render: (val) => (
      <ASMBadge variant={val === 'pending' ? 'warn' : val === 'completed' ? 'success' : 'info'}>
        {val.charAt(0).toUpperCase() + val.slice(1)}
      </ASMBadge>
    )},
  ];

  const eventColumns = [
    { key: 'title', header: 'Event' },
    { key: 'date', header: 'Date' },
    { key: 'time', header: 'Time' },
    { key: 'type', header: 'Type', render: (val) => (
      <ASMBadge variant={val === 'exam' ? 'fail' : val === 'meeting' ? 'primary' : val === 'assignment' ? 'warn' : 'info'}>
        {val.charAt(0).toUpperCase() + val.slice(1)}
      </ASMBadge>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Dashboard" subtitle="Welcome back! Here's your overview.">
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
      title="Dashboard"
      subtitle={`Welcome back, ${user?.fullName?.split(' ')[0] || 'Student'}! Here's your academic overview.`}
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Quick Action
        </button>
      }
    >
      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        {stats.map((stat) => (
          <ASMStatCard key={stat.label} {...stat} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
        {/* Recent Activity */}
        <div>
          <ASMCard title="Recent Activity" subtitle="Your latest academic updates" variant="coating">
            {recentActivity.length > 0 ? (
              <ASMTable columns={activityColumns} data={recentActivity} keyField="id" />
            ) : (
              <ASMEmptyState
                icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
                title="No recent activity"
                description="Your recent academic activities will appear here."
              />
            )}
          </ASMCard>
        </div>

        {/* Upcoming Events & Quick Links */}
        <div>
          <ASMCard title="Upcoming Events" subtitle="Important dates and deadlines" variant="coating">
            {upcomingEvents.length > 0 ? (
              <ASMTable columns={eventColumns} data={upcomingEvents} keyField="id" />
            ) : (
              <ASMEmptyState
                icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
                title="No upcoming events"
                description="Your scheduled events will appear here."
              />
            )}
          </ASMCard>

          {/* Quick Links */}
          <ASMCard title="Quick Links" subtitle="Frequently accessed modules" variant="coating" style={{ marginTop: 'var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-2)' }}>
              {[
                { label: 'Homework', href: '/asm/homework', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13"/></svg> },
                { label: 'Attendance', href: '/asm/attendance', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg> },
                { label: 'Timetable', href: '/asm/timetable', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
                { label: 'Fees', href: '/asm/fees', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
                { label: 'Results', href: '/asm/results', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> },
                { label: 'Leave', href: '/asm/apply-leave', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M8 9H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2h-5"/></svg> },
              ].map((link) => (
                <a key={link.label} href={link.href} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)',
                  padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)',
                  background: 'var(--layer-coating-bg)',
                  border: '1px solid var(--layer-coating-border)',
                  color: 'var(--text-secondary)',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--scale-sm)',
                  fontWeight: 500,
                  transition: 'all var(--anim-fast)',
                }} onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--layer-glass-bg)'; e.currentTarget.style.color = 'var(--laser-primary)'; e.currentTarget.style.borderColor = 'var(--laser-primary)'; }} onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--layer-coating-bg)'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--layer-coating-border)'; }}>
                  <span style={{ fontSize: '20px' }}>{link.icon}</span>
                  <span>{link.label}</span>
                </a>
              ))}
            </div>
          </ASMCard>
        </div>
      </div>
    </ASMPageTemplate>
  );
}