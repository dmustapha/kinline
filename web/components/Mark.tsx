// File: web/components/Mark.tsx
// The Kinline mark (verbatim from proposals-v2/concept-1): the pier, one rope, one float, the water under it. Same
// drawing as app/icon.svg and public/logo.svg.
export function KinlineMark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 26 26" className={className}>
      <path d="M3 5h20" className="stroke-sodium" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 5v9" className="stroke-sodium" strokeWidth="1.6" />
      <rect x="9" y="13" width="8" height="10" rx="4" className="fill-sodium" />
      <path d="M2 21c3-2 5 2 8 0s5 2 8 0 5 2 6 0" className="stroke-dim" strokeWidth="1.2" fill="none" />
    </svg>
  );
}
