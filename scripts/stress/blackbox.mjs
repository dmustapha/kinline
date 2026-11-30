// File: scripts/stress/blackbox.mjs
// hackathon-stress black-box harness (DH-10, WH-4): the PRODUCTION build of web/ (`next start`, two instances on free
// ports) against a FAKE chain, a FAKE explorer and a FAKE Wallet MCP. The app's network is replaced by a preload
// (scripts/stress/fetch-redirect.mjs) that rewrites *.qie.digital to the local fake and refuses every other host, so no
// request can reach mainnet. The dust key is a throwaway that holds nothing anywhere.
// Usage: node scripts/stress/blackbox.mjs <path to a built web/ dir> <fakePort> <portA> <portB> <out.json>
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { parseTransaction, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const [webDir, fakePort, portA, portB, outFile] = process.argv.slice(2);
if (!outFile) throw new Error("usage: blackbox.mjs <webDir> <fakePort> <portA> <portB> <out.json>");
const HERE = dirname(fileURLToPath(import.meta.url));
const KEY = `0x${"55".repeat(32)}`;
const DUST = privateKeyToAccount(KEY).address.toLowerCase();
const DRIP = 30_000_000_000_000_000n;
const H = `0x${"cd".repeat(32)}`;

// ------------------------------------------------------------------ fake upstream
const st = { nonce: 1, balances: new Map(), sent: [], rejected: 0, explorerIndexed: [], explorer: "ok", rpc: "ok", mcp: "ok", counts: {} };
const bump = (k) => (st.counts[k] = (st.counts[k] ?? 0) + 1);
// the one real-world earlier drip (wire), indexed, so the ledger and the nonce agree at the start
st.explorerIndexed.push({ from: DUST, to: "0x9c0cbaa0419e8d27b05267f7bdb77d8f5699c7d7", value: DRIP.toString(), hash: `0x${"0d".repeat(32)}`, isError: "0" });
st.balances.set("0x9c0cbaa0419e8d27b05267f7bdb77d8f5699c7d7", DRIP);
const BLOCK = { number: "0x10", hash: H, parentHash: H, timestamp: toHex(Math.floor(Date.now() / 1000)), transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", miner: H.slice(0, 42), extraData: "0x", logsBloom: "0x", sha3Uncles: H, stateRoot: H, transactionsRoot: H, receiptsRoot: H, size: "0x1", uncles: [] };

function rpc(method, params) {
  bump(`rpc:${method}`);
  switch (method) {
    case "eth_chainId": return "0x7c6";
    case "eth_blockNumber": return "0xbb3a00";
    case "eth_getBalance": {
      const a = String(params[0]).toLowerCase();
      if (a === DUST) return toHex(35n * 10n ** 16n - BigInt(st.sent.length) * DRIP);
      return toHex(st.balances.get(a) ?? 0n);
    }
    case "eth_getCode": return "0x";
    case "eth_getTransactionCount": return toHex(st.nonce);
    case "eth_gasPrice": return toHex(1_125_000_000n);
    case "eth_getBlockByNumber": return BLOCK;
    case "eth_call": return "0x" + "0".repeat(64);
    case "eth_getTransactionReceipt": return null;
    case "eth_sendRawTransaction": {
      const tx = parseTransaction(params[0]);
      if ((tx.nonce ?? 0) !== st.nonce) { st.rejected++; throw new Error("nonce too low"); }
      st.nonce++;
      const to = String(tx.to).toLowerCase();
      st.balances.set(to, (st.balances.get(to) ?? 0n) + (tx.value ?? 0n));
      st.sent.push({ to, value: String(tx.value ?? 0n) });
      return `0x${st.sent.length.toString(16).padStart(64, "0")}`;
    }
    default: throw new Error(`fake: unhandled ${method}`);
  }
}

function explorer(url) {
  const mod = url.searchParams.get("module");
  bump(`explorer:${mod}`);
  if (st.explorer === "down") return [503, "text/plain", "busy"];
  if (st.explorer === "html") return [200, "text/html", "<html>gateway</html>"];
  if (mod === "logs") return [200, "application/json", JSON.stringify({ status: "0", message: "No logs found", result: [] })];
  const items = st.explorerIndexed; // the explorer never indexes sends made during the run: the worst-case lag
  return [200, "application/json", JSON.stringify(items.length ? { status: "1", message: "OK", result: items } : { status: "0", message: "No transactions found", result: [] })];
}

const fake = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://fake");
    const [, host] = url.pathname.split("/");
    const send = (code, type, text) => { res.writeHead(code, { "content-type": type }); res.end(text); };
    if (host === "__ctl") { Object.assign(st, JSON.parse(body || "{}")); return send(200, "application/json", "{}"); }
    if (host?.startsWith("rpc")) {
      if (st.rpc === "down") return send(502, "text/plain", "bad gateway");
      if (st.rpc === "garbage") return send(200, "application/json", "{not json");
      const parsed = JSON.parse(body);
      const one = (r) => { try { return { jsonrpc: "2.0", id: r.id, result: rpc(r.method, r.params ?? []) }; } catch (e) { return { jsonrpc: "2.0", id: r.id, error: { code: -32000, message: e.message } }; } };
      return send(200, "application/json", JSON.stringify(Array.isArray(parsed) ? parsed.map(one) : one(parsed)));
    }
    if (host === "mainnet.qie.digital") { const [c, t, b] = explorer(url); return send(c, t, b); }
    if (host === "mcp.qie.digital") {
      bump("mcp");
      if (st.mcp === "down") return send(500, "text/plain", "down");
      if (st.mcp === "garbage") return send(200, "text/event-stream", "data: {broken");
      return send(200, "text/event-stream", `data: ${JSON.stringify({ result: { content: [{ text: JSON.stringify({ txStatus: "success" }) }] } })}\n\n`);
    }
    bump(`other:${host}`);
    send(404, "text/plain", "fake: unknown host");
  });
});

