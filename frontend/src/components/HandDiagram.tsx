import React from "react";
import { SupportedGestureId } from "../types";

interface HandDiagramProps {
  gesture: SupportedGestureId;
  size?: number;
  className?: string;
}

/**
 * Animated custom SVG posture diagram for SIGNVERSE's custom game gestures.
 * Helps deaf/HoH players and adaptive assistance users visually align their hand.
 */
export const HandDiagram: React.FC<HandDiagramProps> = ({
  gesture,
  size = 76,
  className = "",
}) => {
  const stroke = "#22D3EE";
  const fill = "rgba(124, 58, 237, 0.35)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={className}
      aria-label={`${gesture} hand posture diagram`}
    >
      <circle
        cx="40"
        cy="40"
        r="36"
        fill="rgba(15, 23, 42, 0.85)"
        stroke="rgba(139, 92, 246, 0.45)"
        strokeWidth="2"
      />

      {gesture === "open_palm" && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" fill={fill}>
          <rect x="27" y="37" width="24" height="22" rx="7" />
          <line x1="27" y1="45" x2="17" y2="33" />
          <line x1="30" y1="37" x2="28" y2="17" />
          <line x1="36" y1="36" x2="36" y2="14" />
          <line x1="43" y1="36" x2="44" y2="16" />
          <line x1="49" y1="38" x2="53" y2="21" />
        </g>
      )}

      {gesture === "closed_fist" && (
        <g stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" fill="rgba(245, 158, 11, 0.28)">
          <rect x="25" y="30" width="28" height="26" rx="9" />
          <line x1="32" y1="30" x2="32" y2="41" />
          <line x1="39" y1="30" x2="39" y2="41" />
          <line x1="46" y1="30" x2="46" y2="41" />
          <path d="M25 42 Q38 46 47 41" fill="none" />
        </g>
      )}

      {gesture === "two_fingers" && (
        <g stroke="#C084FC" strokeWidth="2.5" strokeLinecap="round" fill="rgba(168, 85, 247, 0.3)">
          <rect x="27" y="38" width="24" height="21" rx="7" />
          <line x1="32" y1="38" x2="28" y2="15" />
          <line x1="40" y1="38" x2="44" y2="15" />
          <circle cx="46" cy="43" r="3" fill="#C084FC" />
          <circle cx="51" cy="45" r="2.5" fill="#C084FC" />
        </g>
      )}

      {gesture === "circular_motion" && (
        <g>
          <circle
            cx="40"
            cy="40"
            r="22"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          >
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 40 40"
              to="360 40 40"
              dur="3s"
              repeatCount="indefinite"
            />
          </circle>
          <polygon points="58,29 64,37 54,37" fill="#FDE68A" />
          <circle cx="40" cy="40" r="6" fill="#22D3EE" opacity="0.85" />
        </g>
      )}
    </svg>
  );
};
