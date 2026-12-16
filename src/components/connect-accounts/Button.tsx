import type { ButtonHTMLAttributes } from "react";

import { Tip } from "@/components/stories/Tip";

/*
 * Buttons for the connect-accounts modal, following DESIGN.md §7.1 and §7.2. They live in this
 * area until decision 5 in DESIGN.md §15 settles where shared components go.
 */

/** "inverse" (GitHub's black) and "claude" (Claude's orange) are only for that provider's sign-in button. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "inverse" | "claude";
export type ButtonSize = "sm" | "md";

// Pills (DESIGN.md §7.1, §15 decision 14), label text, hover over --duration-instant.
const BASE =
  "inline-flex flex-none cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 " +
  "font-sans text-label whitespace-nowrap transition-colors duration-(--duration-instant) select-none " +
  "not-disabled:active:translate-y-px disabled:cursor-default disabled:opacity-50 pointer-coarse:h-11";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white not-disabled:hover:bg-primary-hover not-disabled:active:bg-primary-active",
  // White with a 1 px control edge (§7.1); the edge is a ring, so the button keeps its size.
  secondary: "bg-card text-foreground ring-1 ring-border-control ring-inset not-disabled:hover:bg-hover not-disabled:hover:ring-border-control-hover",
  ghost: "bg-transparent text-muted-foreground not-disabled:hover:bg-hover not-disabled:hover:text-foreground",
  // Only for the button that confirms a disconnect (DESIGN.md §7.2: the destructive action, never the default).
  danger: "bg-danger text-white not-disabled:hover:bg-danger-hover",
  inverse: "bg-inverse text-on-inverse not-disabled:hover:bg-inverse/85",
  // White text: the orange is deepened (see globals.css) so it passes 4.5:1.
  claude: "bg-brand-claude text-white not-disabled:hover:bg-brand-claude-hover",
};

/** sm is 28 px, for toolbars and rows; md is 32 px, the default; 44 px on touch screens (DESIGN.md §7.1). */
const SIZES: Record<ButtonSize, string> = {
  sm: "h-7 px-3",
  md: "h-8 px-3.5",
};

/** Classes for a button, or for a link that should look like one. */
export function buttonClasses(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className = "") {
  return `${BASE} ${SIZES[size]} ${VARIANTS[variant]} ${className}`.trim();
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant = "secondary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button {...props} type={type} className={buttonClasses(variant, size, className)} />;
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string };

/** An icon-only ghost button: a 32 px circle, 44 px on touch screens (DESIGN.md §7.2). `label` names it for screen
 *  readers and the tooltip. */
export function IconButton({ label, className = "", type = "button", ...props }: IconButtonProps) {
  return (
    <Tip label={label}>
      <button
        {...props}
        type={type}
        aria-label={label}
        className={
          "inline-flex size-8 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-transparent " +
          "text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-hover hover:text-foreground pointer-coarse:size-11 " +
          className
        }
      />
    </Tip>
  );
}