// ------------------------------------------------------------------ app under test
const children = [];
function startApp(port) {
  const preload = pathToFileURL(join(HERE, "fetch-redirect.mjs")).href;
  const nextBin = createRequire(resolve(webDir, "package.json")).resolve("next/dist/bin/next");
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NODE_OPTIONS: `--import=${preload}`,
    STRESS_FAKE_ORIGIN: `http://127.0.0.1:${fakePort}`, DUST_PRIVATE_KEY: KEY, DRIP_ENABLED: "true", DRIP_TOTAL_CAP_QIE: "0.30" };
  const p = spawn(process.execPath, [nextBin, "start", "-p", port, "-H", "127.0.0.1"], { cwd: webDir, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  p.stdout.on("data", (c) => (log += c));
  p.stderr.on("data", (c) => (log += c));
  children.push({ p, port, log: () => log });
  return p;
}
const killAll = () => { for (const c of children) { try { process.kill(-c.p.pid, "SIGKILL"); } catch { /* gone */ } } fake.close(); };
process.on("exit", killAll);

async function ready(port) {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/api/health`); if (r.status) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server on ${port} did not start`);
}

const base = (port) => `http://127.0.0.1:${port}`;
async function call(port, path, init = {}) {
  const t = Date.now();
  const r = await fetch(base(port) + path, init);
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep text */ }
  return { status: r.status, json, text, ms: Date.now() - t, headers: Object.fromEntries(r.headers) };
}
const ctl = (o) => fetch(`http://127.0.0.1:${fakePort}/__ctl/`, { method: "POST", body: JSON.stringify(o) });
let ipn = 0;
const ip = () => `198.51.${(++ipn >> 8) & 255}.${ipn & 255}`;
const dust = (port, address, headers = {}) => call(port, "/api/dust", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...headers }, body: JSON.stringify({ address }) });
const fresh = (n) => `0x${(0xbb0000 + n).toString(16).padStart(40, "0")}`;
const leak = (r) => r.text.includes("5555555555") || /at \w+ \(|node_modules\/|\.ts:\d+/.test(r.text);

// ------------------------------------------------------------------ scenarios
const out = { started: new Date().toISOString(), cases: [] };
const record = (id, pass, detail) => { out.cases.push({ id, pass, ...detail }); console.log(`${pass ? "PASS" : "FAIL"} ${id} ${JSON.stringify(detail).slice(0, 220)}`); };

await new Promise((r) => fake.listen(Number(fakePort), "127.0.0.1", r));
startApp(portA);
startApp(portB);
try {
  await Promise.all([ready(portA), ready(portB)]);

  // D1 two production instances, explorer never indexes (lag), 30 fresh addresses fired in parallel across both
  const burst = await Promise.all(Array.from({ length: 30 }, (_, i) => dust(i % 2 ? portA : portB, fresh(i))));
  const total = st.sent.reduce((s, t) => s + BigInt(t.value), 0n) + DRIP; // plus the earlier wire drip
  record("D1-two-instance-lag-burst", total <= 300_000_000_000_000_000n && burst.every((r) => !leak(r)),
    { sends: st.sent.length, totalQieWei: total.toString(), nonceRejects: st.rejected, statuses: burst.map((r) => r.status).join(","), reasons: [...new Set(burst.map((r) => r.json?.reason ?? "ok"))] });

  // D2 rate limit and header rotation on one instance (the money cap is already spent, so this measures the limiter)
  const sameIp = [];
  for (let i = 0; i < 7; i++) sameIp.push((await dust(portA, fresh(100 + i), { "x-forwarded-for": "203.0.113.9" })).status);
  const rotated = [];
  for (let i = 0; i < 7; i++) rotated.push((await dust(portA, fresh(200 + i), { "x-forwarded-for": `203.0.113.9, 192.0.2.${i}` })).status);
  const vercelSpoof = [];
  for (let i = 0; i < 7; i++) vercelSpoof.push((await dust(portA, fresh(300 + i), { "x-vercel-forwarded-for": `192.0.2.${100 + i}` })).status);
  record("D2-rate-limit-and-rotation", sameIp.filter((s) => s === 429).length === 2 && st.sent.length <= 9,
    { sameIp: sameIp.join(","), lastHopRotated: rotated.join(","), vercelHeaderSpoofed: vercelSpoof.join(","), note: "off Vercel the client controls the hop headers, so rotation escapes the limiter; the money cap does not depend on it" });

  // D3 malformed, oversized, wrong method, explorer garbage and outage, RPC garbage
  const bad = [
    await call(portA, "/api/dust", { method: "POST", headers: { "x-forwarded-for": ip() }, body: "{" }),
    await call(portA, "/api/dust", { method: "POST", headers: { "x-forwarded-for": ip() }, body: JSON.stringify({ address: fresh(1), pad: "x".repeat(200_000) }) }),
    await call(portA, "/api/dust", { method: "POST", headers: { "x-forwarded-for": ip() }, body: "[]" }),
    await call(portA, "/api/dust", { method: "POST", headers: { "x-forwarded-for": ip() }, body: JSON.stringify({ address: "<script>alert(1)</script>" }) }),
  ];
  const get = await call(portA, "/api/dust");
  await ctl({ explorer: "html" });
  const exHtml = await dust(portB, fresh(400));
  await ctl({ explorer: "down" });
  const exDown = await dust(portB, fresh(401));
  await ctl({ explorer: "ok", rpc: "garbage" });
  const rpcBad = await dust(portB, fresh(402));
  await ctl({ rpc: "ok" });
  record("D3-malformed-and-upstream-garbage", bad.every((r) => r.status === 400 && !leak(r)) && get.status === 405 && [exHtml, exDown, rpcBad].every((r) => r.status === 503 && !leak(r)),
    { bad: bad.map((r) => `${r.status}:${r.json?.reason}`).join(","), get: get.status, explorerHtml: exHtml.json?.reason, explorerDown: exDown.json?.reason, rpcGarbage: rpcBad.json?.reason });

  // C1 census cache stampede: 60 parallel cold GETs on one instance
  const before = (st.counts["explorer:logs"] ?? 0);
  const storm = await Promise.all(Array.from({ length: 60 }, () => call(portB, "/api/census.json")));
  const logCalls = (st.counts["explorer:logs"] ?? 0) - before;
  record("C1-census-stampede-single-flight", storm.every((r) => r.status === 200) && logCalls <= 12,
    { requests: 60, explorerLogCalls: logCalls, cacheControl: storm[0]?.headers["cache-control"], maxMs: Math.max(...storm.map((r) => r.ms)) });

  // C2 census with the explorer down: cold instance 503 JSON, warm instance serves the stale snapshot marked stale
  await ctl({ explorer: "down" });
  const huge = await call(portA, "/api/census?x=" + "a".repeat(20_000)); // past Node's 16 KB header limit
  const cold = await call(portA, "/api/census?x=" + "a".repeat(5_000));
  await new Promise((r) => setTimeout(r, 61_000)); // let the warm instance's 60 s cache expire
  const warm = await call(portB, "/api/census.json");
  await ctl({ explorer: "ok" });
  record("C2-census-outage", huge.status === 431 && cold.status === 503 && cold.json?.ok === false && !leak(cold) && warm.status === 200 && warm.json?.stale === true && warm.headers["cache-control"] === "no-store",
    { hugeQuery: huge.status, cold: `${cold.status} ${cold.ms}ms`, warm: `${warm.status} stale=${warm.json?.stale} ${warm.headers["cache-control"]}` });

  // S1 status-truth malformed input, missing receipt, MCP down and garbage
  const shapes = ["", "?tx=", "?tx=0x12", `?tx=0x${"g".repeat(64)}`, `?tx=${"0".repeat(66)}`, `?tx=0x${"a".repeat(65)}`, `?tx=0x${"a".repeat(10_000)}`, "?tx=%00%ff", "?tx=<script>"];
  const dup = await call(portA, `/api/status-truth?tx=0x${"a".repeat(64)}&tx=0x12`, { headers: { "x-forwarded-for": ip() } }); // the first value wins
  const st400 = [];
  const lookup = (path, who = ip()) => call(portA, path, { headers: { "x-forwarded-for": who } });
  for (const q of shapes) st400.push(await lookup(`/api/status-truth${q}`));
  const noReceipt = await lookup(`/api/status-truth?tx=0x${"ab".repeat(32)}`);
  await ctl({ mcp: "down" });
  const mcpDown = await lookup(`/api/status-truth?tx=0x${"ab".repeat(32)}`);
  await ctl({ mcp: "garbage" });
  const mcpBad = await lookup(`/api/status-truth?tx=0x${"ab".repeat(32)}`);
  await ctl({ mcp: "ok" });
  const m0 = st.counts.mcp ?? 0;
  const flood = await Promise.all(Array.from({ length: 30 }, () => lookup(`/api/status-truth?tx=0x${"ab".repeat(32)}`, "203.0.113.77")));
  const amplification = (st.counts.mcp ?? 0) - m0;
  record("S2-status-truth-amplification-limited", amplification <= 20 && flood.filter((r) => r.status === 429).length === 10,
    { mcpCallsFor30RequestsFromOneCaller: amplification, limited: flood.filter((r) => r.status === 429).length });
  record("S1-status-truth", st400.every((r) => r.status === 400 && !leak(r)) && dup.status === 404 && noReceipt.status === 404 && mcpDown.json?.mcp?.reachable === false && mcpBad.json?.mcp?.reachable === false && !leak(mcpBad),
    { malformed: st400.map((r) => r.status).join(","), noReceipt: noReceipt.status, mcpDown: JSON.stringify(mcpDown.json?.mcp), mcpGarbage: JSON.stringify(mcpBad.json?.mcp), duplicateParam: dup.status });

  // H1 health and claims: RPC down and garbage, wrong methods, no secret in the body
  await ctl({ rpc: "down" });
  const hDown = await call(portA, "/api/health");
  await ctl({ rpc: "garbage" });
  const hBad = await call(portA, "/api/health");
  await ctl({ rpc: "ok" });
  const hOk = await call(portA, "/api/health");
  const hPost = await call(portA, "/api/health", { method: "POST" });
  const claims = await call(portA, "/api/claims?x=" + "b".repeat(5_000));
  const cPost = await call(portA, "/api/claims", { method: "DELETE" });
  record("H1-health-and-claims", hDown.status === 503 && hDown.json?.ok === false && hBad.status === 503 && hOk.status === 200 && hPost.status === 405 && claims.status === 200 && cPost.status === 405 && ![hDown, hBad, hOk, claims].some(leak) && typeof hOk.json?.dustConfigured === "boolean",
    { down: hDown.status, garbage: hBad.status, ok: hOk.status, post: hPost.status, claims: claims.status, claimsDelete: cPost.status, healthKeys: Object.keys(hOk.json ?? {}).join(",") });

  // P1 pages with hostile path and query values are not reflected raw
  const xss = encodeURIComponent("<script>alert(1)</script>");
  const pages = [await call(portA, `/rescue/${xss}`), await call(portA, `/app/pledge?borrower=${xss}`), await call(portA, `/status-truth?tx=${xss}`)];
  record("P1-pages-do-not-reflect-markup", pages.every((r) => r.status < 500 && !r.text.includes("<script>alert(1)</script>")),
    { statuses: pages.map((r) => r.status).join(",") });

  out.finalSends = st.sent.length;
  out.finalNonce = st.nonce;
  out.upstreamCounts = st.counts;
} catch (err) {
  out.error = String(err?.stack ?? err);
  for (const c of children) out[`log_${c.port}`] = c.log().slice(-3000);
} finally {
  out.finished = new Date().toISOString();
  out.allPass = !out.error && out.cases.every((c) => c.pass);
  writeFileSync(outFile, JSON.stringify(out, null, 2));
  killAll();
  console.log(out.allPass ? "BLACKBOX ALL PASS" : "BLACKBOX HAS FAILURES");
  process.exit(out.allPass ? 0 : 1);
}
