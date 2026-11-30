// File: web/app/loading.tsx
import { Skeleton } from "@/components/ui";

export default function Loading() {
  return <div className="reserve-page"><Skeleton lines={4} /></div>; // reserves space: no footer jump (livetest L-4, CLS)
}
