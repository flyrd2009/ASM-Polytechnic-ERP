import { useState, useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

/**
 * ASM Polytechnic Theme Studio
 * Professional appearance editor with live preview
 * Supports: Light/Dark/System modes, 10 presets, custom theme management,
 * glass customization, shape customization, import/export
 */
export default function ThemeStudio({ onClose }) {
  const {
    themeId, setThemeId, themes, customThemes,
    mode, setMode, toggleMode, effectiveMode, themeModes,
    theme, customTokens, setCustomTokens,
    saveCustomTheme, deleteCustomTheme, renameCustomTheme,
    duplicateCustomTheme, exportTheme, importTheme, resetToDefaults,
  } = useTheme();

  const [activeTab, setActiveTab] = useState('appearance');
  const [livePreview, setLivePreview] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Merge all themes (presets + custom)
  const allThemes = useMemo(() => [...themes, ...customThemes.filter(t => t.isCustom)], [themes, customThemes]);

  const activeTheme = allThemes.find(t => t.id === themeId) || themes[0];

  // Hex validation helper
  const isValidHex = (color) => /^#[0-9A-Fa-f]{6}$/.test(color);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'live') setLivePreview(true);
  };

  const handleColorChange = (key, value) => {
    if (!value || !isValidHex(value)) return;
    setCustomTokens(prev => ({ ...prev, [key]: value }));
  };

  const handleGlassChange = (key, value) => {
    setCustomTokens(prev => ({ ...prev, [key]: value }));
  };

  const handleShapeChange = (key, value) => {
    setCustomTokens(prev => ({ ...prev, [key]: value }));
  };

  const handleSaveTheme = () => {
    const name = window.prompt('Theme name:', `My Custom Theme ${Date.now()}`);
    if (!name) return;
    saveCustomTheme({
      name,
      primary: activeTheme.primary || theme.laserPrimary,
      secondary: activeTheme.secondary || theme.laserCalibration,
      description: 'Custom theme created in Theme Studio',
      customTokens: { ...customTokens },
    });
  };

  const handleExport = () => {
    const json = exportTheme(themeId);
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asm-theme-${themeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        importTheme(e.target.result);
      } catch (err) {
        alert(err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmDelete = (id) => {
    setDeleteTarget(id);
    setShowDeleteConfirm(true);
  };

  const handleDeleteConfirmed = () => {
    if (deleteTarget) {
      deleteCustomTheme(deleteTarget);
      setShowDeleteConfirm(false);
      setDeleteTarget(null);
    }
  };

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: '🎨' },
    { id: 'glass', label: 'Glass Materials', icon: '🥃' },
    { id: 'shape', label: 'Shape & Density', icon: '▭' },
    { id: 'manage', label: 'Theme Management', icon: '📦' },
  ];

  const glassSections = [
    {
      id: 'coating',
      label: 'Coating (cards, panels)',
      fields: [
        { key: 'layerCoatingBg', label: 'Background', type: 'color' },
        { key: 'layerCoatingBlur', label: 'Blur Intensity', type: 'blur' },
        { key: 'layerCoatingBorder', label: 'Border', type: 'border' },
        { key: 'layerCoatingShadow', label: 'Shadow', type: 'shadow' },
      ],
    },
    {
      id: 'glass',
      label: 'Standard Glass (sidebar, header)',
      fields: [
        { key: 'layerGlassBg', label: 'Background', type: 'color' },
        { key: 'layerGlassBlur', label: 'Blur Intensity', type: 'blur' },
        { key: 'layerGlassBorder', label: 'Border', type: 'border' },
        { key: 'layerGlassShadow', label: 'Shadow', type: 'shadow' },
      ],
    },
    {
      id: 'fluid',
      label: 'Fluid (overlays, toasts)',
      fields: [
        { key: 'layerFluidBg', label: 'Background', type: 'color' },
        { key: 'layerFluidBlur', label: 'Blur Intensity', type: 'blur' },
        { key: 'layerFluidBorder', label: 'Border', type: 'border' },
        { key: 'layerFluidShadow', label: 'Shadow', type: 'shadow' },
      ],
    },
    {
      id: 'lens',
      label: 'Lens (critical modals)',
      fields: [
        { key: 'layerLensBg', label: 'Background', type: 'color' },
        { key: 'layerLensBlur', label: 'Blur Intensity', type: 'blur' },
        { key: 'layerLensBorder', label: 'Border', type: 'border' },
        { key: 'layerLensShadow', label: 'Shadow', type: 'shadow' },
      ],
    },
  ];

  const shapeFields = [
    { key: 'radiusXs', label: 'Small Controls', type: 'radius', min: 0, max: 24 },
    { key: 'radiusSm', label: 'Inputs', type: 'radius', min: 0, max: 24 },
    { key: 'radiusMd', label: 'Standard Components', type: 'radius', min: 0, max: 32 },
    { key: 'radiusLg', label: 'Large Panels', type: 'radius', min: 0, max: 32 },
    { key: 'radiusXl', label: 'Major Feature Surfaces', type: 'radius', min: 0, max: 32 },
    { key: 'radius2xl', label: 'Modal Surfaces', type: 'radius', min: 0, max: 32 },
    { key: 'sidebarWidth', label: 'Sidebar Width (expanded)', type: 'spacing', min: 200, max: 400 },
    { key: 'sidebarCollapsedWidth', label: 'Sidebar Width (collapsed)', type: 'spacing', min: 48, max: 120 },
    { key: 'headerHeight', label: 'Header Height', type: 'spacing', min: 48, max: 96 },
    { key: 'pagePadding', label: 'Content Padding', type: 'spacing', min: 16, max: 64 },
    { key: 'cardPadding', label: 'Card Padding', type: 'spacing', min: 12, max: 32 },
    { key: 'sectionGap', label: 'Section Gap', type: 'spacing', min: 16, max: 64 },
    { key: 'groupGap', label: 'Group Gap', type: 'spacing', min: 8, max: 32 },
    { key: 'elementGap', label: 'Element Gap', type: 'spacing', min: 4, max: 24 },
  ];

  return (
    <div className='optical-modal-backdrop' onClick={onClose} role='dialog' aria-modal='true' aria-labelledby='theme-studio-title'>
      <div className='optical-modal' style={{ maxWidth: '980px', width: '95vw', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
        <div className='optical-modal-header' style={{ padding: '20px 24px', borderBottom: '1px solid var(--layer-glass-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className='text-2xl' aria-hidden="true">🎨</div>
            <div>
              <h2 id='theme-studio-title' className='optical-modal-title' style={{ fontSize: 'var(--scale-xl)', fontWeight: 600 }}>Theme Studio</h2>
              <p className='text-xs' style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>ASM Polytechnic — Creamy Liquid Glass</p>
            </div>
          </div>
          <button onClick={onClose} className='optical-modal-close hit' aria-label='Close Theme Studio' style={{ marginLeft: 'auto' }}>
            <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden="true">
              <path d='M18 6L6 18M6 6l12 12' />
            </svg>
          </button>
        </div>

        <div className='optical-modal-body' style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Tab Navigation */}
          <div style={{ width: '200px', flexShrink: 0, borderRight: '1px solid var(--layer-glass-border)', background: 'var(--layer-glass-bg)' }}>
            <div style={{ padding: '20px 16px' }}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type='button'
                  onClick={() => handleTabChange(tab.id)}
                  className='w-full text-left'
                  style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 'var(--scale-sm)',
                    fontWeight: activeTab === tab.id ? 600 : 500,
                    color: activeTab === tab.id ? 'var(--laser-primary)' : 'var(--text-secondary)',
                    background: activeTab === tab.id ? 'var(--signal-info-bg)' : 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all var(--anim-fast)',
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  <span aria-hidden="true">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
            {activeTab === 'appearance' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                {/* Theme Modes */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                    <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', fontFamily: 'var(--font-ui)' }}>Appearance Mode</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {themeModes.map((m) => {
                        const isActive = mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type='button'
                            onClick={() => setMode(m.id)}
                            style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                              padding: '12px 16px',
                              borderRadius: 'var(--radius-md)',
                              fontSize: 'var(--scale-sm)',
                              fontWeight: 500,
                              color: isActive ? 'var(--laser-primary)' : 'var(--text-secondary)',
                              background: isActive ? 'var(--signal-info-bg)' : 'transparent',
                              border: isActive ? '1px solid var(--laser-primary)' : '1px solid var(--layer-coating-border)',
                              cursor: 'pointer',
                              transition: 'all var(--anim-fast)',
                              fontFamily: 'var(--font-ui)',
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '18px' }} aria-hidden="true">{m.icon}</span>
                              {m.name}
                            </span>
                            {isActive && <span style={{ color: 'var(--laser-primary)' }}>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                    <p style={{ fontSize: 'var(--scale-2xs)', color: 'var(--text-muted)', marginTop: '12px', fontFamily: 'var(--font-ui)' }}>
                      System mode follows your operating system preference
                    </p>
                  </div>

                  {/* Color Presets */}
                  <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                    <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', fontFamily: 'var(--font-ui)' }}>Color Presets</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                      {allThemes.map((t) => {
                        const isActive = themeId === t.id;
                        return (
                          <button
                            key={t.id}
                            type='button'
                            onClick={() => setThemeId(t.id)}
                            style={{
                              display: 'flex', flexDirection: 'column', gap: '10px',
                              padding: '16px',
                              borderRadius: 'var(--radius-lg)',
                              fontSize: 'var(--scale-sm)',
                              fontWeight: 500,
                              color: isActive ? 'var(--laser-primary)' : 'var(--text-secondary)',
                              background: isActive ? 'var(--signal-info-bg)' : 'var(--layer-coating-bg)',
                              border: isActive ? '2px solid var(--laser-primary)' : '1px solid var(--layer-coating-border)',
                              cursor: 'pointer',
                              transition: 'all var(--anim-fast)',
                              fontFamily: 'var(--font-ui)',
                            }}
                          >
                            <div style={{ width: '32px', height: '8px', borderRadius: '4px', background: t.primary, opacity: isActive ? 1 : 0.6 }} />
                            {t.name}
                            {isActive && <span style={{ color: 'var(--laser-primary)', fontSize: 'var(--scale-2xs)' }}>Active</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Customization */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                    <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', fontFamily: 'var(--font-ui)' }}>Live Color Customization</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                      {[
                        { key: 'laserPrimary', label: 'Primary Color', current: theme.laserPrimary },
                        { key: 'laserCalibration', label: 'Secondary Color', current: theme.laserCalibration },
                        { key: 'textPrimary', label: 'Primary Text', current: theme.textPrimary },
                        { key: 'textSecondary', label: 'Secondary Text', current: theme.textSecondary },
                        { key: 'textMuted', label: 'Muted Text', current: theme.textMuted },
                        { key: 'pageBg', label: 'Page Background', current: theme.pageBg },
                        { key: 'cardBg', label: 'Card Background', current: theme.cardBg },
                        { key: 'signalPass', label: 'Success Color', current: theme.signalPass },
                        { key: 'signalWarn', label: 'Warning Color', current: theme.signalWarn },
                        { key: 'signalFail', label: 'Danger Color', current: theme.signalFail },
                        { key: 'signalInfo', label: 'Info Color', current: theme.signalInfo },
                      ].map((field) => (
                        <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>{field.label}</label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type='color'
                              value={customTokens[field.key] || field.current}
                              onChange={(e) => handleColorChange(field.key, e.target.value)}
                              style={{ width: '32px', height: '32px', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', padding: 0 }}
                            />
                            <input
                              type='text'
                              value={customTokens[field.key] || field.current}
                              onChange={(e) => handleColorChange(field.key, e.target.value)}
                              style={{ width: '70px', height: '32px', padding: '0 8px', border: '1px solid var(--layer-input-border)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-mono)', fontSize: 'var(--scale-xs)', background: 'transparent' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
                      <button
                        type='button'
                        onClick={resetToDefaults}
                        className='optical-btn optical-btn--ghost'
                        style={{ fontSize: 'var(--scale-xs)', padding: '8px 16px' }}
                      >
                        Reset
                      </button>
                      <button
                        type='button'
                        onClick={handleSaveTheme}
                        className='optical-btn optical-btn-primary'
                        style={{ fontSize: 'var(--scale-xs)', padding: '8px 16px' }}
                      >
                        Save as Custom
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'glass' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>
                  Adjust glass material properties. Changes appear live across the application.
                </p>
                {glassSections.map((section) => (
                  <div key={section.id} style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                    <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', fontFamily: 'var(--font-ui)' }}>{section.label}</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                      {section.fields.map((field) => {
                        const themeValue = theme[field.key] || '';
                        const currentValue = customTokens[field.key] || themeValue;
                        const displayBlur = field.type === 'blur' ? extractBlurValue(currentValue) : '';
                        return (
                          <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <label style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>{field.label}</label>
                            {field.type === 'color' && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input
                                  type='color'
                                  value={currentValue || '#000000'}
                                  onChange={(e) => handleGlassChange(field.key, e.target.value)}
                                  style={{ width: '32px', height: '32px', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', padding: 0 }}
                                />
                                <input
                                  type='text'
                                  value={currentValue}
                                  onChange={(e) => handleGlassChange(field.key, e.target.value)}
                                  style={{ width: '120px', height: '32px', padding: '0 8px', border: '1px solid var(--layer-input-border)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-ui)', fontSize: 'var(--scale-xs)', background: 'transparent' }}
                                />
                              </div>
                            )}
                            {field.type === 'blur' && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input
                                  type='range'
                                  min={0}
                                  max={60}
                                  step={2}
                                  value={displayBlur}
                                  onChange={(e) => handleGlassChange(field.key, `blur(${e.target.value}px) saturate(180%)`)}
                                  style={{ flex: 1, height: '4px', accentColor: 'var(--laser-primary)' }}
                                />
                                <span style={{ fontSize: 'var(--scale-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', minWidth: '36px' }}>{displayBlur}px</span>
                              </div>
                            )}
                            {field.type === 'shadow' && (
                              <textarea
                                value={currentValue}
                                onChange={(e) => handleGlassChange(field.key, e.target.value)}
                                rows={2}
                                style={{ width: '100%', padding: '8px', border: '1px solid var(--layer-input-border)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-mono)', fontSize: 'var(--scale-2xs)', background: 'transparent' }}
                                placeholder='0 2px 8px rgba(0,0,0,0.04)'
                              />
                            )}
                            {field.type === 'border' && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <input
                                  type='color'
                                  value={currentValue || '#000000'}
                                  onChange={(e) => handleGlassChange(field.key, e.target.value)}
                                  style={{ width: '32px', height: '32px', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', padding: 0 }}
                                />
                                <input
                                  type='text'
                                  value={currentValue}
                                  onChange={(e) => handleGlassChange(field.key, e.target.value)}
                                  style={{ width: '120px', height: '32px', padding: '0 8px', border: '1px solid var(--layer-input-border)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-ui)', fontSize: 'var(--scale-xs)', background: 'transparent' }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'shape' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>
                  Adjust corner radii, spacing, and layout density. Changes apply globally.
                </p>
                <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
                    {shapeFields.map((field) => (
                      <div key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>{field.label}</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type='range'
                            min={field.min}
                            max={field.max}
                            step={field.type === 'spacing' ? 4 : 2}
                            value={parseValue(customTokens[field.key] || theme[field.key] || '0')}
                            onChange={(e) => handleShapeChange(field.key, `${e.target.value}${field.type === 'spacing' ? 'px' : 'px'}`)}
                            style={{ flex: 1, height: '4px', accentColor: 'var(--laser-primary)' }}
                          />
                          <span style={{ fontSize: 'var(--scale-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', minWidth: '40px' }}>
                            {customTokens[field.key] || theme[field.key] || '0'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'manage' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Custom Themes List */}
                <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-ui)' }}>Custom Themes</h3>
                    <span style={{ fontSize: 'var(--scale-2xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>{customThemes.length} saved</span>
                  </div>
                  {customThemes.length === 0 ? (
                    <p style={{ fontSize: 'var(--scale-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>No custom themes yet. Create one in the Appearance tab.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {customThemes.map((t) => (
                        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: 'var(--radius-md)', background: themeId === t.id ? 'var(--signal-info-bg)' : 'transparent', border: '1px solid transparent' }}>
                          <div style={{ width: '32px', height: '8px', borderRadius: '4px', background: t.primary }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--scale-sm)', fontWeight: 500, color: 'var(--text-primary)', fontFamily: 'var(--font-ui)' }}>
                              {t.name}
                              {themeId === t.id && <span style={{ color: 'var(--laser-primary)', fontSize: 'var(--scale-2xs)' }}>Active</span>}
                            </div>
                            <div style={{ fontSize: 'var(--scale-2xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-ui)' }}>{t.description}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type='button'
                              onClick={() => {
                                const name = window.prompt('Rename theme:', t.name);
                                if (name) renameCustomTheme(t.id, name);
                              }}
                              className='optical-btn optical-btn--ghost'
                              style={{ fontSize: 'var(--scale-xs)', padding: '6px 10px', minHeight: 'auto' }}
                              title='Rename'
                            >
                              <span aria-hidden="true">✎</span>
                            </button>
                            <button
                              type='button'
                              onClick={() => duplicateCustomTheme(t.id)}
                              className='optical-btn optical-btn--ghost'
                              style={{ fontSize: 'var(--scale-xs)', padding: '6px 10px', minHeight: 'auto' }}
                              title='Duplicate'
                            >
                              <span aria-hidden="true">📋</span>
                            </button>
                            <button
                              type='button'
                              onClick={() => handleConfirmDelete(t.id)}
                              className='optical-btn optical-btn--ghost'
                              style={{ fontSize: 'var(--scale-xs)', padding: '6px 10px', minHeight: 'auto', color: 'var(--signal-fail)' }}
                              title='Delete'
                            >
                              <span aria-hidden="true">🗑</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Import/Export */}
                <div style={{ background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)', borderRadius: 'var(--radius-lg)', padding: '20px', backdropFilter: 'var(--layer-coating-blur)', WebkitBackdropFilter: 'var(--layer-coating-blur)' }}>
                  <h3 style={{ fontSize: 'var(--scale-sm)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px', fontFamily: 'var(--font-ui)' }}>Theme Management</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <button
                      type='button'
                      onClick={handleExport}
                      className='optical-btn optical-btn--coating optical-btn-full'
                      style={{ fontSize: 'var(--scale-sm)', padding: '10px 16px', justifyContent: 'center' }}
                    >
                      <span aria-hidden="true" style={{ marginRight: '6px' }}>𓂃</span>Export Theme
                    </button>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)', cursor: 'pointer' }}>
                      <input type='file' accept='.json' onChange={(e) => e.target.files && handleImport(e.target.files[0])} style={{ display: 'none' }} />
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span aria-hidden="true" style={{ fontSize: '16px' }}>⬆</span>Import Theme
                      </span>
                    </label>
                  </div>
                  <p style={{ fontSize: 'var(--scale-2xs)', color: 'var(--text-muted)', marginTop: '12px', fontFamily: 'var(--font-ui)' }}>
                    Export saves your current theme as JSON. Import accepts validated theme JSON files only.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className='optical-modal-footer' style={{ padding: '16px 24px', borderTop: '1px solid var(--layer-glass-border)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button onClick={onClose} className='optical-btn optical-btn--coating'>Close</button>
        </div>
      </div>

      {showDeleteConfirm && deleteTarget && (
        <div className='optical-modal-backdrop' style={{ zIndex: 70 }} onClick={() => setShowDeleteConfirm(false)}>
          <div className='optical-modal' style={{ maxWidth: '400px', width: '90vw', zIndex: 75 }} onClick={(e) => e.stopPropagation()}>
            <div className='optical-modal-header' style={{ padding: '20px 24px' }}>
              <h3 style={{ fontSize: 'var(--scale-lg)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>Delete Theme?</h3>
            </div>
            <div className='optical-modal-body' style={{ padding: '20px 24px' }}>
              <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)', marginBottom: '20px' }}>
                This custom theme will be permanently deleted. This action cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button onClick={() => setShowDeleteConfirm(false)} className='optical-btn optical-btn--coating' style={{ fontSize: 'var(--scale-sm)' }}>Cancel</button>
                <button onClick={handleDeleteConfirmed} className='optical-btn optical-btn--signal-fail' style={{ fontSize: 'var(--scale-sm)' }}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper: extract blur value from CSS string like "blur(12px) saturate(150%)"
function extractBlurValue(blurStr) {
  const match = blurStr.match(/blur\((\d+)px/);
  return match ? match[1] : '12';
}

// Helper: extract numeric value from CSS string like "280px" or "8px"
function parseValue(cssStr) {
  const match = cssStr.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : 0;
}