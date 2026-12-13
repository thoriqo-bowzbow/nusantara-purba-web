import React from 'react';
import { ClanId } from '../game/types';

interface ClanEmblemProps {
  clanId: ClanId;
  color: string;
  size?: number;
  className?: string;
}

/**
 * Crisp 16x16 pixel-art SVG totem emblem for each prehistoric Nusantara clan.
 */
export const ClanEmblem: React.FC<ClanEmblemProps> = ({
  clanId,
  color,
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Shield / Totem Stone Backing */}
      <rect x="1" y="1" width="14" height="14" fill="#14191D" />
      <rect x="1" y="1" width="14" height="1" fill={color} />
      <rect x="1" y="14" width="14" height="1" fill={color} />
      <rect x="1" y="1" width="1" height="14" fill={color} />
      <rect x="14" y="1" width="1" height="14" fill={color} />

      {clanId === 'sangiran' && (
        <>
          {/* Stegodon Curved Ivory Tusks & Spearhead */}
          <rect x="7" y="3" width="2" height="10" fill={color} />
          <rect x="6" y="4" width="4" height="2" fill="#F5B553" />
          {/* Left curved tusk */}
          <rect x="3" y="7" width="2" height="4" fill="#F3EFE6" />
          <rect x="4" y="10" width="3" height="2" fill="#F3EFE6" />
          <rect x="3" y="6" width="1" height="2" fill="#FFFFFF" />
          {/* Right curved tusk */}
          <rect x="11" y="7" width="2" height="4" fill="#F3EFE6" />
          <rect x="9" y="10" width="3" height="2" fill="#F3EFE6" />
          <rect x="12" y="6" width="1" height="2" fill="#FFFFFF" />
        </>
      )}

      {clanId === 'maros' && (
        <>
          {/* Ancient Maros Cave Ochre Handprint */}
          <rect x="5" y="7" width="6" height="5" fill={color} />
          <rect x="6" y="11" width="4" height="2" fill={color} />
          {/* Fingers */}
          <rect x="4" y="5" width="1" height="4" fill="#F5B553" />
          <rect x="6" y="3" width="1" height="4" fill="#F5B553" />
          <rect x="8" y="3" width="1" height="4" fill="#F5B553" />
          <rect x="10" y="4" width="1" height="4" fill="#F5B553" />
          <rect x="11" y="7" width="2" height="2" fill="#F5B553" />
        </>
      )}

      {clanId === 'bengawan' && (
        <>
          {/* Tropical Taro Leaf & River Wave */}
          <rect x="6" y="3" width="4" height="2" fill={color} />
          <rect x="4" y="5" width="8" height="4" fill={color} />
          <rect x="5" y="9" width="6" height="2" fill="#52C48A" />
          <rect x="7" y="4" width="2" height="6" fill="#A7F3D0" />
          {/* River ripple below */}
          <rect x="3" y="12" width="4" height="1" fill="#38BDF8" />
          <rect x="8" y="12" width="5" height="1" fill="#38BDF8" />
        </>
      )}

      {clanId === 'sampung' && (
        <>
          {/* Austronesian Outrigger Sailboat */}
          <rect x="7" y="3" width="1" height="8" fill="#E2E8F0" />
          <rect x="8" y="4" width="2" height="5" fill="#FDE6C4" />
          <rect x="10" y="6" width="2" height="3" fill="#F5B553" />
          {/* Hull & Outrigger */}
          <rect x="3" y="10" width="10" height="2" fill={color} />
          <rect x="4" y="11" width="8" height="1" fill="#7DD3FC" />
          <rect x="3" y="12" width="10" height="1" fill="#38BDF8" />
        </>
      )}
    </svg>
  );
};
