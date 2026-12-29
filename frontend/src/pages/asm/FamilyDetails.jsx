import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMEmptyState, ASMStatCard } from '../../components/ASMPageTemplate';

/**
 * ASM Family Details - Student family information
 * Uses liquid glass design system
 */
export default function ASMFamilyDetails() {
  const { user } = useAuth();
  const [family, setFamily] = useState(null);
  const [loading, setLoading] = useState(true);

  const sampleFamily = {
    father: {
      name: 'Rajesh Sharma',
      phone: '+91 98765 43211',
      email: 'rajesh.sharma@email.com',
      occupation: 'Software Engineer',
      company: 'Tech Solutions Pvt Ltd',
      designation: 'Senior Developer',
      annualIncome: '₹15,00,000',
      qualification: 'B.Tech Computer Science',
      officeAddress: 'Cyber City, Gurugram, Haryana',
    },
    mother: {
      name: 'Priya Sharma',
      phone: '+91 98765 43212',
      email: 'priya.sharma@email.com',
      occupation: 'Teacher',
      company: 'St. Mary\'s School',
      designation: 'PGT Mathematics',
      annualIncome: '₹8,00,000',
      qualification: 'M.Sc Mathematics, B.Ed',
      officeAddress: 'Sector 15, Noida, Uttar Pradesh',
    },
    siblings: [
      { name: 'Ananya Sharma', age: 12, class: 'Grade 7', school: 'ASM Polytechnic', admissionNo: 'ASM2022045' },
    ],
    familyIncome: '₹23,00,000',
    residentialAddress: '123, Sector 15, Noida, Uttar Pradesh - 201301',
    permanentAddress: '456, Civil Lines, Meerut, Uttar Pradesh - 250001',
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setFamily(sampleFamily);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const renderDetail = (label, value) => {
    if (!value) return null;
    return (
      <div key={label} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-3)' }}>
        <div style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</div>
        <div style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-primary)' }}>{value}</div>
      </div>
    );
  };

  if (loading) {
    return (
      <ASMPageTemplate title="Family Details" subtitle="Your family information">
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '64px', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '100%', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '64px', background: 'var(--layer-coating-border)' }} />
                <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '100%', background: 'var(--layer-coating-border)' }} />
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="Family Details"
      subtitle="Your family information and background"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Edit Details
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        {/* Father's Details */}
        <ASMCard variant="coating" title="Father's Details" subtitle="Father's personal and professional information">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
            {renderDetail('Full Name', family.father.name)}
            {renderDetail('Phone', family.father.phone)}
            {renderDetail('Email', family.father.email)}
            {renderDetail('Occupation', family.father.occupation)}
            {renderDetail('Company', family.father.company)}
            {renderDetail('Designation', family.father.designation)}
            {renderDetail('Annual Income', family.father.annualIncome)}
            {renderDetail('Qualification', family.father.qualification)}
            {renderDetail('Office Address', family.father.officeAddress)}
          </div>
        </ASMCard>

        {/* Mother's Details */}
        <ASMCard variant="coating" title="Mother's Details" subtitle="Mother's personal and professional information">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
            {renderDetail('Full Name', family.mother.name)}
            {renderDetail('Phone', family.mother.phone)}
            {renderDetail('Email', family.mother.email)}
            {renderDetail('Occupation', family.mother.occupation)}
            {renderDetail('Company', family.mother.company)}
            {renderDetail('Designation', family.mother.designation)}
            {renderDetail('Annual Income', family.mother.annualIncome)}
            {renderDetail('Qualification', family.mother.qualification)}
            {renderDetail('Office Address', family.mother.officeAddress)}
          </div>
        </ASMCard>

        {/* Siblings */}
        <ASMCard variant="coating" title="Siblings" subtitle="Brothers and sisters studying in school">
          {family.siblings.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {family.siblings.map((sibling, index) => (
                <div key={index} style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--layer-vacuum-bg)',
                  border: '1px solid var(--layer-vacuum-border)',
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-4)' }}>
                    {renderDetail('Name', sibling.name)}
                    {renderDetail('Age', `${sibling.age} years`)}
                    {renderDetail('Class', sibling.class)}
                    {renderDetail('School', sibling.school)}
                    {renderDetail('Admission No.', sibling.admissionNo)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ASMEmptyState
              icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/></svg>}
              title="No siblings"
              description="No sibling information recorded."
            />
          )}
        </ASMCard>

        {/* Addresses */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
          <ASMCard variant="coating" title="Residential Address" subtitle="Current residential address">
            <p style={{ color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{family.residentialAddress}</p>
          </ASMCard>
          <ASMCard variant="coating" title="Permanent Address" subtitle="Permanent residential address">
            <p style={{ color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{family.permanentAddress}</p>
          </ASMCard>
        </div>

        {/* Family Income Summary */}
        <ASMCard variant="coating" title="Family Income Summary" subtitle="Consolidated family financial information">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-4)' }}>
            <div style={{ textAlign: 'center', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-vacuum-bg)', border: '1px solid var(--layer-vacuum-border)' }}>
              <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Father's Income</p>
              <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>{family.father.annualIncome}</p>
            </div>
            <div style={{ textAlign: 'center', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-vacuum-bg)', border: '1px solid var(--layer-vacuum-border)' }}>
              <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Mother's Income</p>
              <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>{family.mother.annualIncome}</p>
            </div>
            <div style={{ textAlign: 'center', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--signal-pass-bg)', color: 'var(--signal-pass-text)', border: '1px solid var(--signal-pass-border)' }}>
              <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600 }}>Total Family Income</p>
              <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, marginTop: 'var(--space-1)' }}>{family.familyIncome}</p>
            </div>
          </div>
        </ASMCard>
      </div>
    </ASMPageTemplate>
  );
}