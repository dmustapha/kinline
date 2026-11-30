// File: web/components/Mark.tsx
// The Kinline mark, "Tag K": the cream stem is the loan, the sodium cord is the backer's line, and the tag threaded on the
// cord is the named pledge. Same drawing as app/icon.svg and public/logo.svg (drawn on a 64 grid). The gap around the tag
// is a mask so the tag reads as threaded, not pasted; ids come from useId so two marks on a page never collide.
import { useId } from "react";

export function KinlineMark({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const tag = `M0 -6.5 H19 a3 3 0 0 1 3 3 V3.5 a3 3 0 0 1 -3 3 H0 a6.5 6.5 0 0 1 0 -13 Z`;
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={className}>
      <defs>
        <path id={`${id}t`} d={tag} transform="translate(29.5 37) rotate(45)" />
        <mask id={`${id}g`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="white" />
          <use href={`#${id}t`} fill="black" stroke="black" strokeWidth="3.6" />
        </mask>
        <mask id={`${id}e`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="white" />
          <circle cx="29.5" cy="37" r="2.3" fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${id}g)`}>
        <path d="M29.5 37 L45.5 12" className="stroke-sodium" strokeWidth="4.4" strokeLinecap="round" fill="none" />
        <rect x="15" y="11" width="8" height="42" rx="1.5" className="fill-text" />
      </g>
      <use href={`#${id}t`} className="fill-sodium" mask={`url(#${id}e)`} />
      <circle cx="29.5" cy="37" r="3.4" fill="none" className="stroke-text" strokeWidth="1.6" mask={`url(#${id}e)`} />
    </svg>
  );
}
