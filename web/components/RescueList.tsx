// File: web/components/RescueList.tsx
// /app/rescue: paste an address or pick from the borrowers that have a pledge (read from the census).
"use client";

import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { shortAddress } from "@/lib/format";
import { Button, Card, Field, Notice, Skeleton, inputClass } from "./ui";

export function RescueList() {
  const [text, setText] = useState("");
  const [list, setList] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/census.json").then((r) => r.json()).then((c: { kinline?: { pledgedBorrowers?: string[] } }) => setList(c.kinline?.pledgedBorrowers ?? [])).catch(() => { setFailed(true); setList([]); });
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Press Rescue on a live position</h1>
      <Card>
        <Field label="Borrower address"><input className={inputClass} value={text} onChange={(e) => setText(e.target.value.trim())} /></Field>
        <div className="mt-3"><Button disabled={!isAddress(text)} onClick={() => { window.location.href = `/rescue/${text}`; }}>Open this loan</Button></div>
      </Card>
      <Card>
        <p className="font-serif text-lg">Loans with a pledge</p>
        {list === null ? <Skeleton lines={2} /> : failed ? <Notice tone="warn">The list could not load. Paste an address above.</Notice> : list.length === 0 ? <p className="mt-2 text-sm text-dim">No loan has a pledge yet.</p> : (
          <ul className="mt-2 space-y-1">{list.map((a) => <li key={a}><a href={`/rescue/${a}`}>{shortAddress(a)}</a></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
