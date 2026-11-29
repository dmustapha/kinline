// File: web/app/rescue/[borrower]/page.tsx
import { isAddress, type Address } from "viem";
import { RescuePanel } from "@/components/RescuePanel";
import { Notice } from "@/components/ui";

export default async function RescuePage({ params }: { params: Promise<{ borrower: string }> }) {
  const { borrower } = await params;
  if (!isAddress(borrower)) return <Notice tone="bad" title="That is not an address">Open a rescue link that ends in a 42-character address starting with 0x.</Notice>;
  return <RescuePanel borrower={borrower as Address} />;
}
