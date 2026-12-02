// The shared control classes (src/components/dashboard/classes.ts), ready for touch screens. DESIGN.md §3.3 and §10:
// everything clickable is at least 44 × 44 px where the pointer is a finger. With a mouse nothing changes.
//
// Buttons that draw a shape (a fill or an outline) keep their look and get an invisible 44 px tap area around them,
// so a row of 32 px buttons stays a row of 32 px buttons. Icon buttons draw nothing until hovered, which a finger
// can't do, so they simply grow to 44 px. Menu rows grow to 44 px too.
//
// The stories, settings, notifications, mode and messages areas import from here instead of the dashboard's file,
// which belongs to its owner.
import * as base from "@/components/dashboard/classes";

export { MENU_CONTENT, MENU_SEPARATOR, SKELETON, TOOLTIP } from "@/components/dashboard/classes";

/**
 * A 44 × 44 px tap area on touch screens, centred on a control that looks smaller: an invisible box at least 44 px
 * each way, so a wide button keeps its width and only gains height. The control needs a position: `TAP` adds
 * `relative`; `TAP_AREA` alone is for a control that's already `absolute`.
 */
export const TAP_AREA =
  "pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-full " +
  "pointer-coarse:before:min-h-11 pointer-coarse:before:min-w-11 pointer-coarse:before:-translate-1/2 pointer-coarse:before:content-['']";
export const TAP = `relative ${TAP_AREA}`;

export const BTN_PRIMARY = `${base.BTN_PRIMARY} ${TAP}`;
export const BTN_SECONDARY = `${base.BTN_SECONDARY} ${TAP}`;
export const ICON_BTN = `${base.ICON_BTN} pointer-coarse:size-11`;
export const MENU_ITEM = `${base.MENU_ITEM} pointer-coarse:h-11`;
/** An icon button that has to keep its size (one placed absolutely, over something): the tap area instead. */
export const ICON_BTN_FIXED = `${base.ICON_BTN} ${TAP_AREA}`;
