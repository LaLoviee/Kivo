import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * 2D Pixel LEGO Brick Badge for Kivo: studded pixel brick + Signal Volt pixel mic.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 18 18"
        fill="none"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="w-9 h-9 shrink-0"
      >
        {/* Hard Pixel Offset Shadow */}
        <rect x="3" y="4" width="14" height="13" fill="#07080C" />
        {/* Brick Outer Ink */}
        <rect x="1" y="3" width="14" height="13" fill="#14161D" />
        {/* Top 2 LEGO Studs */}
        <rect x="3" y="1" width="4" height="2" fill="#14161D" />
        <rect x="9" y="1" width="4" height="2" fill="#14161D" />
        <rect x="4" y="1" width="2" height="1" fill="#C4F82A" />
        <rect x="10" y="1" width="2" height="1" fill="#C4F82A" />
        {/* Brick Face */}
        <rect x="2" y="4" width="12" height="11" fill="#FFFDF7" />
        {/* Top-left pixel bevel highlight */}
        <rect x="2" y="4" width="12" height="1" fill="#FFFFFF" />
        <rect x="2" y="4" width="1" height="11" fill="#FFFFFF" />
        {/* Bottom-right pixel bevel shadow */}
        <rect x="2" y="14" width="12" height="1" fill="#D5CCB6" />
        <rect x="13" y="4" width="1" height="11" fill="#D5CCB6" />
        {/* Pixel Mic Capsule */}
        <rect x="6" y="5" width="4" height="5" fill="#C4F82A" />
        <rect x="6" y="5" width="1" height="5" fill="#14161D" opacity="0.15" />
        <rect x="7" y="6" width="2" height="1" fill="#14161D" />
        <rect x="7" y="8" width="2" height="1" fill="#14161D" />
        {/* Pixel Soundwaves & Stand */}
        <rect x="4" y="7" width="1" height="3" fill="#FF5E5B" />
        <rect x="11" y="7" width="1" height="3" fill="#FF5E5B" />
        <rect x="5" y="10" width="6" height="1" fill="#14161D" />
        <rect x="7" y="11" width="2" height="2" fill="#14161D" />
        <rect x="5" y="13" width="6" height="1" fill="#14161D" />
      </svg>

      <span className="font-display text-xl font-bold tracking-tight leading-none">
        Kivo
      </span>
    </span>
  );
};
