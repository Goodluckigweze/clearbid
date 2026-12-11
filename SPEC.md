# BrakeDesk spec and competitor notes

Date checked: 11 December 2026. Sources: base.org/stocksmaxxing, base.org/stocksmaxxing/rules, public showcase on the same page, web search for named entries.

## Contest facts verified on official pages

Three tracks judged separately. Agentic Stock Finance is the fit: agents that research, earn or trade around tokenised stocks.
Submit by 12 December 2026, 23:59 UTC: public X post with a video demo tagging @buildonbase, plus the official submission form with the X link and track.
Testnet submissions are not judged less favourably. No purchase, wallet funding or token holding required to enter.
Projects that enable trading for US users are not eligible. Winners face identity verification and tax forms, reply within seven days.
Judging criteria weights are not published on the fetched official page. The rules say criteria on the quest page, weighted equally unless stated. One secondary registry claims traction 50, product quality 25, public build activity 25. That split is ASSUMED, not verified, and the build does not depend on it.

## What entrants already built

From the official showcase, Agentic track: YieldSeeker, DeFi agents for yield and borrowing with stock strategies planned. Glider, non custodial auto portfolios with shareable stock strategies. Blocktronics, onchain forensics data for humans and agents.
Named in search: NAVigator, fair value liquidity agent for tokenised stock pools with an MCP server, read only phase. quantL, buy stocks with any coin plus a paid data agent over x402.
Crowded angles: auto portfolios, yield chasing, trading execution, paid data feeds, fair value pricing.
Empty angle: the guardrail layer itself. Nobody in the showcase leads with refusal, mandates, injection resistance or audit. That is BrakeDesk.

## Design

Mechanic in the title and shot one: the agent proposes, the gate says no.
Mandate: allowlist, per trade cap, daily cap, concentration cap, supply floor, data freshness limit, kill switch.
Research: live Coinbase tokenised stocks API, scored on supply depth and listing age, no price claims.
Adversarial demo: oversized trade, injected webpage instruction, off allowlist ticker. All blocked with named rules.
Audit: every verdict hash chained, exportable JSON.
Honest limits: paper only, no execution, no keys, scores are ranking heuristics, live feed can fall back to labelled seed rows.

## ClearBid merge, 11 Dec 2026 evening

User rejected BrakeDesk alone as too thin and ordered the merge: pre-trade oracle plus guardrailed research agent, beginner depth, why card on every suggestion.
Live verification that evening: Coinbase API returned 498 tokens, 13 with Chainlink NAV (ANTc, CRCLc, TSLAc, GOOGLc, SNDKc, MSTRc, INTCc, NVDAc, SPCXc, METAc, MSFTc, AAPLc, AMZNc), 81 corporate actions with DHRc, JPMc, AMGNc dividends announced and MSFTc applied 10 Dec. DexScreener depth ranged from about $9.7k on CRCLc, a trap, to about $4.1m on NVDAc. Multipliers already moved on several names, SNDKc at 8 after a split.
Ranking: discount to NAV, liquidity, pending corporate action, supply growth since first visit, NAV freshness. Risk labels safe, watch, trap. Oracle: canonical versus copycat, paused features, multiplier, NAV age, safe size at 1 percent of pool depth capped by mandate. Guardrails: allowlist, per trade and daily caps, slippage guard, kill switch. Paper track record local, starts today, no backtest.
Honest limits: only 13 names carry NAV, so discount ranking covers those 13 and the other 485 are oracle checkable but not ranked. No earnings or news fundamentals in free feeds. The edge claimed is market structure only.
