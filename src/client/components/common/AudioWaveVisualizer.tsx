import React from 'react';

interface AudioWaveVisualizerProps {
  mode: 'ai' | 'user' | 'idle';
  /** 0..100 audio amplitude level when mode === 'user' */
  level?: number;
  className?: string;
}

const BAR_FACTORS = [0.38, 0.72, 1.0, 0.85, 0.52, 0.92, 0.64, 0.96, 0.45, 0.78, 0.58, 0.36];

/**
 * 2D Pixel Brick Soundwave Equalizer for AI voice and user microphone input.
 */
export const AudioWaveVisualizer: React.FC<AudioWaveVisualizerProps> = ({
  mode,
  level = 0,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, level));

  return (
    <div
      className={`flex items-end justify-center gap-1.5 h-10 px-3 py-1.5 studio-panel ${className}`}
      aria-hidden="true"
    >
      {BAR_FACTORS.map((factor, idx) => {
        const isAi = mode === 'ai';
        const isUser = mode === 'user';

        const userHeightPct = isUser
          ? Math.max(20, Math.min(100, Math.round(20 + clamped * factor * 0.95)))
          : 22;

        const barColor = isAi
          ? idx % 3 === 0
            ? 'bg-[var(--accent-coral)]'
            : 'bg-[var(--accent-volt)]'
          : isUser
            ? 'bg-[var(--accent-volt)]'
            : 'bg-[var(--border-ink)]';

        return (
          <span
            key={idx}
            className={`w-2 border border-[var(--border-pop)] transition-[height] duration-75 ${barColor} ${
              isAi ? 'animate-kivo-bar' : ''
            }`}
            style={
              isAi
                ? {
                    height: `${Math.round(45 + factor * 50)}%`,
                    animationDelay: `${(idx % 5) * 90}ms`,
                  }
                : {
                    height: `${userHeightPct}%`,
                  }
            }
          />
        );
      })}
    </div>
  );
};
