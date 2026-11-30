// File: web/components/ShareCard.tsx
// Invite-your-backer card (E-3): one pledge link with the borrower prefilled, a WhatsApp button, copy, and a QR code.
// Everything is built in the browser from the address; nothing is sent anywhere until the borrower taps a button.
// Waterline styling (v2): the card opens with the borrower-to-backer link drawn as the harbour's own rope.
"use client";

import { useMemo, useState } from "react";
import { buildPledgeLink, buildQrModel, buildWhatsAppUrl } from "@/lib/share";
import { Button, Notice, inputClass } from "./ui";

/** The link this card makes: your float on the water, a rope up to the pier, and the one person who would tie it on. */
export function BackerLink({ muted = false }: { muted?: boolean }) {
  return (
    <figure role="img" aria-label="Your loan floats on the water. The invite lets one person tie a pledge to it, and to nothing else." className={`max-w-xl ${muted ? "opacity-75" : ""}`}>
      <svg viewBox="0 0 560 200" className="block h-auto w-full" aria-hidden="true">
        <rect x="40" y="18" width="480" height="12" rx="2" className="fill-pier stroke-line" />
        <rect x="44" y="30" width="12" height="170" className="fill-pile" />
        <rect x="504" y="30" width="12" height="170" className="fill-pile" />
        <path d="M56 132H504" className="stroke-emerald" strokeOpacity=".7" strokeWidth="1.2" />
        <path d="M56 158H504" className="stroke-garnet-rule" strokeWidth="1.4" />
        <path d="M56 186 C116 180 176 192 236 186 S356 180 416 186 S490 190 504 186 V200 H56Z" className="fill-deep" fillOpacity=".6" />
        <path d="M56 186 C116 180 176 192 236 186 S356 180 416 186 S490 190 504 186" fill="none" className="stroke-foam" strokeOpacity=".55" strokeWidth="1.3" />
        <text x="420" y="127" className="hb-label fill-emerald" fontSize="12.5">1.5 target</text>
        <text x="420" y="153" className="hb-label fill-garnet" fontSize="12.5">1.25 rescue line</text>
        <text x="420" y="181" className="hb-label fill-foam" fontSize="12.5">1.0 the water</text>
        <path d="M150 26 C 176 44, 176 62, 150 70" fill="none" className="stroke-rope" strokeWidth="4" strokeLinecap="round" strokeDasharray={muted ? "2 6" : undefined} />
        <circle cx="150" cy="24" r="8" className="fill-sodium stroke-sodium-deep" strokeWidth="1.5" />
        <g transform="translate(150 100)">
          <rect x="-15" y="-23" width="30" height="46" rx="15" className="fill-buoy-green stroke-emerald" strokeWidth="1.3" />
          <rect x="-15" y="-5" width="30" height="8" className="fill-text" opacity=".65" />
          <circle cy="-30" r="4.6" fill="none" className="stroke-emerald" strokeWidth="1.4" />
        </g>
        <text x="182" y="46" className="hb-label fill-text" fontSize="15" fontWeight="600">their pledge</text>
        <text x="276" y="46" className="hb-label fill-dim" fontSize="13">ties on here, to this loan only</text>
        <text x="182" y="104" className="hb-label fill-text" fontSize="15" fontWeight="600">your loan</text>
        <text x="258" y="104" className="hb-label fill-dim" fontSize="13">stays in your QIELend position</text>
      </svg>
    </figure>
  );
}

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
    <section id="invite-backer" className="grid items-start gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-5">
        <p className="text-sm text-emerald">Your loan is live</p>
        <h2 className="mt-2 text-3xl font-semibold text-text">Invite someone to back your loan</h2>
        <p className="mt-4 text-base text-dim">
          Send this link to a person you trust. They open it, choose how much to pledge, and your loan has cover. The pledge is their gift: it can only repay your loan,
          part of it is spent if a rescue is needed, and the rest returns to them when you repay or after 30 days. This is a link, not a bond. Your QIE stays in your own QIELend position; Kinline never holds it.
        </p>
        <div className="mt-6"><BackerLink /></div>
      </div>
      <div className="plate flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:p-9 lg:col-span-7">
        <svg role="img" aria-label="QR code for the invite link" viewBox={`0 0 ${qr.size} ${qr.size}`} className="size-44 shrink-0 rounded-xl bg-qr-paper p-2" shapeRendering="crispEdges">
          <path d={qr.path} className="fill-qr-ink" />
        </svg>
        <div className="min-w-0 flex-1 space-y-4">
          <label className="block">
            <span className="text-sm text-faint">Their link, with your address already in it</span>
            <input readOnly className={`${inputClass} mt-1.5`} value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
          </label>
          <div className="flex flex-wrap gap-3">
            <a href={buildWhatsAppUrl(link)} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg">Send on WhatsApp</a>
            <Button variant="ghost" size="lg" onClick={() => void onCopy()}>{copied === "yes" ? "Copied" : "Copy link"}</Button>
          </div>
          {copied === "failed" ? <p role="status" className="text-xs text-garnet">Your browser blocked copying. Select the link above and copy it by hand.</p> : null}
          <p className="text-sm text-faint">Built in your browser from your address. Nothing is sent until you tap a button.</p>
        </div>
      </div>
    </section>
  );
}
