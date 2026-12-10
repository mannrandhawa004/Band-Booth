import type { ShapeId } from "../../shared/footer-data.js";

type Props = { shape: ShapeId; size?: number; className?: string };

export function ShapeIcon({ shape, size = 28, className }: Props) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 48 48",
    className,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (shape) {
    case "guitar":
      return (
        <svg {...common}>
          <path d="M18 16c-5 0-9 4-9 9s4 9 9 9 9-4 9-9-4-9-9-9Z" />
          <path d="M22 13c-3 0-5 2-5 5s2 5 5 5 5-2 5-5-2-5-5-5Z" />
          <path d="M29 20 40 9" />
          <path d="m37 9 5 5-3 3-5-5" />
          <circle cx="17" cy="26" r="2.4" />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <rect x="17" y="6" width="14" height="20" rx="7" />
          <path d="M24 26v10" />
          <path d="M16 36h16" />
          <path d="M13 20a11 11 0 0 0 22 0" />
        </svg>
      );
    case "drum":
      return (
        <svg {...common}>
          <ellipse cx="24" cy="16" rx="14" ry="6" />
          <path d="M10 16v14c0 3.3 6.3 6 14 6s14-2.7 14-6V16" />
          <path d="m10 20 8 5m20-5-8 5M10 27l8 5m20-5-8 5" />
        </svg>
      );
    case "speaker":
      return (
        <svg {...common}>
          <rect x="11" y="5" width="26" height="38" rx="4" />
          <circle cx="24" cy="17" r="5.5" />
          <circle cx="24" cy="32" r="3.5" />
        </svg>
      );
    case "cube":
      return (
        <svg {...common}>
          <path d="m24 5 15 8.5v18L24 40l-15-8.5v-18L24 5Z" />
          <path d="M9 13.5 24 22l15-8.5M24 22v18" />
        </svg>
      );
    case "headphones":
      return (
        <svg {...common}>
          <path d="M9 27v-3a15 15 0 0 1 30 0v3" />
          <rect x="6" y="24" width="9" height="15" rx="4" />
          <rect x="33" y="24" width="9" height="15" rx="4" />
        </svg>
      );
    case "thunder":
      return (
        <svg {...common}>
          <path d="M27 4 12 27h10l-2 17 16-24H25l2-16Z" />
        </svg>
      );
    case "star":
      return (
        <svg {...common}>
          <path d="m24 5 5.8 11.7L43 18.5l-9.5 9.3 2.3 13.2L24 34.8 12.2 41l2.3-13.2L5 18.5l13.2-1.8L24 5Z" />
        </svg>
      );
    case "disc":
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="18" />
          <circle cx="24" cy="24" r="5" />
          <circle cx="24" cy="24" r="11" strokeDasharray="1.5 4" />
        </svg>
      );
    case "note":
      return (
        <svg {...common}>
          <path d="M19 33V12l17-3v20" />
          <ellipse cx="14.5" cy="34" rx="5" ry="4" />
          <ellipse cx="31.5" cy="30" rx="5" ry="4" />
        </svg>
      );
    case "pick":
      return (
        <svg {...common}>
          <path d="M24 5c9 7 15 15 15 23 0 8-6 15-15 15S9 36 9 28C9 20 15 12 24 5Z" />
        </svg>
      );
    case "cassette":
      return (
        <svg {...common}>
          <rect x="5" y="12" width="38" height="24" rx="4" />
          <circle cx="17" cy="24" r="4" />
          <circle cx="31" cy="24" r="4" />
          <path d="M17 24h14M12 36l4-6h16l4 6" />
        </svg>
      );
    case "heart":
      return (
        <svg {...common}>
          <path d="M24 40S7 30 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 22-17 22Z" />
        </svg>
      );
    case "bolt":
      return (
        <svg {...common}>
          <path d="M26 4 13 26h8l-2 18 14-24h-8l1-16Z" />
        </svg>
      );
    case "cloud":
      return (
        <svg {...common}>
          <path d="M13 36a8 8 0 0 1-1-16 11 11 0 0 1 21-4 9 9 0 0 1 2 17.7" />
          <path d="M13 36h22" />
        </svg>
      );
    case "flower":
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="5" />
          <path d="M24 8c4 0 6 3 6 7v4M40 24c0 4-3 6-7 6h-4M24 40c-4 0-6-3-6-7v-4M8 24c0-4 3-6 7-6h4" />
        </svg>
      );
    case "triangle":
      return (
        <svg {...common}>
          <path d="M24 6 43 39H5L24 6Z" />
        </svg>
      );
    case "bean":
      return (
        <svg {...common}>
          <path d="M12 15c6-8 22-8 26 1 3 7-2 13-5 18-4 6-12 8-18 4-7-5-8-15-3-23Z" />
          <path d="M17 19c3-3 8-4 11-2" />
        </svg>
      );
    case "puff":
      return (
        <svg {...common}>
          <path d="M24 8c5 0 8 3 10 6 5 0 9 4 9 9 0 5-4 9-9 9-1 4-4 8-9 8s-8-4-9-8c-5 0-9-4-9-9 0-5 4-9 9-9 2-3 5-6 8-6Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="16" />
        </svg>
      );
  }
}
