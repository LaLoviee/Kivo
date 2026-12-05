import React from 'react';

interface PixelIconProps {
  className?: string;
}

const BasePixelSvg: React.FC<
  PixelIconProps & { children: React.ReactNode; spin?: boolean }
> = ({ className = 'w-4 h-4', children, spin = false }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="currentColor"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={`shrink-0 ${spin ? 'animate-spin motion-reduce:animate-none' : ''} ${className}`}
  >
    {children}
  </svg>
);

export const PixelSunIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="7" y="1" width="2" height="2" />
    <rect x="7" y="13" width="2" height="2" />
    <rect x="1" y="7" width="2" height="2" />
    <rect x="13" y="7" width="2" height="2" />
    <rect x="3" y="3" width="2" height="2" />
    <rect x="11" y="3" width="2" height="2" />
    <rect x="3" y="11" width="2" height="2" />
    <rect x="11" y="11" width="2" height="2" />
    <rect x="5" y="5" width="6" height="6" />
  </BasePixelSvg>
);

export const PixelMoonIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="6" y="2" width="5" height="2" />
    <rect x="4" y="4" width="4" height="2" />
    <rect x="3" y="6" width="3" height="4" />
    <rect x="4" y="10" width="4" height="2" />
    <rect x="6" y="12" width="6" height="2" />
    <rect x="10" y="11" width="3" height="1" />
  </BasePixelSvg>
);

export const PixelMenuIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="2" y="3" width="12" height="2" />
    <rect x="2" y="7" width="12" height="2" />
    <rect x="2" y="11" width="12" height="2" />
  </BasePixelSvg>
);

export const PixelCloseIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="3" y="3" width="2" height="2" />
    <rect x="5" y="5" width="2" height="2" />
    <rect x="7" y="7" width="2" height="2" />
    <rect x="9" y="5" width="2" height="2" />
    <rect x="11" y="3" width="2" height="2" />
    <rect x="5" y="9" width="2" height="2" />
    <rect x="3" y="11" width="2" height="2" />
    <rect x="9" y="9" width="2" height="2" />
    <rect x="11" y="11" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelMicIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="6" y="2" width="4" height="7" />
    <rect x="3" y="7" width="2" height="3" />
    <rect x="11" y="7" width="2" height="3" />
    <rect x="4" y="10" width="8" height="2" />
    <rect x="7" y="12" width="2" height="2" />
    <rect x="5" y="13" width="6" height="2" />
  </BasePixelSvg>
);

export const PixelMicOffIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="6" y="2" width="4" height="5" />
    <rect x="3" y="8" width="2" height="2" />
    <rect x="11" y="7" width="2" height="3" />
    <rect x="5" y="10" width="6" height="2" />
    <rect x="7" y="12" width="2" height="2" />
    <rect x="2" y="2" width="2" height="2" />
    <rect x="4" y="4" width="2" height="2" />
    <rect x="6" y="6" width="2" height="2" />
    <rect x="8" y="8" width="2" height="2" />
    <rect x="10" y="10" width="2" height="2" />
    <rect x="12" y="12" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelVolumeIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="2" y="6" width="3" height="4" />
    <rect x="5" y="4" width="2" height="8" />
    <rect x="7" y="2" width="2" height="12" />
    <rect x="11" y="5" width="2" height="6" />
    <rect x="13" y="3" width="2" height="2" />
    <rect x="13" y="11" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelMessageIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="2" y="2" width="12" height="2" />
    <rect x="2" y="4" width="2" height="6" />
    <rect x="12" y="4" width="2" height="6" />
    <rect x="2" y="10" width="4" height="2" />
    <rect x="8" y="10" width="6" height="2" />
    <rect x="4" y="12" width="2" height="2" />
    <rect x="5" y="6" width="6" height="2" />
  </BasePixelSvg>
);

