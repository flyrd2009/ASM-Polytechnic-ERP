import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMBadge, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Image Gallery - School image gallery
 * Uses liquid glass design system
 */
export default function ASMImageGallery() {
  const { user } = useAuth();
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const sampleImages = [
    { id: 1, title: 'Annual Day Celebration 2023', category: 'Events', date: '2023-12-15', thumbnail: 'https://picsum.photos/seed/annual1/400/300', description: 'Annual Day cultural performances' },
    { id: 2, title: 'Sports Day - Track Events', category: 'Sports', date: '2023-11-20', thumbnail: 'https://picsum.photos/seed/sports1/400/300', description: 'Inter-house track and field events' },
    { id: 3, title: 'Science Exhibition Projects', category: 'Academic', date: '2023-10-25', thumbnail: 'https://picsum.photos/seed/science1/400/300', description: 'Student science project displays' },
    { id: 4, title: 'Independence Day Celebration', category: 'Events', date: '2023-08-15', thumbnail: 'https://picsum.photos/seed/india1/400/300', description: 'Flag hoisting and cultural program' },
    { id: 5, title: 'Classroom Activities', category: 'Academic', date: '2023-09-10', thumbnail: 'https://picsum.photos/seed/class1/400/300', description: 'Interactive learning sessions' },
    { id: 6, title: 'Art & Craft Exhibition', category: 'Events', date: '2023-10-05', thumbnail: 'https://picsum.photos/seed/art1/400/300', description: 'Student artwork display' },
    { id: 7, title: 'Football Tournament Finals', category: 'Sports', date: '2023-11-05', thumbnail: 'https://picsum.photos/seed/football1/400/300', description: 'Inter-school football championship' },
    { id: 8, title: 'Teacher\'s Day Celebration', category: 'Events', date: '2023-09-05', thumbnail: 'https://picsum.photos/seed/teacher1/400/300', description: 'Students honoring teachers' },
    { id: 9, title: 'Library Week Activities', category: 'Academic', date: '2023-11-15', thumbnail: 'https://picsum.photos/seed/library1/400/300', description: 'Reading sessions and book reviews' },
    { id: 10, title: 'Diwali Celebration', category: 'Events', date: '2023-11-12', thumbnail: 'https://picsum.photos/seed/diwali1/400/300', description: 'Festival of lights celebration' },
    { id: 11, title: 'Cricket Match vs Rival School', category: 'Sports', date: '2023-10-28', thumbnail: 'https://picsum.photos/seed/cricket1/400/300', description: 'Inter-school cricket tournament' },
    { id: 12, title: 'Graduation Ceremony 2023', category: 'Events', date: '2023-04-15', thumbnail: 'https://picsum.photos/seed/grad1/400/300', description: 'Class 12 graduation ceremony' },
  ];

  const categories = ['all', 'Events', 'Sports', 'Academic'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setImages(sampleImages);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'all', label: 'All', badge: images.length },
    { id: 'events', label: 'Events', badge: images.filter(i => i.category === 'Events').length },
    { id: 'sports', label: 'Sports', badge: images.filter(i => i.category === 'Sports').length },
    { id: 'academic', label: 'Academic', badge: images.filter(i => i.category === 'Academic').length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const categoryVariants = { Events: 'info', Sports: 'warn', Academic: 'primary' };

  if (loading) {
    return (
      <ASMPageTemplate title="Image Gallery" subtitle="School events and activities photo gallery">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 'var(--space-3)' }}>
          {[1,2,3,4,5,6,7,8].map(i => (
            <div key={i} style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
              <div style={{ height: '128px', background: 'var(--layer-coating-border)' }} />
              <div style={{ padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <div style={{ height: '16px', borderRadius: 'var(--radius-sm)', width: '75%', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '12px', borderRadius: 'var(--radius-sm)', width: '50%', background: 'var(--layer-coating-border)' }} />
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Image Gallery"
      subtitle="Browse school events, activities, and memories"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Filter */}
      <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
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
      </div>

      {/* Image Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-3)' }}>
        {images.map((image) => (
          <div key={image.id} style={{
            background: 'var(--layer-coating-bg)',
            border: '1px solid var(--layer-coating-border)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            transition: 'transform 0.2s, box-shadow 0.2s',
          }} onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-lg)'; }} onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}>
            <img src={image.thumbnail} alt={image.title} style={{ width: '100%', height: '128px', objectFit: 'cover' }} loading="lazy" />
            <div style={{ padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <ASMBadge variant={categoryVariants[image.category] || 'neutral'} size="sm">{image.category}</ASMBadge>
                <span style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>{formatDate(image.date)}</span>
              </div>
              <p style={{ fontSize: 'var(--scale-sm)', fontWeight: 500, color: 'var(--text-primary)' }}>{image.title}</p>
              <p style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-secondary)' }}>{image.description}</p>
            </div>
          </div>
        ))}
      </div>
    </ASMPageTemplate>
  );
}