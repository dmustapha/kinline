// File: web/components/harbour/ActionPlate.tsx
// The loan page's lifted plate: where, the position sentence (largest type), one primary, the Rescue press (lit or off
// with its reason), and the rehearsal line. One primary per state (IA.md table).
import Link from "next/link";
import type { ActionPlateProps, PlateAction } from "./types";

function Act({ a, primary }: { a: PlateAction; primary: boolean }) {
  const cls = `btn ${primary ? "btn-primary btn-lg" : "btn-ghost btn-lg"}`;
  if (a.href) return <Link href={a.href} className={cls}>{a.label}</Link>;
  return <button type="button" className={cls} disabled={a.disabled} onClick={a.onClick}>{a.label}</button>;
}

export function ActionPlate({ where, sentence, detail, primary, secondary, rescue, checked, children }: ActionPlateProps) {
  return (
    <section className="plate flex flex-col px-7 pb-8.5 pt-10 sm:px-9.5">
      <p className="mb-3 text-sm text-faint">{where}</p>
      <h1 className="plate-sentence text-2xl font-semibold tracking-tight text-text">{sentence}</h1>
      {detail ? <div className="mt-3.5 text-base text-dim">{detail}</div> : null}
      {primary || secondary ? (
        <div className="mt-7 flex flex-wrap gap-3">
          {primary ? <Act a={primary} primary /> : null}
          {secondary ? <Act a={secondary} primary={false} /> : null}
        </div>
      ) : null}
      {rescue.state !== "hidden" ? (
        <div className="mt-7.5 border-t border-dashed border-line-strong pt-6">
          {rescue.preview ? <div className="mb-4 text-base text-text">{rescue.preview}</div> : null}
          {rescue.state === "lit"
            ? <button type="button" className="btn btn-primary btn-lg" onClick={rescue.onPress}>Press Rescue</button>
            : <span role="button" aria-disabled="true" className="btn btn-off btn-lg">Press Rescue</span>}
          {rescue.reason ? <p className="mt-3 text-base text-text">{rescue.reason}</p> : null}
        </div>
      ) : null}
      {children}
      {checked ? <p className="mt-auto pt-5.5 text-xs text-faint">{checked}</p> : null}
    </section>
  );
}