export const PixelPenIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="10" y="2" width="4" height="4" />
    <rect x="8" y="4" width="4" height="4" />
    <rect x="6" y="6" width="4" height="4" />
    <rect x="4" y="8" width="4" height="4" />
    <rect x="2" y="11" width="3" height="3" />
  </BasePixelSvg>
);

export const PixelUploadIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="7" y="2" width="2" height="8" />
    <rect x="5" y="4" width="2" height="2" />
    <rect x="9" y="4" width="2" height="2" />
    <rect x="3" y="6" width="2" height="2" />
    <rect x="11" y="6" width="2" height="2" />
    <rect x="2" y="11" width="2" height="3" />
    <rect x="12" y="11" width="2" height="3" />
    <rect x="2" y="12" width="12" height="2" />
  </BasePixelSvg>
);

export const PixelFileIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="3" y="2" width="7" height="2" />
    <rect x="3" y="4" width="2" height="10" />
    <rect x="11" y="5" width="2" height="9" />
    <rect x="9" y="3" width="2" height="3" />
    <rect x="3" y="12" width="10" height="2" />
    <rect x="6" y="7" width="4" height="1" />
    <rect x="6" y="9" width="4" height="1" />
  </BasePixelSvg>
);

export const PixelTrashIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="6" y="2" width="4" height="2" />
    <rect x="3" y="4" width="10" height="2" />
    <rect x="4" y="6" width="2" height="8" />
    <rect x="7" y="6" width="2" height="8" />
    <rect x="10" y="6" width="2" height="8" />
    <rect x="4" y="12" width="8" height="2" />
  </BasePixelSvg>
);

export const PixelCheckIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="12" y="4" width="2" height="2" />
    <rect x="10" y="6" width="2" height="2" />
    <rect x="8" y="8" width="2" height="2" />
    <rect x="6" y="10" width="2" height="2" />
    <rect x="4" y="8" width="2" height="2" />
    <rect x="2" y="6" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelClockIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="5" y="2" width="6" height="2" />
    <rect x="5" y="12" width="6" height="2" />
    <rect x="2" y="5" width="2" height="6" />
    <rect x="12" y="5" width="2" height="6" />
    <rect x="3" y="3" width="2" height="2" />
    <rect x="11" y="3" width="2" height="2" />
    <rect x="3" y="11" width="2" height="2" />
    <rect x="11" y="11" width="2" height="2" />
    <rect x="7" y="5" width="2" height="4" />
    <rect x="9" y="7" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelFlagIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="3" y="2" width="2" height="12" />
    <rect x="5" y="2" width="8" height="6" />
    <rect x="9" y="3" width="2" height="2" opacity="0.25" />
  </BasePixelSvg>
);

export const PixelEyeIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="4" y="4" width="8" height="2" />
    <rect x="4" y="10" width="8" height="2" />
    <rect x="2" y="6" width="2" height="4" />
    <rect x="12" y="6" width="2" height="4" />
    <rect x="6" y="6" width="4" height="4" />
  </BasePixelSvg>
);

export const PixelEyeOffIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="4" y="4" width="6" height="2" />
    <rect x="6" y="10" width="6" height="2" />
    <rect x="2" y="6" width="2" height="4" />
    <rect x="12" y="6" width="2" height="4" />
    <rect x="2" y="2" width="2" height="2" />
    <rect x="4" y="4" width="2" height="2" />
    <rect x="6" y="6" width="2" height="2" />
    <rect x="8" y="8" width="2" height="2" />
    <rect x="10" y="10" width="2" height="2" />
    <rect x="12" y="12" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelPauseIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="4" y="3" width="3" height="10" />
    <rect x="9" y="3" width="3" height="10" />
  </BasePixelSvg>
);

export const PixelPlayIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="4" y="2" width="2" height="12" />
    <rect x="6" y="3" width="2" height="10" />
    <rect x="8" y="5" width="2" height="6" />
    <rect x="10" y="6" width="2" height="4" />
    <rect x="12" y="7" width="1" height="2" />
  </BasePixelSvg>
);

