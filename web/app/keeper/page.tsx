// File: web/app/keeper/page.tsx
import { Card, Details } from "@/components/ui";
import { REPO_URL } from "@/lib/config";

export const metadata = { title: "Run the keeper - Kinline" };

export default function KeeperPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Run the keeper</h1>
      <p className="max-w-2xl text-dim">The keeper is a small script that watches pledges and presses three permissionless buttons: activate, rescue and release. It is run by the team through Dec 5. After that, anyone can run it or press Rescue by hand. At a 5 percent tip on cents-scale pledges the tip is dust, so no outside operator is expected and none is claimed.</p>
      <Card>
        <pre className="overflow-x-auto text-sm text-text">{`git clone ${REPO_URL || "<repo>"} && cd kinline && pnpm install
cp .env.example .env     # set QIE_RPC_URL, KIN_VAULT_ADDRESS, DEPLOY_BLOCK, KEEPER_PRIVATE_KEY
pnpm --filter @kinline/keeper dry    # one pass, reads only, sends nothing
pnpm keeper                           # loop, one pass every 60 seconds`}</pre>
        <Details summary="What the log looks like">One JSON line per action: time, borrower, action, transaction, outcome. The key is never printed. A failed press is retried with a growing wait, per borrower.</Details>
      </Card>
    </div>
  );
}
