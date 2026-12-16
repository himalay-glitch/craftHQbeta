import { useState, useSyncExternalStore } from "react";
import { DropdownMenu } from "radix-ui";
import { Monitor, Moon, Sun } from "lucide-react";
import { ICON_BTN } from "@/components/dashboard/classes";
import { Tip } from "@/components/dashboard/Tip";

// A sun/moon toggle in the top bar, and Light | Dark | System in the account menu (DESIGN-SYSTEM.md §3.1, "Choosing the theme"). The choice lives in
// localStorage under the key BaseLayout's before-paint script reads, so the next page opens in it without a flash.
// That script also keeps "System" following the device while a page is open.
const KEY = "crafthq.theme";
type Theme = "light" | "dark" | "system";
const THEMES: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

function stored(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "dark" || t === "system" ? t : "light";
  } catch {
    return "light";
  }
}

function apply(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {}
  const root = document.documentElement;
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  // Every colour changes at once: without this, each element's own transition fades it on its own schedule.
  const still = document.createElement("style");
  still.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.append(still);
  root.dataset.theme = root.hasAttribute("data-light-only") || !dark ? "light" : "dark";
  requestAnimationFrame(() => requestAnimationFrame(() => still.remove()));
  // A `?theme=` link would win again on reload; the choice made here is the one to keep.
  const url = new URL(location.href);
  if (url.searchParams.has("theme")) {
    url.searchParams.delete("theme");
    history.replaceState(history.state, "", url);
  }
}

/** The menu only mounts while open, so the stored choice is read on the client, never during server rendering. */
export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(stored);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-1.5">
      <span id="theme-label" className="text-[14px] leading-5 text-[var(--tx)]">
        Theme
      </span>
      <DropdownMenu.RadioGroup
        aria-labelledby="theme-label"
        value={theme}
        onValueChange={(v) => {
          setTheme(v as Theme);
          apply(v as Theme);
        }}
        className="flex rounded-[8px] bg-field p-0.5"
      >
        {THEMES.map(({ id, label, icon: Icon }) => (
          <DropdownMenu.RadioItem
            key={id}
            value={id}
            // Stay open, so the change is seen and another choice is one click away.
            onSelect={(e) => e.preventDefault()}
            title={label}
            className={
              "flex h-7 cursor-pointer items-center gap-1 rounded-[6px] px-2 text-[12px] leading-4 text-[var(--tx2)] outline-none select-none " +
              "transition-colors duration-[120ms] hover:text-[var(--tx)] data-highlighted:text-[var(--tx)] " +
              "data-highlighted:ring-2 data-highlighted:ring-[var(--focus-ring)] " +
              "data-[state=checked]:bg-card data-[state=checked]:font-medium data-[state=checked]:text-[var(--tx)] " +
              "data-[state=checked]:shadow-[0_1px_2px_rgb(0_0_0/0.08)] data-[state=checked]:ring-1 data-[state=checked]:ring-[var(--ring)] " +
              "[html[data-theme=dark]_&]:data-[state=checked]:bg-[color-mix(in_srgb,white_14%,var(--overlay))]"
            }
          >
            <Icon aria-hidden="true" size={13} strokeWidth={1.75} />
            {label}
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </div>
  );
}

/** Whether the page is dark now, kept in step with <html data-theme> (the toggle, the menu, or System changing). */
const useDark = () =>
  useSyncExternalStore(
    (on) => {
      const watch = new MutationObserver(on);
      watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => watch.disconnect();
    },
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );

/** The top bar's one-click switch: flips to the other theme and keeps it, whatever was chosen before (System too). */
export function ThemeToggle() {
  const dark = useDark();
  return (
    <Tip label={dark ? "Light mode" : "Dark mode"} side="bottom">
      <button
        type="button"
        aria-label="Dark mode"
        aria-pressed={dark}
        onClick={() => apply(dark ? "light" : "dark")}
        // Phones have no room for it in the top bar; Light | Dark | System is in the account menu there.
        className={`${ICON_BTN} max-sm:hidden`}
      >
        {/* Both icons are in the HTML and CSS shows the right one, so it's right before hydration too. */}
        <Moon aria-hidden="true" size={18} strokeWidth={1.75} className="[html[data-theme=dark]_&]:hidden" />
        <Sun aria-hidden="true" size={18} strokeWidth={1.75} className="hidden [html[data-theme=dark]_&]:block" />
      </button>
    </Tip>
  );
}