export const PixelSendIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="2" y="2" width="4" height="2" />
    <rect x="2" y="4" width="7" height="2" />
    <rect x="4" y="6" width="9" height="2" />
    <rect x="6" y="8" width="7" height="2" />
    <rect x="2" y="10" width="7" height="2" />
    <rect x="2" y="12" width="4" height="2" />
  </BasePixelSvg>
);

export const PixelHandIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="5" y="2" width="2" height="6" />
    <rect x="8" y="1" width="2" height="7" />
    <rect x="11" y="3" width="2" height="5" />
    <rect x="2" y="6" width="2" height="4" />
    <rect x="4" y="8" width="9" height="5" />
    <rect x="5" y="13" width="7" height="2" />
  </BasePixelSvg>
);

export const PixelLoaderIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className} spin>
    <rect x="6" y="1" width="4" height="3" />
    <rect x="12" y="6" width="3" height="4" opacity="0.65" />
    <rect x="6" y="12" width="4" height="3" opacity="0.35" />
    <rect x="1" y="6" width="3" height="4" opacity="0.85" />
  </BasePixelSvg>
);

export const PixelAlertIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="7" y="2" width="2" height="2" />
    <rect x="5" y="4" width="6" height="2" />
    <rect x="4" y="6" width="8" height="2" />
    <rect x="3" y="8" width="10" height="2" />
    <rect x="2" y="10" width="12" height="4" />
    <rect x="7" y="6" width="2" height="4" fill="#14161D" />
    <rect x="7" y="11" width="2" height="2" fill="#14161D" />
  </BasePixelSvg>
);

export const PixelShieldIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="3" y="2" width="10" height="2" />
    <rect x="3" y="4" width="2" height="6" />
    <rect x="11" y="4" width="2" height="6" />
    <rect x="5" y="4" width="6" height="6" opacity="0.2" />
    <rect x="5" y="10" width="6" height="2" />
    <rect x="6" y="12" width="4" height="2" />
    <rect x="7" y="14" width="2" height="1" />
    <rect x="7" y="5" width="2" height="4" />
  </BasePixelSvg>
);

export const PixelHistoryIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="2" y="3" width="3" height="3" />
    <rect x="6" y="2" width="6" height="2" />
    <rect x="12" y="4" width="2" height="6" />
    <rect x="5" y="12" width="7" height="2" />
    <rect x="3" y="9" width="2" height="3" />
    <rect x="7" y="5" width="2" height="4" />
    <rect x="9" y="7" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelRotateIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="5" y="2" width="6" height="2" />
    <rect x="11" y="4" width="2" height="6" />
    <rect x="5" y="12" width="6" height="2" />
    <rect x="3" y="4" width="2" height="4" />
    <rect x="2" y="6" width="4" height="2" />
  </BasePixelSvg>
);

export const PixelTrendIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="10" y="3" width="4" height="2" />
    <rect x="12" y="5" width="2" height="2" />
    <rect x="9" y="5" width="2" height="2" />
    <rect x="7" y="7" width="2" height="2" />
    <rect x="5" y="6" width="2" height="2" />
    <rect x="3" y="9" width="2" height="2" />
    <rect x="2" y="11" width="12" height="2" />
  </BasePixelSvg>
);

export const PixelCalendarIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="4" y="2" width="2" height="2" />
    <rect x="10" y="2" width="2" height="2" />
    <rect x="2" y="4" width="12" height="2" />
    <rect x="2" y="6" width="2" height="8" />
    <rect x="12" y="6" width="2" height="8" />
    <rect x="2" y="12" width="12" height="2" />
    <rect x="5" y="8" width="2" height="2" />
    <rect x="9" y="8" width="2" height="2" />
  </BasePixelSvg>
);

export const PixelPlusIcon: React.FC<PixelIconProps> = ({ className }) => (
  <BasePixelSvg className={className}>
    <rect x="7" y="3" width="2" height="10" />
    <rect x="3" y="7" width="10" height="2" />
  </BasePixelSvg>
);
