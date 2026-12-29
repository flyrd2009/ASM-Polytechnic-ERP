import React from 'react';
import { CONTACT_INFO, SOCIAL_LINKS, SOCIAL_ICONS } from '../config/contacts';

/**
 * Compact Footer with Contact Card and Social Media Links
 * Used on Login page and App Shell
 */
export function ASMFooter({ variant = 'login' }) {
  const { institution, tagline, established, phone, email, address, website } = CONTACT_INFO;

  return (
    <footer className={`asm-footer asm-footer--${variant}`} role="contentinfo">
      <div className="asm-footer__inner">
        {/* Contact Card */}
        <div className="asm-footer__contact-card">
          <div className="asm-footer__logo">
            <div className="asm-footer__logo-icon" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 2L4 8v16l12 6 12-6V8L16 2z" />
                <path d="M16 8v16" />
                <path d="M4 8l12 6" />
                <path d="M28 8l-12 6" />
                <circle cx="16" cy="16" r="4" />
              </svg>
            </div>
            <div className="asm-footer__logo-text">
              <span className="asm-footer__institution">{institution}</span>
              <span className="asm-footer__tagline">{tagline}</span>
            </div>
          </div>

          <div className="asm-footer__details">
            <p className="asm-footer__established">Est. {established}</p>
            <address className="asm-footer__address">
              <a href={`tel:${phone.replace(/\D/g, '')}`} className="asm-footer__link">{phone}</a>
              <br />
              <a href={`mailto:${email}`} className="asm-footer__link">{email}</a>
              <br />
              <span>{address}</span>
            </address>
          </div>
        </div>

        {/* Social Media Links */}
        <nav className="asm-footer__social" aria-label="Social media links">
          <ul className="asm-footer__social-list">
            {SOCIAL_LINKS.map((social) => (
              <li key={social.id}>
                <a
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="asm-footer__social-link"
                  aria-label={social.ariaLabel}
                  style={{ '--social-color': social.color }}
                >
                  {SOCIAL_ICONS[social.icon]}
                  <span className="asm-footer__social-tooltip">{social.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Copyright */}
        <div className="asm-footer__copyright">
          <p>© {new Date().getFullYear()} {institution}. All rights reserved.</p>
          <p className="asm-footer__made-with">Made with care for quality education</p>
        </div>
      </div>
    </footer>
  );
}

export default ASMFooter;