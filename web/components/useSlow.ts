// File: web/components/useSlow.ts
// True once `loading` has lasted longer than `ms`, so a slow RPC shows "still trying" instead of a silent skeleton (F-19).
"use client";

import { useEffect, useState } from "react";

export const SLOW_TEXT = "QIE is slow to answer, still trying.";

export function useSlow(loading: boolean, ms = 8000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!loading) return;
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [loading, ms]);
  return slow;
}
