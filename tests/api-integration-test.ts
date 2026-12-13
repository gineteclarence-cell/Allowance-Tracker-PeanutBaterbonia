import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function request(
  path: string,
  options: RequestInit & { token?: string } = {}
) {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  return { status: res.status, data };
}

function addDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

async function runTests() {
  console.log('Running Allowance Tracker E2E API Integration Tests...');
  const uniqueSuffix = Date.now();
  const emailA = `student.a.${uniqueSuffix}@ssu.edu.ph`;
  const emailB = `student.b.${uniqueSuffix}@ssu.edu.ph`;

  // 1. Unauthorized access blocked
  const unauth = await request('/api/dashboard/overview');
  assert.equal(unauth.status, 401, 'Protected route must reject unauthenticated requests');

  // 2. Student A Registration
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Juan Dela Cruz',
      email: emailA,
      phoneNumber: '09171234567',
      password: 'Password123!',
    }),
  });
  assert.equal(regA.status, 201, 'Registration should return 201');
  assert.ok(regA.data.token, 'Registration should issue Bearer token');
  const tokenA = regA.data.token as string;

  // 3. Invalid login credentials
  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: emailA, password: 'WrongPassword' }),
  });
  assert.equal(badLogin.status, 401, 'Invalid login must return 401');

  // 4. Student B Registration for isolation check
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Maria Santos',
      email: emailB,
      phoneNumber: '09187654321',
      password: 'Password123!',
    }),
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token as string;

  // 5. Create Allowance Period (starts today, next padala in 2 days -> triggers LowBalance since default threshold=2)
  const allowRes = await request('/api/allowances', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      startingAmount: 1000,
      startDate: addDays(0),
      nextPadalaDate: addDays(2),
    }),
  });
  assert.equal(allowRes.status, 201);
  const periodId = allowRes.data.allowance.id as string;
  assert.equal(allowRes.data.allowance.status, 'LowBalance');

  // 6. Verify duplicate active period prevented
  const dupAllow = await request('/api/allowances', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      startingAmount: 1200,
      startDate: addDays(1),
      nextPadalaDate: addDays(8),
    }),
  });
  assert.equal(dupAllow.status, 409);

  // 7. Student B isolation check on Student A's period
  const crossAccess = await request(`/api/allowances/${periodId}`, {
    token: tokenB,
  });
  assert.equal(crossAccess.status, 404, 'Student B must not access Student A period');

  // 8. Record regular & unexpected expenses
  const exp1 = await request('/api/expenses', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      amount: 250.5,
      category: 'Food',
      isUnexpected: false,
      note: 'Weekly rice and ulam',
    }),
  });
  assert.equal(exp1.status, 201);
  assert.equal(exp1.data.period.remainingBalance, 749.5);

  const exp2 = await request('/api/expenses', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      amount: 749.5,
      category: 'School Requirements',
      isUnexpected: true,
      note: 'Unexpected thesis hardbound fee',
    }),
  });
  assert.equal(exp2.status, 201);
  assert.equal(exp2.data.period.remainingBalance, 0);
  assert.equal(exp2.data.period.status, 'Depleted');

  // 9. Edit & Delete expense recalculates balance
  const exp2Id = exp2.data.expense.id as string;
  const editExp = await request(`/api/expenses/${exp2Id}`, {
    method: 'PUT',
    token: tokenA,
    body: JSON.stringify({ amount: 500 }),
  });
  assert.equal(editExp.status, 200);
  assert.equal(editExp.data.period.remainingBalance, 249.5);
  assert.equal(editExp.data.period.status, 'LowBalance');

  // 10. Parent Sharing: consent required before invitation
  const blockedInvite = await request('/api/parent-links/invitations', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      parentFullName: 'Elena Dela Cruz',
      messengerContact: 'm.me/elena.dc',
    }),
  });
  assert.equal(blockedInvite.status, 400);

  // Grant consent (TotalsOnly)
  const grant = await request('/api/parent-links/consent', {
    method: 'PUT',
    token: tokenA,
    body: JSON.stringify({
      consentStatus: 'Granted',
      detailLevel: 'TotalsOnly',
    }),
  });
  assert.equal(grant.status, 200);

  // Send invitation & accept via public parent token
  const invite = await request('/api/parent-links/invitations', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      parentFullName: 'Elena Dela Cruz',
      messengerContact: 'm.me/elena.dc',
    }),
  });
  assert.equal(invite.status, 201);
  const invToken = invite.data.invitation.invitationToken as string;

  const accept = await request(`/api/parent-invitations/${invToken}/respond`, {
    method: 'POST',
    body: JSON.stringify({ decision: 'Accepted' }),
  });
  assert.equal(accept.status, 200);
  assert.equal(accept.data.invitation.status, 'Accepted');

  // 11. Generate Weekly Summary (TotalsOnly should omit transactions)
  const report = await request('/api/reports/weekly/generate', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({ deliverToParent: true }),
  });
  assert.equal(report.status, 201);
  assert.equal(report.data.summary.detailLevel, 'TotalsOnly');
  assert.equal(report.data.summary.payloadSnapshot.transactions, undefined);
  assert.equal(report.data.deliveryInfo.delivered, true);

  // 12. Revoke consent stops delivery
  const revoke = await request('/api/parent-links/revoke', {
    method: 'POST',
    token: tokenA,
  });
  assert.equal(revoke.status, 200);
  assert.equal(revoke.data.parentLink.consentStatus, 'Revoked');

  const reportAfterRevoke = await request('/api/reports/weekly/generate', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({ deliverToParent: true }),
  });
  assert.equal(reportAfterRevoke.status, 201);
  assert.equal(reportAfterRevoke.data.deliveryInfo.delivered, false);

  // 13. Close period & verify expenses cannot be added to closed period
  const closePeriod = await request(`/api/allowances/${periodId}`, {
    method: 'PUT',
    token: tokenA,
    body: JSON.stringify({ status: 'Closed' }),
  });
  assert.equal(closePeriod.status, 200);
  assert.equal(closePeriod.data.allowance.status, 'Closed');

  const addAfterClose = await request('/api/expenses', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      allowancePeriodId: periodId,
      amount: 50,
      category: 'Food',
      isUnexpected: false,
    }),
  });
  assert.equal(addAfterClose.status, 400);

  console.log('All 13 end-to-end API integration assertions passed!');
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
