import { cardThumbUrl } from "@/lib/staticPath";

/**
 * PaperFigurePlate — Gallery exhibition frame for real arXiv architecture figures (adapted from RobotWorld).
 * Prevents white-background academic diagrams from becoming a harsh edge-to-edge white wall on cards.
 */
export default function PaperFigurePlate({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  const resolved = cardThumbUrl(src);
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-950 p-2.5">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
      />
      <div className="relative flex h-full w-full items-center justify-center rounded-md bg-white/95 p-1.5 shadow-inner overflow-hidden">
        <img
          src={resolved}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    </div>
  );
}
