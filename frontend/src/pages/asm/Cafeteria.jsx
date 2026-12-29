import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMStatCard, ASMFilterBar, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Cafeteria - School cafeteria menu and orders
 * Uses liquid glass design system
 */
export default function ASMCafeteria() {
  const { user } = useAuth();
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('menu');
  const [dayFilter, setDayFilter] = useState('Monday');

  const sampleMenu = [
    { id: 1, day: 'Monday', meal: 'Breakfast', item: 'Aloo Paratha with Curd', price: 30, category: 'Veg', available: true },
    { id: 2, day: 'Monday', meal: 'Lunch', item: 'Rajma Chawal with Salad', price: 50, category: 'Veg', available: true },
    { id: 3, day: 'Monday', meal: 'Snacks', item: 'Vegetable Sandwich', price: 25, category: 'Veg', available: true },
    { id: 4, day: 'Tuesday', meal: 'Breakfast', item: 'Idli Sambar', price: 35, category: 'Veg', available: true },
    { id: 5, day: 'Tuesday', meal: 'Lunch', item: 'Chole Bhature', price: 55, category: 'Veg', available: true },
    { id: 6, day: 'Tuesday', meal: 'Snacks', item: 'Fruit Salad', price: 30, category: 'Veg', available: true },
    { id: 7, day: 'Wednesday', meal: 'Breakfast', item: 'Poha with Sev', price: 25, category: 'Veg', available: true },
    { id: 8, day: 'Wednesday', meal: 'Lunch', item: 'Kadhi Chawal with Roti', price: 45, category: 'Veg', available: true },
    { id: 9, day: 'Wednesday', meal: 'Snacks', item: 'Bhel Puri', price: 20, category: 'Veg', available: true },
    { id: 10, day: 'Thursday', meal: 'Breakfast', item: 'Upma with Coconut Chutney', price: 30, category: 'Veg', available: true },
    { id: 11, day: 'Thursday', meal: 'Lunch', item: 'Dal Makhani with Jeera Rice', price: 50, category: 'Veg', available: true },
    { id: 12, day: 'Thursday', meal: 'Snacks', item: 'Cheese Toast', price: 35, category: 'Veg', available: true },
    { id: 13, day: 'Friday', meal: 'Breakfast', item: 'Methi Thepla with Pickle', price: 30, category: 'Veg', available: true },
    { id: 14, day: 'Friday', meal: 'Lunch', item: 'Veg Biryani with Raita', price: 55, category: 'Veg', available: true },
    { id: 15, day: 'Friday', meal: 'Snacks', item: 'Samosa with Chutney', price: 20, category: 'Veg', available: true },
  ];

  const sampleOrders = [
    { id: 1, date: '2024-01-12', item: 'Rajma Chawal', meal: 'Lunch', amount: 50, status: 'Delivered', payment: 'Wallet' },
    { id: 2, date: '2024-01-11', item: 'Idli Sambar', meal: 'Breakfast', amount: 35, status: 'Delivered', payment: 'Wallet' },
    { id: 3, date: '2024-01-10', item: 'Vegetable Sandwich', meal: 'Snacks', amount: 25, status: 'Delivered', payment: 'Cash' },
    { id: 4, date: '2024-01-09', item: 'Chole Bhature', meal: 'Lunch', amount: 55, status: 'Cancelled', payment: 'Wallet' },
  ];

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const meals = ['Breakfast', 'Lunch', 'Snacks'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setMenu(sampleMenu);
      setOrders(sampleOrders);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const tabs = [
    { id: 'menu', label: 'Weekly Menu', badge: null },
    { id: 'orders', label: 'My Orders', badge: orders.length },
    { id: 'wallet', label: 'Wallet Balance', badge: '₹2,450' },
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  };

  const filteredMenu = menu.filter(m => m.day === dayFilter);

  const menuColumns = [
    { key: 'meal', header: 'Meal', render: (val) => <ASMBadge variant="info" size="sm">{val}</ASMBadge> },
    { key: 'item', header: 'Item' },
    { key: 'price', header: 'Price', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatCurrency(val)}</span> },
    { key: 'category', header: 'Category', render: (val) => <ASMBadge variant={val === 'Veg' ? 'pass' : 'info'} size="sm">{val}</ASMBadge> },
    { key: 'available', header: 'Status', render: (val) => <ASMBadge variant={val ? 'pass' : 'fail'} size="sm">{val ? 'Available' : 'Unavailable'}</ASMBadge> },
  ];

  const orderColumns = [
    { key: 'date', header: 'Date', render: (val) => formatDate(val) },
    { key: 'item', header: 'Item' },
    { key: 'meal', header: 'Meal' },
    { key: 'amount', header: 'Amount', render: (val) => <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatCurrency(val)}</span> },
    { key: 'status', header: 'Status', render: (val) => {
      const variants = { Delivered: 'pass', Cancelled: 'fail', Pending: 'warn' };
      return <ASMBadge variant={variants[val] || 'neutral'} size="sm">{val}</ASMBadge>;
    }},
    { key: 'payment', header: 'Payment' },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Cafeteria" subtitle="School cafeteria menu and orders">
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
      title="Cafeteria"
      subtitle="View menu, place orders, and manage wallet"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Menu Tab */}
      {activeTab === 'menu' && (
        <div>
          {/* Day Selector */}
          <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)', overflowX: 'auto', paddingBottom: 'var(--space-2)' }}>
            {days.map((day) => (
              <button
                key={day}
                onClick={() => setDayFilter(day)}
                className={`optical-btn optical-btn-sm whitespace-nowrap ${dayFilter === day ? 'optical-btn-primary' : 'optical-btn-coating'}`}
                style={{
                  background: dayFilter === day ? 'var(--laser-primary)' : 'transparent',
                  color: dayFilter === day ? 'var(--bg-primary)' : 'var(--text-secondary)',
                }}
              >
                {day}
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
            {meals.map((meal) => {
              const mealItems = filteredMenu.filter(m => m.meal === meal);
              return (
                <ASMCard variant="coating" key={meal} title={meal} subtitle={`${mealItems.length} items`}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                    {mealItems.map((item) => (
                      <div key={item.id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: 'var(--space-3)',
                        borderRadius: 'var(--radius-lg)',
                        background: 'var(--layer-vacuum-bg)',
                        border: '1px solid var(--layer-vacuum-border)',
                      }}>
                        <div>
                          <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.item}</p>
                          <p style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>{formatCurrency(item.price)} • {item.category}</p>
                        </div>
                        <ASMBadge variant={item.available ? 'pass' : 'fail'} size="sm">
                          {item.available ? 'Available' : 'Unavailable'}
                        </ASMBadge>
                      </div>
                    ))}
                    {mealItems.length === 0 && (
                      <p style={{ fontSize: 'var(--scale-sm)', textAlign: 'center', padding: 'var(--space-4)', color: 'var(--text-muted)' }}>No items for this meal</p>
                    )}
                  </div>
                </ASMCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <ASMCard variant="coating" title="Order History" subtitle="Your recent cafeteria orders">
          {orders.length > 0 ? (
            <ASMTable columns={orderColumns} data={orders} keyField="id" />
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/></svg>}
              title="No orders yet"
              description="Your cafeteria orders will appear here."
            />
          )}
        </ASMCard>
      )}

      {/* Wallet Tab */}
      {activeTab === 'wallet' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-4)' }}>
          <ASMCard variant="coating" title="Wallet Balance" subtitle="Available balance for cafeteria orders">
            <div style={{ textAlign: 'center', padding: 'var(--space-8) 0' }}>
              <p style={{ fontSize: 'var(--scale-3xl)', fontWeight: 700, color: 'var(--laser-primary)' }}>₹2,450</p>
              <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-2)', color: 'var(--text-secondary)' }}>Last updated: Jan 12, 2024</p>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <button className="optical-btn optical-btn-primary" style={{ flex: 1 }}>Add Money</button>
              <button className="optical-btn optical-btn-coating" style={{ flex: 1 }}>Transaction History</button>
            </div>
          </ASMCard>
          <ASMCard variant="coating" title="Quick Add Money" subtitle="Add balance to your wallet">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--space-2)' }}>
                {[500, 1000, 2000, 5000].map((amt) => (
                  <button key={amt} className="optical-btn optical-btn-coating" style={{ padding: 'var(--space-3)' }}>
                    ₹{amt.toLocaleString()}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <input
                  type="number"
                  placeholder="Custom Amount"
                  className="optical-input"
                  style={{ flex: 1 }}
                />
                <button className="optical-btn optical-btn-primary">Add</button>
              </div>
            </div>
          </ASMCard>
        </div>
      )}
    </ASMPageTemplate>
  );
}