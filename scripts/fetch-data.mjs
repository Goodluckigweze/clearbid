// Fetch Coinbase tokenised stock reference data server side.
// The Coinbase API sends no CORS header, so browsers cannot read it directly.
// This script runs in GitHub Actions and writes data.json, which the site
// loads from its own origin. DexScreener pool depth is still read live in
// the browser, because that API does allow cross origin reads.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const base = "https://api.coinbase.com/v1/tokenized-stocks";
async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  return r.json();
}
let all = [], page = null;
for (let i = 0; i < 10; i++) {
  const d = await getJson(base + "?limit=100" + (page ? "&page_token=" + encodeURIComponent(page) : ""));
  if (!Array.isArray(d.tokens)) throw new Error("bad feed shape");
  all = all.concat(d.tokens);
  page = typeof d.next_page_token === "string" ? d.next_page_token : null;
  if (!page) break;
}
const ca = await getJson(base + "/corporate-actions");
const payload = {
  tokens: all,
  corporate_actions: Array.isArray(ca.corporate_actions) ? ca.corporate_actions : [],
};
const hash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
const out = new URL("../data.json", import.meta.url).pathname;
let preserved = {};
if (existsSync(out)) {
  try {
    const old = JSON.parse(readFileSync(out, "utf8"));
    if (old.coingecko) preserved.coingecko = old.coingecko;
    if (old.hash === hash) { console.log("unchanged", hash.slice(0, 12)); process.exit(0); }
  } catch {}
}
writeFileSync(out, JSON.stringify({ fetched_at: new Date().toISOString(), hash, ...payload, ...preserved }));
console.log("wrote", all.length, "tokens,", payload.corporate_actions.length, "corporate actions");
