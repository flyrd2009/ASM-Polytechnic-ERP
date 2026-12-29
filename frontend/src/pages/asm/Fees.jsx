import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Fees - Fee management and payment page
 * Shows fee breakdown, payment history, and due payments
 * Uses liquid glass design system
 */
export default function ASMFees() {
  const { user } = useAuth();
  const [feeRecords, setFeeRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const sampleSummary = {
    totalFees: 85000,
    paidAmount: 62500,
    pendingAmount: 22500,
    overdueAmount: 5000,
    nextDueDate: '2024-01-15',
    nextDueAmount: 7500,
  };

  const sampleRecords = [
    { id: 1, category: 'Tuition Fee', term: 'Term 1', amount: 25000, paid: 25000, dueDate: '2024-04-15', status: 'paid', receiptNo: 'RCPT-2024-001' },
    { id: 2, category: 'Tuition Fee', term: 'Term 2', amount: 25000, paid: 15000, dueDate: '2024-07-15', status: 'partial', receiptNo: 'RCPT-2024-045' },
    { id: 3, category: 'Tuition Fee', term: 'Term 3', amount: 25000, paid: 0, dueDate: '2024-10-15', status: 'pending', receiptNo: null },
    { id: 4, category: 'Transport Fee', term: 'Annual', amount: 12000, paid: 12000, dueDate: '2024-04-15', status: 'paid', receiptNo: 'RCPT-2024-002' },
    { id: 5, category: 'Lab Fee', term: 'Annual', amount: 8000, paid: 8000, dueDate: '2024-04-15', status: 'paid', receiptNo: 'RCPT-2024-003' },
    { id: 6, category: 'Library Fee', term: 'Annual', amount: 3000, paid: 0, dueDate: '2024-04-15', status: 'overdue', receiptNo: null },
    { id: 7, category: 'Exam Fee', term: 'Term 1', amount: 2000, paid: 2000, dueDate: '2024-05-01', status: 'paid', receiptNo: 'RCPT-2024-012' },
    { id: 8, category: 'Activity Fee', term: 'Annual', amount: 5000, paid: 5000, dueDate: '2024-04-15', status: 'paid', receiptNo: 'RCPT-2024-004' },
  ];

  const tabs = [
    { id: 'overview', label: 'Overview', badge: null },
    { id: 'details', label: 'Fee Details', badge: sampleRecords.length },
    { id: 'receipts', label: 'Receipts', badge: sampleRecords.filter(r => r.receiptNo).length },
    { id: 'history', label: 'Payment History', badge: 12 },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setFeeRecords(sampleRecords);
      setSummary(sampleSummary);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const feeColumns = [
    { key: 'category', header: 'Fee Category', render: (val) => <ASMBadge variant="primary" size="sm">{val}</ASMBadge> },
    { key: 'term', header: 'Term' },
    { key: 'amount', header: 'Total Amount', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatCurrency(val)}</span> },
    { key: 'paid', header: 'Paid Amount', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatCurrency(val)}</span> },
    { key: 'balance', header: 'Balance', render: (val, row) => {
      const balance = row.amount - row.paid;
      return <span style={{ color: balance > 0 ? 'var(--signal-fail)' : 'var(--signal-pass)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{formatCurrency(balance)}</span>;
    }},
    { key: 'dueDate', header: 'Due Date', render: (val) => formatDate(val) },
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { paid: 'success', partial: 'warn', pending: 'info', overdue: 'fail' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val.charAt(0).toUpperCase() + val.slice(1)}</ASMBadge>;
    }},
    { key: 'receiptNo', header: 'Receipt', render: (val) => val ? (
      <button className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
        {val}
      </button>
    ) : <span style={{ color: 'var(--text-muted)', fontSize: 'var(--scale-xs)' }}>—</span> },
    { key: 'actions', header: 'Action', render: (val, row) => {
      if (row.status === 'paid') return <span style={{ color: 'var(--text-muted)', fontSize: 'var(--scale-xs)' }}>—</span>;
      return (
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>
          Pay Now
        </button>
      );
    }},
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Fees" subtitle="Manage your fee payments">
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
      title="Fees"
      subtitle="View and manage your fee payments"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Make Payment
        </button>
      }
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Summary Cards */}
      {activeTab === 'overview' && summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
          <ASMStatCard
            label="Total Fees"
            value={formatCurrency(summary.totalFees)}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            }
          />
          <ASMStatCard
            label="Paid"
            value={formatCurrency(summary.paidAmount)}
            change={Math.round((summary.paidAmount/summary.totalFees)*100) + '%'}
            trend="up"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="20 6 9 17 4 12"/></svg>
            }
          />
          <ASMStatCard
            label="Pending"
            value={formatCurrency(summary.pendingAmount)}
            change={summary.nextDueDate ? `Due: ${formatDate(summary.nextDueDate)}` : ''}
            trend="down"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            }
          />
          <ASMStatCard
            label="Overdue"
            value={formatCurrency(summary.overdueAmount)}
            change={summary.overdueAmount > 0 ? 'Immediate attention required' : 'No overdue'}
            trend={summary.overdueAmount > 0 ? 'down' : 'up'}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            }
          />
        </div>
      )}

      {/* Fee Details Table */}
      <ASMCard variant="coating" title="Fee Details" subtitle="Complete breakdown of all fee categories">
        <ASMFilterBar>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Search</label>
            <input
              type="text"
              placeholder="Search by category, term..."
              className="optical-input"
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 'var(--scale-xs)', fontWeight: 600, marginBottom: 'var(--space-1)', color: 'var(--text-secondary)' }}>Status</label>
            <select className="optical-input" style={{ width: '100%' }}>
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="pending">Pending</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>
        </ASMFilterBar>

        {feeRecords.length > 0 ? (
          <ASMTable columns={feeColumns} data={feeRecords} keyField="id" />
        ) : (
          <ASMEmptyState
            icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
            title="No fee records"
            description="No fee data available."
          />
        )}
      </ASMCard>
    </ASMPageTemplate>
  );
}