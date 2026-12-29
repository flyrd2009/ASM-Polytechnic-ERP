import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/**
 * ASMPageTemplate - Base template for all ASM portal pages
 * Provides consistent page header, breadcrumb, and content area
 * Uses the premium glassmorphism design system
 */
export default function ASMPageTemplate({
  title,
  subtitle,
  children,
  actions,
  breadcrumb,
}) {
  const location = useLocation();
  const { user } = useAuth();
  const { mode, effectiveMode } = useTheme();

  // Generate breadcrumb from route if not provided
  const getBreadcrumb = () => {
    if (breadcrumb) return breadcrumb;

    const path = location.pathname;
    const segments = path.split('/').filter(Boolean);

    if (segments.length <= 1) return [{ label: 'Dashboard', href: '/asm/dashboard' }];

    // Build breadcrumb
    const crumbs = [{ label: 'Dashboard', href: '/asm/dashboard' }];
    let currentPath = '';

    for (let i = 1; i < segments.length; i++) {
      currentPath += '/' + segments[i];
      const label = segments[i].split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      crumbs.push({
        label,
        href: i === segments.length - 1 ? null : currentPath
      });
    }

    return crumbs;
  };

  const breadcrumbItems = getBreadcrumb();

  return (
    <div className="asm-page">
      {/* Page Header */}
      <div className="asm-page-header" style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--glass-surface-border)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--card-padding)',
        marginBottom: 'var(--section-gap)',
        backdropFilter: 'var(--glass-surface-backdrop)',
        WebkitBackdropFilter: 'var(--glass-surface-backdrop)',
      }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <nav className="asm-breadcrumb flex items-center gap-2 text-xs mb-2" aria-label="Breadcrumb">
              {breadcrumbItems.map((item, index) => (
                <span key={item.label} className="flex items-center gap-2">
                  {index > 0 && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  )}
                  {item.href ? (
                    <a href={item.href} className="text-muted hover:text-primary transition-colors" style={{ color: 'var(--text-muted)' }}>
                      {item.label}
                    </a>
                  ) : (
                    <span className="text-primary font-medium" style={{ color: 'var(--text-primary)' }} aria-current="page">
                      {item.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
            <h1 className="asm-page-title text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
            {subtitle && <p className="asm-page-subtitle text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{subtitle}</p>}
          </div>

          {actions && (
            <div className="asm-page-actions flex items-center gap-2 flex-wrap">
              {actions}
            </div>
          )}
        </div>
      </div>

      {/* Page Content */}
      <div className="asm-page-content">
        {children}
      </div>
    </div>
  );
}

/**
 * ASMCard - Standard card component for ASM pages
 * Uses premium glassmorphism styling
 */
export function ASMCard({ title, subtitle, children, actions, className = '', style = {} }) {
  return (
    <div className={`asm-card ${className}`} style={{
      background: 'var(--glass-surface-bg)',
      border: '1px solid var(--glass-surface-border)',
      borderRadius: 'var(--card-radius)',
      boxShadow: 'var(--glass-surface-shadow)',
      backdropFilter: 'var(--glass-surface-backdrop)',
      WebkitBackdropFilter: 'var(--glass-surface-backdrop)',
      ...style
    }}>
      {(title || actions) && (
        <div className="asm-card-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b" style={{
          borderColor: 'var(--glass-surface-border)',
          paddingBottom: 'var(--element-gap)',
        }}>
          <div>
            {title && <h2 className="asm-card-title text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h2>}
            {subtitle && <p className="asm-card-subtitle text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{subtitle}</p>}
          </div>
          {actions && <div className="asm-card-actions flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="asm-card-body p-4">
        {children}
      </div>
    </div>
  );
}

/**
 * ASMTable - Standard table component for ASM pages
 * Uses premium glassmorphism styling
 */
export function ASMTable({ columns, data, keyField = 'id', emptyMessage = 'No data available', onRowClick, className = '' }) {
  return (
    <div className={`asm-table-container overflow-x-auto ${className}`}>
      <table className="asm-table w-full border-collapse" style={{ fontSize: 'var(--scale-table)' }}>
        <thead>
          <tr style={{
            background: 'var(--glass-veil-bg)',
            borderBottom: '2px solid var(--glass-surface-border)',
          }}>
            {columns.map((col) => (
              <th
                key={col.key}
                className="asm-table-th px-3 py-2 text-left font-medium text-xs uppercase tracking-wider"
                style={{
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  padding: '0 var(--element-gap)',
                }}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="asm-table-td px-3 py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={row[keyField]}
                className="asm-table-row transition-colors"
                style={{
                  borderBottom: '1px solid var(--glass-surface-border)',
                  cursor: onRowClick ? 'pointer' : 'default',
                }}
                onClick={() => onRowClick?.(row)}
                onMouseEnter={(e) => { if (!onRowClick) return; e.currentTarget.style.background = 'var(--glass-surface-bg)'; }}
                onMouseLeave={(e) => { if (!onRowClick) return; e.currentTarget.style.background = 'transparent'; }}
              >
                {columns.map((col) => (
                  <td key={col.key} className="asm-table-td px-3 py-2" style={{ color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    {col.render ? col.render(row[col.key], row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * ASMBadge - Status badge component
 * Uses new erp-badge classes
 */
export function ASMBadge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'erp-badge erp-badge-secondary',
    primary: 'erp-badge erp-badge-primary',
    success: 'erp-badge erp-badge-success',
    warning: 'erp-badge erp-badge-warning',
    danger: 'erp-badge erp-badge-danger',
    info: 'erp-badge erp-badge-info',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}

/**
 * ASMStatCard - Statistics card for dashboards
 * Uses premium glassmorphism styling
 */
export function ASMStatCard({ label, value, change, trend, icon, className = '' }) {
  const trendColor = trend === 'up' ? 'var(--success-text)' : trend === 'down' ? 'var(--danger-text)' : 'var(--text-muted)';
  const trendIcon = trend === 'up' ? (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6" /></svg>
  ) : trend === 'down' ? (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
  ) : null;

  return (
    <div className={`asm-stat-card ${className}`} style={{
      background: 'var(--glass-surface-bg)',
      border: '1px solid var(--glass-surface-border)',
      borderRadius: 'var(--radius-lg)',
      padding: 'var(--card-padding)',
      boxShadow: 'var(--glass-surface-shadow)',
      backdropFilter: 'var(--glass-surface-backdrop)',
      WebkitBackdropFilter: 'var(--glass-surface-backdrop)',
    }}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{label}</p>
          <p className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{value}</p>
          {change && (
            <div className="flex items-center gap-1 mt-2" style={{ color: trendColor }}>
              {trendIcon}
              <span className="text-xs font-medium">{change}</span>
            </div>
          )}
        </div>
        {icon && (
          <div className="asm-stat-icon w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{
            background: 'var(--brand-primary-light)',
            color: 'var(--brand-primary)',
          }}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ASMEmptyState - Empty state component
 */
export function ASMEmptyState({ icon, title, description, action }) {
  return (
    <div className="asm-empty-state flex flex-col items-center justify-center py-12 px-4 text-center" style={{ color: 'var(--text-muted)' }}>
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 flex-shrink-0" style={{
        background: 'var(--brand-primary-light)',
        color: 'var(--brand-primary)',
      }}>
        {icon}
      </div>
      <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{title}</h3>
      <p className="text-sm mb-4 max-w-xs">{description}</p>
      {action && <div>{action}</div>}
    </div>
  );
}

/**
 * ASMTabs - Tab navigation component
 * Uses new erp-tabs classes
 */
export function ASMTabs({ tabs, activeTab, onChange, className = '' }) {
  return (
    <div className={`erp-tabs ${className}`} role="tablist" aria-label="Tab navigation">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`panel-${tab.id}`}
          id={`tab-${tab.id}`}
          onClick={() => onChange(tab.id)}
          className={`asm-tab px-4 py-2 text-sm font-medium rounded-t-lg transition-colors flex items-center gap-2 ${activeTab === tab.id ? 'active' : ''}`}
          style={{
            color: activeTab === tab.id ? 'var(--brand-primary)' : 'var(--text-secondary)',
            background: activeTab === tab.id ? 'var(--glass-elevated-bg)' : 'transparent',
            border: '1px solid transparent',
          }}
        >
          {tab.icon && <span aria-hidden="true">{tab.icon}</span>}
          {tab.label}
          {tab.badge && <ASMBadge variant="primary">{tab.badge}</ASMBadge>}
        </button>
      ))}
      <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {tabs.find(t => t.id === activeTab)?.content}
      </div>
    </div>
  );
}

/**
 * ASMFilterBar - Filter/search bar for list pages
 */
export function ASMFilterBar({ children, className = '' }) {
  return (
    <div className={`asm-filter-bar flex flex-col sm:flex-row gap-3 p-4 ${className}`} style={{
      background: 'var(--glass-surface-bg)',
      border: '1px solid var(--glass-surface-border)',
      borderRadius: 'var(--radius-lg)',
      marginBottom: 'var(--section-gap)',
      boxShadow: 'var(--glass-surface-shadow)',
      backdropFilter: 'var(--glass-surface-backdrop)',
      WebkitBackdropFilter: 'var(--glass-surface-backdrop)',
    }}>
      {children}
    </div>
  );
}