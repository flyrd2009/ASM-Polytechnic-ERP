import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Downloads - School documents and resources for download
 * Uses liquid glass design system
 */
export default function ASMDownloads() {
  const { user } = useAuth();
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const sampleDownloads = [
    { id: 1, title: 'Academic Calendar 2024-25', category: 'Academic', type: 'PDF', size: '2.4 MB', date: '2024-01-01', downloads: 1250 },
    { id: 2, title: 'School Rules & Regulations', category: 'General', type: 'PDF', size: '1.8 MB', date: '2024-01-01', downloads: 980 },
    { id: 3, title: 'Fee Structure 2024-25', category: 'Fees', type: 'PDF', size: '856 KB', date: '2024-01-01', downloads: 1100 },
    { id: 4, title: 'Syllabus - Grade 10', category: 'Academic', type: 'PDF', size: '3.2 MB', date: '2024-01-01', downloads: 850 },
    { id: 5, title: 'Transport Routes & Timings', category: 'Transport', type: 'PDF', size: '1.1 MB', date: '2024-01-01', downloads: 650 },
    { id: 6, title: 'Uniform Guidelines', category: 'General', type: 'PDF', size: '945 KB', date: '2024-01-01', downloads: 720 },
    { id: 7, title: 'Exam Schedule - Term 2', category: 'Academic', type: 'PDF', size: '567 KB', date: '2024-01-10', downloads: 1100 },
    { id: 8, title: 'Holiday Homework - Winter', category: 'Academic', type: 'ZIP', size: '15.4 MB', date: '2023-12-20', downloads: 980 },
    { id: 9, title: 'Sports Calendar 2024', category: 'Sports', type: 'PDF', size: '789 KB', date: '2024-01-05', downloads: 450 },
    { id: 10, title: 'Parent Handbook', category: 'General', type: 'PDF', size: '4.1 MB', date: '2024-01-01', downloads: 890 },
    { id: 11, title: 'Lab Safety Manual', category: 'Academic', type: 'PDF', size: '2.1 MB', date: '2024-01-01', downloads: 340 },
    { id: 12, title: 'Cafeteria Menu - January', category: 'General', type: 'PDF', size: '456 KB', date: '2024-01-10', downloads: 560 },
  ];

  const categories = ['all', 'Academic', 'Fees', 'Transport', 'General', 'Sports'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDownloads(sampleDownloads);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: downloads.length },
    { id: 'academic', label: 'Academic', badge: downloads.filter(d => d.category === 'Academic').length },
    { id: 'general', label: 'General', badge: downloads.filter(d => d.category === 'General').length },
    { id: 'recent', label: 'Recent', badge: downloads.filter(d => new Date(d.date) > new Date('2024-01-05')).length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const categoryVariants = { Academic: 'primary', Fees: 'warn', Transport: 'info', General: 'neutral', Sports: 'pass' };

  const typeIcons = {
    PDF: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    ZIP: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
  };

  const downloadColumns = [
    { key: 'type', header: 'Type', render: (val) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        {typeIcons[val]}
        <ASMBadge variant="info" size="sm">{val}</ASMBadge>
      </span>
    )},
    { key: 'title', header: 'Document Title' },
    { key: 'category', header: 'Category', render: (val) => <ASMBadge variant={categoryVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'size', header: 'Size' },
    { key: 'date', header: 'Uploaded', render: (val) => formatDate(val) },
    { key: 'downloads', header: 'Downloads' },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Download</button>
    )},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Downloads" subtitle="School documents and resources">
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
      title="Downloads"
      subtitle="Download school documents, forms, and resources"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Search & Filter */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
          <input
            type="text"
            placeholder="Search documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          />
        </div>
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

      {/* Downloads Table */}
      <ASMCard variant="coating" title="Available Downloads" subtitle={`Showing ${downloads.length} documents`}>
        {downloads.length > 0 ? (
          <ASMTable columns={downloadColumns} data={downloads} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>}
            title="No documents found"
            description="No documents match your current filters."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}