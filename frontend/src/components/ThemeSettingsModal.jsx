import { useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeSettingsModal({ onClose }) {
  const { themeId, setThemeId, themes, mode, setMode, effectiveMode, themeModes } = useTheme();
  const [selectedTheme, setSelectedTheme] = useState(themeId);
  const [selectedMode, setSelectedMode] = useState(mode);

  function handleApply() {
    setThemeId(selectedTheme);
    setMode(selectedMode);
    onClose();
  }

  return (
    <div className='erp-modal-backdrop' onClick={onClose} role='dialog' aria-modal='true' aria-labelledby='theme-modal-title'>
      <div className='erp-modal erp-modal-lg' onClick={(e) => e.stopPropagation()}>
        <div className='erp-modal-header'>
          <h2 id='theme-modal-title' className='erp-modal-title'>Settings & Preferences</h2>
          <button onClick={onClose} className='erp-modal-close' aria-label='Close'>
            <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><line x1='18' y1='6' x2='6' y2='18'></line><line x1='6' y1='6' x2='18' y2='18'></line></svg>
          </button>
        </div>
        <div className='erp-modal-body space-y-6'>
          {/* Theme Mode Selection */}
          <div>
            <h3 className='text-sm font-semibold mb-3' style={{ color: 'var(--text-secondary)' }}>Appearance Mode</h3>
            <div className='grid grid-cols-3 gap-3' role='radiogroup' aria-label='Theme mode'>
              {themeModes.map((m) => (
                <button
                  key={m.id}
                  type='button'
                  onClick={() => setSelectedMode(m.id)}
                  role='radio'
                  aria-checked={selectedMode === m.id}
                  className={'erp-card p-4 text-center relative transition-all ' + (selectedMode === m.id ? 'border-2' : '') + ' glass-card-hover'}
                  style={{
                    borderColor: selectedMode === m.id ? 'var(--brand-primary)' : 'var(--glass-border)',
                    boxShadow: selectedMode === m.id ? '0 0 0 3px rgba(var(--brand-primary-rgb), 0.15)' : 'var(--glass-shadow)',
                    background: selectedMode === m.id ? 'var(--info-bg)' : 'var(--glass-bg)',
                  }}
                >
                  <div className='text-2xl mb-2'>{m.icon}</div>
                  <div className='font-medium text-sm' style={{ color: selectedMode === m.id ? 'var(--brand-primary)' : 'var(--text-primary)' }}>{m.name}</div>
                  <div className='text-xs mt-1' style={{ color: 'var(--text-muted)' }}>
                    {m.id === 'system' && 'Matches system setting'}
                    {m.id === 'light' && 'Always light'}
                    {m.id === 'dark' && 'Always dark'}
                  </div>
                  {selectedMode === m.id && (
                    <span className='absolute top-2 right-2' style={{ color: 'var(--brand-primary)' }}>
                      <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'><polyline points='20 6 9 17 4 12'></polyline></svg>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <hr style={{ borderColor: 'var(--glass-border)' }} />

          {/* Color Theme Selection */}
          <div>
            <h3 className='text-sm font-semibold mb-3' style={{ color: 'var(--text-secondary)' }}>Color Theme</h3>
            <p className='text-sm mb-4' style={{ color: 'var(--text-muted)' }}>Choose the color theme for your ERP portal.</p>
            <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3' role='radiogroup' aria-label='Color theme'>
              {themes.map((t) => (
                <button
                  key={t.id}
                  type='button'
                  onClick={() => setSelectedTheme(t.id)}
                  role='radio'
                  aria-checked={selectedTheme === t.id}
                  className={'erp-card p-3 relative transition-all ' + (selectedTheme === t.id ? 'border-2' : '') + ' glass-card-hover'}
                  style={{
                    borderColor: selectedTheme === t.id ? t.primary : 'var(--glass-border)',
                    boxShadow: selectedTheme === t.id ? '0 0 0 3px ' + t.primary + '20' : 'var(--glass-shadow)',
                    background: selectedTheme === t.id ? 'var(--info-bg)' : 'var(--glass-bg)',
                  }}
                >
                  <div className='h-2 rounded-full mb-1' style={{ backgroundColor: t.primary }} />
                  <div className='h-1 rounded-full mb-2 w-2/3' style={{ backgroundColor: t.primaryDark }} />
                  <div className='flex items-center gap-1.5 text-xs' style={{ color: 'var(--text-secondary)' }}>
                    <span
                      className='inline-block w-3 h-3 rounded-full border'
                      style={{
                        borderColor: selectedTheme === t.id ? t.primary : 'var(--glass-border)',
                        backgroundColor: selectedTheme === t.id ? t.primary : 'transparent',
                      }}
                    />
                    <span style={{ color: selectedTheme === t.id ? 'var(--brand-primary)' : 'var(--text-primary)' }}>{t.name}</span>
                  </div>
                  {selectedTheme === t.id && (
                    <span className='absolute top-2 right-2' style={{ color: 'var(--brand-primary)' }}>
                      <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'><polyline points='20 6 9 17 4 12'></polyline></svg>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className='erp-modal-footer'>
          <button onClick={onClose} className='erp-btn erp-btn-secondary'>Cancel</button>
          <button onClick={handleApply} className='erp-btn erp-btn-primary'>Apply</button>
        </div>
      </div>
    </div>
  );
}
