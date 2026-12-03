import React from 'react';
import type { MouthShape } from '../../hooks/useLipSyncPlayer';

export type MascotExpression =
  | 'neutral'
  | 'greeting'
  | 'listening'
  | 'thinking'
  | 'impressed'
  | 'skeptical';

interface MascotAnimalProps {
  expression?: MascotExpression;
  mouthShape?: MouthShape;
  isSpeaking?: boolean;
  className?: string;
}

/**
 * Studio Fox-Cub ("Kivo") aligned to the neutral slate + Signal Volt palette.
 * Motion triggers only on active state transitions, with no idle infinite loops (R-19).
 */
export const MascotAnimal: React.FC<MascotAnimalProps> = ({
  expression = 'neutral',
  mouthShape = 'closed',
  isSpeaking = false,
  className = 'w-48 h-52 sm:w-56 sm:h-60',
}) => {
  const isGreeting = expression === 'greeting';
  const isListening = expression === 'listening';
  const isThinking = expression === 'thinking';
  const isImpressed = expression === 'impressed';
  const isSkeptical = expression === 'skeptical';

  const headAnimClass = isListening ? 'animate-kivo-nod' : '';

  const renderMouth = () => {
    switch (mouthShape) {
      case 'small':
        return (
          <ellipse
            cx="130"
            cy="126"
            rx="5.5"
            ry="4"
            fill="#1D232D"
            stroke="#0D0F12"
            strokeWidth="1.6"
          />
        );
      case 'round':
        return (
          <g>
            <ellipse
              cx="130"
              cy="127"
              rx="7.5"
              ry="8.5"
              fill="#1D232D"
              stroke="#0D0F12"
              strokeWidth="1.6"
            />
            <ellipse cx="130" cy="131" rx="4.5" ry="3" fill="#C4F82A" />
          </g>
        );
      case 'open':
        return (
          <g>
            <path
              d="M119 122 Q130 120 141 122 Q142 136 130 137 Q118 136 119 122 Z"
              fill="#1D232D"
              stroke="#0D0F12"
              strokeWidth="1.6"
            />
            <ellipse cx="130" cy="133" rx="6.5" ry="3.2" fill="#C4F82A" />
          </g>
        );
      case 'wide':
        return (
          <g>
            <path
              d="M116 123 Q130 121 144 123 Q144 133 130 133 Q116 133 116 123 Z"
              fill="#1D232D"
              stroke="#0D0F12"
              strokeWidth="1.6"
            />
            <ellipse cx="130" cy="130" rx="7" ry="2.4" fill="#C4F82A" />
          </g>
        );
      case 'teeth':
        return (
          <g>
            <path
              d="M118 122 Q130 120 142 122 Q141 134 130 134 Q119 134 118 122 Z"
              fill="#1D232D"
              stroke="#0D0F12"
              strokeWidth="1.6"
            />
            <path
              d="M120 122 Q130 121 140 122 L139 126 Q130 127 121 126 Z"
              fill="#F3F4F6"
            />
          </g>
        );
      case 'closed':
      default:
        return isSkeptical ? (
          <path
            d="M122 126 Q131 124 139 127"
            fill="none"
            stroke="#0D0F12"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M120 124 Q130 132 140 124"
            fill="none"
            stroke="#0D0F12"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        );
    }
  };

  const pupilOffsetX = isThinking ? 3 : isSkeptical ? -3 : 0;
  const pupilOffsetY = isThinking ? -3.5 : 0;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      role="img"
      aria-label={`Maskot Kivo berekspresi ${expression}${isSpeaking ? ' sedang berbicara' : ''}`}
    >
      {isThinking && (
        <div className="absolute -top-1 right-4 flex flex-col items-end gap-1 pointer-events-none">
          <div className="px-2.5 py-1 rounded-md studio-card text-xs font-semibold">
            Hmm...
          </div>
          <span className="w-2.5 h-2.5 rounded-full studio-card mr-3" />
          <span className="w-1.5 h-1.5 rounded-full studio-card mr-5" />
        </div>
      )}

      <svg
        width="260"
        height="280"
        viewBox="0 0 260 280"
        className="w-full h-full overflow-visible"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ellipse
          cx="130"
          cy="264"
          rx="58"
          ry="10"
          fill="#6E7889"
          opacity="0.25"
        />

        <g>
          {/* Tail */}
          <g transform={isImpressed ? 'rotate(-8 175 205)' : 'rotate(0 175 205)'}>
            <path
              d="M168 212 C210 210 228 175 214 150 C203 132 183 142 180 165 C177 182 168 195 162 204 Z"
              fill="#334155"
              stroke="#0D0F12"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M204 143 C214 147 220 162 213 175 C206 168 200 163 194 162 C197 152 200 146 204 143 Z"
              fill="#F3F4F6"
            />
          </g>

          {/* Feet */}
          <g>
            <ellipse
              cx="104"
              cy="252"
              rx="18"
              ry="10"
              fill="#1E293B"
              stroke="#0D0F12"
              strokeWidth="2.4"
            />
            <ellipse
              cx="156"
              cy="252"
              rx="18"
              ry="10"
              fill="#1E293B"
              stroke="#0D0F12"
              strokeWidth="2.4"
            />
            <ellipse cx="104" cy="254" rx="9" ry="4.5" fill="#C4F82A" />
            <ellipse cx="156" cy="254" rx="9" ry="4.5" fill="#C4F82A" />
          </g>

          {/* Torso */}
          <g>
            <path
              d="M80 170 C76 218 88 248 130 248 C172 248 184 218 180 170 C177 146 156 138 130 138 C104 138 83 146 80 170 Z"
              fill="#475569"
              stroke="#0D0F12"
              strokeWidth="2.4"
            />
            <path
              d="M96 178 C94 214 105 236 130 236 C155 236 166 214 164 178 C161 158 147 150 130 150 C113 150 99 158 96 178 Z"
              fill="#F3F4F6"
            />
            {/* Signal Volt Bowtie */}
            <g transform="translate(130, 154)">
              <path
                d="M-16 -7 L0 0 L-16 7 Z"
                fill="#C4F82A"
                stroke="#0D0F12"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M16 -7 L0 0 L16 7 Z"
                fill="#C4F82A"
                stroke="#0D0F12"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="0" r="4.5" fill="#C4F82A" stroke="#0D0F12" strokeWidth="1.8" />
            </g>
          </g>

          {/* Left Arm */}
          <g>
            {isImpressed ? (
              <path
                d="M84 166 C62 150 52 130 62 120 C70 112 82 126 90 148"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : isSkeptical ? (
              <path
                d="M84 164 C60 174 58 198 86 202 C92 202 94 192 86 188"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M84 164 C66 182 66 206 78 212 C88 216 94 202 90 184"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Right Arm */}
          <g>
            {isGreeting ? (
              <g className="animate-kivo-wave">
                <path
                  d="M176 166 C200 144 214 116 202 106 C192 98 178 118 170 146"
                  fill="#334155"
                  stroke="#0D0F12"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="201" cy="109" r="7" fill="#F3F4F6" stroke="#0D0F12" strokeWidth="2" />
              </g>
            ) : isImpressed ? (
              <path
                d="M176 166 C198 150 208 130 198 120 C190 112 178 126 170 148"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : isSkeptical ? (
              <path
                d="M176 164 C200 174 202 198 174 202 C168 202 166 192 174 188"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : isThinking ? (
              <g>
                <path
                  d="M176 168 C192 162 184 142 152 138 C144 137 142 146 150 149 C168 153 172 162 170 170"
                  fill="#334155"
                  stroke="#0D0F12"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="147" cy="142" r="6.5" fill="#F3F4F6" stroke="#0D0F12" strokeWidth="2" />
              </g>
            ) : (
              <path
                d="M176 164 C194 182 194 206 182 212 C172 216 166 202 170 184"
                fill="#334155"
                stroke="#0D0F12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Head */}
          <g className={headAnimClass}>
            <path
              d="M78 72 L64 26 L106 48 Z"
              fill="#334155"
              stroke="#0D0F12"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M80 64 L71 36 L98 51 Z" fill="#C4F82A" />

            <path
              d="M182 72 L196 26 L154 48 Z"
              fill="#334155"
              stroke="#0D0F12"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M180 64 L189 36 L162 51 Z" fill="#C4F82A" />

            <path
              d="M66 96 C66 56 94 42 130 42 C166 42 194 56 194 96 C194 130 166 146 130 146 C94 146 66 130 66 96 Z"
              fill="#475569"
              stroke="#0D0F12"
              strokeWidth="2.4"
            />

            <path
              d="M69 102 C78 94 96 96 112 110 C122 118 124 140 130 144 C94 144 70 128 69 102 Z"
              fill="#F3F4F6"
            />
            <path
              d="M191 102 C182 94 164 96 148 110 C138 118 136 140 130 144 C166 144 190 128 191 102 Z"
              fill="#F3F4F6"
            />

            {/* Eyebrows */}
            <path
              d={isSkeptical ? 'M90 73 Q102 64 114 71' : 'M91 75 Q102 71 113 75'}
              fill="none"
              stroke="#0D0F12"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d={isSkeptical ? 'M147 77 Q158 77 169 75' : 'M147 75 Q158 71 169 75'}
              fill="none"
              stroke="#0D0F12"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* Eyes */}
            {isImpressed ? (
              <g>
                <path
                  d="M90 94 Q102 82 114 94"
                  fill="none"
                  stroke="#0D0F12"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  d="M146 94 Q158 82 170 94"
                  fill="none"
                  stroke="#0D0F12"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <g>
                <circle cx="102" cy="92" r="13" fill="#FFFFFF" stroke="#0D0F12" strokeWidth="2" />
                <circle cx={102 + pupilOffsetX} cy={92 + pupilOffsetY} r="7.5" fill="#0D0F12" />
                <circle cx={105 + pupilOffsetX} cy={88 + pupilOffsetY} r="2.8" fill="#FFFFFF" />

                <circle cx="158" cy="92" r="13" fill="#FFFFFF" stroke="#0D0F12" strokeWidth="2" />
                <circle cx={158 + pupilOffsetX} cy={92 + pupilOffsetY} r="7.5" fill="#0D0F12" />
                <circle cx={161 + pupilOffsetX} cy={88 + pupilOffsetY} r="2.8" fill="#FFFFFF" />
              </g>
            )}

            {/* Nose */}
            <ellipse cx="130" cy="110" rx="6.5" ry="4.5" fill="#0D0F12" />
            <ellipse cx="128" cy="108.5" rx="2" ry="1" fill="#A9B2C0" opacity="0.7" />

            {renderMouth()}
          </g>
        </g>
      </svg>
    </div>
  );
};
