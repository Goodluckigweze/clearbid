const assert = require("assert");
const E = require("../engine.js");
const now = Date.parse("2026-12-11T21:00:00Z");
const nvda = { symbol:"NVDAc", name:"NVIDIA Corporation", contract_address:"0xb20000000000000000000078ee7ce2fE4908108C",
  total_supply:107948, multiplier:1.000538, nav_price:128.63, nav_price_updated_at:"2026-12-11T19:29:25Z",
  poolPrice:128.41, liquidityUsd:4075713, now };
const thin = { symbol:"CRCLc", name:"Circle", contract_address:"0xB20000000000000000000019f6E7C675b73C2e4D",
  multiplier:1, nav_price:44.49, nav_price_updated_at:"2026-12-11T19:26:05Z", poolPrice:44.54, liquidityUsd:9741, now };
let n=0; const t=(name,fn)=>{fn();n++;console.log("ok",name)};
t("discount positive when pool cheaper",()=>assert(E.discountPct(128.41,128.63)>0));
t("premium negative",()=>assert(E.discountPct(44.54,44.49)<0));
t("nav age",()=>assert(Math.abs(E.navAgeHours(nvda.nav_price_updated_at,now)-1.51)<0.05));
t("safe size 1pct capped",()=>{assert.strictEqual(Math.round(E.safeSize(4075713,500)),500);assert.strictEqual(Math.round(E.safeSize(9741,500)),97)});
t("risk safe deep fresh",()=>assert.strictEqual(E.riskLabel(nvda),"safe"));
t("risk trap thin pool",()=>assert.strictEqual(E.riskLabel(thin),"trap"));
t("risk trap no nav",()=>assert.strictEqual(E.riskLabel({...nvda,nav_price:null}),"trap"));
t("score rewards discount and depth",()=>assert(E.score(nvda).total>E.score(thin).total));
t("why card complete",()=>{const w=E.whyCard(nvda,{perTradeCap:500});
  assert(w.plain.includes("NVIDIA"));assert(w.whyNow.length>=2);assert(w.risks.length>=1);
  assert(w.exitRule.includes("discount"));assert(w.safeSizeUsd===500);assert(w.terms.includes("NAV"))});
t("why card names trap",()=>assert(E.whyCard(thin,{perTradeCap:500}).risks.join(" ").includes("TRAP")));
t("oracle clears canonical",()=>{const v=E.oracleVerdict(nvda.contract_address,[nvda],{perTradeCap:500},now);
  assert.strictEqual(v.verdict,"CLEAR");assert.strictEqual(v.checks.length,5)});
t("oracle blocks copycat address",()=>{const v=E.oracleVerdict("0x000000000000000000000000000000000000dead",[nvda],{perTradeCap:500},now);
  assert.strictEqual(v.verdict,"BLOCK");assert(v.reason.includes("Copycat"))});
t("oracle blocks thin trap",()=>assert.strictEqual(E.oracleVerdict("CRCLc",[thin],{perTradeCap:500},now).verdict,"BLOCK"));
t("guardrail kill switch",()=>assert.strictEqual(E.guardrail({symbol:"NVDAc",usd:10,liquidityUsd:1e6},{killSwitch:true,perTradeCap:500,dailyCap:1000}).rule,"kill switch"));
t("guardrail allowlist",()=>assert.strictEqual(E.guardrail({symbol:"TSLAc",usd:10,liquidityUsd:1e6},{allowlist:["NVDAc"],perTradeCap:500,dailyCap:1000}).rule,"allowlist"));
t("guardrail cap",()=>assert.strictEqual(E.guardrail({symbol:"NVDAc",usd:900,liquidityUsd:1e7},{perTradeCap:500,dailyCap:1000}).rule,"per trade cap"));
t("guardrail slippage",()=>assert.strictEqual(E.guardrail({symbol:"CRCLc",usd:400,liquidityUsd:9741},{perTradeCap:500,dailyCap:1000}).rule,"slippage guard"));
t("guardrail passes inside mandate",()=>assert(E.guardrail({symbol:"NVDAc",usd:100,liquidityUsd:4075713},{allowlist:["NVDAc"],perTradeCap:500,dailyCap:1000},0).ok));
t("hash chain deterministic and chained",()=>{const a=E.hashChain("0",{x:1});assert.strictEqual(a,E.hashChain("0",{x:1}));assert.notStrictEqual(a,E.hashChain(a,{x:1}))});

// Security regression tests, audit 2026-12-11
t("escapeHtml neutralises feed XSS",()=>assert.strictEqual(E.escapeHtml('<img src=x onerror="a">\'&'),
  "&lt;img src=x onerror=&quot;a&quot;&gt;&#39;&amp;"));
