// File: web/components/Mark.tsx
// The Kinline mark, "Held Float" (Dami's pick): the loan float in cream, held from above by one sodium line (the backer),
// over the garnet 1.25 rescue rule. Same drawing as app/icon.svg and public/logo.svg (64 grid). The band is a mask, its id
// comes from useId so two marks on a page never collide.
import { useId } from "react";

export function KinlineMark({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={className}>
      <defs>
        <mask id={`${id}b`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="white" />
          <rect x="20" y="30.6" width="24" height="3.8" fill="black" />
        </mask>
      </defs>
      <path d="M32 5V20" className="stroke-sodium" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="21" y="19" width="22" height="27" rx="11" className="fill-text" mask={`url(#${id}b)`} />
      <path d="M12 54H52" className="stroke-garnet" strokeWidth="3.8" strokeLinecap="round" />
    </svg>
  );
}
