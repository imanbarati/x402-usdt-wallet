# Roadmap — USDT / x402 / hard-trust crypto wallet

## Phase 0 — Foundation (done)
- BrightPath front end with original branding and Persian/RTL.
- Moadian POS bridge: POS / CRM / WooCommerce → Iranian e-invoice.
- Reverse-engineering notes for the two reference apps.

## Phase 1 — Watch-only USDT wallet (implemented in this template)
- TRC-20 USDT balance and confirmed Transfer events via TronGrid REST.
- Address validation; no private key, seed phrase, or signing material in the Worker.
- Hard-trust rule: keys stay in a hardware wallet / HSM offline; the Worker only observes.

## Phase 2 — x402 Cloudflare free-tier gate (implemented in this template)
- HTTP 402 payment requirements on `/paid/order`.
- `X-PAYMENT` parsing, facilitator `/verify` and `/settle` calls.
- Cloudflare Workers free tier: `wrangler deploy`, no paid plan required.

## Phase 3 — Merchant loop
- WooCommerce / POSMana CRM / tavpos order gets an x402 payment link.
- Settlement callback marks the order paid and calls `moadian-pos-bridge /invoice/submit`.
- Payment-to-invoice correlation by order id (idempotency + audit log).

## Phase 3b — Finance rails (implemented in this template)
- Trading quotes and orders, crowdfunding campaigns/pledges, loan applications, schedules and repayments.
- One shared SDK client so Next.js, React Native and Android integrate identically.
- Settlement references (`ord_`, `plg_`, `ln_`) flip module state when an x402 payment settles.

## Phase 4 — Hard trust and risk controls (partly implemented)
- Implemented: rate limits, payer allowlist, daily caps, hash-chained audit, idempotency,
  facilitator failover, signed webhooks, metrics endpoint and an incident runbook.
- Not implemented: hardware-backed signing, multisig approvals and encrypted audit export.
- Hardware-backed custody policy, withdrawal allowlist, daily limits, multisig approvals.
- Rate limits, replay protection, webhook signature checks, encrypted audit trail.
- KYC/AML review before any fiat off-ramp.

## Phase 5 — Mainnet readiness
- Testnet drills, Facilitator failover, monitoring/alerts, incident runbook.
- Independent security review before handling real value.

## Explicit non-goals for now
- No key generation, no hot wallet, no custody of customer funds.
- Durable KV storage and settlement idempotency are implemented; escrow, credit checks and
  licensing are not.
- Trading, crowdfunding and lending logic here is a scaffold: no real order book,
  credit bureau, or lending licence. Do not extend to real value without that infrastructure.
- No claim that x402 natively settles USDT; the x402 rail here is USDC, USDT is observed separately.
- No government branding or official claims from the reference apps.
