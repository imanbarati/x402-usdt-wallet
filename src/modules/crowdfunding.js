const campaigns = new Map();
const pledges = [];

export function createCampaign({ title, targetUsd, deadline } = {}) {
  if (!title || !(Number(targetUsd) > 0)) throw new Error('title and positive targetUsd are required');
  const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const campaign = {
    id, title, targetUsd: Number(targetUsd),
    deadline: deadline || new Date(Date.now() + 30 * 864e5).toISOString(),
    createdAt: new Date().toISOString(),
  };
  campaigns.set(id, campaign);
  return campaign;
}

export function pledge(campaignId, { amountUsd, backer } = {}) {
  const campaign = campaigns.get(campaignId);
  if (!campaign) throw new Error('campaign not found');
  const amount = Number(amountUsd);
  if (!(amount > 0)) throw new Error('amountUsd must be positive');
  if (new Date(campaign.deadline).getTime() < Date.now()) throw new Error('campaign closed');
  const entry = {
    id: `plg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    campaignId, amountUsd: amount, backer: backer || 'anonymous',
    status: 'pending_payment', createdAt: new Date().toISOString(),
  };
  pledges.push(entry);
  return { ...entry, paymentRef: `/paid/order?ref=${entry.id}` };
}

export function progress(campaignId) {
  const campaign = campaigns.get(campaignId);
  if (!campaign) throw new Error('campaign not found');
  const raised = pledges.filter((p) => p.campaignId === campaignId && p.status === 'funded')
    .reduce((sum, p) => sum + p.amountUsd, 0);
  return { campaignId, targetUsd: campaign.targetUsd, raisedUsd: raised, percent: Math.min(100, Math.round(raised / campaign.targetUsd * 100)) };
}

export function fundPledge(id, txHash) {
  const entry = pledges.find((p) => p.id === id);
  if (!entry) throw new Error('pledge not found');
  entry.status = 'funded';
  entry.txHash = txHash || null;
  return entry;
}

export function listCampaigns() { return [...campaigns.values()].map((c) => ({ ...c, ...progress(c.id) })); }