t("future NAV timestamp is untrusted, not fresh",()=>{
  assert.strictEqual(E.navAgeHours("2027-01-01T00:00:00Z",now),null);
  assert.strictEqual(E.riskLabel({...nvda,nav_price_updated_at:"2027-01-01T00:00:00Z"}),"trap");});
t("invalid NAV timestamp traps",()=>assert.strictEqual(E.riskLabel({...nvda,nav_price_updated_at:"junk"}),"trap"));
t("NaN and negative prices rejected",()=>{
  assert.strictEqual(E.discountPct(NaN,100),null);assert.strictEqual(E.discountPct(-5,100),null);
  assert.strictEqual(E.riskLabel({...nvda,poolPrice:NaN}),"trap");assert.strictEqual(E.safeSize(-1000,500),0);
  assert.strictEqual(E.safeSize(1e6,-1),0);assert.strictEqual(E.safeSize(1e6,NaN),0);});
t("guardrail rejects NaN negative zero amounts and caps",()=>{
  const m={perTradeCap:500,dailyCap:1000};
  for(const usd of [NaN,-10,0,Infinity,"100"]) assert.strictEqual(E.guardrail({symbol:"NVDAc",usd,liquidityUsd:1e7},m,0).ok,false);
  assert.strictEqual(E.guardrail({symbol:"NVDAc",usd:10,liquidityUsd:1e7},{perTradeCap:NaN,dailyCap:1000},0).ok,false);
  assert.strictEqual(E.guardrail({symbol:"NVDAc",usd:10,liquidityUsd:1e7},m,NaN).ok,false);});
t("allowlist case insensitive, no bypass by case",()=>{
  assert(E.guardrail({symbol:"nvdac",usd:10,liquidityUsd:1e7},{allowlist:["NVDAc"],perTradeCap:500,dailyCap:1000},0).ok);
  assert.strictEqual(E.guardrail({symbol:"TSLAc",usd:10,liquidityUsd:1e7},{allowlist:["nvdac"],perTradeCap:500,dailyCap:1000},0).ok,false);});
t("oracle symbol-only never clears",()=>{
  const v=E.oracleVerdict("NVDAc",[nvda],{perTradeCap:500},now);
  assert.strictEqual(v.verdict,"BLOCK");assert(v.checks[0].name.includes("by address"));});
t("oracle invalid multiplier blocks",()=>assert.strictEqual(
  E.oracleVerdict(nvda.contract_address,[{...nvda,multiplier:"8"}],{perTradeCap:500},now).verdict,"BLOCK"));
t("whyCard survives hostile feed types",()=>{
  const w=E.whyCard({...nvda,name:"<script>x</script>",multiplier:"x",pendingAction:{description:42},supplyGrowthPct:NaN},{perTradeCap:500});
  assert(w.plain.includes("<script>"));assert(!w.plain.includes("NaN"));});
t("audit chain verifies and detects tampering",()=>{
  const mk=(prev,entry)=>{const r={...entry,at:"2026-12-11T21:00:00Z",prev};r.hash=E.hashChain(prev,r);return r;};
  const a=mk("0",{type:"oracle",result:"BLOCK"}),b=mk(a.hash,{type:"approve",result:"paper"});
  assert(E.verifyAudit([a,b]));
  assert.strictEqual(E.verifyAudit([a,{...b,result:"paper $9999"}]),false);
  assert.strictEqual(E.verifyAudit([a,{...b,at:"2020-01-01T00:00:00Z"}]),false);
  assert.strictEqual(E.verifyAudit("junk"),false);});
t("whyCard includes CoinGecko market check with source",()=>{
  const w=E.whyCard({...nvda,coingecko:{price_usd:127.94,change_24h_pct:0.98,volume_24h_usd:38842703,market_cap_usd:13837457},coingeckoFetchedAt:"2026-12-11T20:46:00Z"},{perTradeCap:500});
  assert(w.whyNow.join(" ").includes("CoinGecko market check: $127.94"));
  assert(w.whyNow.join(" ").includes("Source CoinGecko"));});
t("whyCard states CoinGecko gap honestly",()=>{
  const w=E.whyCard({...nvda,coingecko:null},{perTradeCap:500});
  assert(w.risks.join(" ").includes("No CoinGecko market coverage"));});
t("whyCard rejects hostile CoinGecko types",()=>{
  const w=E.whyCard({...nvda,coingecko:{price_usd:"x",change_24h_pct:NaN,volume_24h_usd:-1}},{perTradeCap:500});
  assert(!w.whyNow.join(" ").includes("NaN"));assert(w.risks.join(" ").includes("No CoinGecko"));});
console.log(n+" tests passed");
