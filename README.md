# x402 + USDT watch-only wallet (Cloudflare free tier)

A small Cloudflare Worker template combining:
1. an x402 HTTP-402 payment gate (USDC over EVM via a facilitator), and
2. a watch-only TRC-20 USDT balance/history reader for a hardware-custodied address.

No keys, seeds, or signing material are handled by this Worker. "Hard trust" means the
private key never enters the service: custody stays offline in a hardware wallet/HSM.

## Important standard caveat

x402's common `exact` scheme settles **USDC on EVM networks** (this template defaults to
Base). USDT is **not** the x402 settlement asset here. The USDT endpoints are a separate
observation rail; do not present them as x402 settlement. If you need USDT settlement,
that requires a different gateway contract and its own audit.

## One integration surface for the other apps

`sdk/client.js` is a framework-agnostic client. Copy it into Next.js, React Native, or call the
same HTTP endpoints from the POSMana Android app. It covers wallet, x402 payments, trading,
crowdfunding and loans, so the other apps do not need module-specific code.

| Path | Behaviour |
|---|---|
| `GET /capabilities` | list of available rail operations |
| `POST /trade/quote` | fee and quantity for a buy/sell |
| `POST /trade/order` | creates an order with an x402 `paymentRef` |
| `GET /crowdfund/campaigns` | campaigns with progress |
| `POST /crowdfund/campaigns` | create campaign |
| `POST /crowdfund/campaigns/{id}/pledge` | pledge with payment ref |
| `POST /loans/apply` | application with grade, APR and monthly payment |
| `GET /loans/{id}/schedule` | amortization schedule |
| `POST /loans/{id}/repay` | repayment |

See `examples/nextjs.md` and `examples/android.md`.

## Endpoints

| Path | Behaviour |
|---|---|
| `GET /health` | service info |
| `GET /usdt/balance?address=T...` | TRC-20 USDT balance (6 decimals) |
| `GET /usdt/transfers?address=T...` | confirmed Transfer events |
| `GET /paid/order` | 402 + payment requirements, or verify/settle when `X-PAYMENT` is present |
| `GET /roadmap` | roadmap phases |

## Deploy on the free tier

```bash
npm install -g wrangler
cp .dev.vars.example .dev.vars   # fill locally, never commit
wrangler dev
wrangler deploy
```

Set production secrets (never commit values):

```bash
wrangler secret put PAY_TO
wrangler secret put FACILITATOR_URL
wrangler secret put TRONGRID_API_KEY   # optional but recommended
```

Non-secret values live in `wrangler.toml`: network, asset address, amount, timeout,
TRC-20 contract, TronGrid base URL, and `MOADIAN_BRIDGE_URL`.

## Secrets / variables

| Name | Where | Purpose |
|---|---|---|
| `PAY_TO` | secret | EVM address receiving x402 settlement |
| `FACILITATOR_URL` | secret | x402 facilitator base URL |
| `TRONGRID_API_KEY` | secret | optional higher-rate TronGrid access |
| `X402_NETWORK` / `X402_ASSET` | wrangler.toml | settlement network and token |
| `X402_MAX_AMOUNT` | wrangler.toml | atomic units (10000 = 0.01 USDC) |
| `X402_TIMEOUT` | wrangler.toml | payment validity window |
| `USDT_TRC20_CONTRACT` | wrangler.toml | USDT contract, defaults to TRC-20 mainnet |
| `MOADIAN_BRIDGE_URL` | wrangler.toml | downstream e-invoice bridge |

## Verification done locally

`node --test` passes (19 tests) and `node --check src/worker.js` passes. No npm install,
no deployment, and no live facilitator/TronGrid calls were made in this session.

## Roadmap

See `ROADMAP.md`. Phase 3 connects settlement to `imanbarati/moadian-pos-bridge`.

## Durable state and idempotency

`src/storage.js` uses a `RAILS_KV` binding when present and an in-memory map otherwise.
Orders, campaigns, pledges and loans are stored through `src/state.js`, so production
deployments survive isolate restarts. Settlements are idempotent by transaction hash
(`idem:<txHash>`) and write an `audit:<timestamp>:<ref>` record.

Create the namespace with `wrangler kv namespace create RAILS_KV`, then uncomment the
`[[kv_namespaces]]` block in `wrangler.toml`. Without it, `/health` reports
`"durable": false` and state is local to the isolate — fine for tests, not for money.

## Risk controls and monitoring

- Per-client rate limiting (`RATE_LIMIT`, `RATE_WINDOW_SECONDS`) and 429 responses.
- Payer allowlist (`PAYER_ALLOWLIST`) and per-payer daily spend cap (`DAILY_LIMIT_USD`).
- Facilitator failover via `FACILITATOR_FALLBACK_URL`.
- Hash-chained audit records (tamper-evident, no keys in the Worker) and settlement idempotency.
- `GET /metrics` for request/paid/rejected counters and durable-store status.
- `POST /webhooks/settlement` requires `X-Signature: sha256=<hmac>` using `WEBHOOK_SECRET`.

See `RUNBOOK.md` for incident response.

## Alignment with Cloudflare's x402 proxy template

This template did **not** originally use https://github.com/cloudflare/templates/tree/main/x402-proxy-template .
It now follows its patterns without taking its npm dependencies:

- Pattern-based protection via `PROTECTED_PATTERNS` (`pattern`, `price`, `description`).
- Stateless HMAC-signed session cookie (`JWT_SECRET`), valid one hour, `HttpOnly; Secure; SameSite=Lax`.
- `/__x402/health` and `/__x402/protected` endpoints.
- Transparent proxy mode when `ORIGIN_URL` is set: unmatched paths pass through, protected
  patterns require payment or a valid cookie.
- `NETWORK` defaults to `base-sepolia` (testnet), as in the official template; change to
  `base` only when ready for mainnet.

Differences: ours is dependency-free, adds watch-only USDT, trading/crowdfunding/loan rails,
KV durability, idempotency, rate limits and signed webhooks. Do not treat either template as
production-ready without an audit.
