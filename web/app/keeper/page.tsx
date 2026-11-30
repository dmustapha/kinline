// File: web/app/keeper/page.tsx
import { Card, Details, PageHead } from "@/components/ui";
import { REPO_URL } from "@/lib/config";

export const metadata = { title: "Run the keeper - Kinline" };

export default function KeeperPage() {
  return (
    <div className="mx-auto max-w-read space-y-6">
      <PageHead title="Run the keeper" lede={<>The keeper is a small script that watches pledges and presses three permissionless buttons: activate, rescue and release. It runs unarmed for now: a free GitHub Actions job is scheduled for one read-only pass every 5 minutes and presses nothing. GitHub runs schedules on a best-effort basis, and at submission the only pass on record was started by hand. Anyone can press Rescue by hand, and anyone can run the same script. At a 5 percent tip on cents-scale pledges the tip is dust, so no outside operator is expected and none is claimed.</>} />
      <Card plane="well">
        <pre className="overflow-x-auto text-text">{`git clone ${REPO_URL || "<repo>"} && cd kinline && pnpm install
cp .env.example .env     # set QIE_RPC_URL, KIN_VAULT_ADDRESS, DEPLOY_BLOCK, KEEPER_PRIVATE_KEY
pnpm --filter @kinline/keeper dry    # one pass, reads only, sends nothing
pnpm keeper                           # loop, one pass every 60 seconds`}</pre>
        <Details summary="What the log looks like">One JSON line per action: time, borrower, action, transaction, outcome. The key is never printed. A failed press is retried with a growing wait, per borrower.</Details>
      </Card>
    </div>
  );
}
