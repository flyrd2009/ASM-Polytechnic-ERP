import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMEmptyState, ASMBadge, ASMStatCard } from '../../components/ASMPageTemplate';

/**
 * ASM School Details - School information and contact details
 * Uses liquid glass design system
 */
export default function ASMSchoolDetails() {
  const { user } = useAuth();
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);

  const sampleSchool = {
    name: 'ASM Polytechnic',
    tagline: 'Excellence in Education Since 1995',
    affiliation: 'CBSE Affiliation No: 2130001',
    principal: 'Dr. (Mrs.) Sunita Sharma',
    established: 1995,
    type: 'Co-educational',
    medium: 'English',
    classes: 'Nursery to Grade 12',
    streams: ['Science', 'Commerce', 'Humanities'],
    address: 'Sector 15, Noida, Uttar Pradesh - 201301',
    phone: '+91 120 4567890',
    email: 'info@asmpolytechnic.edu.in',
    website: 'www.asmpolytechnic.edu.in',
    principalPhone: '+91 120 4567891',
    principalEmail: 'principal@asmpolytechnic.edu.in',
    adminPhone: '+91 120 4567892',
    adminEmail: 'admin@asmpolytechnic.edu.in',
    transportPhone: '+91 120 4567893',
    transportEmail: 'transport@asmpolytechnic.edu.in',
    accountsPhone: '+91 120 4567894',
    accountsEmail: 'accounts@asmpolytechnic.edu.in',
    timings: {
      summer: '7:30 AM - 1:30 PM',
      winter: '8:00 AM - 2:00 PM',
    },
    facilities: [
      'Smart Classrooms', 'Science Laboratories', 'Computer Labs', 'Library', 'Auditorium',
      'Sports Ground', 'Basketball Court', 'Swimming Pool', 'Cafeteria', 'Infirmary',
      'Transport Facility', 'CCTV Surveillance', 'RO Water', 'Wi-Fi Campus'
    ],
    achievements: [
      'CBSE Grade A+ Accreditation',
      'National Award for Excellence in Education 2022',
      'Best School in District - 2021, 2022, 2023',
      'Green School Certification',
      'Digital Learning Excellence Award 2023'
    ],
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setSchool(sampleSchool);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <ASMPageTemplate title="School Details" subtitle="Complete school information">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[1,2,3,4].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'var(--blur-md)',
            }}>
              <div style={{ height: '24px', borderRadius: 'var(--radius-sm)', width: '33%', marginBottom: 'var(--space-4)', background: 'var(--layer-coating-border)' }} />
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
      title="School Details"
      subtitle="Complete information about ASM Polytechnic"
    >
      {/* School Header */}
      <div style={{
        display: 'flex', flexDirection: 'column',
        gap: 'var(--space-6)', marginBottom: 'var(--space-6)',
        padding: 'var(--space-6)',
        background: 'var(--layer-coating-bg)',
        border: '1px solid var(--layer-coating-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-md)',
        backdropFilter: 'var(--blur-md)',
      }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          gap: 'var(--space-4)', textAlign: 'center'
        }}>
          <div style={{
            width: '96px', height: '96px',
            borderRadius: 'var(--radius-xl)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 'var(--scale-3xl)', fontWeight: 700,
            background: 'var(--laser-primary)',
            color: 'var(--bg-primary)',
          }}>
            A
          </div>
          <div>
            <h2 style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, color: 'var(--text-primary)' }}>{school.name}</h2>
            <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>{school.tagline}</p>
            <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-muted)' }}>{school.affiliation}</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--space-2)' }}>
            <ASMBadge variant="primary" size="sm">{school.type}</ASMBadge>
            <ASMBadge variant="info" size="sm">{school.medium} Medium</ASMBadge>
            <ASMBadge variant="pass" size="sm">{school.classes}</ASMBadge>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
          {/* Contact Information */}
          <ASMCard variant="coating" title="Contact Information" subtitle="School contact details">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <div style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>School Phone</p>
                <p style={{ fontWeight: 600, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>
                  <a href={`tel:${school.phone.replace(/\s/g, '')}`} style={{ color: 'var(--laser-primary)' }}>{school.phone}</a>
                </p>
              </div>
              <div style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>School Email</p>
                <p style={{ fontWeight: 600, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>
                  <a href={`mailto:${school.email}`} style={{ color: 'var(--laser-primary)' }}>{school.email}</a>
                </p>
              </div>
              <div style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Website</p>
                <p style={{ fontWeight: 600, marginTop: 'var(--space-1)', color: 'var(--text-primary)' }}>
                  <a href={`https://${school.website}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--laser-primary)' }}>{school.website}</a>
                </p>
              </div>
              <div style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--layer-vacuum-bg)',
                border: '1px solid var(--layer-vacuum-border)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Address</p>
                <p style={{ fontWeight: 600, marginTop: 'var(--space-1)', whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>{school.address}</p>
              </div>
            </div>
          </ASMCard>

          {/* Key Personnel */}
          <ASMCard variant="coating" title="Key Personnel" subtitle="Important contacts">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {[
                { role: 'Principal', name: school.principal, phone: school.principalPhone, email: school.principalEmail },
                { role: 'Administration', name: 'Admin Office', phone: school.adminPhone, email: school.adminEmail },
                { role: 'Transport', name: 'Transport Dept', phone: school.transportPhone, email: school.transportEmail },
                { role: 'Accounts', name: 'Accounts Dept', phone: school.accountsPhone, email: school.accountsEmail },
              ].map((person) => (
                <div key={person.role} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: 'var(--space-3)',
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--layer-vacuum-bg)',
                  border: '1px solid var(--layer-vacuum-border)',
                }}>
                  <div>
                    <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{person.role}</p>
                    <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)' }}>{person.name}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <a href={`tel:${person.phone.replace(/\s/g, '')}`} className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Call</a>
                    <a href={`mailto:${person.email}`} className="optical-btn optical-btn-coating optical-btn-sm" style={{ padding: '4px 8px', fontSize: 'var(--scale-2xs)' }}>Email</a>
                  </div>
                </div>
              ))}
            </div>
          </ASMCard>

          {/* School Timings */}
          <ASMCard variant="coating" title="School Timings" subtitle="Daily schedule">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              <div style={{
                padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)',
                textAlign: 'center',
                background: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: '#22c55e' }}>Summer Timings</p>
                <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: '#22c55e' }}>{school.timings.summer}</p>
              </div>
              <div style={{
                padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)',
                textAlign: 'center',
                background: 'rgba(14, 165, 233, 0.1)',
                border: '1px solid rgba(14, 165, 233, 0.3)',
              }}>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: '#0ea5e9' }}>Winter Timings</p>
                <p style={{ fontSize: 'var(--scale-xl)', fontWeight: 700, marginTop: 'var(--space-1)', color: '#0ea5e9' }}>{school.timings.winter}</p>
              </div>
            </div>
          </ASMCard>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 'var(--space-6)' }}>
          {/* General Information */}
          <ASMCard variant="coating" title="General Information" subtitle="Basic school details">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Established</p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{school.established}</p>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>School Type</p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{school.type}</p>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Medium</p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{school.medium}</p>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Classes</p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{school.classes}</p>
              </div>
              <div>
                <p style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Streams Offered</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
                  {school.streams.map((stream) => (
                    <ASMBadge key={stream} variant="primary" size="sm">{stream}</ASMBadge>
                  ))}
                </div>
              </div>
            </div>
          </ASMCard>

          {/* Facilities */}
          <ASMCard variant="coating" title="Facilities" subtitle="Campus facilities">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
              {school.facilities.map((facility) => (
                <ASMBadge key={facility} variant="neutral" size="sm">{facility}</ASMBadge>
              ))}
            </div>
          </ASMCard>

          {/* Achievements */}
          <ASMCard variant="coating" title="Achievements" subtitle="Recent recognitions">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {school.achievements.map((achievement, index) => (
                <div key={index} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)',
                  padding: 'var(--space-3)',
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--layer-vacuum-bg)',
                  border: '1px solid var(--layer-vacuum-border)',
                }}>
                  <span style={{ fontSize: 'var(--scale-lg)' }}>🏆</span>
                  <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-primary)', flex: 1 }}>{achievement}</p>
                </div>
              ))}
            </div>
          </ASMCard>
        </div>
      </div>
    </ASMPageTemplate>
  );
}