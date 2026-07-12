import React from 'react';
import { useTheme } from '@mui/material/styles';

// Setup Illustration - Business Dashboard vector
export const SetupIllustration: React.FC<{ width?: string | number; height?: string | number }> = ({
  width = '100%',
  height = 'auto',
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const primaryColor = theme.palette.primary.main;
  const secondaryColor = theme.palette.secondary.main;
  const accentColor = theme.palette.warning.main;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 500 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: '100%', maxHeight: '100%' }}
    >
      {/* Background circles */}
      <circle cx="250" cy="200" r="150" fill={primaryColor} fillOpacity="0.03" />
      <circle cx="180" cy="150" r="100" fill={secondaryColor} fillOpacity="0.02" />

      {/* Main Dashboard Panel */}
      <rect x="70" y="80" width="360" height="240" rx="16" fill={isDark ? '#1E293B' : '#FFFFFF'} stroke={gridColor} strokeWidth="3" />
      
      {/* Dashboard Top bar */}
      <rect x="70" y="80" width="360" height="40" rx="0" fill={isDark ? '#0F172A' : '#F8FAFC'} />
      <line x1="70" y1="120" x2="430" y2="120" stroke={gridColor} strokeWidth="2" />
      
      {/* Top bar control circles */}
      <circle cx="95" cy="100" r="6" fill="#EF4444" />
      <circle cx="115" cy="100" r="6" fill="#F59E0B" />
      <circle cx="135" cy="100" r="6" fill="#10B981" />
      <rect x="160" y="92" width="120" height="16" rx="8" fill={isDark ? '#1E293B' : '#E2E8F0'} />

      {/* Sidebar */}
      <rect x="70" y="120" width="80" height="200" fill={isDark ? '#111827' : '#F1F5F9'} />
      <line x1="150" y1="120" x2="150" y2="320" stroke={gridColor} strokeWidth="2" />
      
      {/* Sidebar Items */}
      <rect x="85" y="145" width="50" height="10" rx="5" fill={primaryColor} fillOpacity="0.8" />
      <rect x="85" y="175" width="50" height="10" rx="5" fill={isDark ? '#334155' : '#CBD5E1'} />
      <rect x="85" y="205" width="50" height="10" rx="5" fill={isDark ? '#334155' : '#CBD5E1'} />
      <rect x="85" y="235" width="50" height="10" rx="5" fill={isDark ? '#334155' : '#CBD5E1'} />

      {/* Grid Content */}
      {/* Card 1: Line Chart */}
      <rect x="170" y="140" width="115" height="75" rx="10" fill={isDark ? '#0F172A' : '#F8FAFC'} stroke={gridColor} strokeWidth="1.5" />
      <path d="M 185 195 C 200 180, 210 185, 225 160 C 240 175, 250 150, 270 155" stroke={primaryColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="270" cy="155" r="4" fill={primaryColor} />

      {/* Card 2: Bar Chart */}
      <rect x="300" y="140" width="115" height="75" rx="10" fill={isDark ? '#0F172A' : '#F8FAFC'} stroke={gridColor} strokeWidth="1.5" />
      <rect x="315" y="180" width="12" height="25" rx="2" fill={secondaryColor} />
      <rect x="335" y="165" width="12" height="40" rx="2" fill={secondaryColor} />
      <rect x="355" y="155" width="12" height="50" rx="2" fill={secondaryColor} />
      <rect x="375" y="170" width="12" height="35" rx="2" fill={secondaryColor} />

      {/* Invoice Card Graphic */}
      <rect x="170" y="230" width="245" height="70" rx="10" fill={isDark ? '#0F172A' : '#F8FAFC'} stroke={gridColor} strokeWidth="1.5" />
      <circle cx="205" cy="265" r="18" fill={primaryColor} fillOpacity="0.1" />
      <path d="M 200 265 L 210 265 M 205 260 L 205 270" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="235" y="250" width="100" height="12" rx="4" fill={isDark ? '#334155' : '#E2E8F0'} />
      <rect x="235" y="270" width="60" height="8" rx="4" fill={isDark ? '#1E293B' : '#CBD5E1'} />
      <rect x="355" y="258" width="45" height="16" rx="8" fill={secondaryColor} fillOpacity="0.2" />
      
      {/* Floating Elements (Taxes, Calculations) */}
      <g transform="translate(380, 50)">
        <rect x="0" y="0" width="70" height="45" rx="10" fill={accentColor} fillOpacity="0.9" />
        <text x="15" y="20" fill="#FFFFFF" fontSize="10" fontWeight="bold">GSTIN</text>
        <rect x="15" y="28" width="40" height="5" rx="2" fill="#FFFFFF" fillOpacity="0.6" />
      </g>
    </svg>
  );
};

