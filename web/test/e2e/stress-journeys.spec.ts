// File: web/test/e2e/stress-journeys.spec.ts
// hackathon-stress user journeys on a production build with an INJECTED FAKE WALLET. The fake wallet answers chain id,
// accounts and chain switches, forwards read calls to the public RPC, and REFUSES every write (eth_sendTransaction answers
// a 4001 user rejection, optionally after a delay), so no transaction can ever be signed or sent. Each journey has its
// happy path up to the wallet prompt and its primary error path (cancel, bad input, wrong chain, refusal) plus a retry.
import { expect, test, type Page } from "@playwright/test";

const ACC = "0x00000000000000000000000000000000000c0ffe"; // holds nothing on QIE mainnet
const NEAR_LINE = "0x85dc8944ED69055938B61a5b6478045Dffca47dF"; // TEAM borrower, idle (no active pledge)
const UNBACKED = "0x8cda928514d6f03a2f3b6d0c592bd45c92218300"; // a public QIELend loan with debt and no pledge (read only)

async function injectWallet(page: Page, opts: { rejectDelayMs?: number } = {}) {
  await page.addInitScript(({ acc, delay }) => {
    const handlers: Record<string, ((v: unknown) => void)[]> = {};
    const w = { chain: "0x7c6", connected: false, sends: 0, switches: 0, calls: [] as string[] };
    (window as unknown as { __wallet: unknown }).__wallet = {
      state: w,
      emit(ev: string, v: unknown) { (handlers[ev] ?? []).forEach((h) => h(v)); },
    };
    const provider = {
      async request({ method, params }: { method: string; params?: unknown[] }) {
        w.calls.push(method);
        switch (method) {
          case "eth_chainId": return w.chain;
          case "eth_accounts": return w.connected ? [acc] : [];
          case "eth_requestAccounts": w.connected = true; return [acc];
          case "wallet_switchEthereumChain": w.switches++; w.chain = "0x7c6"; return null;
          case "wallet_addEthereumChain": return null;
          case "eth_sendTransaction":
            w.sends++;
            await new Promise((r) => setTimeout(r, delay));
            throw Object.assign(new Error("User rejected the request."), { code: 4001 });
          default: {
            if (/^eth_(sign|sendRaw)/.test(method) || method.startsWith("personal_")) throw Object.assign(new Error("refused by the stress wallet"), { code: 4100 });
            const res = await fetch("https://rpc5mainnet.qie.digital", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ?? [] }) });
            const body = await res.json();
            if (body.error) throw Object.assign(new Error(body.error.message), { code: body.error.code, data: body.error.data });
            return body.result;
          }
        }
      },
      on(ev: string, h: (v: unknown) => void) { (handlers[ev] ??= []).push(h); },
      removeListener(ev: string, h: (v: unknown) => void) { handlers[ev] = (handlers[ev] ?? []).filter((x) => x !== h); },
    };
    (window as unknown as { ethereum: unknown }).ethereum = provider;
  }, { acc: ACC, delay: opts.rejectDelayMs ?? 0 });
}

const wallet = (page: Page) => page.evaluate(() => (window as unknown as { __wallet: { state: { sends: number; switches: number; connected: boolean; chain: string } } }).__wallet.state);
const emit = (page: Page, ev: string, v: unknown) => page.evaluate(([e, val]) => (window as unknown as { __wallet: { emit: (a: unknown, b: unknown) => void } }).__wallet.emit(e, val), [ev, v] as const);

function guardPage(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => { errors.push(`dialog: ${d.message()}`); void d.dismiss(); });
  return errors;
}

async function openPledge(page: Page) {
  await page.goto(`/app/pledge?borrower=${NEAR_LINE}`);
  await expect(page.getByText("I understand this is a gift")).toBeVisible({ timeout: 30_000 });
}

