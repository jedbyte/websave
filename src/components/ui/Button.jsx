import React from 'react';
import { CircleNotch } from '@phosphor-icons/react';

const base =
  'ws-button inline-flex items-center justify-center gap-1.5 select-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';

const variants = {
  primary: 'ws-button-primary',
  secondary: 'ws-button-secondary',
  ghost: 'ws-button-ghost',
  danger: 'ws-button-danger',
  success: 'ws-button-success'
};

const sizes = {
  sm: 'px-2.5 py-1.5 text-xs min-h-[34px]',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base min-h-[46px]'
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <CircleNotch className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}