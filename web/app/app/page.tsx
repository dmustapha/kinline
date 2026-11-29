// File: web/app/app/page.tsx
import { redirect } from "next/navigation";

export default function AppHome(): never {
  redirect("/app/borrow");
}
