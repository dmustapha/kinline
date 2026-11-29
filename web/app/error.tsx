// File: web/app/error.tsx
"use client";

import { Button, Notice } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="space-y-4">
      <Notice tone="bad" title="This page could not load">
        The network or the explorer did not answer. Nothing was sent from your wallet. Try again in a moment.
      </Notice>
      <details className="text-sm text-dim"><summary>Technical details</summary><code className="break-all text-xs">{error.message}</code></details>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
