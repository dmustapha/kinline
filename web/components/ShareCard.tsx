// File: web/components/ShareCard.tsx
// Invite-your-backer card (E-3): one pledge link with the borrower prefilled, a WhatsApp button, copy, and a QR code.
// Everything is built in the browser from the address; nothing is sent anywhere until the borrower taps a button.
"use client";

import { useMemo, useState } from "react";
import { buildPledgeLink, buildQrModel, buildWhatsAppUrl } from "@/lib/share";
import { Button, Card, Notice, inputClass } from "./ui";

export function ShareCard({ borrower, origin }: { borrower: string; origin: string }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const built = useMemo(() => {
    try {
      const link = buildPledgeLink(origin, borrower);
      return { link, qr: buildQrModel(link), error: null };
    } catch (err) {
      return { link: null, qr: null, error: err instanceof Error ? err.message : "Could not build the invite link." };
    }
  }, [origin, borrower]);

  if (built.error || !built.link || !built.qr) return <Notice tone="warn" title="No invite link yet">{built.error}</Notice>;
  const { link, qr } = built;

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <Card id="invite-backer">
      <p className="font-serif text-lg">Invite someone to back your loan</p>
      <p className="mt-1 text-sm text-dim">
        Send this link to a person you trust. They open it, choose how much to pledge, and your loan has cover. The pledge is their gift: it can only repay your loan,
        part of it is spent if a rescue is needed, and the rest returns to them when you repay or after 30 days. This is a link, not a bond. Your QIE stays in your own QIELend position; Kinline never holds it.
      </p>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <svg role="img" aria-label="QR code for the invite link" viewBox={`0 0 ${qr.size} ${qr.size}`} className="size-40 shrink-0 rounded-lg bg-white" shapeRendering="crispEdges">
          <path d={qr.path} fill="#000" />
        </svg>
        <div className="min-w-0 flex-1 space-y-3">
          <input readOnly className={inputClass} value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
          <div className="flex flex-wrap gap-3">
            <a href={buildWhatsAppUrl(link)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-amber px-4 py-2 text-sm font-semibold text-ink no-underline transition hover:bg-[#ffc766] hover:text-ink">Send on WhatsApp</a>
            <Button variant="ghost" onClick={() => void onCopy()}>{copied === "yes" ? "Copied" : "Copy link"}</Button>
          </div>
          {copied === "failed" ? <p role="status" className="text-xs text-garnet">Your browser blocked copying. Select the link above and copy it by hand.</p> : null}
        </div>
      </div>
    </Card>
  );
}
