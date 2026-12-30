import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar } from '../../components/ASMPageTemplate';

/**
 * ASM Fee Receipts - View and download fee receipts
 * Uses liquid glass design system
 */
export default function ASMFeeReceipts() {
  const { user } = useAuth();
  const __voRole = String((typeof user !== "undefined" ? user?.role : "") || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState('2024');

  const sampleReceipts = [
    { id: 1, receiptNo: 'RCPT-2024-001', date: '2024-04-15', category: 'Tuition Fee', term: 'Term 1', amount: 25000, mode: 'Online', transactionId: 'TXN-2024-001234' },
    { id: 2, receiptNo: 'RCPT-2024-002', date: '2024-04-15', category: 'Transport Fee', term: 'Annual', amount: 12000, mode: 'Card', transactionId: 'TXN-2024-001235' },
    { id: 3, receiptNo: 'RCPT-2024-003', date: '2024-04-15', category: 'Lab Fee', term: 'Annual', amount: 8000, mode: 'UPI', transactionId: 'TXN-2024-001236' },
    { id: 4, receiptNo: 'RCPT-2024-004', date: '2024-04-15', category: 'Activity Fee', term: 'Annual', amount: 5000, mode: 'Online', transactionId: 'TXN-2024-001237' },
    { id: 5, receiptNo: 'RCPT-2024-012', date: '2024-05-01', category: 'Exam Fee', term: 'Term 1', amount: 2000, mode: 'Cash', transactionId: 'TXN-2024-001238' },
    { id: 6, receiptNo: 'RCPT-2024-045', date: '2024-07-20', category: 'Tuition Fee', term: 'Term 2', amount: 15000, mode: 'Online', transactionId: 'TXN-2024-001239' },
    { id: 7, receiptNo: 'RCPT-2023-089', date: '2023-10-15', category: 'Tuition Fee', term: 'Term 3', amount: 25000, mode: 'Card', transactionId: 'TXN-2023-001101' },
    { id: 8, receiptNo: 'RCPT-2023-090', date: '2023-10-15', category: 'Transport Fee', term: 'Annual', amount: 11000, mode: 'UPI', transactionId: 'TXN-2023-001102' },
  ];

  const years = ['2024', '2023', '2022'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setReceipts(sampleReceipts);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  };

  const receiptColumns = [
    { key: 'receiptNo', header: 'Receipt No.', render: (val) => <code style={{ fontSize: 'var(--scale-sm)', color: 'var(--laser-primary)', fontFamily: 'var(--font-mono)' }}>{val}</code> },
    { key: 'date', header: 'Date', render: (val) => formatDate(val) },
    { key: 'category', header: 'Category', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'term', header: 'Term' },
    { key: 'amount', header: 'Amount', render: (val) => <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{formatCurrency(val)}</span> },
    { key: 'mode', header: 'Payment Mode' },
    { key: 'transactionId', header: 'Transaction ID', render: (val) => <code style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{val}</code> },
    { key: 'actions', header: 'Action', render: (val, row) => (
      <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
        Download
      </button>
    )},
  ];

  const totalAmount = receipts.reduce((sum, r) => sum + r.amount, 0);

  if (loading) {
    return (
      <ASMPageTemplate title="Fee Receipts" subtitle="View and download your fee payment receipts">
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
      title="Fee Receipts"
      subtitle="View and download your fee payment receipts"
    >
      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <ASMStatCard
          label="Total Receipts"
          value={receipts.length}
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>}
        />
        <ASMStatCard
          label="Total Amount"
          value={formatCurrency(totalAmount)}
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
        />
        <ASMStatCard
          label="This Year"
          value={formatCurrency(receipts.filter(r => r.receiptNo.includes(yearFilter)).reduce((s, r) => s + r.amount, 0))}
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/></svg>}
        />
      </div>

      {/* Year Filter */}
      <ASMFilterBar style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ flex: 1, maxWidth: '240px' }}>
          <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Financial Year</label>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="optical-input"
            style={{ width: '100%' }}
          >
            {years.map(y => <option key={y} value={y}>{y}-{String(parseInt(y)+1).slice(-2)}</option>)}
          </select>
        </div>
      </ASMFilterBar>

      {/* Receipts Table */}
      <ASMCard variant="coating" title="Payment Receipts" subtitle={`Showing ${receipts.length} receipts`}>
        {receipts.length > 0 ? (
          <ASMTable columns={receiptColumns} data={receipts} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>}
            title="No receipts found"
            description="No fee receipts available for the selected year."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}