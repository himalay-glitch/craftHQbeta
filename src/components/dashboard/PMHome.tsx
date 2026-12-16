import { AskPM } from "@/components/ask/AskPM";
import { ConnectAccountsModal } from "@/components/connect-accounts";
import type { AskData } from "@/types/ask";
import { useConnectionSetup } from "./setup";

/**
 * The dashboard is the PM chat (Himalay, 16 Dec): you land on the PM, not on panels of numbers. The connect step
 * (Shubham's modal) still opens over it right after sign-in, so it lives in this island with the chat. Story links
 * open the story's own page (the page sends /dashboard?story=hq-21 there before the chat draws).
 */
export function PMHome({ data }: { data: AskData }) {
  const setup = useConnectionSetup();
  return (
    <>
      <AskPM data={data} />
      <ConnectAccountsModal open={setup.open} onClose={setup.close} />
    </>
  );
}
