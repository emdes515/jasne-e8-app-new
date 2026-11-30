'use client';

import React from 'react';

export type TactileButtonVariant =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'info';

interface TactileButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  children: React.ReactNode;
}

/** Zwykły, płaski przycisk (nazwa zachowana dla zgodności z wywołaniami). */
export function TactileButton({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: TactileButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      data-variant={variant}
      data-size={size}
      className={`btn ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
