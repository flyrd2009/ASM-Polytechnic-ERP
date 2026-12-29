import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM School News - School news and announcements
 * Uses liquid glass design system
 */
export default function ASMSchoolNews() {
  const { user } = useAuth();
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const sampleNews = [
    { id: 1, title: 'School Reopens for Term 2 - January 8', category: 'Academic', date: '2024-01-05', summary: 'School will reopen for Term 2 on January 8, 2024. All students are expected to report by 7:45 AM.', read: false },
    { id: 2, title: 'Annual Sports Day - January 25', category: 'Events', date: '2024-01-10', summary: 'Annual Sports Day scheduled for January 25. Inter-house competitions in track, field, and team events.', read: false },
    { id: 3, title: 'New Library Books Added', category: 'Academic', date: '2024-01-12', summary: '50 new books added to the school library including latest fiction, reference books, and magazines.', read: true },
    { id: 4, title: 'Parent-Teacher Meeting - January 18', category: 'Events', date: '2024-01-08', summary: 'PTM scheduled for January 18, 4:00-6:00 PM. Discuss your child\'s academic progress with teachers.', read: false },
    { id: 5, title: 'Science Exhibition Winners Announced', category: 'Achievements', date: '2024-01-11', summary: 'Congratulations to the winners of the Annual Science Exhibition! Projects on renewable energy won top prizes.', read: true },
    { id: 6, title: 'School Bus Route 3 - Temporary Change', category: 'Transport', date: '2024-01-09', summary: 'Due to road construction, Bus Route 3 will follow an alternate route from Jan 15-31.', read: false },
    { id: 7, title: 'Inter-school Debate Competition', category: 'Events', date: '2024-01-03', summary: 'Our school debate team secured 2nd position in the district-level competition.', read: true },
    { id: 8, title: 'Health Check-up Camp - February', category: 'Health', date: '2024-01-01', summary: 'Annual health check-up camp scheduled for February 5-7. All students must participate.', read: false },
  ];

  const categories = ['all', 'Academic', 'Events', 'Achievements', 'Transport', 'Health'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setNews(sampleNews);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: news.length },
    { id: 'unread', label: 'Unread', badge: news.filter(n => !n.read).length },
    { id: 'academic', label: 'Academic', badge: news.filter(n => n.category === 'Academic').length },
    { id: 'events', label: 'Events', badge: news.filter(n => n.category === 'Events').length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const categoryVariants = { Academic: 'primary', Events: 'info', Achievements: 'warn', Transport: 'pass', Health: 'fail' };

  if (loading) {
    return (
      <ASMPageTemplate title="School News" subtitle="Latest school news and announcements">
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
      title="School News"
      subtitle="Stay updated with the latest school announcements"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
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

      {/* News List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {news.map((item) => (
          <ASMCard variant="coating" key={item.id} style={{ borderLeft: item.read ? 'none' : '3px solid var(--laser-primary)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: '100%' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-1)' }}>
                        <ASMBadge variant={categoryVariants[item.category] || 'neutral'} size="sm">{item.category}</ASMBadge>
                        {!item.read && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }} />}
                      </div>
                      <h4 style={{ fontWeight: 600, color: item.read ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{item.title}</h4>
                      <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>{item.summary}</p>
                    </div>
                    <span style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatDate(item.date)}</span>
                  </div>
                </div>
              </div>
            </div>
          </ASMCard>
        ))}
      </div>
    </ASMPageTemplate>
  );
}