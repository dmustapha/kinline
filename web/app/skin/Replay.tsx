// File: web/app/skin/Replay.tsx
// Review aid for /skin: remounts its children so a critic can watch a one-shot settle again. Not used on the user path.
"use client";

import { useState, type ReactNode } from "react";

export function Replay({ children }: { children: ReactNode }) {
  const [n, setN] = useState(0);
  return (
    <div>
      <div key={n}>{children}</div>
      <button type="button" onClick={() => setN((v) => v + 1)}
        className="mt-4 inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-sm text-text hover:border-sodium hover:text-sodium">
        Replay the settle
      </button>
    </div>
  );
}
