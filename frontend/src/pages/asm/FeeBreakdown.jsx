import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar } from '../../components/ASMPageTemplate';

/**
 * ASM Fee Breakdown - Detailed fee structure
 * Uses liquid glass design system
 */
export default function ASMFeeBreakdown() {
  const { user } = useAuth();
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const sampleBreakdown = [
    { id: 1, category: 'Tuition Fee', description: 'Monthly tuition charges for academic instruction', frequency: 'Quarterly', term1: 25000, term2: 25000, term3: 25000, total: 75000, mandatory: true },
    { id: 2, category: 'Transport Fee', description: 'School bus transportation charges', frequency: 'Annual', term1: 12000, term2: 0, term3: 0, total: 12000, mandatory: false },
    { id: 3, category: 'Lab Fee', description: 'Science and computer laboratory usage', frequency: 'Annual', term1: 8000, term2: 0, term3: 0, total: 8000, mandatory: true },
    { id: 4, category: 'Library Fee', description: 'Library access and book borrowing', frequency: 'Annual', term1: 3000, term2: 0, term3: 0, total: 3000, mandatory: true },
    { id: 5, category: 'Exam Fee', description: 'Internal and board examination charges', frequency: 'Per Term', term1: 2000, term2: 2000, term3: 2000, total: 6000, mandatory: true },
    { id: 6, category: 'Activity Fee', description: 'Co-curricular activities and clubs', frequency: 'Annual', term1: 5000, term2: 0, term3: 0, total: 5000, mandatory: false },
    { id: 7, category: 'Sports Fee', description: 'Sports facilities and equipment', frequency: 'Annual', term1: 4000, term2: 0, term3: 0, total: 4000, mandatory: false },
    { id: 8, category: 'Insurance', description: 'Student accident insurance coverage', frequency: 'Annual', term1: 500, term2: 0, term3: 0, total: 500, mandatory: true },
    { id: 9, category: 'ID Card', description: 'Student identity card and RFID', frequency: 'Annual', term1: 200, term2: 0, term3: 0, total: 200, mandatory: true },
    { id: 10, category: 'Magazine', description: 'School magazine and yearbook', frequency: 'Annual', term1: 300, term2: 0, term3: 0, total: 300, mandatory: false },
  ];

  const categories = ['all', 'Academic', 'Transport', 'Facilities', 'Activities', 'Mandatory', 'Optional'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setBreakdown(sampleBreakdown);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  };

  const mandatoryTotal = breakdown.filter(b => b.mandatory).reduce((s, b) => s + b.total, 0);
  const optionalTotal = breakdown.filter(b => !b.mandatory).reduce((s, b) => s + b.total, 0);
  const grandTotal = mandatoryTotal + optionalTotal;

  const breakdownColumns = [
    { key: 'category', header: 'Fee Category', render: (val, row) => (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <ASMBadge variant={row.mandatory ? 'fail' : 'info'} size="sm">{row.mandatory ? 'Mandatory' : 'Optional'}</ASMBadge>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{val}</span>
        </div>
        <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>{row.description}</p>
      </div>
    )},
    { key: 'frequency', header: 'Frequency' },
    { key: 'term1', header: 'Term 1', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{formatCurrency(val)}</span> },
    { key: 'term2', header: 'Term 2', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{formatCurrency(val)}</span> },
    { key: 'term3', header: 'Term 3', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500 }}>{formatCurrency(val)}</span> },
    { key: 'total', header: 'Annual Total', render: (val) => <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{formatCurrency(val)}</span> },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Fee Breakdown" subtitle="Detailed fee structure and components">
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
      title="Fee Breakdown"
      subtitle="Complete breakdown of all fee components"
    >
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <ASMStatCard
          label="Mandatory Fees"
          value={formatCurrency(mandatoryTotal)}
          change="Required for all students"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          }
        />
        <ASMStatCard
          label="Optional Fees"
          value={formatCurrency(optionalTotal)}
          change="Based on facilities opted"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/></svg>
          }
        />
        <ASMStatCard
          label="Grand Total"
          value={formatCurrency(grandTotal)}
          change="Annual fee amount"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          }
        />
      </div>

      {/* Breakdown Table */}
      <ASMCard variant="coating" title="Detailed Fee Structure" subtitle="All fee components with term-wise breakdown">
        <ASMFilterBar>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
            <input
              type="text"
              placeholder="Search by category..."
              className="optical-input"
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Category</label>
            <select className="optical-input" style={{ width: '100%' }}>
              <option value="all">All Categories</option>
              <option value="Academic">Academic</option>
              <option value="Transport">Transport</option>
              <option value="Facilities">Facilities</option>
              <option value="Activities">Activities</option>
              <option value="Mandatory">Mandatory</option>
              <option value="Optional">Optional</option>
            </select>
          </div>
        </ASMFilterBar>

        {breakdown.length > 0 ? (
          <ASMTable columns={breakdownColumns} data={breakdown} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
            title="No fee breakdown"
            description="No fee data available."
          />
        )}
      </ASMCard>

      {/* Payment Schedule */}
      <ASMCard variant="coating" title="Payment Schedule" subtitle="Term-wise payment due dates" style={{ marginTop: 'var(--space-4)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
          {['Term 1', 'Term 2', 'Term 3'].map((term, index) => {
            const termTotal = breakdown.reduce((sum, b) => sum + b[`term${index + 1}`], 0);
            return (
              <div key={term} style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <h4 style={{ fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--text-primary)' }}>{term}</h4>
                <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, color: 'var(--laser-primary)' }}>{formatCurrency(termTotal)}</p>
                <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>Due: {['Apr 15', 'Jul 15', 'Oct 15'][index]}</p>
              </div>
            );
          })}
        </div>
      </ASMCard>
    </ASMPageTemplate>
  );
}