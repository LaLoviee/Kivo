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
 * 2D Pixel Art / LEGO-proportion Studio Fox ("Kivo") rendered on a 36x40 crisp pixel grid.
 * Preserves expression & mouthShape lip-sync props with prefers-reduced-motion support.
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

  const pupilShiftX = isThinking ? 1 : isSkeptical ? -1 : 0;
  const pupilShiftY = isThinking ? -1 : 0;

  const renderMouth = () => {
    switch (mouthShape) {
      case 'small':
        return (
          <g>
            <rect x="17" y="16" width="2" height="2" fill="#14161D" />
          </g>
        );
      case 'round':
        return (
          <g>
            <rect x="16" y="15" width="4" height="3" fill="#14161D" />
            <rect x="17" y="17" width="2" height="1" fill="#FF5E5B" />
          </g>
        );
      case 'open':
        return (
          <g>
            <rect x="15" y="15" width="6" height="3" fill="#14161D" />
            <rect x="16" y="17" width="4" height="1" fill="#FF5E5B" />
          </g>
        );
      case 'wide':
        return (
          <g>
            <rect x="14" y="15" width="8" height="3" fill="#14161D" />
            <rect x="16" y="17" width="4" height="1" fill="#FF5E5B" />
          </g>
        );
      case 'teeth':
        return (
          <g>
            <rect x="15" y="15" width="6" height="3" fill="#14161D" />
            <rect x="16" y="15" width="4" height="1" fill="#FFFDF5" />
          </g>
        );
      case 'closed':
      default:
        if (isSkeptical) {
          return (
            <g>
              <rect x="16" y="16" width="3" height="1" fill="#14161D" />
              <rect x="19" y="15" width="2" height="1" fill="#14161D" />
            </g>
          );
        }
        return (
          <g>
            <rect x="15" y="15" width="1" height="1" fill="#14161D" />
            <rect x="16" y="16" width="4" height="1" fill="#14161D" />
            <rect x="20" y="15" width="1" height="1" fill="#14161D" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      role="img"
      aria-label={`Maskot piksel Kivo berekspresi ${expression}${isSpeaking ? ' sedang berbicara' : ''}`}
    >
      {isThinking && (
        <div className="absolute -top-1 right-1 flex flex-col items-end gap-1 pointer-events-none z-10">
          <div className="px-2 py-1 studio-card-sm font-display text-xs font-bold">
            Hmm...
          </div>
          <span className="w-2 h-2 bg-[var(--bg-card)] border border-[var(--border-ink)] mr-3" />
          <span className="w-1.5 h-1.5 bg-[var(--bg-card)] border border-[var(--border-ink)] mr-5" />
        </div>
      )}

      <svg
        width="252"
        height="280"
        viewBox="0 0 36 40"
        shapeRendering="crispEdges"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground Pixel Shadow */}
        <rect x="8" y="38" width="20" height="2" fill="#14161D" opacity="0.25" />

        {/* Impressed Pixel Sparkles */}
        {isImpressed && (
          <g>
            <rect x="3" y="9" width="1" height="3" fill="#C4F82A" />
            <rect x="2" y="10" width="3" height="1" fill="#C4F82A" />
            <rect x="32" y="7" width="1" height="3" fill="#FF5E5B" />
            <rect x="31" y="8" width="3" height="1" fill="#FF5E5B" />
          </g>
        )}

        {/* Speaking Pixel Sound Blocks */}
        {isSpeaking && (
          <g>
            <rect x="29" y="14" width="1" height="3" fill="#C4F82A" />
            <rect x="31" y="13" width="1" height="5" fill="#FF5E5B" />
            <rect x="33" y="14" width="1" height="3" fill="#C4F82A" />
          </g>
        )}

        {/* Stepped Pixel Fox Tail */}
        <g transform={isImpressed ? 'translate(0, -2)' : undefined}>
          <rect x="25" y="27" width="3" height="3" fill="#14161D" />
          <rect x="27" y="24" width="5" height="5" fill="#14161D" />
          <rect x="29" y="21" width="5" height="5" fill="#14161D" />
          <rect x="26" y="27" width="2" height="2" fill="#D95532" />
          <rect x="28" y="25" width="3" height="3" fill="#FF784F" />
          <rect x="30" y="22" width="3" height="3" fill="#FFFDF5" />
          <rect x="30" y="22" width="2" height="1" fill="#FFFFFF" />
        </g>

        {/* Legs & LEGO-Brick Pixel Sneakers */}
        <g>
          {/* Legs */}
          <rect x="12" y="31" width="4" height="4" fill="#14161D" />
          <rect x="13" y="31" width="2" height="4" fill="#252B38" />
          <rect x="20" y="31" width="4" height="4" fill="#14161D" />
          <rect x="21" y="31" width="2" height="4" fill="#252B38" />

          {/* Left Sneaker Brick */}
          <rect x="10" y="35" width="7" height="4" fill="#14161D" />
          <rect x="11" y="36" width="5" height="1" fill="#FFFDF5" />
          <rect x="11" y="36" width="1" height="1" fill="#FF5E5B" />
          <rect x="11" y="37" width="5" height="1" fill="#C4F82A" />

          {/* Right Sneaker Brick */}
          <rect x="19" y="35" width="7" height="4" fill="#14161D" />
          <rect x="20" y="36" width="5" height="1" fill="#FFFDF5" />
          <rect x="24" y="36" width="1" height="1" fill="#FF5E5B" />
          <rect x="20" y="37" width="5" height="1" fill="#C4F82A" />
        </g>

        {/* Blocky LEGO Studio Hoodie Torso */}
        <g>
          <rect x="10" y="20" width="16" height="12" fill="#14161D" />
          <rect x="11" y="21" width="14" height="10" fill="#252B38" />
          {/* Top-left brick bevel */}
          <rect x="11" y="21" width="14" height="1" fill="#353E52" />
          <rect x="11" y="21" width="1" height="10" fill="#353E52" />
          {/* Bottom-right brick shadow */}
          <rect x="11" y="30" width="14" height="1" fill="#181C24" />
          <rect x="24" y="21" width="1" height="10" fill="#181C24" />

          {/* Hoodie Pocket */}
          <rect x="13" y="27" width="10" height="3" fill="#181C24" />
          <rect x="14" y="28" width="8" height="1" fill="#252B38" />

          {/* Signal Volt Drawstrings */}
          <rect x="15" y="21" width="1" height="3" fill="#C4F82A" />
          <rect x="20" y="21" width="1" height="3" fill="#C4F82A" />

          {/* Chest Volt Brick Patch */}
          <rect x="16" y="22" width="4" height="4" fill="#C4F82A" />
          <rect x="17" y="23" width="2" height="2" fill="#14161D" />
        </g>

        {/* Left Articulated Pixel Arm */}
        <g>
          {isImpressed ? (
            <g>
              <rect x="6" y="15" width="4" height="7" fill="#14161D" />
              <rect x="7" y="16" width="2" height="5" fill="#252B38" />
              <rect x="6" y="13" width="4" height="3" fill="#14161D" />
              <rect x="7" y="14" width="2" height="1" fill="#FFFDF5" />
            </g>
          ) : isSkeptical ? (
            <g>
              <rect x="6" y="21" width="4" height="5" fill="#14161D" />
              <rect x="7" y="22" width="2" height="3" fill="#252B38" />
              <rect x="8" y="24" width="3" height="2" fill="#FFFDF5" />
            </g>
          ) : (
            <g>
              <rect x="7" y="21" width="4" height="7" fill="#14161D" />
              <rect x="8" y="22" width="2" height="5" fill="#252B38" />
              <rect x="8" y="26" width="2" height="2" fill="#FFFDF5" />
            </g>
          )}
        </g>

        {/* Right Articulated Pixel Arm */}
        <g>
          {isGreeting ? (
            <g className="animate-kivo-wave">
              <rect x="26" y="14" width="4" height="8" fill="#14161D" />
              <rect x="27" y="15" width="2" height="6" fill="#252B38" />
              <rect x="26" y="12" width="4" height="3" fill="#14161D" />
              <rect x="27" y="13" width="2" height="1" fill="#FFFDF5" />
            </g>
          ) : isImpressed ? (
            <g>
              <rect x="26" y="15" width="4" height="7" fill="#14161D" />
              <rect x="27" y="16" width="2" height="5" fill="#252B38" />
              <rect x="26" y="13" width="4" height="3" fill="#14161D" />
              <rect x="27" y="14" width="2" height="1" fill="#FFFDF5" />
            </g>
          ) : isSkeptical ? (
            <g>
              <rect x="26" y="21" width="4" height="5" fill="#14161D" />
              <rect x="27" y="22" width="2" height="3" fill="#252B38" />
              <rect x="25" y="24" width="3" height="2" fill="#FFFDF5" />
            </g>
          ) : isThinking ? (
            <g>
              <rect x="25" y="21" width="4" height="5" fill="#14161D" />
              <rect x="26" y="22" width="2" height="3" fill="#252B38" />
              <rect x="21" y="19" width="5" height="3" fill="#14161D" />
              <rect x="22" y="20" width="3" height="1" fill="#252B38" />
              <rect x="19" y="18" width="3" height="3" fill="#14161D" />
              <rect x="20" y="19" width="2" height="1" fill="#FFFDF5" />
            </g>
          ) : (
            <g>
              <rect x="25" y="21" width="4" height="7" fill="#14161D" />
              <rect x="26" y="22" width="2" height="5" fill="#252B38" />
              <rect x="26" y="26" width="2" height="2" fill="#FFFDF5" />
            </g>
          )}
        </g>

        {/* Pixel LEGO Head, Ears, Headphones & Visor */}
        <g className={headAnimClass}>
          {/* Headphone Top Arch with LEGO Studs */}
          <rect x="10" y="3" width="16" height="3" fill="#14161D" />
          <rect x="11" y="4" width="14" height="1" fill="#353E52" />
          <rect x="14" y="2" width="3" height="1" fill="#C4F82A" />
          <rect x="19" y="2" width="3" height="1" fill="#C4F82A" />

          {/* Pixel Fox Ears */}
          <rect x="8" y="3" width="4" height="5" fill="#14161D" />
          <rect x="9" y="4" width="2" height="3" fill="#FF784F" />
          <rect x="10" y="5" width="1" height="2" fill="#C4F82A" />

          <rect x="24" y="3" width="4" height="5" fill="#14161D" />
          <rect x="25" y="4" width="2" height="3" fill="#FF784F" />
          <rect x="25" y="5" width="1" height="2" fill="#C4F82A" />

          {/* Main Head Brick */}
          <rect x="8" y="6" width="20" height="14" fill="#14161D" />
          <rect x="9" y="7" width="18" height="12" fill="#FF784F" />
          {/* Head highlight & shadow pixels */}
          <rect x="9" y="7" width="18" height="1" fill="#FF9A76" />
          <rect x="9" y="18" width="18" height="1" fill="#D95532" />

          {/* Cream Cheek / Muzzle */}
          <rect x="9" y="14" width="18" height="5" fill="#FFFDF5" />
          <rect x="11" y="13" width="14" height="2" fill="#FFFDF5" />
          <rect x="16" y="12" width="4" height="2" fill="#FFFDF5" />

          {/* Signal Volt Pixel Visor */}
          <rect x="10" y="7" width="16" height="2" fill="#C4F82A" />
          <rect x="12" y="7" width="4" height="1" fill="#FFFDF5" />

          {/* Cheek Blush Pixels */}
          <rect x="10" y="15" width="2" height="1" fill="#FF5E5B" />
          <rect x="24" y="15" width="2" height="1" fill="#FF5E5B" />

          {/* Pixel Eyebrows */}
          <rect
            x="11"
            y={isSkeptical ? 9 : 10}
            width="4"
            height="1"
            fill="#14161D"
          />
          <rect x="21" y="10" width="4" height="1" fill="#14161D" />

          {/* Pixel Eyes */}
          {isImpressed ? (
            <g>
              <rect x="11" y="12" width="1" height="1" fill="#14161D" />
              <rect x="12" y="11" width="2" height="1" fill="#14161D" />
              <rect x="14" y="12" width="1" height="1" fill="#14161D" />

              <rect x="21" y="12" width="1" height="1" fill="#14161D" />
              <rect x="22" y="11" width="2" height="1" fill="#14161D" />
              <rect x="24" y="12" width="1" height="1" fill="#14161D" />
            </g>
          ) : (
            <g>
              {/* Left Eye */}
              <rect x="11" y="11" width="4" height="3" fill="#FFFFFF" />
              <rect
                x={12 + pupilShiftX}
                y={12 + pupilShiftY}
                width="2"
                height="2"
                fill="#14161D"
              />
              <rect
                x={12 + pupilShiftX}
                y={12 + pupilShiftY}
                width="1"
                height="1"
                fill="#FFFFFF"
              />

              {/* Right Eye */}
              <rect x="21" y="11" width="4" height="3" fill="#FFFFFF" />
              <rect
                x={22 + pupilShiftX}
                y={12 + pupilShiftY}
                width="2"
                height="2"
                fill="#14161D"
              />
              <rect
                x={22 + pupilShiftX}
                y={12 + pupilShiftY}
                width="1"
                height="1"
                fill="#FFFFFF"
              />
            </g>
          )}

          {/* Pixel Nose */}
          <rect x="17" y="14" width="2" height="1" fill="#14161D" />

          {/* Lip-Sync Mouth */}
          {renderMouth()}

          {/* Left & Right Chunky LEGO Earcup Bricks */}
          <rect x="5" y="10" width="4" height="6" fill="#14161D" />
          <rect x="6" y="11" width="2" height="4" fill="#C4F82A" />
          <rect x="6" y="12" width="1" height="2" fill="#FF5E5B" />

          <rect x="27" y="10" width="4" height="6" fill="#14161D" />
          <rect x="28" y="11" width="2" height="4" fill="#C4F82A" />
          <rect x="29" y="12" width="1" height="2" fill="#FF5E5B" />

          {/* Pixel Mic Boom */}
          <rect x="24" y="16" width="4" height="1" fill="#14161D" />
          <rect
            x="22"
            y="16"
            width="2"
            height="1"
            fill={isSpeaking ? '#C4F82A' : '#353E52'}
          />
        </g>
      </svg>
    </div>
  );
};
