const APR = { A: 0.09, B: 0.14, C: 0.22 };
const grade = (principal) => (principal <= 1000 ? 'A' : principal <= 5000 ? 'B' : 'C');

export async function applyForLoan({ borrower, principalUsd, termMonths = 12 } = {}, coll) {
  const principal = Number(principalUsd);
  const months = Number(termMonths);
  if (!(principal > 0)) throw new Error('principalUsd must be positive');
  if (!Number.isInteger(months) || months < 1 || months > 60) throw new Error('termMonths must be 1-60');
  const g = grade(principal);
  const apr = APR[g];
  const monthlyRate = apr / 12;
  const monthly = Math.round((principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months))) * 100) / 100;
  const id = `ln_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const application = {
    id, borrower: borrower || 'anonymous', principalUsd: principal, termMonths: months,
    grade: g, apr, monthlyPaymentUsd: monthly, outstandingUsd: principal,
    status: 'pending_review', createdAt: new Date().toISOString(),
  };
  await coll.loans.put(id, application);
  return application;
}

export async function approveLoan(id, coll) {
  const loan = await coll.loans.get(id);
  if (!loan) throw new Error('loan not found');
  loan.status = 'active';
  await coll.loans.put(id, loan);
  return loan;
}

export async function repayLoan(id, amountUsd, coll) {
  const loan = await coll.loans.get(id);
  if (!loan) throw new Error('loan not found');
  const amount = Number(amountUsd);
  if (!(amount > 0)) throw new Error('amountUsd must be positive');
  loan.outstandingUsd = Math.max(0, Math.round((loan.outstandingUsd - amount) * 100) / 100);
  if (loan.outstandingUsd === 0) loan.status = 'repaid';
  await coll.loans.put(id, loan);
  return loan;
}

export function repaymentSchedule(id, loan) {
  if (!loan) throw new Error('loan not found');
  const rows = [];
  let balance = loan.principalUsd;
  for (let month = 1; month <= loan.termMonths && balance > 0; month++) {
    const interest = Math.round(balance * (loan.apr / 12) * 100) / 100;
    const principalPaid = Math.min(balance, Math.round((loan.monthlyPaymentUsd - interest) * 100) / 100);
    balance = Math.round((balance - principalPaid) * 100) / 100;
    rows.push({ month, paymentUsd: Math.round((principalPaid + interest) * 100) / 100, principalUsd: principalPaid, interestUsd: interest, balanceUsd: balance });
  }
  return rows;
}

export function getLoan(id, coll) { return coll.loans.get(id); }
