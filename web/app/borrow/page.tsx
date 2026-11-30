// File: web/app/borrow/page.tsx
// /borrow: turn "I have QIE" into a capped loan in five checked steps, then hand off to the invite (IA.md 4.5).
// /app/borrow and /app redirect here (next.config.ts).
import { BorrowFlow } from "@/components/BorrowFlow";

export const metadata = { title: "Borrow dollars against QIE - Kinline" };

export default function BorrowPage() {
  return <BorrowFlow />;
}
