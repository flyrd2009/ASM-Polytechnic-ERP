/**
 * ASM Polytechnic ERP — Contact & Social Media Configuration
 * Single source of truth for all contact info and social links
 * Update here to propagate everywhere
 */

export const CONTACT_INFO = {
  institution: 'ASM Polytechnic, Mathura',
  tagline: 'Empowering Quality Education',
  established: '1695',
  phone: '+91-565-247XXXX',
  email: 'support@asmpolytechnic.edu.in',
  address: 'Delhi-Mathura Road, NH-19, Mathura, Uttar Pradesh 281006',
  website: 'https://asmpolytechnic.edu.in',
  mapsUrl: 'https://maps.app.goo.gl/ASMPolytechnicMathura',
};

export const SOCIAL_LINKS = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    url: 'https://wa.me/91565247XXXX',
    icon: 'whatsapp',
    color: '#25D366',
    ariaLabel: 'Contact us on WhatsApp',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    url: 'https://instagram.com/asmpolytechnicmathura',
    icon: 'instagram',
    color: '#E4405F',
    ariaLabel: 'Follow us on Instagram',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    url: 'https://facebook.com/asmpolytechnicmathura',
    icon: 'facebook',
    color: '#1877F2',
    ariaLabel: 'Follow us on Facebook',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    url: 'https://linkedin.com/school/asm-polytechnic-mathura',
    icon: 'linkedin',
    color: '#0A66C2',
    ariaLabel: 'Follow us on LinkedIn',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    url: 'https://youtube.com/@asmpolytechnicmathura',
    icon: 'youtube',
    color: '#FF0000',
    ariaLabel: 'Subscribe on YouTube',
  },
  {
    id: 'website',
    name: 'Official Website',
    url: 'https://asmpolytechnic.edu.in',
    icon: 'globe',
    color: '#2563EB',
    ariaLabel: 'Visit official website',
  },
];

// Import JSX icons from separate file
import { SOCIAL_ICONS } from './contacts-icons.jsx';

export { SOCIAL_ICONS };

// Footer links
export const FOOTER_LINKS = {
  quickLinks: [
    { label: 'Admissions', url: '/admissions' },
    { label: 'Courses', url: '/courses' },
    { label: 'Faculty', url: '/faculty' },
    { label: 'Campus Life', url: '/campus-life' },
  ],
  policies: [
    { label: 'Privacy Policy', url: '/privacy' },
    { label: 'Terms of Service', url: '/terms' },
    { label: 'Refund Policy', url: '/refund' },
    { label: 'Accessibility', url: '/accessibility' },
  ],
  support: [
    { label: 'Help Center', url: '/help' },
    { label: 'Contact Us', url: '/contact' },
    { label: 'FAQs', url: '/faqs' },
    { label: 'Feedback', url: '/feedback' },
  ],
};

export default { CONTACT_INFO, SOCIAL_LINKS, SOCIAL_ICONS, FOOTER_LINKS };