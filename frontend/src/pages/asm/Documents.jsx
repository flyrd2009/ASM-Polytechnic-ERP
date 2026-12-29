import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Documents - Student/Parent documents and certificates
 * Uses liquid glass design system
 */
export default function ASMDocuments() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('my-documents');

  const sampleDocuments = [
    { id: 1, name: 'Birth Certificate', type: 'Certificate', category: 'Personal', status: 'Verified', uploadedOn: '2023-04-15', verifiedOn: '2023-04-20', verifiedBy: 'Admin Office', size: '856 KB' },
    { id: 2, name: 'Aadhaar Card', type: 'Identity', category: 'Personal', status: 'Verified', uploadedOn: '2023-04-15', verifiedOn: '2023-04-18', verifiedBy: 'Admin Office', size: '1.2 MB' },
    { id: 3, name: 'Previous School TC', type: 'Certificate', category: 'Academic', status: 'Verified', uploadedOn: '2023-04-10', verifiedOn: '2023-04-12', verifiedBy: 'Admin Office', size: '2.4 MB' },
    { id: 4, name: 'Report Card - Grade 9', type: 'Report', category: 'Academic', status: 'Verified', uploadedOn: '2023-06-15', verifiedOn: '2023-06-16', verifiedBy: 'Exam Dept', size: '567 KB' },
    { id: 5, name: 'Medical Fitness Certificate', type: 'Certificate', category: 'Health', status: 'Pending', uploadedOn: '2024-01-05', verifiedOn: null, verifiedBy: null, size: '345 KB' },
    { id: 6, name: 'Passport Copy', type: 'Identity', category: 'Personal', status: 'Rejected', uploadedOn: '2024-01-08', verifiedOn: '2024-01-10', verifiedBy: 'Admin Office', size: '1.8 MB' },
    { id: 7, name: 'Caste Certificate', type: 'Certificate', category: 'Personal', status: 'Verified', uploadedOn: '2023-04-20', verifiedOn: '2023-04-25', verifiedBy: 'Admin Office', size: '789 KB' },
    { id: 8, name: 'Income Certificate', type: 'Certificate', category: 'Personal', status: 'Verified', uploadedOn: '2023-04-20', verifiedOn: '2023-04-25', verifiedBy: 'Admin Office', size: '654 KB' },
  ];

  const tabs = [
    { id: 'my-documents', label: 'My Documents', badge: documents.length },
    { id: 'certificates', label: 'Certificates', badge: documents.filter(d => d.type === 'Certificate').length },
    { id: 'identity', label: 'Identity', badge: documents.filter(d => d.type === 'Identity').length },
    { id: 'academic', label: 'Academic', badge: documents.filter(d => d.type === 'Report' || (d.type === 'Certificate' && d.category === 'Academic')).length },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const statusVariants = { Verified: 'pass', Pending: 'warn', Rejected: 'fail' };

  const documentColumns = [
    { key: 'type', header: 'Type', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'name', header: 'Document Name' },
    { key: 'category', header: 'Category', render: (val) => <ASMBadge variant="neutral" size="sm">{val}</ASMBadge> },
    { key: 'status', header: 'Status', render: (val) => <ASMBadge variant={statusVariants[val] || 'neutral'} size="sm">{val}</ASMBadge> },
    { key: 'uploadedOn', header: 'Uploaded On', render: (val) => formatDate(val) },
    { key: 'verifiedOn', header: 'Verified On', render: (val) => formatDate(val) },
    { key: 'verifiedBy', header: 'Verified By', render: (val) => val || <span style={{ color: 'var(--text-muted)' }}>—</span> },
    { key: 'size', header: 'Size' },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
        <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>View</button>
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Download</button>
      </div>
    )},
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDocuments(sampleDocuments);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <ASMPageTemplate title="Documents" subtitle="Your documents and certificates">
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
      title="Documents"
      subtitle="Manage your documents, certificates, and identity proofs"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Upload Document
        </button>
      }
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Documents Table */}
      <ASMCard variant="coating" title="Your Documents" subtitle="All your uploaded documents and their verification status">
        {documents.length > 0 ? (
          <ASMTable columns={documentColumns} data={documents} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>}
            title="No documents found"
            description="You haven't uploaded any documents yet."
          />
        )}

        {/* Document Summary */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-4)', marginTop: 'var(--space-6)' }}>
          <div style={{
            textAlign: 'center', padding: 'var(--space-4)',
            borderRadius: 'var(--radius-lg)',
            background: 'rgba(34, 197, 94, 0.1)',
            border: '1px solid rgba(34, 197, 94, 0.3)',
          }}>
            <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#22c55e' }}>{documents.filter(d => d.status === 'Verified').length}</p>
            <p style={{ fontSize: 'var(--scale-xs)', color: '#22c55e' }}>Verified</p>
          </div>
          <div style={{
            textAlign: 'center', padding: 'var(--space-4)',
            borderRadius: 'var(--radius-lg)',
            background: 'rgba(251, 191, 36, 0.1)',
            border: '1px solid rgba(251, 191, 36, 0.3)',
          }}>
            <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#fbbf24' }}>{documents.filter(d => d.status === 'Pending').length}</p>
            <p style={{ fontSize: 'var(--scale-xs)', color: '#fbbf24' }}>Pending</p>
          </div>
          <div style={{
            textAlign: 'center', padding: 'var(--space-4)',
            borderRadius: 'var(--radius-lg)',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
          }}>
            <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#ef4444' }}>{documents.filter(d => d.status === 'Rejected').length}</p>
            <p style={{ fontSize: 'var(--scale-xs)', color: '#ef4444' }}>Rejected</p>
          </div>
          <div style={{
            textAlign: 'center', padding: 'var(--space-4)',
            borderRadius: 'var(--radius-lg)',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
          }}>
            <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#ef4444' }}>{documents.length}</p>
            <p style={{ fontSize: 'var(--scale-xs)', color: '#ef4444' }}>Total Documents</p>
          </div>
        </div>
      </ASMCard>

      {/* Upload Guidelines */}
      <ASMCard variant="coating" title="Upload Guidelines" subtitle="Important information for document uploads">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-6)' }}>
          <div>
            <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--text-primary)' }}>Accepted Formats</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>PDF (Preferred)</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>JPG / JPEG</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>PNG</li>
            </ul>
          </div>
          <div>
            <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--text-primary)' }}>File Size Limits</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Individual file: Max 10 MB</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Total upload: Max 50 MB</li>
            </ul>
          </div>
          <div>
            <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--text-primary)' }}>Verification Timeline</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Standard: 3-5 working days</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Urgent: 1-2 working days</li>
            </ul>
          </div>
          <div>
            <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--text-primary)' }}>Important Notes</h4>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Ensure documents are clear and legible</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Expired documents will be rejected</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--laser-primary)' }}></span>Contact admin office for queries</li>
            </ul>
          </div>
        </div>
      </ASMCard>
    </ASMPageTemplate>
  );
}