// Soft tint plus dark initials. The colour is fixed per person (from their initials), never random.
// Dark (DESIGN-SYSTEM.md §3.1): the hue mixed into a night grey, with light initials, so faces don't glow.
const TINTS = [
  "bg-[#E3ECFD] text-[#1F57C3] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#1F57C3_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#1F57C3_45%,white)]",
  "bg-[#DDF3EA] text-[#1F6B4F] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#1F6B4F_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#1F6B4F_45%,white)]",
  "bg-[#FCEFD6] text-[#7A4A00] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#7A4A00_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#7A4A00_45%,white)]",
  "bg-[#EEE7FD] text-[#5B3FC4] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#5B3FC4_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#5B3FC4_45%,white)]",
  "bg-[#FCE4EC] text-[#A6264F] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#A6264F_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#A6264F_45%,white)]",
  "bg-[#DDF2F4] text-[#17646B] [html[data-theme=dark]_&]:bg-[color-mix(in_srgb,#17646B_30%,var(--night-850))] [html[data-theme=dark]_&]:text-[color-mix(in_srgb,#17646B_45%,white)]",
];

function tintFor(key: string) {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

const SIZE = { 20: "size-5 text-[9px]", 24: "size-6 text-[10px]", 28: "size-7 text-[11px]", 32: "size-8 text-xs" } as const;

/** `online`: a calm green dot at the bottom right (no pulse: a person online isn't a robot at work). The avatar is
 *  decorative, so whoever shows it says "online" in words too (an aria-label or screen-reader text). */
export function PersonAvatar({ initials, size = 20, online }: { initials: string; size?: keyof typeof SIZE; online?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex flex-none items-center justify-center rounded-full font-semibold tracking-[0.02em] ${SIZE[size]} ${tintFor(initials)}`}
    >
      {initials}
      {online && <span className={`absolute -right-0.5 -bottom-0.5 rounded-full bg-success ring-2 ring-card ${size === 32 ? "size-2.5" : "size-2"}`} />}
    </span>
  );
}
