# Android / POSMana integration

The Worker is plain HTTP + JSON, so the Android client only needs OkHttp (or Ktor).
Base URL comes from build config / runtime settings, never hardcoded secrets.

```
GET  /health
GET  /capabilities
GET  /usdt/balance?address=T...
POST /trade/quote          {"side":"buy","amountUsd":100,"priceUsd":10}
POST /trade/order          -> 201 with paymentRef
GET  /crowdfund/campaigns
POST /crowdfund/campaigns/{id}/pledge   {"amountUsd":50,"backer":"device-id"}
POST /loans/apply          {"principalUsd":1000,"termMonths":12}
GET  /loans/{id}/schedule
POST /loans/{id}/repay     {"amountUsd":50}
```

On a 402 response, show the payment sheet and retry with `X-PAYMENT`. No key material is
ever sent from the device to the Worker: signing happens in the user's wallet.
