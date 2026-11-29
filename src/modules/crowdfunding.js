export async function createCampaign({ title, targetUsd, deadline } = {}, coll) {
  if (!title || !(Number(targetUsd) > 0)) throw new Error('title and positive targetUsd are required');
  const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const campaign = {
    id, title, targetUsd: Number(targetUsd),
    deadline: deadline || new Date(Date.now() + 30 * 864e5).toISOString(),
    createdAt: new Date().toISOString(),
  };
  await coll.campaigns.put(id, campaign);
  return campaign;
}

export async function pledge(campaignId, { amountUsd, backer } = {}, coll) {
  const campaign = await coll.campaigns.get(campaignId);
  if (!campaign) throw new Error('campaign not found');
  const amount = Number(amountUsd);
  if (!(amount > 0)) throw new Error('amountUsd must be positive');
  if (new Date(campaign.deadline).getTime() < Date.now()) throw new Error('campaign closed');
  const id = `plg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry = {
    id, campaignId, amountUsd: amount, backer: backer || 'anonymous',
    status: 'pending_payment', createdAt: new Date().toISOString(),
  };
  await coll.pledges.put(id, entry);
  return { ...entry, paymentRef: `/paid/order?ref=${id}` };
}

export async function progress(campaignId, coll) {
  const campaign = await coll.campaigns.get(campaignId);
  if (!campaign) throw new Error('campaign not found');
  const pledges = await coll.pledges.all();
  const raised = Object.values(pledges)
    .filter((p) => p.campaignId === campaignId && p.status === 'funded')
    .reduce((sum, p) => sum + p.amountUsd, 0);
  return { campaignId, targetUsd: campaign.targetUsd, raisedUsd: raised, percent: Math.min(100, Math.round(raised / campaign.targetUsd * 100)) };
}

export async function fundPledge(id, txHash, coll) {
  const entry = await coll.pledges.get(id);
  if (!entry) throw new Error('pledge not found');
  entry.status = 'funded';
  entry.txHash = txHash || null;
  await coll.pledges.put(id, entry);
  return entry;
}

export async function listCampaigns(coll) {
  const campaigns = await coll.campaigns.all();
  return Promise.all(Object.values(campaigns).map(async (c) => ({ ...c, ...(await progress(c.id, coll)) })));
}
