import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMEmptyState, ASMBadge, ASMStatCard } from '../../components/ASMPageTemplate';

/**
 * ASM Guardian Details - Guardian information
 * Uses liquid glass design system
 */
export default function ASMGuardianDetails() {
  const { user } = useAuth();
  const [guardians, setGuardians] = useState([]);
  const [loading, setLoading] = useState(true);

  const sampleGuardians = [
    {
      id: 1,
      name: 'Rajesh Sharma',
      relation: 'Father',
      phone: '+91 98765 43211',
      altPhone: '+91 98765 43210',
      email: 'rajesh.sharma@email.com',
      address: '123, Sector 15, Noida, Uttar Pradesh - 201301',
      occupation: 'Software Engineer',
      company: 'Tech Solutions Pvt Ltd',
      designation: 'Senior Developer',
      annualIncome: '₹15,00,000',
      isPrimary: true,
      isEmergency: true,
      authorizedPickup: true,
    },
    {
      id: 2,
      name: 'Priya Sharma',
      relation: 'Mother',
      phone: '+91 98765 43212',
      altPhone: '+91 98765 43213',
      email: 'priya.sharma@email.com',
      address: '123, Sector 15, Noida, Uttar Pradesh - 201301',
      occupation: 'Teacher',
      company: 'St. Mary\'s School',
      designation: 'PGT Mathematics',
      annualIncome: '₹8,00,000',
      isPrimary: false,
      isEmergency: true,
      authorizedPickup: true,
    },
    {
      id: 3,
      name: 'Ramesh Sharma',
      relation: 'Paternal Uncle',
      phone: '+91 98765 43214',
      altPhone: null,
      email: 'ramesh.sharma@email.com',
      address: '456, Civil Lines, Meerut, Uttar Pradesh - 250001',
      occupation: 'Business Owner',
      company: 'Sharma Enterprises',
      designation: 'Proprietor',
      annualIncome: '₹12,00,000',
      isPrimary: false,
      isEmergency: false,
      authorizedPickup: true,
    },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setGuardians(sampleGuardians);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const renderDetail = (label, value) => {
    if (!value) return null;
    return (
      <div key={label} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-4)', marginBottom: 'var(--space-3)' }}>
        <div style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</div>
        <div style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-primary)' }}>{value}</div>
      </div>
    );
  };

  if (loading) {
    return (
      <ASMPageTemplate title="Guardian Details" subtitle="Authorized guardians and emergency contacts">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[1,2,3].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'var(--blur-md)',
            }}>
              <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '25%', marginBottom: 'var(--space-4)', background: 'var(--layer-coating-border)' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-4)' }}>
                <div style={{ height: '20px', borderRadius: 'var(--radius-sm)', width: '33%', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '20px', borderRadius: 'var(--radius-sm)', width: '66%', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '20px', borderRadius: 'var(--radius-sm)', width: '33%', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '20px', borderRadius: 'var(--radius-sm)', width: '66%', background: 'var(--layer-coating-border)' }} />
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Guardian Details"
      subtitle="Authorized guardians and emergency contacts"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Guardian
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        {guardians.map((guardian) => (
          <ASMCard variant="coating" key={guardian.id} title={`${guardian.name} (${guardian.relation})`} subtitle="Guardian details and permissions">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                <div style={{
                  width: '56px', height: '56px',
                  borderRadius: 'var(--radius-xl)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 'var(--scale-xl)', fontWeight: 700,
                  background: 'var(--laser-primary)',
                  color: 'var(--bg-primary)',
                }}>
                  {guardian.name.charAt(0)}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{guardian.name}</span>
                    <ASMBadge variant="info" size="sm">{guardian.relation}</ASMBadge>
                    {guardian.isPrimary && <ASMBadge variant="primary" size="sm">Primary</ASMBadge>}
                    {guardian.isEmergency && <ASMBadge variant="fail" size="sm">Emergency</ASMBadge>}
                    {guardian.authorizedPickup && <ASMBadge variant="pass" size="sm">Authorized Pickup</ASMBadge>}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                <a href={`tel:${guardian.phone.replace(/\s/g, '')}`} className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  Call
                </a>
                <a href={`mailto:${guardian.email}`} className="optical-btn optical-btn-coating optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,16 2,6"/></svg>
                  Email
                </a>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              {renderDetail('Phone', guardian.phone)}
              {renderDetail('Alt. Phone', guardian.altPhone)}
              {renderDetail('Email', guardian.email)}
              {renderDetail('Occupation', guardian.occupation)}
              {renderDetail('Company', guardian.company)}
              {renderDetail('Designation', guardian.designation)}
              {renderDetail('Annual Income', guardian.annualIncome)}
              {renderDetail('Address', guardian.address)}
            </div>
          </ASMCard>
        ))}

        {/* Permissions Summary */}
        <ASMCard variant="coating" title="Guardian Permissions Summary" subtitle="Quick overview of guardian authorizations">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-4)' }}>
            <div style={{
              textAlign: 'center', padding: 'var(--space-4)',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
            }}>
              <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#22c55e' }}>{guardians.filter(g => g.isPrimary).length}</p>
              <p style={{ fontSize: 'var(--scale-xs)', color: '#22c55e' }}>Primary Guardians</p>
            </div>
            <div style={{
              textAlign: 'center', padding: 'var(--space-4)',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
            }}>
              <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#ef4444' }}>{guardians.filter(g => g.isEmergency).length}</p>
              <p style={{ fontSize: 'var(--scale-xs)', color: '#ef4444' }}>Emergency Contacts</p>
            </div>
            <div style={{
              textAlign: 'center', padding: 'var(--space-4)',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
            }}>
              <p style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: '#ef4444' }}>{guardians.filter(g => g.authorizedPickup).length}</p>
              <p style={{ fontSize: 'var(--scale-xs)', color: '#ef4444' }}>Authorized Pickup</p>
            </div>
          </div>
        </ASMCard>
      </div>
    </ASMPageTemplate>
  );
}