test("J1 pledge: connect, wallet prompt, cancel shows a recoverable error, retry prompts again", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page);
  await openPledge(page);
  await page.getByRole("checkbox").check();
  const pledge = page.getByRole("button", { name: /^(Pledge( [\d.]+)? dollars|Connect wallet to pledge)$/ });
  await pledge.click(); // first press connects
  await expect(page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ }).click();
  await expect(page.getByText("You cancelled")).toBeVisible({ timeout: 30_000 });
  expect((await wallet(page)).sends).toBe(1);
  await expect(page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ })).toBeEnabled();
  await page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ }).click(); // retry after the cause clears
  await expect.poll(async () => (await wallet(page)).sends, { timeout: 30_000 }).toBe(2);
  expect(errors).toEqual([]);
});

test("J2 double submit: five fast taps while the wallet is open reach the wallet once", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page, { rejectDelayMs: 3_000 });
  await openPledge(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /^(Pledge( [\d.]+)? dollars|Connect wallet to pledge)$/ }).click();
  const pledge = page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ });
  await expect(pledge).toBeVisible({ timeout: 15_000 });
  await pledge.click();
  for (let i = 0; i < 4; i++) await pledge.click({ force: true, timeout: 1_000 }).catch(() => undefined);
  await expect(page.getByText("You cancelled")).toBeVisible({ timeout: 30_000 });
  expect((await wallet(page)).sends).toBe(1);
  expect(errors).toEqual([]);
});

test("J3 amount and borrower fields: negatives, exponents, 78 digits, too many decimals and markup are refused in plain words", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page);
  await openPledge(page);
  await page.getByRole("checkbox").check();
  const amount = page.locator("input[inputmode=decimal]");
  const pledge = page.getByRole("button", { name: /^(Pledge( [\d.]+)? dollars|Connect wallet to pledge)$/ });
  const cases: [string, RegExp][] = [["-1", /not a number/], ["1e3", /not a number/], ["9".repeat(78), /too large/], ["0.0000001", /at most 6 digits/], ["0", /above zero/], ["<img src=x onerror=alert(1)>", /not a number/], ["", /Type an amount/]];
  for (const [text, msg] of cases) {
    await amount.fill(text);
    await expect(page.locator("#amount-msg")).toHaveText(msg);
    await expect(pledge).toBeDisabled();
  }
  await amount.fill("0.10");
  await expect(pledge).toBeEnabled();
  // The borrower is the loan page's own address now (the old pledge page's "Change" field is gone): markup in the
  // address is refused in plain words, and no wallet prompt opens.
  await page.goto(`/loan/${encodeURIComponent("<script>alert(1)</script>")}`);
  await expect(page.getByText("That is not a valid address.")).toBeVisible();
  expect((await wallet(page)).sends).toBe(0);
  expect(errors).toEqual([]);
});

