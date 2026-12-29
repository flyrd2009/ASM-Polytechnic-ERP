import { useEffect, useState } from "react";

/**
 * PageLoader - Smooth loading indicator for code-split pages
 * Uses skeleton screens for better perceived performance
 */
export default function PageLoader({ message = "Loading..." }) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    // Show immediately, no delay to prevent blank screen
    setShow(true);
  }, []);

  // Always show loader for Suspense fallback

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--brand-page-bg)' }}>
      <div className="flex flex-col items-center gap-4 p-8" role="status" aria-live="polite" aria-label={message}>
        {/* Animated spinner */}
        <div className="relative">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="var(--glass-border)"
              strokeWidth="3"
            />
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="var(--brand-primary)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="56.52"
              strokeDashoffset="0"
              style={{
                transform: "rotate(-90deg)",
                transformOrigin: "center",
                animation: "erp-spin 1s linear infinite, erp-dash 1.5s ease-in-out infinite"
              }}
            />
            <style>{`
              @keyframes erp-spin {
                to { transform: rotate(270deg); }
              }
              @keyframes erp-dash {
                0% { strokeDasharray: 1, 200; strokeDashoffset: 0; }
                50% { strokeDasharray: 90, 200; strokeDashoffset: -35; }
                100% { strokeDasharray: 90, 200; strokeDashoffset: -125; }
              }
            `}</style>
          </svg>
        </div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{message}</p>
        <div className="w-48 h-1.5 rounded-full overflow-hidden mt-2" style={{ background: 'var(--glass-border)' }} aria-hidden="true">
          <div
            className="h-full rounded-full"
            style={{
              background: 'var(--brand-primary)',
              animation: "erp-progress 1.5s ease-in-out infinite",
              transformOrigin: "left center",
            }}
          />
          <style>{`
            @keyframes erp-progress {
              0% { transform: scaleX(0); transform-origin: left center; }
              50% { transform: scaleX(1); transform-origin: left center; }
              100% { transform: scaleX(0); transform-origin: right center; }
            }
          `}</style>
        </div>
      </div>
    </div>
  );
}

/**
 * SkeletonLoader - For content placeholders while data loads
 */
export function SkeletonLoader({ variant = "card", count = 3 }) {
  const skeletons = Array.from({ length: count }, (_, i) => i);

  const variants = {
    card: (
      <div className="erp-card p-6 animate-pulse">
        <div className="h-6 rounded w-3/4 mb-4" style={{ background: 'var(--glass-border)' }} />
        <div className="h-4 rounded w-1/2 mb-2" style={{ background: 'var(--glass-border)' }} />
        <div className="h-4 rounded w-5/6 mb-2" style={{ background: 'var(--glass-border)' }} />
        <div className="h-4 rounded w-2/3" style={{ background: 'var(--glass-border)' }} />
      </div>
    ),
    row: (
      <div className="erp-receipt-row animate-pulse">
        <div className="h-5 rounded w-40 mr-4" style={{ background: 'var(--glass-border)' }} />
        <div className="flex-1 h-4 rounded" style={{ background: 'var(--glass-border)' }} />
        <div className="h-6 rounded w-24" style={{ background: 'var(--glass-border)' }} />
      </div>
    ),
    stat: (
      <div className="erp-stat-card animate-pulse">
        <div className="h-5 rounded w-20 mb-2" style={{ background: 'var(--glass-border)' }} />
        <div className="h-10 rounded w-24" style={{ background: 'var(--glass-border)' }} />
      </div>
    ),
    table: (
      <div className="animate-pulse">
        <div className="h-8 rounded mb-2" style={{ background: 'var(--glass-border)' }} />
        <div className="h-8 rounded mb-2" style={{ background: 'var(--glass-border)' }} />
        <div className="h-8 rounded" style={{ background: 'var(--glass-border)' }} />
      </div>
    ),
    list: (
      <div className="space-y-3">
        {skeletons.map((_, i) => (
          <div key={i} className="erp-card-outlined p-4 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full" style={{ background: 'var(--glass-border)' }} />
              <div className="flex-1 space-y-2">
                <div className="h-4 rounded w-1/3" style={{ background: 'var(--glass-border)' }} />
                <div className="h-3 rounded w-1/4" style={{ background: 'var(--glass-border)' }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    ),
  };

  return (
    <div className="space-y-4">
      {skeletons.map((_, i) => (
        <div key={i}>{variants[variant] || variants.card}</div>
      ))}
    </div>
  );
}

/**
 * ImageLoader - Progressive image loading with blur placeholder
 */
export function ImageLoader({ src, alt, className = "", placeholder, ...props }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!loaded && !error && (
        <div
          className="absolute inset-0 animate-pulse"
          style={{
            background: placeholder || "linear-gradient(90deg, var(--page-bg-secondary) 25%, var(--glass-border) 50%, var(--page-bg-secondary) 75%)",
            backgroundSize: "200% 100%",
            animation: "erp-shimmer 1.5s infinite",
          }}
        >
          <style>{`
            @keyframes erp-shimmer {
              0% { background-position: 200% 0; }
              100% { background-position: -200% 0; }
            }
          `}</style>
        </div>
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
        loading="lazy"
        decoding="async"
        style={{
          opacity: loaded ? 1 : 0,
          transition: "opacity 0.3s ease",
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
        {...props}
      />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'var(--glass-bg)', color: 'var(--text-muted)' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="M21 15l-5-5L5 17" />
          </svg>
        </div>
      )}
    </div>
  );
}