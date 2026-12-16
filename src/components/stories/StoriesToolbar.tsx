import { useRef, type KeyboardEvent } from "react";
import { Search } from "lucide-react";
import type { StoriesView } from "@/types/stories";
import { FilterPill, type FilterOption } from "@/components/dashboard/FilterPill";
import { PauseToggle } from "./PauseToggle";
import { BOARD_SHOWN } from "./hooks";
import { TAP } from "./controls";

interface StoriesToolbarProps {
  view: StoriesView;
  onView: (view: StoriesView) => void;
  query: string;
  onQuery: (query: string) => void;
  owner: string;
  ownerOptions: FilterOption<string>[];
  onOwner: (owner: string) => void;
  onClear: () => void;
}

// The Board tab is hidden while the board is (BOARD_SHOWN in hooks.ts); with one view left there are no tabs at all.
const VIEWS: { key: StoriesView; label: string }[] = [
  { key: "board" as const, label: "Board" },
  { key: "list" as const, label: "List" },
].filter((v) => BOARD_SHOWN || v.key !== "board");

/** Header row 2 (DESIGN.md §4.5): view tabs on the left (while there's more than one view), search and Owner on the
 *  right, on one hairline. */
export function StoriesToolbar({ view, onView, query, onQuery, owner, ownerOptions, onOwner, onClear }: StoriesToolbarProps) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // ← → move between the views (DESIGN.md §7.11).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + VIEWS.length) % VIEWS.length;
    onView(VIEWS[next].key);
    tabs.current[next]?.focus();
  };

  return (
    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 border-b border-border">
      {VIEWS.length > 1 && (
      <div role="tablist" aria-label="View" className="flex items-center gap-6">
        {VIEWS.map(({ key, label }, i) => {
          const selected = view === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="stories-view"
              tabIndex={selected ? 0 : -1}
              onClick={() => onView(key)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={`-mb-px inline-flex h-10 items-center border-b-2 text-sm font-medium transition-colors duration-(--duration-instant) ${
                selected ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2 pb-2">
        <label className="relative">
          <span className="sr-only">Search stories</span>
          <Search
            aria-hidden="true"
            size={14}
            strokeWidth={1.75}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                onQuery("");
              }
            }}
            placeholder="Search stories"
            autoComplete="off"
            className="h-7 w-44 rounded-full border border-border-control bg-card pr-3 pl-8 text-sm text-foreground pointer-coarse:h-11 pointer-coarse:text-base transition-[border-color,box-shadow,width] duration-(--duration-instant) hover:border-border-control-hover focus:w-56 focus:border-primary focus:shadow-focus focus:outline-none"
          />
        </label>

        <FilterPill name="Owner" value={owner} defaultValue="anyone" options={ownerOptions} onChange={onOwner} />

        {(query || owner !== "anyone") && (
          <button
            type="button"
            onClick={onClear}
            className={`${TAP} h-7 rounded-full px-2.5 text-sm text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-hover hover:text-foreground`}
          >
            Clear
          </button>
        )}

        {/* Stops the working marks turning (one-off moves still play); remembered for this viewer. */}
        <PauseToggle />
      </div>
    </div>
  );
}
