// Record ClearBid demo frames from the live site using headless Chrome CDP.
// Usage: node demo/record_live.mjs [url]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";

// Local proxy bridge: Chrome cannot use credentials in --proxy-server, so a
// loopback bridge adds the upstream proxy auth from the environment.
async function startProxyBridge() {
  const raw = process.env.https_proxy || process.env.HTTPS_PROXY || "";
  if (!raw) return "";
  const up = new URL(raw);
  const auth = up.username
    ? "Proxy-Authorization: Basic " + Buffer.from(decodeURIComponent(up.username) + ":" + decodeURIComponent(up.password)).toString("base64") + "\r\n"
    : "";
  const server = net.createServer(client => {
    let buf = Buffer.alloc(0);
    const onData = part => {
      buf = Buffer.concat([buf, part]);
      if (!buf.includes("\r\n\r\n")) return;
      client.off("data", onData);
      const first = buf.toString("latin1").split("\r\n")[0];
      const upstream = net.connect(Number(up.port || 3128), up.hostname, () => {
        if (first.startsWith("CONNECT ")) {
          const target = first.split(" ")[1];
          upstream.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n${auth}\r\n`);
          upstream.once("data", resp => {
            console.log("bridge", target, resp.toString("latin1").split("\r\n")[0]);
            if (resp.toString("latin1").includes(" 200")) {
              client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
              client.pipe(upstream); upstream.pipe(client);
            } else { client.end(resp); upstream.end(); }
          });
        } else {
          const lines = buf.toString("latin1").split("\r\n");
          lines.splice(1, 0, auth.trimEnd());
          upstream.write(lines.join("\r\n"));
          client.pipe(upstream); upstream.pipe(client);
        }
      });
      upstream.on("error", () => client.destroy());
      client.on("error", () => upstream.destroy());
    };
    client.on("data", onData);
    client.on("error", () => {});
  });
  await new Promise(res => server.listen(18080, "127.0.0.1", res));
  return "http://127.0.0.1:18080";
}
const bridge = await startProxyBridge();

const URL_ = process.argv[2] || "https://goodluckigweze.github.io/clearbid/";
const CHROME = process.env.CHROME || "/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome";
const OUT = new URL("./live-frames/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  ...(bridge ? ["--proxy-server=" + bridge] : []),
  // Recording only: the egress proxy presents its own CA, which curl and Node
  // trust via env bundles but a fresh Chrome profile does not.
  "--ignore-certificate-errors", "--no-first-run", "--disable-extensions", "--disable-dev-shm-usage", "--mute-audio",
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--window-size=1280,720", "--remote-debugging-port=9333",
  "--user-data-dir=/tmp/clearbid-demo-profile-x", URL_,
], { stdio: "ignore", env: { ...process.env, http_proxy: "", https_proxy: "", HTTP_PROXY: "", HTTPS_PROXY: "", ALL_PROXY: "", all_proxy: "" } });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch("http://127.0.0.1:9333/json")).json();
      const page = list.find(t => t.type === "page" && t.url.includes("clearbid"));
      if (page) console.log("target:", page.url);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        ws.onmessage = m => {
          const d = JSON.parse(m.data);
          if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
        };
        return;
      }
    } catch {}
    await sleep(300);
  }
  throw new Error("chrome CDP not reachable");
}
function send(method, params = {}) {
  return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
}
async function evalJs(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}
async function shot(name) {
  await sleep(650);
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(OUT + name + ".png", Buffer.from(r.result.data, "base64"));
  console.log("frame", name);
}
const scrollTo = sel => evalJs(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(e){e.scrollIntoView({block:'start'});window.scrollBy(0,-18);}return !!e;})()`);
const highlight = sel => evalJs(`(()=>{document.querySelectorAll('.cb-hl').forEach(e=>{e.style.outline='';e.classList.remove('cb-hl')});
const e=document.querySelector(${JSON.stringify(sel)});if(e){e.classList.add('cb-hl');e.style.outline='3px solid #f59e0b';e.style.outlineOffset='4px';}return !!e;})()`);

await connect();
await send("Page.enable"); await send("Runtime.enable");
// Window size is set at launch; no emulation override, it can force a reload.
// Chrome was launched directly on the live URL.

// Wait for feeds to settle (live or labelled seed), max 45s.
let badge = "";
for (let i = 0; i < 90; i++) {
  await sleep(500);
  badge = await evalJs(`document.getElementById('feedBadge')?.textContent || ''`).catch(() => "");
  const picks = await evalJs(`document.querySelectorAll('#picks .card').length`).catch(() => 0);
  if ((badge.includes("LIVE") || badge.includes("SEED")) && picks > 0) break;
}
const note = await evalJs(`document.getElementById('feedNote')?.textContent || ''`);
console.log("badge:", badge, "|", note);
if (!badge.includes("LIVE")) {
  console.log("feed debug:", await evalJs(`(async()=>{try{const r=await fetch('https://api.coinbase.com/v1/tokenized-stocks?limit=5');return 'coinbase '+r.status+' '+(await r.text()).slice(0,120);}catch(e){return 'coinbase error '+e.message;}})()`).catch(e => String(e)));
  console.log("dex debug:", await evalJs(`(async()=>{try{const r=await fetch('https://api.dexscreener.com/tokens/v1/base/0xb20000000000000000000078ee7ce2fE4908108C');return 'dex '+r.status;}catch(e){return 'dex error '+e.message;}})()`).catch(e => String(e)));
}
writeFileSync(OUT + "feed.txt", badge + " | " + note + "\n");

// Scene 1: hero, what it is
await evalJs(`window.scrollTo(0,0)`); await highlight("#feedBadge"); await shot("scene1-hero");

// Scene 2: mandate, consumer controls
await scrollTo("#cap"); await highlight("#kill"); await shot("scene2-mandate");

// Scene 3: top ranked pick with why card
await evalJs(`(()=>{const c=document.querySelector('#picks .card');c.scrollIntoView({block:'start'});window.scrollBy(0,-14);})()`);
await highlight("#picks .card .why"); await shot("scene3-why");

// Scene 4: oracle copycat block
await evalJs(`document.getElementById('demoCopycat').click()`);
await sleep(400); await scrollTo("#verdict"); await highlight("#verdict"); await shot("scene4-copycat");

// Scene 5: oracle canonical checks
await evalJs(`document.getElementById('demoReal').click()`);
await sleep(400); await scrollTo("#verdict"); await highlight("#verdict"); await shot("scene5-canonical");

// Scene 6: approve a paper trade, then paper record
await evalJs(`(()=>{const b=document.querySelector('[data-approve]:not([disabled])');if(b)b.click();return !!b;})()`);
await sleep(400); await scrollTo("#paper"); await highlight("#paper"); await shot("scene6-approve");

// Scene 7: audit log
await scrollTo("#audit"); await highlight("#audit"); await shot("scene7-audit");

// Scene 8: kill switch refusal
await evalJs(`window.scrollTo(0,0);document.getElementById('kill').click()`);
await sleep(400);
await evalJs(`(()=>{const b=document.querySelector('#picks .card [data-approve]');b.scrollIntoView({block:'center'});})()`);
await highlight("#picks .card [data-approve]"); await shot("scene8-killswitch");

const state = await evalJs(`({badge:document.getElementById('feedBadge').textContent,
 picks:document.querySelectorAll('#picks .card').length,
 verdict:document.getElementById('verdict').innerText.slice(0,200),
 audit:document.getElementById('audit').innerText.slice(0,400),
 paper:document.getElementById('paper').innerText.slice(0,200)})`);
console.log(JSON.stringify(state, null, 2));
writeFileSync(OUT + "state.json", JSON.stringify(state, null, 2));
chrome.kill();
process.exit(0);
