#!/usr/bin/env python3
"""Refresh CoinGecko market data into data.json, server side only.

The API key never enters this repo or the site. It is read from the
COINGECKO_API_KEY environment variable when present (for example a CI
secret), or from the local Muse credential vault surrogate when this
runs on the owner's machine. Only the returned market figures, with
source and fetched time, are written into data.json.
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data.json"
HOST = "pro-api.coingecko.com"


def fetch_batch(addresses):
    query = urllib.parse.urlencode({
        "contract_addresses": ",".join(addresses),
        "vs_currencies": "usd",
        "include_market_cap": "true",
        "include_24hr_vol": "true",
        "include_24hr_change": "true",
        "include_last_updated_at": "true",
    })
    request = urllib.request.Request(
        "https://" + HOST + "/api/v3/simple/token_price/base?" + query)
    key = os.environ.get("COINGECKO_API_KEY")
    if key:
        request.add_header("x-cg-pro-api-key", key)
    else:
        sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
        from dynamic_credentials import add_surrogate_to_request
        add_surrogate_to_request(request, "custom.coingecko",
                                 allowed_hosts=[HOST])
    with urllib.request.urlopen(request, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError("CoinGecko HTTP " + str(response.status))
        return json.loads(response.read().decode("utf-8"))


def clean(value, positive=True):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if not math.isfinite(value) or (positive and value <= 0):
        return None
    return value


def main():
    data = json.loads(DATA.read_text())
    tokens = [t for t in data.get("tokens", [])
              if isinstance(t.get("contract_address"), str)]
    by_contract = {}
    for i in range(0, len(tokens), 100):
        batch = tokens[i:i + 100]
        result = fetch_batch([t["contract_address"] for t in batch])
        if not isinstance(result, dict):
            raise RuntimeError("bad CoinGecko response shape")
        for address, row in result.items():
            if not isinstance(row, dict):
                continue
            price = clean(row.get("usd"))
            if price is None:
                continue
            by_contract[address.lower()] = {
                "price_usd": price,
                "market_cap_usd": clean(row.get("usd_market_cap")),
                "volume_24h_usd": clean(row.get("usd_24h_vol")),
                "change_24h_pct": clean(row.get("usd_24h_change"),
                                         positive=False),
                "last_updated_at": clean(row.get("last_updated_at")),
            }
    data["coingecko"] = {
        "source": "CoinGecko Pro API, simple token price on Base",
        "fetched_at": datetime.now(timezone.utc).isoformat()
                      .replace("+00:00", "Z"),
        "covered": len(by_contract),
        "total": len(tokens),
        "by_contract": by_contract,
    }
    DATA.write_text(json.dumps(data))
    print("CoinGecko priced coverage", len(by_contract), "of", len(tokens),
          "tokens, fetched", data["coingecko"]["fetched_at"])


if __name__ == "__main__":
    main()
