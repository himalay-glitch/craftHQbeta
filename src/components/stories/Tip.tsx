import type { ReactElement, ReactNode } from "react";
import { Tooltip } from "radix-ui";
import styles from "./tip.module.css";

/**
 * The tooltip (DESIGN.md §7.8): inverse, caption text, at most 260 px wide. It opens after 500 ms on hover and at once
 * on keyboard focus, is announced as the trigger's description, and doesn't open on touch. It carries its own
 * provider, so it works in any island. With no label it is just its child.
 * Never the only place something important is said. Moves to src/components/ui/ in the shared-components PR
 * (DESIGN.md §15, decision 5).
 */
export function Tip({ label, side = "top", children }: { label?: ReactNode; side?: "top" | "bottom" | "left" | "right"; children: ReactElement }) {
  if (label === undefined || label === null || label === false || label === "") return children;
  return (
    <Tooltip.Provider delayDuration={500} skipDelayDuration={300}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className={`z-(--z-tooltip) max-w-65 rounded-md bg-inverse px-2 py-1 text-caption text-pretty text-on-inverse select-none ${styles.tip}`}
          >
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
