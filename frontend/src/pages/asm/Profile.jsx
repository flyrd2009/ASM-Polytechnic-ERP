import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard, ASMEmptyState, ASMBadge, ASMTabs } from '../../components/ASMPageTemplate';
import SocialMediaCard from '../../components/SocialMediaCard';

/**
 * ASM Profile - Student/Parent profile page
 * Shows personal information, academic details, and contact info
 * Uses liquid glass design system
 */
export default function ASMProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');

  const sampleProfile = {
    personal: {
      admissionNo: 'ASM2024001',
      rollNo: '10A-15',
      fullName: 'Aarav Sharma',
      gender: 'Male',
      dateOfBirth: '2008-05-15',
      bloodGroup: 'O+',
      nationality: 'Indian',
      religion: 'Hindu',
      category: 'General',
      aadharNo: 'XXXX-XXXX-1234',
      motherTongue: 'Hindi',
    },
    academic: {
      class: 'Grade 10',
      section: 'A',
      stream: 'Science',
      medium: 'English',
      house: 'Blue House',
      admissionDate: '2020-04-01',
      previousSchool: 'St. Mary\'s Primary School',
      studentId: 'STU-2024-001',
    },
    contact: {
      address: '123, Sector 15, Noida, Uttar Pradesh - 201301',
      city: 'Noida',
      state: 'Uttar Pradesh',
      pincode: '201301',
      phone: '+91 98765 43210',
      email: 'aarav.sharma@email.com',
      emergencyContact: '+91 98765 43211',
      emergencyName: 'Rajesh Sharma (Father)',
    },
    parents: {
      fatherName: 'Rajesh Sharma',
      fatherPhone: '+91 98765 43211',
      fatherEmail: 'rajesh.sharma@email.com',
      fatherOccupation: 'Software Engineer',
      fatherIncome: '₹15,00,000/year',
      motherName: 'Priya Sharma',
      motherPhone: '+91 98765 43212',
      motherEmail: 'priya.sharma@email.com',
      motherOccupation: 'Teacher',
      motherIncome: '₹8,00,000/year',
    },
  };

  const tabs = [
    { id: 'personal', label: 'Personal', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
    { id: 'academic', label: 'Academic', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 10v6M22 10l-2 2m-2-2l2 2m-6 0v-2m0-6V4"/></svg> },
    { id: 'contact', label: 'Contact', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> },
    { id: 'parents', label: 'Parents', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setProfile(sampleProfile);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  };

  const renderField = (label, value) => {
    if (!value) return null;
    return (
      <div key={label} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
        <div style={{ fontSize: 'var(--scale-sm)', fontWeight: 500, color: 'var(--text-secondary)' }}>{label}</div>
        <div style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-primary)' }}>{value}</div>
      </div>
    );
  };

  if (loading) {
    return (
      <ASMPageTemplate title="Profile" subtitle="Your personal information">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[1,2,3,4,5].map(i => (
            <div key={i} style={{
              background: 'var(--layer-coating-bg)',
              border: '1px solid var(--layer-coating-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-4)',
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                <div style={{ height: '20px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '33%' }} />
                <div style={{ height: '20px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '66%' }} />
                <div style={{ height: '20px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '33%' }} />
                <div style={{ height: '20px', background: 'var(--layer-coating-border)', borderRadius: 'var(--radius-sm)', width: '66%' }} />
              </div>
            </div>
          ))}
        </div>
      </ASMPageTemplate>
    );
  }

  return (
    <ASMPageTemplate
      title="My Profile"
      subtitle="View and manage your personal information"
      actions={
        <button className="optical-btn optical-btn-primary optical-btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Edit Profile
        </button>
      }
    >
      {/* Profile Header */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)', textAlign: 'center', background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: 'var(--space-6)' }}>
        <div style={{ width: '96px', height: '96px', borderRadius: 'var(--radius-xl)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'var(--scale-3xl)', fontWeight: 700, background: 'rgba(220, 38, 38, 0.12)', color: 'var(--laser-primary)' }}>
          {profile?.personal?.fullName?.charAt(0) || 'A'}
        </div>
        <div>
          <h2 style={{ fontSize: 'var(--scale-2xl)', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
            {profile?.personal?.fullName || 'Student Name'}
          </h2>
          <p style={{ fontSize: 'var(--scale-sm)', marginTop: '4px', color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>
            {profile?.academic?.class || 'Grade 10'} - {profile?.academic?.section || 'Section A'} | Roll No: {profile?.personal?.rollNo || '10A-15'}
          </p>
          <p style={{ fontSize: 'var(--scale-sm)', marginTop: '4px', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>
            Admission No: {profile?.personal?.admissionNo || 'ASM2024001'}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', justifyContent: 'center' }}>
          <ASMBadge variant="info" size="sm">{profile?.academic?.stream || 'Science'}</ASMBadge>
          <ASMBadge variant="primary" size="sm">{profile?.academic?.house || 'Blue House'}</ASMBadge>
          <ASMBadge variant="success" size="sm">{profile?.academic?.medium || 'English Medium'}</ASMBadge>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', borderBottom: '1px solid var(--layer-coating-border)', marginBottom: 'var(--space-4)' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: 'var(--space-2) var(--space-3)',
              fontSize: 'var(--scale-sm)',
              fontWeight: activeTab === tab.id ? 600 : 400,
              color: activeTab === tab.id ? 'var(--laser-primary)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '3px solid var(--laser-primary)' : '3px solid transparent',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'var(--font-display)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ marginTop: 'var(--space-4)' }}>
        {activeTab === 'personal' && profile?.personal && (
          <ASMCard variant="coating" title="Personal Information" subtitle="Basic personal details">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              {renderField('Full Name', profile.personal.fullName)}
              {renderField('Gender', profile.personal.gender)}
              {renderField('Date of Birth', formatDate(profile.personal.dateOfBirth))}
              {renderField('Blood Group', profile.personal.bloodGroup)}
              {renderField('Nationality', profile.personal.nationality)}
              {renderField('Religion', profile.personal.religion)}
              {renderField('Category', profile.personal.category)}
              {renderField('Aadhar Number', profile.personal.aadharNo)}
              {renderField('Mother Tongue', profile.personal.motherTongue)}
            </div>
          </ASMCard>
        )}

        {activeTab === 'academic' && profile?.academic && (
          <ASMCard variant="coating" title="Academic Information" subtitle="School and academic details">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
              {renderField('Class', profile.academic.class)}
              {renderField('Section', profile.academic.section)}
              {renderField('Stream', profile.academic.stream)}
              {renderField('Medium', profile.academic.medium)}
              {renderField('House', profile.academic.house)}
              {renderField('Admission Date', formatDate(profile.academic.admissionDate))}
              {renderField('Previous School', profile.academic.previousSchool)}
              {renderField('Student ID', profile.academic.studentId)}
            </div>
          </ASMCard>
        )}

        {activeTab === 'contact' && profile?.contact && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <ASMCard variant="coating" title="Contact Information" subtitle="Address and communication details">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
                {renderField('Address', profile.contact.address)}
                {renderField('City', profile.contact.city)}
                {renderField('State', profile.contact.state)}
                {renderField('Pincode', profile.contact.pincode)}
                {renderField('Phone', profile.contact.phone)}
                {renderField('Email', profile.contact.email)}
                {renderField('Emergency Contact', profile.contact.emergencyContact)}
                {renderField('Emergency Contact Name', profile.contact.emergencyName)}
              </div>
            </ASMCard>
            <SocialMediaCard
              title="Connect With ASM Polytechnic"
              subtitle="Follow us for updates, announcements, and campus news"
              footerText="Created by Rakshansh Dixit"
            />
          </div>
        )}

        {activeTab === 'parents' && profile?.parents && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <ASMCard variant="coating" title="Father's Details" subtitle="Parent/Guardian information">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
                {renderField('Name', profile.parents.fatherName)}
                {renderField('Phone', profile.parents.fatherPhone)}
                {renderField('Email', profile.parents.fatherEmail)}
                {renderField('Occupation', profile.parents.fatherOccupation)}
                {renderField('Annual Income', profile.parents.fatherIncome)}
              </div>
            </ASMCard>
            <ASMCard variant="coating" title="Mother's Details" subtitle="Parent/Guardian information">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
                {renderField('Name', profile.parents.motherName)}
                {renderField('Phone', profile.parents.motherPhone)}
                {renderField('Email', profile.parents.motherEmail)}
                {renderField('Occupation', profile.parents.motherOccupation)}
                {renderField('Annual Income', profile.parents.motherIncome)}
              </div>
            </ASMCard>
          </div>
        )}
      </div>
    </ASMPageTemplate>
  );
}