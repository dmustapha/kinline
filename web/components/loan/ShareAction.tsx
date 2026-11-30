// File: web/components/loan/ShareAction.tsx
// The invite for a backer: this loan's own page, landing on the backer seat. Copy the link, or open WhatsApp with the
// plain message (lib/share.ts inviteMessage names the pledge as a gift). A link is not an on-chain relationship.
"use client";

import { useCallback, useEffect, useState } from "react";
import { buildWhatsAppUrl } from "@/lib/share";

export function loanLink(origin: string, borrower: string): string {
  return `${origin.replace(/\/+$/, "")}/loan/${borrower}#back`;
}

/** The copy action's label flips to "Link copied" for a few seconds; a blocked clipboard says so instead. */
export function useShareLink(borrower: string) {
  const [label, setLabel] = useState("Copy a link to this loan");
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(loanLink(window.location.origin, borrower));
      setLabel("Link copied");
    } catch {
      setLabel("Copy blocked: use the address bar");
    }
    window.setTimeout(() => setLabel("Copy a link to this loan"), 4000);
  }, [borrower]);
  return { label, copy };
}

export function WhatsAppLink({ borrower }: { borrower: string }) {
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;
  return <a href={buildWhatsAppUrl(loanLink(origin, borrower))} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm">Or send it on WhatsApp</a>;
}
