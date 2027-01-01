import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Library - School library books, issues, and returns
 * Uses liquid glass design system
 */

const EXCLUDED_LIBRARY_SUBJECTS = new Set([
  "general literature / fiction",
  "competitive exams & aptitude",
  "general",
]);
function filterLibrarySubjects(list = []) {
  return (Array.isArray(list) ? list : []).filter(
    (s) => !EXCLUDED_LIBRARY_SUBJECTS.has(String(s || "").trim().toLowerCase())
  );
}
export default function ASMLibrary() {
  const { user } = useAuth();
  const [issuedBooks, setIssuedBooks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('issued');
  const [searchTerm, setSearchTerm] = useState('');

  const sampleIssued = [
    { id: 1, bookTitle: 'Physics for Class 10', author: 'HC Verma', isbn: '978-8177091878', issueDate: '2024-01-05', dueDate: '2024-01-19', status: 'Issued', fine: 0 },
    { id: 2, bookTitle: 'Mathematics - RD Sharma', author: 'RD Sharma', isbn: '978-9352530366', issueDate: '2024-01-08', dueDate: '2024-01-22', status: 'Issued', fine: 0 },
    { id: 3, bookTitle: 'Chemistry - Modern Approach', author: 'OP Tandon', isbn: '978-9389949186', issueDate: '2023-12-20', dueDate: '2024-01-03', status: 'Overdue', fine: 50 },
  ];

  const sampleHistory = [
    { id: 4, bookTitle: 'The Alchemist', author: 'Paulo Coelho', isbn: '978-0062315007', issueDate: '2023-11-15', returnDate: '2023-11-29', status: 'Returned', fine: 0 },
    { id: 5, bookTitle: 'Wings of Fire', author: 'APJ Abdul Kalam', isbn: '978-8173711466', issueDate: '2023-10-10', returnDate: '2023-10-24', status: 'Returned', fine: 0 },
    { id: 6, bookTitle: 'Computer Science with Python', author: 'Sumita Arora', isbn: '978-9389949193', issueDate: '2023-09-01', returnDate: '2023-09-15', status: 'Returned Late', fine: 20 },
    { id: 7, bookTitle: 'Biology - NCERT', author: 'NCERT', isbn: '978-8174504944', issueDate: '2023-08-20', returnDate: '2023-09-03', status: 'Returned', fine: 0 },
  ];

  const tabs = [
    { id: 'issued', label: 'Currently Issued', badge: issuedBooks.length },
    { id: 'history', label: 'Borrowing History', badge: history.length },
    { id: 'search', label: 'Search Catalog', badge: '15,000+ books' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setIssuedBooks(sampleIssued);
      setHistory(sampleHistory);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getDaysUntilDue = (dueDate) => {
    const today = new Date();
    const due = new Date(dueDate);
    const diffTime = due - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const issuedColumns = [
    { key: 'bookTitle', header: 'Book Title' },
    { key: 'author', header: 'Author' },
    { key: 'issueDate', header: 'Issued On', render: (val) => formatDate(val) },
    { key: 'dueDate', header: 'Due Date', render: (val, row) => {
      const days = getDaysUntilDue(val);
      const isOverdue = days < 0;
      return (
        <span style={{
          color: isOverdue ? 'var(--signal-fail)' : days <= 2 ? 'var(--signal-warn)' : 'var(--text-primary)',
          fontWeight: isOverdue || days <= 2 ? 600 : 400,
        }}>
          {formatDate(val)}
          {days >= 0 && !isOverdue && <span style={{ marginLeft: 'var(--space-1)', fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>({days} days left)</span>}
          {isOverdue && <span style={{ marginLeft: 'var(--space-1)', fontSize: 'var(--scale-xs)', color: 'var(--signal-fail)' }}>OVERDUE</span>}
        </span>
      );
    }},
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { Issued: 'info', Overdue: 'fail', Returned: 'pass', 'Returned Late': 'warn' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val}</ASMBadge>;
    }},
    { key: 'fine', header: 'Fine', render: (val) => val > 0 ? <span style={{ color: 'var(--signal-fail)', fontWeight: 600 }}>₹{val}</span> : <span style={{ color: 'var(--signal-pass)' }}>—</span> },
    { key: 'actions', header: 'Action', render: (val, row) => (
      row.status === 'Issued' || row.status === 'Overdue' ? (
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Return</button>
      ) : (
        <span style={{ color: 'var(--text-muted)' }}>—</span>
      )
    )},
  ];

  const historyColumns = [
    { key: 'bookTitle', header: 'Book Title' },
    { key: 'author', header: 'Author' },
    { key: 'issueDate', header: 'Issued On', render: (val) => formatDate(val) },
    { key: 'returnDate', header: 'Returned On', render: (val) => formatDate(val) },
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { Returned: 'pass', 'Returned Late': 'warn' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val}</ASMBadge>;
    }},
    { key: 'fine', header: 'Fine Paid', render: (val) => val > 0 ? <span style={{ color: 'var(--signal-fail)' }}>₹{val}</span> : <span style={{ color: 'var(--signal-pass)' }}>—</span> },
  ];

  const totalFine = issuedBooks.reduce((sum, b) => sum + b.fine, 0);

  if (loading) {
    return (
      <ASMPageTemplate title="Library" subtitle="School library books and borrowing">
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
      title="Library"
      subtitle="Manage your library books and borrowing history"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <ASMStatCard
          label="Books Issued"
          value={issuedBooks.length}
          change="Currently borrowed"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
        />
        <ASMStatCard
          label="Overdue Books"
          value={issuedBooks.filter(b => b.status === 'Overdue').length}
          change={totalFine > 0 ? `Fine: ₹${totalFine}` : 'No overdue'}
          trend={issuedBooks.filter(b => b.status === 'Overdue').length > 0 ? 'down' : 'up'}
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
        />
        <ASMStatCard
          label="Total Borrowed"
          value={issuedBooks.length + history.length}
          change="All time"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
        />
      </div>

      {/* Issued Books Tab */}
      {activeTab === 'issued' && (
        <ASMCard variant="coating" title="Currently Issued Books" subtitle="Books you have borrowed">
          {issuedBooks.length > 0 ? (
            <>
              {totalFine > 0 && (
                <div style={{
                  marginBottom: 'var(--space-4)', padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-lg)',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: '#ef4444',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    <span>You have <strong>₹{totalFine}</strong> in overdue fines. Please return overdue books to avoid additional charges.</span>
                  </div>
                </div>
              )}
              <ASMTable columns={issuedColumns} data={issuedBooks} keyField="id" />
            </>
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
              title="No books issued"
              description="You don't have any books currently borrowed."
            />
          )}
        </ASMCard>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <ASMCard variant="coating" title="Borrowing History" subtitle="Your complete library history">
          {history.length > 0 ? (
            <ASMTable columns={historyColumns} data={history} keyField="id" />
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>}
              title="No borrowing history"
              description="Your library history will appear here."
            />
          )}
        </ASMCard>
      )}

      {/* Search Catalog Tab */}
      {activeTab === 'search' && (
        <ASMCard variant="coating" title="Search Library Catalog" subtitle="Browse the school library collection">
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <input
              type="text"
              placeholder="Search by title, author, ISBN, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="optical-input"
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
            {[
              { title: 'Physics for Class 10', author: 'HC Verma', category: 'Science', available: true },
              { title: 'Mathematics - RD Sharma', author: 'RD Sharma', category: 'Mathematics', available: true },
              { title: 'Chemistry - Modern Approach', author: 'OP Tandon', category: 'Science', available: true },
              { title: 'The Alchemist', author: 'Paulo Coelho', category: 'Fiction', available: true },
              { title: 'Wings of Fire', author: 'APJ Abdul Kalam', category: 'Biography', available: true },
              { title: 'Computer Science with Python', author: 'Sumita Arora', category: 'Computer Science', available: false },
            ].map((book, i) => (
              <div key={i} style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{book.title}</p>
                <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>by {book.author}</p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'var(--space-2)' }}>
                  <ASMBadge variant="primary" size="sm">{book.category}</ASMBadge>
                  <ASMBadge variant={book.available ? 'pass' : 'fail'} size="sm">{book.available ? 'Available' : 'Issued'}</ASMBadge>
                </div>
              </div>
            ))}
          </div>
        </ASMCard>
      )}
    </ASMPageTemplate>
  );
}