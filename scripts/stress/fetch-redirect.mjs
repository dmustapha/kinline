// File: scripts/stress/fetch-redirect.mjs
// Preloaded into a production `next start` by the stress black-box harness (node --import). Every server-side fetch to a
// *.qie.digital host (RPC nodes, explorer, Wallet MCP, QIELend API) is rewritten to the local fake upstream at
// STRESS_FAKE_ORIGIN, and every other non-local host is refused. The app under test is the unmodified build; only its
// network is replaced, so nothing it does can reach mainnet.
const fake = process.env.STRESS_FAKE_ORIGIN;
if (!fake) throw new Error("STRESS_FAKE_ORIGIN is not set; refusing to start a server that could reach mainnet");
const real = globalThis.fetch;

globalThis.fetch = async function redirected(input, init) {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return real(input, init);
  if (!url.hostname.endsWith("qie.digital")) throw new Error(`stress harness: outbound fetch to ${url.hostname} refused`);
  const target = `${fake}/${url.hostname}${url.pathname}${url.search}`;
  if (typeof input === "object" && !(input instanceof URL)) {
    return real(new Request(target, input), init);
  }
  return real(target, init);
};
