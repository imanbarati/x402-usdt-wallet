import * as trading from './modules/trading.js';
import * as crowdfunding from './modules/crowdfunding.js';
import * as loans from './modules/loans.js';

export { trading, crowdfunding, loans };

export const capabilities = [
  'wallet.balance', 'wallet.transfers', 'payments.x402',
  'trading.quote', 'trading.placeOrder', 'trading.fillOrder',
  'crowdfunding.createCampaign', 'crowdfunding.pledge', 'crowdfunding.progress',
  'loans.apply', 'loans.approve', 'loans.repay', 'loans.schedule',
];
