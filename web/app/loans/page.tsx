// File: web/app/loans/page.tsx
// /loans: every open QIELend loan at its real health, under the rescue line first (replaces /app/rescue's list).
import { Suspense } from "react";
import { LoansBoard } from "./LoansBoard";

export const metadata = { title: "Loans near the line - Kinline" };

export default function LoansPage() {
  return (
    <Suspense>
      <LoansBoard />
    </Suspense>
  );
}
