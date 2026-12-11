export function TeaTray({ animate = true }: { animate?: boolean }) {
  return (
    <svg viewBox="0 0 600 330" preserveAspectRatio="none" className={`h-full w-full ${animate ? 'animate-tray-in' : ''}`} aria-hidden="true">
      <defs>
        <linearGradient id="trayWood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C68B54" /><stop offset="100%" stopColor="#8E5A32" />
        </linearGradient>
      </defs>
      <ellipse cx="300" cy="292" rx="250" ry="18" fill="#000" opacity=".12" />
      <rect x="20" y="42" width="560" height="245" rx="38" fill="url(#trayWood)" stroke="#754726" strokeWidth="6" />
      <rect x="42" y="64" width="516" height="201" rx="26" fill="#E9BC86" stroke="#A56C3C" strokeWidth="4" />
      <path d="M64 88 h470 M64 240 h470" stroke="#C68B54" strokeWidth="2" opacity=".55" />
      <circle cx="52" cy="70" r="6" fill="#F0CB99" /><circle cx="548" cy="70" r="6" fill="#F0CB99" />
      <circle cx="52" cy="260" r="6" fill="#F0CB99" /><circle cx="548" cy="260" r="6" fill="#F0CB99" />
    </svg>
  );
}
