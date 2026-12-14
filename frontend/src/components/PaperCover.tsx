import { useId } from "react";

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h;
}

const PALETTES = [
  { bg1: "#091521", bg2: "#0c2536", glow: "#22d3ee", text: "#f0f9ff", sub: "#94a3b8" },
  { bg1: "#0c1917", bg2: "#0a2922", glow: "#34d399", text: "#ecfdf5", sub: "#a7f3d0" },
  { bg1: "#141124", bg2: "#1e1638", glow: "#818cf8", text: "#eef2ff", sub: "#c7d2fe" },
];

export function PaperCover({
  id,
  title,
  tags = [],
  lang = "zh",
  className = "",
}: {
  id: string;
  title: string;
  tags?: string[];
  lang?: string;
  className?: string;
}) {
  const palette = PALETTES[hashId(id) % PALETTES.length];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const isZh = lang === "zh";
  const shortTitle = title.length > (isZh ? 28 : 54) ? `${title.slice(0, isZh ? 27 : 52)}…` : title;

  return (
    <svg
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.bg1} />
          <stop offset="100%" stopColor={palette.bg2} />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="0.78" cy="0.22" r="0.85">
          <stop offset="0%" stopColor={palette.glow} stopOpacity="0.38" />
          <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#bg-${uid})`} />
      <rect width="320" height="180" fill={`url(#glow-${uid})`} />
      <rect x="16" y="16" width="66" height="18" rx="9" fill={palette.glow} opacity="0.18" />
      <text x="49" y="28.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={palette.glow}>
        {isZh ? "深度精读" : "DEEP DIVE"}
      </text>
      <text x="302" y="28" textAnchor="end" fontSize="9" fill={palette.sub} opacity="0.85">
        {id.replace("paper-", "arXiv:")}
      </text>
      <foreignObject x="16" y="48" width="288" height="88">
        <div
          style={{
            color: palette.text,
            fontSize: "15px",
            fontWeight: 650,
            lineHeight: 1.4,
            overflow: "hidden",
          }}
        >
          {shortTitle}
        </div>
      </foreignObject>
      {tags.slice(0, 2).map((t, i) => (
        <g key={i}>
          <rect x={16 + i * 108} y="146" width="100" height="20" rx="10" fill="#ffffff" opacity="0.1" />
          <text x={66 + i * 108} y="159.5" textAnchor="middle" fontSize="9.5" fill="#e2e8f0">
            {t.length > 12 ? `${t.slice(0, 11)}…` : t}
          </text>
        </g>
      ))}
    </svg>
  );
}
