import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMTable, ASMBadge, ASMEmptyState, ASMTabs } from '../../components/ASMPageTemplate';

/**
 * ASM Infirmary - School infirmary visits and health records
 * Uses liquid glass design system
 */
export default function ASMInfirmary() {
  const { user } = useAuth();
  const [visits, setVisits] = useState([]);
  const [healthInfo, setHealthInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('visits');

  const sampleVisits = [
    { id: 1, date: '2024-01-10', time: '10:30', reason: 'Headache and fever', diagnosis: 'Viral fever', treatment: 'Paracetamol 500mg, rest', prescribedBy: 'Dr. Mehta', status: 'Recovered', followUp: '2024-01-12' },
    { id: 2, date: '2024-01-05', time: '14:15', reason: 'Stomach ache', diagnosis: 'Gastritis', treatment: 'Antacid, light diet', prescribedBy: 'Dr. Mehta', status: 'Recovered', followUp: null },
    { id: 3, date: '2023-12-20', time: '11:00', reason: 'Minor injury - knee', diagnosis: 'Abrasion', treatment: 'Antiseptic dressing', prescribedBy: 'Nurse Singh', status: 'Recovered', followUp: null },
    { id: 4, date: '2023-11-28', time: '09:45', reason: 'Allergic reaction', diagnosis: 'Dust allergy', treatment: 'Antihistamine', prescribedBy: 'Dr. Mehta', status: 'Recovered', followUp: '2023-12-05' },
    { id: 5, date: '2023-11-15', time: '12:30', reason: 'Dizziness', diagnosis: 'Low blood sugar', treatment: 'Glucose, snacks', prescribedBy: 'Nurse Singh', status: 'Recovered', followUp: null },
  ];

  const sampleHealthInfo = {
    bloodGroup: 'O+',
    allergies: ['Dust', 'Pollen'],
    chronicConditions: ['None'],
    medications: ['None'],
    emergencyContact: '+91 98765 43211',
    lastCheckup: '2023-10-15',
    height: '165 cm',
    weight: '55 kg',
    bmi: '20.2',
    vision: '6/6',
    dental: 'Good',
  };

  const tabs = [
    { id: 'visits', label: 'Visit History', badge: visits.length },
    { id: 'health', label: 'Health Profile', badge: null },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisits(sampleVisits);
      setHealthInfo(sampleHealthInfo);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const visitColumns = [
    { key: 'date', header: 'Date', render: (val, row) => (
      <div>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(val)}</div>
        <div style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)' }}>{row.time}</div>
      </div>
    )},
    { key: 'reason', header: 'Reason' },
    { key: 'diagnosis', header: 'Diagnosis' },
    { key: 'treatment', header: 'Treatment' },
    { key: 'prescribedBy', header: 'Prescribed By' },
    { key: 'status', header: 'Status', render: (val) => <ASMBadge variant={val === 'Recovered' ? 'pass' : val === 'Under Treatment' ? 'warn' : 'info'} size="sm">{val}</ASMBadge> },
    { key: 'followUp', header: 'Follow-up', render: (val) => formatDate(val) },
  ];

  if (loading) {
    return (
      <ASMPageTemplate title="Infirmary" subtitle="School infirmary visits and health records">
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
      title="Infirmary"
      subtitle="Track your infirmary visits and health information"
    >
      {/* Tabs */}
      <ASMTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Visits Tab */}
      {activeTab === 'visits' && (
        <ASMCard variant="coating" title="Infirmary Visits" subtitle="Your medical visit history">
          {visits.length > 0 ? (
            <ASMTable columns={visitColumns} data={visits} keyField="id" />
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>}
              title="No infirmary visits"
              description="No medical visits recorded."
            />
          )}
        </ASMCard>
      )}

      {/* Health Profile Tab */}
      {activeTab === 'health' && healthInfo && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-6)' }}>
          <ASMCard variant="coating" title="Medical Information" subtitle="Your health profile details">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-4)' }}>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Blood Group</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.bloodGroup}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Height</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.height}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Weight</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.weight}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>BMI</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.bmi}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Vision</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.vision}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Dental</p>
                  <p style={{ fontSize: 'var(--scale-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>{healthInfo.dental}</p>
                </div>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Allergies</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
                  {healthInfo.allergies.map((a, i) => (
                    <ASMBadge key={i} variant="warn" size="sm">{a}</ASMBadge>
                  ))}
                </div>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Chronic Conditions</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
                  {healthInfo.chronicConditions.map((c, i) => (
                    <ASMBadge key={i} variant="fail" size="sm">{c}</ASMBadge>
                  ))}
                </div>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Current Medications</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
                  {healthInfo.medications.map((m, i) => (
                    <ASMBadge key={i} variant="info" size="sm">{m}</ASMBadge>
                  ))}
                </div>
              </div>
            </div>
          </ASMCard>

          <ASMCard variant="coating" title="Emergency & Checkups" subtitle="Emergency contact and medical checkup history">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-4)' }}>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Emergency Contact</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{healthInfo.emergencyContact}</p>
                </div>
                <div>
                  <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Last Checkup</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatDate(healthInfo.lastCheckup)}</p>
                </div>
              </div>
              <div style={{
                padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)',
                background: 'rgba(14, 165, 233, 0.1)',
                border: '1px solid rgba(14, 165, 233, 0.3)',
              }}>
                <p style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: '#0ea5e9' }}>Health Tips</p>
                <ul style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-2)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', color: '#0ea5e9' }}>
                  <li>• Stay hydrated - drink 8 glasses of water daily</li>
                  <li>• Wash hands before meals</li>
                  <li>• Report any discomfort to the infirmary immediately</li>
                  <li>• Maintain good posture during classes</li>
                </ul>
              </div>
            </div>
          </ASMCard>
        </div>
      )}
    </ASMPageTemplate>
  );
}