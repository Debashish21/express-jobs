// A small driver for the Chrome already on this computer, over its debugging protocol: no extra packages.
// It starts its own hidden Chrome with an empty profile, so it never touches the owner's tabs or logins.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { USER_AGENT } from "@/lib/ingest/polite-fetch";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Params = Record<string, unknown>;
interface Message { id?: number; method?: string; sessionId?: string; params?: Params; result?: Params; error?: { message: string } }

export interface PageView {
  url: string;
  html: string;
  links: { url: string; text: string }[];
  /** Everything the page asked for; `data` marks background calls (fetch and XHR). */
  calls: { url: string; data: boolean }[];
}

export interface Browser {
  view(url: string): Promise<PageView>;
  close(): Promise<void>;
}

export async function openBrowser(): Promise<Browser> {
  const profile = mkdtempSync(join(tmpdir(), "express-jobs-scan-"));
  const child = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--mute-audio", "--disable-extensions", "--window-size=1280,1600", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });

  const endpoint = await new Promise<string>((resolve, reject) => {
    let log = "";
    const timer = setTimeout(() => reject(new Error("Chrome did not start in 20 s")), 20_000);
    child.stderr.on("data", (chunk) => {
      log = (log + chunk).slice(-5000);
      const m = log.match(/DevTools listening on (ws:\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    child.on("error", reject);
  });

  const ws = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let lastId = 0;
  const waiting = new Map<number, (m: Message) => void>();
  const listeners = new Map<string, (method: string, params: Params) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data)) as Message;
    if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    else if (m.sessionId && m.method) listeners.get(m.sessionId)?.(m.method, m.params ?? {});
  };
  const send = (method: string, params: Params = {}, sessionId?: string) =>
    new Promise<Params>((resolve, reject) => {
      const id = ++lastId;
      const timer = setTimeout(() => { waiting.delete(id); reject(new Error(`${method} timed out`)); }, 20_000);
      waiting.set(id, (m) => {
        clearTimeout(timer);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result ?? {});
      });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const version = String((await send("Browser.getVersion")).userAgent).replace("HeadlessChrome", "Chrome");

  async function view(url: string): Promise<PageView> {
    // A context of its own per page: no cookies carried from one site to the next.
    const { browserContextId } = await send("Target.createBrowserContext");
    let sessionId = "";
    try {
      await send("Browser.setDownloadBehavior", { behavior: "deny", browserContextId });
      const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
      sessionId = String((await send("Target.attachToTarget", { targetId, flatten: true })).sessionId);
      const calls = new Map<string, boolean>();
      let loaded = false;
      listeners.set(sessionId, (method, params) => {
        if (method === "Network.requestWillBeSent") {
          const callUrl = String((params.request as Params).url);
          if (callUrl.startsWith("http")) calls.set(callUrl, params.type === "Fetch" || params.type === "XHR");
        } else if (method === "Page.loadEventFired") loaded = true;
        else if (method === "Page.javascriptDialogOpening") {
          send("Page.handleJavaScriptDialog", { accept: false }, sessionId).catch(() => {});
        }
      });
      await send("Network.enable", {}, sessionId);
      await send("Page.enable", {}, sessionId);
      // Says who we are, as every request of the daily run does.
      await send("Network.setUserAgentOverride", { userAgent: `${version} ${USER_AGENT}` }, sessionId);
      const nav = await send("Page.navigate", { url }, sessionId);
      if (nav.errorText) throw new Error(String(nav.errorText));
      for (let i = 0; i < 48 && !loaded; i += 1) await sleep(250);
      await sleep(3000);
      const run = async (expression: string) =>
        ((await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result as Params | undefined)?.value;
      // Some lists load only once they're scrolled into view.
      await run("window.scrollTo(0, document.body ? document.body.scrollHeight / 2 : 0)");
      await sleep(1000);
      await run("window.scrollTo(0, document.body ? document.body.scrollHeight : 0)");
      await sleep(2000);
      const page = JSON.parse(String(await run(`JSON.stringify({
        url: location.href,
        html: document.documentElement.outerHTML.slice(0, 5000000),
        links: [...document.querySelectorAll("a[href], iframe[src]")].map((a) => ({
          url: String(a.href || a.src), text: (a.innerText || a.getAttribute("aria-label") || "").trim().slice(0, 80) })),
      })`))) as Omit<PageView, "calls">;
      return { ...page, calls: [...calls].map(([callUrl, data]) => ({ url: callUrl, data })) };
    } finally {
      listeners.delete(sessionId);
      await send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
    }
  }

  return {
    view,
    async close() {
      const gone = new Promise((r) => child.once("exit", r));
      await send("Browser.close").catch(() => child.kill());
      await Promise.race([gone, sleep(5000)]);
      ws.close();
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
