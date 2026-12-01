// File: web/lib/route-path.ts
// The route path the frame branches on. When Vercel regenerates the ISR landing in the background, the server render
// sees the root route as "/index" (its payload carries canonical ["", "index"]) while the browser sees "/". Shell picks
// its wrapper from the path, so the two renders disagreed and React threw #418 on every load of a regenerated landing.
// Normalising here makes the server and the client branch on the same path.

export function routePath(raw: string | null | undefined): string {
  if (!raw || raw === "/index" || raw === "/index/") return "/";
  return raw;
}
