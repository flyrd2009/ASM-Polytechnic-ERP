import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMStatCard, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Transport - School transport details and bus tracking
 * Uses liquid glass design system
 */
export default function ASMTransport() {
  const { user } = useAuth();
  const [busInfo, setBusInfo] = useState(null);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('details');

  const sampleBusInfo = {
    routeNo: 'Route 3',
    busNo: 'DL-01-AB-1234',
    driverName: 'Ramesh Kumar',
    driverPhone: '+91 98765 43210',
    conductorName: 'Suresh Singh',
    conductorPhone: '+91 98765 43211',
    capacity: 45,
    currentStudents: 38,
    status: 'Active',
    startTime: '06:30',
    endTime: '07:45',
    distance: '12.5 km',
  };

  const sampleStops = [
    { id: 1, stopName: 'Sector 15 Metro Station', stopNo: 1, pickupTime: '06:35', dropoffTime: '15:10', students: 8, landmark: 'Near Gate 2' },
    { id: 2, stopName: 'Sector 16 Market', stopNo: 2, pickupTime: '06:42', dropoffTime: '15:17', students: 12, landmark: 'Main Chowk' },
    { id: 3, stopName: 'Sector 18 Residency', stopNo: 3, pickupTime: '06:50', dropoffTime: '15:25', students: 10, landmark: 'Gate 1' },
    { id: 4, stopName: 'Sector 19 Park', stopNo: 4, pickupTime: '06:58', dropoffTime: '15:33', students: 8, landmark: 'Near Temple' },
    { id: 5, stopName: 'School Gate', stopNo: 5, pickupTime: '07:10', dropoffTime: '14:45', students: 0, landmark: 'Main Entrance' },
  ];

  const tabs = [
    { id: 'details', label: 'Bus Details', badge: null },
    { id: 'stops', label: 'Bus Stops', badge: stops.length },
    { id: 'tracking', label: 'Live Tracking', badge: 'Available' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setBusInfo(sampleBusInfo);
      setStops(sampleStops);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const stopColumns = [
    { key: 'stopNo', header: 'Stop No.' },
    { key: 'stopName', header: 'Stop Name' },
    { key: 'landmark', header: 'Landmark' },
    { key: 'pickupTime', header: 'Pickup Time' },
    { key: 'dropoffTime', header: 'Drop-off Time' },
    { key: 'students', header: 'Students' },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Transport" subtitle="School transport details and bus information">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1,2,3].map(i => (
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
      title="Transport"
      subtitle="Your school bus route, stops, and tracking"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Bus Details Tab */}
      {activeTab === 'details' && busInfo && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
          <ASMCard variant="coating" title="Bus Information" subtitle="Your assigned bus route details">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 'var(--space-4)' }}>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Route Number</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{busInfo.routeNo}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Bus Number</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 700, color: 'var(--text-primary)' }}>{busInfo.busNo}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Driver</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.driverName}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Driver Phone</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.driverPhone}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Conductor</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.conductorName}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Conductor Phone</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.conductorPhone}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Capacity</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.currentStudents}/{busInfo.capacity}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Distance</p>
                  <p style={{ fontSize: 'var(--scale-base)', fontWeight: 500, color: 'var(--text-primary)' }}>{busInfo.distance}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--signal-pass-bg)', border: '1px solid var(--signal-pass-border)' }}>
                <span style={{ fontSize: 'var(--scale-2xl)' }}>🚌</span>
                <div>
                  <p style={{ fontWeight: 600, color: 'var(--signal-pass-text)' }}>Bus Status: {busInfo.status}</p>
                  <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--signal-pass-text)' }}>Pickup: {busInfo.startTime} • Drop-off: {busInfo.endTime}</p>
                </div>
              </div>
            </div>
          </ASMCard>

          <ASMCard variant="coating" title="Important Contacts" subtitle="Emergency and transport contacts">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-vacuum-bg)', border: '1px solid var(--layer-vacuum-border)' }}>
                <div>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Driver - {busInfo.driverName}</p>
                  <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>{busInfo.driverPhone}</p>
                </div>
                <a href={`tel:${busInfo.driverPhone.replace(/\s/g, '')}`} className="optical-btn optical-btn-primary optical-btn-sm">Call</a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-vacuum-bg)', border: '1px solid var(--layer-vacuum-border)' }}>
                <div>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Conductor - {busInfo.conductorName}</p>
                  <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>{busInfo.conductorPhone}</p>
                </div>
                <a href={`tel:${busInfo.conductorPhone.replace(/\s/g, '')}`} className="optical-btn optical-btn-primary optical-btn-sm">Call</a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', background: 'var(--signal-fail-bg)', border: '1px solid var(--signal-fail-border)' }}>
                <div>
                  <p style={{ fontWeight: 500, color: 'var(--signal-fail-text)' }}>Transport Emergency</p>
                  <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--signal-fail-text)' }}>1800-123-4567</p>
                </div>
                <a href="tel:18001234567" className="optical-btn optical-btn-fail optical-btn-sm">Call</a>
              </div>
            </div>
          </ASMCard>
        </div>
      )}

      {/* Bus Stops Tab */}
      {activeTab === 'stops' && (
        <ASMCard variant="coating" title="Bus Stops" subtitle="All stops on your route with timings">
          <ASMTable columns={stopColumns} data={stops} keyField="id" />
        </ASMCard>
      )}

      {/* Live Tracking Tab */}
      {activeTab === 'tracking' && (
        <ASMCard variant="coating" title="Live Bus Tracking" subtitle="Real-time bus location">
          <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
            <div style={{ width: '128px', height: '128px', margin: '0 auto var(--space-4)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--laser-primary-bg)', color: 'var(--laser-primary)' }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            </div>
            <h3 style={{ fontSize: 'var(--scale-lg)', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--text-primary)' }}>Live Tracking Available</h3>
            <p style={{ fontSize: 'var(--scale-sm)', marginBottom: 'var(--space-6)', color: 'var(--text-secondary)' }}>Real-time GPS tracking of your school bus</p>
            <button className="optical-btn optical-btn-primary">Open Live Map</button>
            <p style={{ fontSize: 'var(--scale-xs)', marginTop: 'var(--space-4)', color: 'var(--text-muted)' }}>Last updated: 2 minutes ago</p>
          </div>
        </ASMCard>
      )}
    </ASMPageTemplate>
  );
}