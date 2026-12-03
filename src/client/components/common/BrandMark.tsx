import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * Typographic wordmark placeholder for Kivo until a custom brand asset is supplied (R-23).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className="w-7 h-7 rounded-md studio-btn-volt inline-flex items-center justify-center font-display font-extrabold text-sm leading-none"
      >
        K
      </span>
      <span className="font-display text-lg font-bold tracking-tight">
        Kivo
      </span>
    </span>
  );
};
