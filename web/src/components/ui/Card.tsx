import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'default' | 'ai' | 'flat';
}

export function Card({ children, variant = 'default', className = '', ...props }: CardProps) {
  const variantClass =
    variant === 'ai'
      ? 'bg-secondary-fixed/40 border border-secondary/30'
      : variant === 'flat'
        ? 'bg-surface-container-low border border-outline-variant/30'
        : 'bg-surface-container-lowest border border-outline-variant/30 shadow-sm';

  return (
    <div className={`rounded-DEFAULT p-4 ${variantClass} ${className}`} {...props}>
      {children}
    </div>
  );
}
