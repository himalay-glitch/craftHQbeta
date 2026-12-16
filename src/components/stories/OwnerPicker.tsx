import { DropdownMenu } from "radix-ui";
import { Check, UserRound, UserRoundX } from "lucide-react";
import type { Person } from "@/types/dashboard";
import { MENU_CONTENT, MENU_ITEM, MENU_SEPARATOR } from "./controls";
import { PersonAvatar } from "@/components/dashboard/PersonAvatar";
import { isOnline, seenText } from "./presence";

interface OwnerPickerProps {
  /** The owner's initials; none shows the dotted "no owner" circle. */
  owner?: string;
  people: Person[];
  viewerInitials: string;
  onChange: (initials: string | null) => void;
  /** "hq-58", so a screen reader knows which story the button is for. */
  storyLabel: string;
  size?: 20 | 24;
  /** Show the owner's name next to the avatar (the story page's Details). */
  withName?: boolean;
  /** The menu opened or closed (the board holds the card's lane while it's open). */
  onOpenChange?: (open: boolean) => void;
}

const RING = "rounded-full outline-offset-2 transition-shadow duration-(--duration-instant) hover:ring-2 hover:ring-border-control-hover data-[state=open]:ring-2 data-[state=open]:ring-primary";

/**
 * Who owns a story, and the way to change it: the avatar (or the dotted circle when nobody does) is a button
 * that opens the team. You first, then teammates, then "No owner".
 */
export function OwnerPicker({ owner, people, viewerInitials, onChange, storyLabel, size = 24, withName, onOpenChange }: OwnerPickerProps) {
  const ordered = [...people].sort((a, b) => Number(b.initials === viewerInitials) - Number(a.initials === viewerInitials));
  const current = people.find((p) => p.initials === owner);
  const name = current ? (current.initials === viewerInitials ? `${current.name} (you)` : current.name) : undefined;
  // Online now (the green dot), for the owner and for everyone in the menu, so an owner who's around is easy to pick.
  const ownerOnline = isOnline(owner);
  const dim = size === 20 ? "size-5" : "size-6";

  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger
        aria-label={owner ? `Owner of ${storyLabel}: ${name ?? owner}${ownerOnline ? ", online now" : ""}. Change owner` : `Add an owner to ${storyLabel}`}
        className={`group inline-flex max-w-full items-center gap-2 ${withName ? "-mx-1 rounded-md px-1 py-0.5 hover:bg-hover data-[state=open]:bg-hover" : RING}`}
      >
        {owner ? (
          <PersonAvatar initials={owner} size={size} online={ownerOnline} />
        ) : (
          <span
            aria-hidden="true"
            className={`flex ${dim} flex-none items-center justify-center rounded-full border border-dashed border-border-control-hover text-muted-foreground transition-colors duration-(--duration-instant) group-hover:border-solid group-hover:border-muted-foreground group-hover:text-foreground group-data-[state=open]:border-solid group-data-[state=open]:border-primary group-data-[state=open]:text-primary-strong`}
          >
            <UserRound size={size === 20 ? 11 : 12} strokeWidth={1.75} />
          </span>
        )}
        {withName && (
          <span className={`truncate text-sm ${owner ? "text-foreground" : "text-muted-foreground"}`}>{name ?? owner ?? "Add an owner"}</span>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} collisionPadding={8} className={MENU_CONTENT}>
          <DropdownMenu.Label className="px-2 pt-1.5 pb-1 text-caption text-muted-foreground">Owner</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={owner ?? ""} onValueChange={(v) => onChange(v || null)}>
            {ordered.map((p) => (
              <DropdownMenu.RadioItem key={p.id} value={p.initials} className={MENU_ITEM}>
                <PersonAvatar initials={p.initials} online={isOnline(p.initials)} />
                <span className="min-w-0 flex-1 truncate">
                  {p.name}
                  {p.initials === viewerInitials && <span className="text-muted-foreground"> (you)</span>}
                </span>
                {p.initials !== viewerInitials && seenText(p.initials) && (
                  <span className={`flex-none text-xs ${isOnline(p.initials) ? "text-success-ink" : "text-muted-foreground"}`}>
                    {isOnline(p.initials) ? "Online" : seenText(p.initials)?.replace("Last here ", "")}
                  </span>
                )}
                <span className="flex size-4 items-center justify-center">
                  <DropdownMenu.ItemIndicator>
                    <Check aria-hidden="true" size={16} strokeWidth={1.75} />
                  </DropdownMenu.ItemIndicator>
                </span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          {owner && (
            <>
              <DropdownMenu.Separator className={MENU_SEPARATOR} />
              <DropdownMenu.Item className={`${MENU_ITEM} text-muted-foreground`} onSelect={() => onChange(null)}>
                <UserRoundX aria-hidden="true" size={16} strokeWidth={1.75} />
                No owner
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
