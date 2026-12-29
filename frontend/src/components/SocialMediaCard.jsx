/* ============================================================
   SocialMediaCard - Premium Liquid Glass Social Media Contact Card
   Adapted from Uiverse.io by jolprince_5263
   https://uiverse.io/jolprince_5263/loud-shrimp-40
   MIT License, Copyright (c) MijailVillegas (Mijail Friedrich Alexander Villegas Murillo), jolprince_5263 (Joël Prince Yehezekocolo)
   ============================================================ */

import { useState } from 'react';

/**
 * SocialMediaCard - Premium liquid glass social media card with animated hover effects
 * Uses liquid glass design system: coating/glass/fluid layers, laser wavelength colors
 * Features: 3D layer stacking on hover, smooth transitions, reduced motion support
 */
export default function SocialMediaCard({
  title = 'Connect With Us',
  subtitle = 'Follow us on social media for updates',
  links = [
    { id: 'facebook', label: 'Facebook', href: '#', icon: facebookIcon },
    { id: 'twitter', label: 'Twitter', href: '#', icon: twitterIcon },
    { id: 'instagram', label: 'Instagram', href: '#', icon: instagramIcon },
  ],
  footerText = 'Created by Rakshansh Dixit',
  className = '',
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  return (
    <div className={`social-card optical-card--fluid ${className}`} role="region" aria-label="Social media links">
      {/* Premium noise texture overlay */}
      <div className="social-card__noise" aria-hidden="true" />

      <div className="social-card__content">
        <div className="social-card__header">
          <h2 className="social-card__title" style={{ fontFamily: 'var(--font-display)' }}>
            {title}
          </h2>
          <p className="social-card__subtitle">{subtitle}</p>
        </div>

        <ul className="social-card__list" role="list">
          {links.map((link, index) => (
            <li
              key={link.id}
              className="social-card__item iso-pro"
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {/* Stacked liquid glass layers - animated on hover */}
              <span
                className="social-card__layer"
                style={{
                  opacity: hoveredIndex === index ? 0.2 : 0,
                  transform: hoveredIndex === index ? 'translate(0, 0)' : 'translate(-10px, 10px)',
                  transitionDelay: '0ms'
                }}
                aria-hidden="true"
              />
              <span
                className="social-card__layer"
                style={{
                  opacity: hoveredIndex === index ? 0.4 : 0,
                  transform: hoveredIndex === index ? 'translate(-5px, 5px)' : 'translate(-15px, 15px)',
                  transitionDelay: '50ms'
                }}
                aria-hidden="true"
              />
              <span
                className="social-card__layer"
                style={{
                  opacity: hoveredIndex === index ? 0.6 : 0,
                  transform: hoveredIndex === index ? 'translate(-10px, 10px)' : 'translate(-20px, 20px)',
                  transitionDelay: '100ms'
                }}
                aria-hidden="true"
              />

              <a
                href={link.href}
                className="social-card__link"
                aria-label={`Visit our ${link.label} page`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div
                  className="social-card__icon hit"
                  style={{
                    transform: hoveredIndex === index ? 'translate(-15px, 15px)' : 'translate(0, 0)',
                    borderRadius: hoveredIndex === index ? 'var(--radius-lg)' : 'var(--radius-full)',
                  }}
                >
                  {link.icon}
                </div>
              </a>

              <span
                className="social-card__label"
                style={{
                  opacity: hoveredIndex === index ? 1 : 0,
                  transform: hoveredIndex === index ? 'translate(-25px, 2px) skew(-5deg)' : 'translate(-10px, 0)',
                }}
              >
                {link.label}
              </span>
            </li>
          ))}
        </ul>

        {/* Footer with creator credit */}
        <footer className="social-card__footer">
          <div className="social-card__footer-divider" aria-hidden="true" />
          <p className="social-card__footer-text">
            {footerText}
          </p>
        </footer>
      </div>

      {/*
         From Uiverse.io by jolprince_5263 - https://uiverse.io/jolprince_5263/loud-shrimp-40
         MIT License, Copyright (c) MijailVillegas (Mijail Friedrich Alexander Villegas Murillo), jolprince_5263 (Joël Prince Yehezekocolo)
      */}
    </div>
  );
}

/* ============================================================
   Inline SVG Icons (Lucide-style, adapted for liquid glass)
   ============================================================ */

const facebookIcon = (
  <svg className="social-card__svg" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true">
    <path d="M279.14 288l14.22-92.66h-88.91v-60.13c0-25.35 12.42-50.06 52.24-50.06h40.42V6.26S260.43 0 225.36 0c-73.22 0-121.08 44.38-121.08 124.72v70.62H22.89V288h81.39v224h100.17V288z" />
  </svg>
);

const twitterIcon = (
  <svg className="social-card__svg" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
    <path d="M459.37 151.716c.325 4.548.325 9.097.325 13.645 0 138.72-105.583 298.558-298.558 298.558-59.452 0-114.68-17.219-161.137-47.106 8.447.974 16.568 1.299 25.34 1.299 49.055 0 94.213-16.568 130.274-44.832-46.132-.975-84.792-31.188-98.112-72.772 6.498.974 12.995 1.624 19.818 1.624 9.421 0 18.843-1.3 27.614-3.573-48.081-9.747-84.143-51.98-84.143-102.985v-1.299c13.969 7.797 30.214 12.67 47.431 13.319-28.264-18.843-46.781-51.005-46.781-87.391 0-19.492 5.197-37.36 14.294-52.954 51.655 63.675 129.3 105.258 216.365 109.807-1.624-7.797-2.599-15.918-2.599-24.04 0-57.828 46.782-104.934 104.934-104.934 30.213 0 57.502 12.67 76.67 33.137 23.715-4.548 46.456-13.32 66.599-25.34-7.798 24.366-24.366 44.833-46.132 57.827 21.117-2.273 41.584-8.122 60.426-16.243-14.292 20.791-32.161 39.308-52.628 54.253z" />
  </svg>
);

const instagramIcon = (
  <svg className="social-card__svg" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true">
    <path d="M224.1 141c-63.6 0-114.9 51.3-114.9 114.9s51.3 114.9 114.9 114.9S339 319.5 339 255.9 287.7 141 224.1 141zm0 189.6c-41.1 0-74.7-33.5-74.7-74.7s33.5-74.7 74.7-74.7 74.7 33.5 74.7 74.7-33.6 74.7-74.7 74.7zm146.4-194.3c0 14.9-12 26.8-26.8 26.8-14.9 0-26.8-12-26.8-26.8s12-26.8 26.8-26.8 26.8 12 26.8 26.8zm76.1 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM398.8 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z" />
  </svg>
);