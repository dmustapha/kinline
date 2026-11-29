// File: web/app/app/pledge/page.tsx
import { PledgeFlow } from "@/components/PledgeFlow";

export const metadata = { title: "Back someone's loan - Kinline" };

export default async function PledgePage({ searchParams }: { searchParams: Promise<{ borrower?: string }> }) {
  const { borrower } = await searchParams;
  return <PledgeFlow initialBorrower={borrower ?? ""} />;
}
