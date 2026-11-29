# Incident runbook

## Before mainnet

- Create the KV namespace (`wrangler kv namespace create RAILS_KV`) and bind it. `/health` must report `"durable": true`.
- Set `PAY_TO`, `FACILITATOR_URL`, `PAYER_ALLOWLIST`, `WEBHOOK_SECRET` with `wrangler secret put`.
- Check `/metrics` after a settlement: `paid` should equal the number of settled references.
- Confirm `DAILY_LIMIT_USD`, `RATE_LIMIT` and `RATE_WINDOW_SECONDS` match the merchant's risk policy.

## Symptoms and actions

| Symptom | Check | Action |
|---|---|---|
| 429 on requests | `/metrics`, rate-limit key | Raise `RATE_LIMIT` or inspect the client IP; do not disable the limit. |
| 402 "payer not allowed" | `PAYER_ALLOWLIST` | Add the payer address deliberately; log the change. |
| 429 "daily limit exceeded" | `spend:<day>:<payer>` key | Verify the payer and amount; raise `DAILY_LIMIT_USD` only with approval. |
| Facilitator 502 | primary and `FACILITATOR_FALLBACK_URL` | Failover is automatic; replace a dead URL in secrets. |
| Webhook 401 | `X-Signature` vs `WEBHOOK_SECRET` | Rotate the secret; re-sign with `sha256=<hex>` HMAC. |
| Audit chain mismatch | `audit:chain:head` and `audit:<hash>` | Stop settlements, preserve KV, investigate before resuming. |

## Recovery

Settlement is idempotent by transaction hash (`idem:<txHash>`). Replaying the same payment
returns `replayed: true` and does not re-apply order/pledge/loan state. Do not delete `idem:*`
or `audit:*` keys. Keep a separate export of audit records for disputes.

## Known limits

Watch-only USDT endpoints cannot move funds; x402 settles USDC. Trading, crowdfunding and
lending are scaffolds without escrow, credit checks or a lending licence.
