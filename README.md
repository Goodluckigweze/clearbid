# ClearBid

Check before you bid.

Built for Base Stocks Maxxing Season, Agentic Stock Finance track. Deadline 12 December 2026, 23:59 UTC.

## The idea in one line

A research agent for tokenised stocks that explains every pick in plain words, a pre-trade oracle that verifies the contract before any trade, and guardrails that refuse traps. Alerts, not orders. You approve everything.

## Why this wins the angle

The showcase is crowded with auto portfolios, yield agents and execution bots. ClearBid is the layer a beginner actually needs before trusting any of them. Copycat tokens share tickers with real ones. Dividends move a multiplier instead of your balance, so one token stops equalling one share. Official value feeds freeze when US markets close. Thin pools punish normal order sizes. ClearBid checks all four, in the open, with numbers.

Every suggestion carries a why card: why this stock in plain words, why now with numbers, what could go wrong, safe size, and the exit rule. No why, no suggestion. Risk labels are safe, watch or trap. The paper track record starts today in your browser, losses included, no backtest claims.

## Judge verification in five minutes

1. Open the live site: https://goodluckigweze.github.io/clearbid/ No build step, no keys, no wallet. Source: https://github.com/Goodluckigweze/clearbid
2. Confirm the badge says LIVE DATA with a token count and fetched time. Verified 11 Dec 2026 evening: 498 tokenised stocks from Coinbase, 13 with Chainlink NAV, pool depth live from DexScreener. Coinbase sends no CORS header, so reference data is refreshed server side into data.json and loaded from this origin, with the fetched time shown on the page. If that file cannot load, the badge says SEED SNAPSHOT with the capture date, in plain words.
3. Read the top ranked pick. Check the discount against pool price and NAV, the safe size against pool depth, and the why card.
4. In the oracle, press Try a copycat address. BLOCK, with the reason. Press Try canonical NVDAc. It fills the contract address, because a symbol alone never clears. Five checks listed, pass or fail.
5. Press the kill switch. Every approval disables. Set an allowlist and watch off list picks block.
6. Approve a paper trade. It lands in the track record and the hash chained audit log. Export the JSON.
7. Run the tests: node test/engine.test.js. Twenty nine tests, all green, including security regressions.

## What is live and what is seed

Live: Coinbase Tokenized Stocks API for canonical contracts, supply, multiplier, pause state, Chainlink NAV with timestamp, and corporate actions, refreshed server side into data.json because the API sends no CORS header for browsers. DexScreener pool price and depth are read live in the browser. CoinGecko market price, 24 hour change, volume and market cap are refreshed server side into data.json by scripts/fetch-coingecko.py, with source and fetched time shown on the page and in every why card. The CoinGecko key never enters this repo or the site. Coverage is honest: on 11 Dec 2026 CoinGecko priced all 13 ranked NAV tokens and 74 of 498 listed tokens. Tokens without CoinGecko coverage say so in their risk card instead of guessing. The page rechecks every two minutes and shows the reference data fetched time.
Seed: only if a feed is blocked, a labelled snapshot of the 13 NAV tokens captured 11 Dec 2026 evening WAT, with real prices and depth from that moment.
Paper: positions, approvals and money. ClearBid holds no keys, signs nothing, moves no funds.
Supply growth is measured since your first visit and stored locally. It is not presented as market history.
Scores are an open ranking heuristic: discount to NAV, liquidity, pending corporate action, supply growth, NAV freshness. Not price predictions, not financial advice.

## Files

index.html is the app. engine.js is the pure logic: scoring, why cards, oracle verdicts, guardrails, hash chain. test/engine.test.js proves the behaviour. SPEC.md holds design and competitor notes. SUBMISSION.md holds X copy and form fields. demo holds the video.

## Safety notes

Tokenised stocks are certificates over custodied shares, not direct share ownership, and are not available to US users. ClearBid enables no trading for anyone. It researches, verifies, explains and refuses.

## Security audit, 11 Dec 2026

Audited our own code only. Fixed: feed and localStorage data escaped before rendering, inline handlers replaced with delegated events keyed by contract address, DexScreener pools matched by contract address instead of ticker so a copycat pool cannot lend price or depth to a canonical symbol, symbol-only oracle queries can never clear, future or invalid NAV timestamps are untrusted rather than fresh, NaN, negative and non-numeric amounts and caps are rejected by the guardrail, approve revalidates kill switch, allowlist, caps, slippage and risk label at click time instead of trusting a rendered button, daily spend persists across reloads with the actual approved amount, feed responses are status and shape checked, and the audit hash now covers timestamp and previous hash with a verify function.

Residual risks, stated plainly. The audit log lives in the browser and uses a fast non-cryptographic hash. It detects naive edits, it does not stop the device owner rewriting history and recomputing hashes. It is a transparency record, not proof. Feed integrity still depends on Coinbase and DexScreener over HTTPS. A compromised feed can mislead rankings, though it can no longer inject script. The page uses inline script, so the content security policy allows inline script from this file only and restricts connections to the two feed hosts. Paper only remains the main protection: no keys, no signing, no funds.
