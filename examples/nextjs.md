# Next.js / React integration

Install nothing: copy `sdk/client.js` into your app (or point at the deployed Worker URL).

```ts
import { createRailsClient } from '@/lib/rails-client';

const rails = createRailsClient({ baseUrl: process.env.NEXT_PUBLIC_RAILS_URL });

// Wallet: read-only, hardware-custodied address
const balance = await rails.wallet.balance(process.env.NEXT_PUBLIC_USDT_ADDRESS!);

// Trading
const quote = await rails.trading.quote({ side: 'buy', amountUsd: 100, priceUsd: 10 });
const order = await rails.trading.placeOrder({ side: 'buy', amountUsd: 100, priceUsd: 10 });
if ('paymentRequired' in order) showX402Prompt(order.requirements);

// Crowdfunding
const campaigns = await rails.crowdfunding.list();
const pledge = await rails.crowdfunding.pledge(campaigns[0].id, { amountUsd: 50, backer: 'user' });

// Loans
const loan = await rails.loans.apply({ principalUsd: 1000, termMonths: 12 });
const schedule = await rails.loans.schedule(loan.id);
```

Any 402 response returns `{ paymentRequired: true, requirements }`; render your x402 wallet
flow and retry the same call with `X-PAYMENT`.
