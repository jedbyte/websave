import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { logoDark, logoLight } from '../lib/brandAssets';

export default function BrandLogo({ className = 'h-7 w-auto', alt = 'WebSave' }) {
  const { isDark } = useTheme();
  return (
    <img
      src={isDark ? logoDark : logoLight}
      alt={alt}
      className={`object-contain select-none ${className}`}
    />
  );
}