test("J4 wallet events: chainChanged mid-flow shows the wrong-network notice and the next press switches back; an accountsChanged storm with garbage never crashes", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page);
  await openPledge(page);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /^(Pledge( [\d.]+)? dollars|Connect wallet to pledge)$/ }).click();
  await expect(page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => { (window as unknown as { __wallet: { state: { chain: string } } }).__wallet.state.chain = "0x1"; });
  await emit(page, "chainChanged", "0x1");
  await expect(page.getByText("Your wallet is on another network")).toBeVisible();
  await page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ }).click();
  await expect(page.getByText("You cancelled")).toBeVisible({ timeout: 30_000 });
  const w = await wallet(page);
  expect(w.switches).toBeGreaterThanOrEqual(1);
  expect(w.chain).toBe("0x7c6");
  for (let i = 0; i < 40; i++) await emit(page, "accountsChanged", i % 3 === 0 ? ["<script>alert(1)</script>"] : i % 3 === 1 ? [ACC] : "garbage");
  await emit(page, "accountsChanged", ["not-an-address"]);
  await expect(page.getByRole("button", { name: /Connect wallet/ }).first()).toBeVisible();
  await emit(page, "accountsChanged", [ACC]);
  await expect(page.getByRole("button", { name: /^Pledge [\d.]+ dollars$/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("J5 rescue on an unbacked loan: the press stays shut with the reason, and the gas drip handles every refusal", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page);
  const replies = [
    { status: 503, body: { ok: false, reason: "LEDGER_UNAVAILABLE", message: "The gas fund cannot check its ledger right now, because the QIE explorer is not answering. Nothing was sent. Try again in a minute." } },
    { status: 429, body: { ok: false, reason: "RATE_LIMITED", message: "Too many requests. Wait a minute and try again." } },
    { status: 500, body: null },
    { status: 200, body: { ok: true, txHash: `0x${"ab".repeat(32)}`, amountWei: "30000000000000000", label: "Sent from the disclosed TEAM gas wallet." } },
  ];
  let n = 0;
  await page.route("**/api/dust", async (route) => {
    const r = replies[Math.min(n++, replies.length - 1)]!;
    await route.fulfill({ status: r.status, contentType: r.body ? "application/json" : "text/html", body: r.body ? JSON.stringify(r.body) : "<html>upstream</html>" });
  });
  // The loan page shows the press only where a rescue could ever apply (a live loan); an idle TEAM address with no loan
  // shows none, so this journey uses a public loan that has debt and no backer: the press is shut with its reason.
  await page.goto(`/rescue/${UNBACKED}`);
  const press = page.getByRole("button", { name: /Press Rescue|Connect wallet to press Rescue/ });
  await expect(press).toBeVisible({ timeout: 30_000 });
  await expect(press).toBeDisabled();
  await page.getByRole("button", { name: /Connect/ }).first().click();
  const drip = page.getByRole("button", { name: /Get 0.03 QIE for gas/ });
  await expect(drip).toBeVisible({ timeout: 30_000 });
  for (const expected of [/explorer is not answering/, /Too many requests/, /may not have sent anything/, /disclosed TEAM gas wallet/]) {
    await drip.click();
    await expect(page.getByText(expected)).toBeVisible({ timeout: 10_000 });
  }
  expect((await wallet(page)).sends).toBe(0);
  expect(errors).toEqual([]);
});

test("J6 navigation: back, reload while loading and rapid hops never leave a broken page", async ({ page }) => {
  const errors = guardPage(page);
  await injectWallet(page);
  await page.goto("/census");
  await page.goto("/proof");
  await page.goBack();
  await expect(page.locator("main")).toBeVisible();
  await page.goto(`/rescue/${NEAR_LINE}`);
  await page.reload();
  await expect(page.locator("main")).toBeVisible();
  for (const p of ["/app/borrow", "/app/rescue", "/demo", "/keeper", "/status-truth", "/"]) void page.goto(p).catch(() => undefined);
  await page.goto("/app/borrow");
  await expect(page.locator("main")).toBeVisible();
  await page.locator("input[inputmode=decimal]").fill("1e3");
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(1);
  expect(errors.filter((e) => !/aborted|cancel/i.test(e))).toEqual([]);
});

test("J7 slow network: a 3G-class link with 2 s latency shows the loading state, then the real reading, never a crash", async ({ page, context }) => {
  const errors = guardPage(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 2_000, downloadThroughput: 50_000, uploadThroughput: 20_000 });
  await page.goto(`/rescue/${NEAR_LINE}`, { timeout: 90_000 });
  await expect(page.getByText("This loan, today")).toBeVisible({ timeout: 80_000 });
  expect(errors).toEqual([]);
});

test("J8 intermittent RPC 503s: the browser fails over to another official node and the reading still lands", async ({ page }) => {
  const errors = guardPage(page);
  let failed = 0;
  await page.route("https://rpc5mainnet.qie.digital/**", async (route) => {
    failed++;
    await route.fulfill({ status: 503, body: "busy" });
  });
  await page.route("https://rpc5mainnet.qie.digital", async (route) => {
    failed++;
    await route.fulfill({ status: 503, body: "busy" });
  });
  await page.goto(`/rescue/${NEAR_LINE}`);
  await expect(page.getByText("This loan, today")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Could not read this loan")).toHaveCount(0);
  expect(failed).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