// Secure Auth Illustration - Vault/Lock screen vector
export const AuthIllustration: React.FC<{ width?: string | number; height?: string | number }> = ({
  width = '100%',
  height = 'auto',
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const primaryColor = theme.palette.primary.main;
  const secondaryColor = theme.palette.secondary.main;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 500 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: '100%', maxHeight: '100%' }}
    >
      {/* Floating security rings */}
      <circle cx="250" cy="200" r="140" stroke={primaryColor} strokeWidth="1.5" strokeDasharray="5 5" strokeOpacity="0.3" />
      <circle cx="250" cy="200" r="110" stroke={secondaryColor} strokeWidth="1.5" strokeOpacity="0.15" />

      {/* Solid Platform */}
      <ellipse cx="250" cy="310" rx="130" ry="25" fill={isDark ? '#1E293B' : '#E2E8F0'} fillOpacity="0.5" />

      {/* Main Lock Core */}
      <g transform="translate(180, 100)">
        {/* Shackle */}
        <path
          d="M 35 60 L 35 45 C 35 15, 105 15, 105 45 L 105 60"
          stroke={primaryColor}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
        
        {/* Lock Body */}
        <rect x="10" y="55" width="120" height="110" rx="24" fill={isDark ? '#1E293B' : '#FFFFFF'} stroke={gridColor} strokeWidth="4" />
        
        {/* Lock Pattern */}
        <rect x="25" y="70" width="90" height="80" rx="16" fill={primaryColor} fillOpacity="0.05" />

        {/* Keyhole */}
        <circle cx="70" cy="100" r="15" fill={isDark ? '#0F172A' : '#F1F5F9'} />
        <path d="M 65 108 L 75 108 L 78 132 L 62 132 Z" fill={isDark ? '#0F172A' : '#F1F5F9'} />
      </g>

      {/* Key Card Floating */}
      <g transform="translate(300, 220)">
        <rect x="0" y="0" width="100" height="65" rx="12" fill={secondaryColor} fillOpacity="0.9" />
        {/* Chip details */}
        <rect x="15" y="15" width="20" height="16" rx="4" fill="#F59E0B" />
        {/* Lines */}
        <rect x="45" y="18" width="40" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.8" />
        <rect x="45" y="28" width="30" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.6" />
        <rect x="15" y="44" width="70" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.4" />
      </g>
      
      {/* Little floating shield */}
      <g transform="translate(100, 130)">
        <rect x="0" y="0" width="55" height="55" rx="28" fill="#FFFFFF" stroke={gridColor} strokeWidth="1.5" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.05))' }} />
        <path d="M 27.5 15 L 37.5 19 L 37.5 28 C 37.5 35, 27.5 40, 27.5 40 C 27.5 40, 17.5 35, 17.5 28 L 17.5 19 Z" fill={primaryColor} />
        <path d="M 24.5 28.5 L 26.5 30.5 L 31.5 25.5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

// Error / 404 Illustration
export const ErrorIllustration: React.FC<{ width?: string | number; height?: string | number }> = ({
  width = '100%',
  height = 'auto',
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const gridColor = isDark ? '#334155' : '#E2E8F0';
  const errorColor = theme.palette.error.main;


  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 500 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: '100%', maxHeight: '100%' }}
    >
      <circle cx="250" cy="180" r="120" fill={errorColor} fillOpacity="0.03" />

      {/* Ground Line */}
      <line x1="100" y1="290" x2="400" y2="290" stroke={gridColor} strokeWidth="3" strokeLinecap="round" />

      {/* Floating 404 Number (Sophisticated/Stylized) */}
      <text x="250" y="170" fill={errorColor} fontSize="90" fontWeight="900" textAnchor="middle" opacity="0.15">
        404
      </text>

      {/* Broken Page Outline */}
      <g transform="translate(180, 110)">
        <rect x="0" y="0" width="140" height="160" rx="16" fill={isDark ? '#1E293B' : '#FFFFFF'} stroke={gridColor} strokeWidth="3" />
        
        {/* Page top right fold fold */}
        <path d="M 105 0 L 140 35 L 140 0 Z" fill={gridColor} />
        
        {/* Broken Crack Line */}
        <path d="M 70 45 L 85 75 L 55 95 L 90 125" stroke={errorColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        
        {/* Dummy texts */}
        <rect x="25" y="25" width="60" height="8" rx="4" fill={isDark ? '#334155' : '#E2E8F0'} />
        <rect x="25" y="135" width="90" height="6" rx="3" fill={isDark ? '#334155' : '#E2E8F0'} opacity="0.5" />
      </g>

      {/* Disconnected Warning Signal */}
      <g transform="translate(320, 90)">
        <rect x="0" y="0" width="55" height="55" rx="18" fill="#FFFFFF" stroke={gridColor} strokeWidth="1.5" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.05))' }} />
        <path d="M 27.5 15 L 39.5 35 L 15.5 35 Z" fill={errorColor} stroke={errorColor} strokeWidth="2" strokeLinejoin="round" />
        <text x="27.5" y="32" fill="#FFFFFF" fontSize="14" fontWeight="bold" textAnchor="middle">!</text>
      </g>
    </svg>
  );
};
