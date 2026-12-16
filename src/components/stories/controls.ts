// The shared control classes (src/components/dashboard/classes.ts), ready for touch screens. DESIGN.md §3.3 and §10:
// everything clickable is at least 44 × 44 px where the pointer is a finger. With a mouse nothing changes.
//
// Buttons that draw a shape (a fill or an outline) keep their look and get an invisible 44 px tap area around them,
// so a row of 32 px buttons stays a row of 32 px buttons. Icon buttons draw nothing until hovered, which a finger
// can't do, so they simply grow to 44 px. Menu rows grow to 44 px too.
//
// The stories, settings, notifications, mode and messages areas import from here instead of the dashboard's file,
// which belongs to its owner. Every value is a DESIGN.md v0.4 token (16 Dec); they move to src/components/ui/ in the
// shared-components PR (§15, decision 5).
import styles from "./controls.module.css";

/** 32 px pill in CraftHQ blue: the one main action in a view (DESIGN.md §7.1). */
const BASE_PRIMARY =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 text-label whitespace-nowrap text-white " +
  "transition-colors duration-(--duration-instant) hover:bg-primary-hover active:translate-y-px active:bg-primary-active " +
  "disabled:cursor-default disabled:opacity-50 disabled:hover:bg-primary disabled:active:translate-y-0";

/** 32 px secondary pill: white, a 1 px control edge, foreground text (§7.1). */
const BASE_SECONDARY =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-border-control bg-card px-3.5 text-label " +
  "whitespace-nowrap text-foreground transition-colors duration-(--duration-instant) hover:border-border-control-hover " +
  "hover:bg-hover active:translate-y-px disabled:cursor-default disabled:opacity-50";

/** 32 px round icon button; always with an aria-label and a tooltip (§7.2). */
const BASE_ICON_BTN =
  "inline-flex size-8 flex-none items-center justify-center rounded-full text-muted-foreground transition-colors " +
  "duration-(--duration-instant) hover:bg-hover hover:text-foreground";

/** The app shell's control reset, for popovers portalled out of it and pages without it (controls.module.css). */
export const CONTROL_RESET = styles.reset;

/** A menu's container (§7.6): card, rounded-lg, the floating ring, 4 px padding, 180 to 320 px wide, at most 60vh. */
export const MENU_CONTENT = `${styles.menu} ${styles.reset} z-(--z-popover) max-h-[60vh] min-w-45 max-w-80 overflow-y-auto rounded-lg bg-card p-1 shadow-floating`;
/** A menu row (§7.6): 32 px, rounded-md, 8 px padding, body text, bg-hover when highlighted. */
const BASE_MENU_ITEM =
  "flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-body text-foreground outline-none select-none data-highlighted:bg-hover";
/** Groups split by a hairline with 4 px of space (§7.6). */
export const MENU_SEPARATOR = "my-1 h-px bg-border";
/** The dark tooltip (§7.8). Prefer the Tip component. */
export const TOOLTIP = "z-(--z-tooltip) max-w-65 rounded-md bg-inverse px-2 py-1 text-caption text-on-inverse select-none";
/** A grey placeholder block while loading (§6.8). */
export const SKELETON = `${styles.pulse} rounded-md bg-field`;

/**
 * A 44 × 44 px tap area on touch screens, centred on a control that looks smaller: an invisible box at least 44 px
 * each way, so a wide button keeps its width and only gains height. The control needs a position: `TAP` adds
 * `relative`; `TAP_AREA` alone is for a control that's already `absolute`.
 */
export const TAP_AREA =
  "pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full " +
  "pointer-coarse:before:min-h-11 pointer-coarse:before:min-w-11 pointer-coarse:before:-translate-1/2 pointer-coarse:before:content-['']";
export const TAP = `relative ${TAP_AREA}`;

export const BTN_PRIMARY = `${BASE_PRIMARY} ${TAP}`;
export const BTN_SECONDARY = `${BASE_SECONDARY} ${TAP}`;
export const ICON_BTN = `${BASE_ICON_BTN} pointer-coarse:size-11`;
export const MENU_ITEM = `${BASE_MENU_ITEM} pointer-coarse:h-11`;
/** An icon button that has to keep its size (one placed absolutely, over something): the tap area instead. */
export const ICON_BTN_FIXED = `${BASE_ICON_BTN} ${TAP_AREA}`;
