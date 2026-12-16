import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseEnv } from 'node:util';
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
const localWeb = process.env.SPENZA_E2E_WEB_URL ?? 'http://localhost:3000';
const localApi = process.env.SPENZA_E2E_API_URL ?? 'http://localhost:4000';
const wrongPartyApi = process.env.SPENZA_E2E_WRONG_PARTY_API_URL;
const env = parseEnv(fs.readFileSync('.env.local', 'utf8'));
const database = parseEnv(fs.readFileSync('.env', 'utf8')).DATABASE_URL;
assert(env.CLERK_SECRET_KEY.startsWith('sk_test_'));
if (process.env.SPENZA_DISPOSABLE_DATABASE !== '1') {
  throw new Error('Set SPENZA_DISPOSABLE_DATABASE=1 only for a fresh disposable local PostgreSQL database.');
}
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
for (const endpoint of [localWeb, localApi, database, wrongPartyApi].filter(Boolean)) {
  assert(loopback.has(new URL(endpoint).hostname), 'Live checks require loopback endpoints');
}
const prisma = new PrismaClient({datasourceUrl: database});
const headers = { Authorization: `Bearer ${env.CLERK_SECRET_KEY}`, 'Content-Type': 'application/json' };
const providers = [];
const tag = `spenza-e2e-${randomBytes(5).toString('hex')}`;
async function clerk(path, method, body) {
 const response = await fetch(`https://api.clerk.com/v1${path}`, { method, headers, body: body && JSON.stringify(body) });
 const data = await response.json().catch(() => ({}));
 if (!response.ok) throw new Error(`Clerk ${method} ${path.split('/').filter(s => !s.startsWith('user_')).join('/')} returned ${response.status}: ${data.errors?.map(e => e.code).join(',')}`);
 return data;
}
async function call(page, path, method='GET', body, key, api=localApi) {
 return page.evaluate(async ({ url, method, body, key }) => {
  const bearer = await window.Clerk.session.getToken();
  const response = await fetch(url, { method, headers: { Authorization: `Bearer ${bearer}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'Idempotency-Key': key } : {}) }, body: body && JSON.stringify(body) });
  const json = response.status === 204 ? {} : await response.json();
  return { status: response.status, data: json.data, code: json.error?.code };
 }, { url: api+path, method, body, key });
}
function ok(result, message) {
 if (result.status < 200 || result.status >= 300) throw new Error(`${message}: ${result.status} ${result.code}`);
 return result.data;
}
async function actor(browser, index, invitePath='/dashboard') {
 const email = `${tag}-${index}+clerk_test@example.com`;
 const password = `Spenza!${randomBytes(18).toString('hex')}Az9`;
 const user = await clerk('/users', 'POST', { email_address: [email], password });
 providers.push(user.id);
 const { token } = await clerk('/sign_in_tokens', 'POST', { user_id: user.id, expires_in_seconds: 120 });
 const context = await browser.newContext(index === 2 ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {});
 const page = await context.newPage();
 await page.goto(`${localWeb}/login`);
 await page.waitForFunction(() => window.Clerk?.loaded && window.Clerk?.client, { timeout: 20000 });
 const result = await page.evaluate(async (ticket) => {
  try {
   const signIn = await window.Clerk.client.signIn.create({ strategy: 'ticket', ticket });
   if (signIn.status !== 'complete') return { state: signIn.status };
   await window.Clerk.setActive({ session: signIn.createdSessionId });
   return { state: 'complete' };
  } catch (error) { return { state: 'error', codes: error.errors?.map(({code}) => code) }; }
 }, token).catch(error => ({ state: 'navigation', error: error.message.includes('Execution context was destroyed') }));
 if (result.state !== 'complete' && !(result.state === 'navigation' && result.error)) throw new Error(`Clerk ticket session did not activate: ${JSON.stringify(result)}`);
 await page.goto(`${localWeb}${invitePath}`);
 await page.waitForFunction(() => Boolean(window.Clerk?.session?.user));
 const profile = ok(await call(page, '/v1/me'), 'real JWT profile');
 assert.equal(profile.email, email);
 assert.equal(profile.emailVerified, true);
 assert.equal(profile.currency, 'INR');
 return { page, id: profile.id, email };
}

async function createActors(browser, indices) {
 const results = await Promise.allSettled(indices.map(index => actor(browser, index)));
 return results.map(result => {
  if (result.status === 'rejected') throw result.reason;
  return result.value;
 });
}
async function main() {
 const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL });
 try {
  const a = await actor(browser, 1);
  if (wrongPartyApi) {
   const denied = await call(a.page, '/v1/me', 'GET', undefined, undefined, wrongPartyApi);
   assert.equal(denied.status, 401, 'the API must reject a Clerk session from an unapproved web origin');
   console.log('Real Clerk JWT accepted by the configured API and denied by an API with a different authorized party');
  }
  assert.equal(ok(await call(a.page, '/v1/analytics'), 'empty analytics').currency, 'INR');
  await a.page.goto(localWeb + '/dashboard/groups');
  await a.page.getByRole('button', { name: 'Create Group', exact: true }).first().click();
  await expect(a.page.getByRole('dialog').getByRole('combobox')).toContainText('INR');
  await a.page.keyboard.press('Escape');
  const group = ok(await call(a.page, '/v1/groups', 'POST', { name: `${tag} restaurant` }), 'create group');
  assert.equal(group.currency, 'INR');
  const base = `/v1/groups/${group.id}`;
  const invite = ok(await call(a.page, `${base}/invites`, 'POST', {}), 'create invite');
  const invitePath = `/join/${encodeURIComponent(invite.token)}`;
  const guest = await browser.newPage();
  await guest.goto(localWeb+invitePath);
  await guest.getByRole('link', { name: 'Sign in to join' }).click();
  await guest.waitForURL(url => url.pathname === '/login' && url.searchParams.get('redirect_url') === invitePath);
  await guest.close();
  const b = await actor(browser, 2, invitePath);
  await b.page.getByRole('button', { name: 'Join Group', exact: true }).click();
  await b.page.waitForURL(url => url.pathname === `/dashboard/groups/${group.id}`);
  const rest = await createActors(browser, [3, 4, 5]);
  const [c,d,e] = rest;
  ok(await call(c.page, `/v1/group-invites/${encodeURIComponent(invite.token)}/accept`, 'POST', {}), 'C accepts invite');
  const separate = ok(await call(d.page, '/v1/groups', 'POST', { name: `${tag} separate`, currency: 'USD' }), 'unrelated group');
  assert.equal(ok(await call(d.page, '/v1/groups/' + separate.id), 'read explicit currency').currency, 'USD');
  assert.equal(ok(await call(d.page, '/v1/analytics'), 'USD analytics').currency, 'USD');
  await d.page.goto(localWeb + '/dashboard/groups');
  await d.page.getByRole('button', { name: 'Create Group', exact: true }).first().click();
  const create = d.page.getByRole('dialog');
  await create.getByLabel('Group Name').fill('Weekend in Goa');
  const groupResponse = d.page.waitForResponse(r => r.url().endsWith('/v1/groups') && r.request().method() === 'POST');
  await create.getByRole('button', { name: 'Create Group' }).click();
  const newGroup = (await (await groupResponse).json()).data;
  assert.equal(newGroup.currency, 'INR');
  for (const [target, symbol] of [[separate, '$'], [newGroup, '₹']]) {
   await d.page.goto(localWeb + '/dashboard/groups/' + target.id);
   await d.page.getByRole('button', { name: 'Add Expense', exact: true }).click();
   const draft = d.page.getByRole('dialog');
   const input = draft.getByLabel('Amount', { exact: true });
   await expect(input).toHaveAttribute('placeholder', symbol + '0.00');
   await input.fill('125000.01');
   await expect(draft.getByRole('region', { name: 'Allocation preview' })).toContainText(symbol === '₹' ? '₹1,25,000.01' : '$125000.01');
   await d.page.keyboard.press('Escape');
   assert.equal(ok(await call(d.page, '/v1/groups/' + target.id), 'read unchanged group').currency, target.currency);
  }
  console.log('Profile, group form, omitted group currency and empty analytics default to INR. Explicit USD is preserved.');
  const deniedGroup = await call(e.page, base);
  assert.equal(deniedGroup.status, 404);
  assert.equal(deniedGroup.code, 'NOT_FOUND');
  assert.equal((await call(b.page, base)).data.members.length, 3);
  console.log('Five development Clerk accounts mapped to PostgreSQL; guest invite navigation and mobile acceptance passed');

  const reciprocal = await Promise.all([
   call(d.page, '/v1/friend-requests', 'POST', { email: e.email }),
   call(e.page, '/v1/friend-requests', 'POST', { email: d.email }),
  ]);
  assert.deepEqual(reciprocal.map(({ status }) => status).sort(), [201, 409]);
  const [sender, recipient] = reciprocal[0].status === 201 ? [d, e] : [e, d];
  const createdRequest = reciprocal.find(({ status }) => status === 201).data.friendshipId;
  assert.equal((await call(sender.page, '/v1/friend-requests/outgoing')).data[0].id, createdRequest);
  assert.equal((await call(recipient.page, '/v1/friend-requests/incoming')).data[0].id, createdRequest);
  const unrelatedResponse = await call(a.page, `/v1/friend-requests/${createdRequest}/accept`, 'POST');
  assert.equal(unrelatedResponse.status, 404);
  await recipient.page.goto(`${localWeb}/dashboard/friends`);
  await recipient.page.getByRole('tab', { name: /Friend Requests/ }).click();
  await recipient.page.getByRole('button', { name: 'Accept', exact: true }).click();
  await recipient.page.getByRole('tab', { name: 'My Friends', exact: true }).click();
  await expect(recipient.page.getByText(sender.email, { exact: true })).toBeVisible();
  assert((await call(sender.page, '/v1/friends')).data.some(friend => friend.id === recipient.id));
  const decline = ok(await call(c.page, '/v1/friend-requests', 'POST', { email: d.email }), 'send decline fixture');
  assert.equal((await call(d.page, `/v1/friend-requests/${decline.friendshipId}/decline`, 'POST')).status, 204);
  assert.equal((await prisma.friendship.findUnique({where:{id:decline.friendshipId}})).status, 'DECLINED');
  console.log('Reciprocal friend-request race, outbox, inbox, browser accept, and persisted decline passed');
  await b.page.goto(`${localWeb}/dashboard/profile`);
  await b.page.getByLabel('Display name').fill('Mobile profile verification');
  await b.page.getByText('Teal', { exact: true }).click();
  await b.page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await b.page.getByText('Profile saved.', { exact: true }).waitFor();
  await b.page.reload();
  assert.equal(await b.page.getByLabel('Display name').inputValue(), 'Mobile profile verification');
  assert(await b.page.getByRole('radio', { name: 'Teal' }).isChecked());
  const persisted = await prisma.user.findUnique({where:{id:b.id}});
  assert.equal(persisted.image, '/avatars/teal.png');
  await b.page.getByLabel('Appearance').selectOption('oled');
  await b.page.waitForFunction(() => document.documentElement.classList.contains('oled'));
  await b.page.reload();
  await b.page.waitForFunction(() => document.documentElement.classList.contains('oled'));
  assert.equal(await b.page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(0, 0, 0)');
  await b.page.getByLabel('Appearance').selectOption('light');
  console.log('Profile name and built-in avatar saved on mobile and persisted after refresh');
  const patched = ok(await call(a.page, '/v1/me', 'PATCH', { name: 'Release check' }), 'profile edit');
  assert.equal(patched.name, 'Release check');
  const groupMembers = [a.id, b.id, c.id];
  const key = randomUUID();
  const splits = [
   { type: 'EQUAL', participants: groupMembers.map(userId => ({ userId })), expected: [334,333,333] },
   { type: 'EXACT', participants: groupMembers.map((userId,i) => ({ userId, amountMinor: ['500','400','100'][i] })), expected: [500,400,100] },
   { type: 'PERCENTAGE', participants: groupMembers.map((userId,i) => ({ userId, percentageBps: [5000,3000,2000][i] })), expected: [500,300,200] },
   { type: 'SHARES', participants: groupMembers.map((userId,i) => ({ userId, shares: [3,2,1][i] })), expected: [500,333,167] },
  ];
  const created = [];
  for (const { expected, ...split } of splits) {
   const input = { title: `${tag} ${split.type}`, totalMinor: '1000', currency: 'INR', payers: [{userId:a.id,amountMinor:'700'},{userId:b.id,amountMinor:'300'}], split };
   const idempotencyKey = `${key}-${split.type}`;
   const expense = ok(await call(a.page, `${base}/expenses`, 'POST', input, idempotencyKey), `create ${split.type}`);
   const replay = ok(await call(a.page, `${base}/expenses`, 'POST', input, idempotencyKey), `replay ${split.type}`);
   assert.equal(replay.id, expense.id);
   assert.deepEqual(expense.allocations.map(x => Number(x.allocationMinor)), expected);
   assert.equal(await prisma.expense.count({where:{id:expense.id,totalMinor:1000n}}), 1);
   assert.equal(ok(await call(b.page, `${base}/expenses/${expense.id}`), 'member expense read').id, expense.id);
   const deniedExpense = await call(e.page, `${base}/expenses/${expense.id}`);
   assert.equal(deniedExpense.status, 404);
   assert.equal(deniedExpense.code, 'NOT_FOUND');
   created.push(expense);
  }
  const equal = created[0];
  const changes = await Promise.all([
   call(a.page, `${base}/expenses/${equal.id}`, 'PATCH', { expectedVersion: 1, title: `${tag} concurrent first` }, randomUUID()),
   call(a.page, `${base}/expenses/${equal.id}`, 'PATCH', { expectedVersion: 1, title: `${tag} concurrent second` }, randomUUID()),
  ]);
  assert.deepEqual(changes.map(c => c.status).sort(), [200,409]);
  const version = changes.find(c => c.status === 200).data.version;
  const pendingFile = fs.readFileSync('public/avatars/coral.png');
  const pendingReceipt = ok(await call(a.page, `${base}/receipts/upload-requests`, 'POST', {
   expenseId: equal.id, contentType: 'image/png', sizeBytes: pendingFile.length,
  }), 'receipt upload request on active expense');
  const pendingUpload = new URL(pendingReceipt.uploadUrl, localApi);
  assert.equal(pendingUpload.origin, new URL(localApi).origin);
  assert.equal((await fetch(pendingUpload, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: pendingFile })).status, 204);
  ok(await call(a.page, `${base}/expenses/${equal.id}/void`, 'POST', { expectedVersion: version }, randomUUID()), 'void expense');
  assert.equal((await call(a.page, `${base}/receipts/${pendingReceipt.id}/finalize`, 'POST', {})).status, 404);
  assert.equal((await prisma.receipt.findUnique({ where: { id: pendingReceipt.id } })).status, 'PENDING');
  assert.equal((await call(a.page, `${base}/receipts/${pendingReceipt.id}`, 'DELETE')).status, 204);
  async function balances() {
   const snapshot = ok(await call(b.page, `${base}/balances`), 'group balances');
   assert.equal(snapshot.members.reduce((sum, row) => sum + BigInt(row.netMinor), 0n), 0n);
   return new Map(snapshot.members.map(row => [row.userId, BigInt(row.netMinor)]));
  }
  const before = await balances();
  const paymentInput = { receiverId: a.id, amountMinor: '25', currency: 'INR' };
  const paymentKey = randomUUID();
  const payment = ok(await call(b.page, `${base}/settlements`, 'POST', paymentInput, paymentKey), 'partial settlement');
  const replayedPayment = ok(await call(b.page, `${base}/settlements`, 'POST', paymentInput, paymentKey), 'replayed partial settlement');
  assert.equal(replayedPayment.id, payment.id);
  const notifications = ok(await call(a.page, '/v1/notifications'), 'receive repayment notification');
  assert.equal(notifications.data.length, 1);
  const repayment = notifications.data.find(item => item.type === 'SETTLEMENT_COMPLETED' && item.link === `/dashboard/groups/${group.id}`);
  assert(repayment && !repayment.isRead);
  assert(!(ok(await call(b.page, '/v1/notifications'), 'sender notifications').data.some(item => item.id === repayment.id)));
  await a.page.goto(`${localWeb}/dashboard`);
  await a.page.getByRole('button', { name: /Notifications \(1 unread\)/ }).click();
  await a.page.getByRole('menuitem', { name: /Repayment recorded/ }).click();
  await a.page.waitForURL(url => url.pathname === `/dashboard/groups/${group.id}`);
  await expect.poll(async () => (await prisma.notification.findUnique({ where: { id: repayment.id } })).isRead).toBe(true);
  const after = await balances();
  assert.equal(after.get(b.id)-before.get(b.id), 25n);
  ok(await call(b.page, `${base}/settlements/${payment.id}/reverse`, 'POST', {}, randomUUID()), 'reversal');
  assert.deepEqual(await balances(), before);
  console.log('Four exact split oracles, duplicate replay, cross-account denial, concurrent edit, void, partial settlement and reversal passed');
  const penny = ok(await call(a.page, `${base}/expenses`, 'POST', {
   title: `${tag} one minor unit`, totalMinor: '1', currency: 'INR',
   payers: [{ userId: a.id, amountMinor: '1' }],
   split: { type: 'EQUAL', participants: [{ userId: a.id }, { userId: b.id }] },
  }, randomUUID()), 'one-minor-unit expense');
  assert.deepEqual(penny.allocations.map(row => row.allocationMinor), ['1', '0']);

  const invalid = await call(a.page, `${base}/expenses`, 'POST', {
   title: `${tag} invalid percentages`, totalMinor: '1000', currency: 'INR',
   payers: [{ userId: a.id, amountMinor: '1000' }],
   split: { type: 'PERCENTAGE', participants: groupMembers.map((userId, index) => ({
    userId, percentageBps: [5000, 3000, 1999][index],
   })) },
  }, randomUUID());
  assert.equal(invalid.status, 422);
  assert.equal(await prisma.expense.count({ where: { title: `${tag} invalid percentages` } }), 0);

  const search = await call(b.page, `/v1/search/expenses?q=${encodeURIComponent(tag)}&currency=INR`);
  assert.equal(search.status, 200);
  assert(search.data.data.some(expense => expense.id === penny.id));
  const analytics = ok(await call(b.page, `/v1/analytics?groupId=${group.id}`), 'group analytics');
  assert.equal(analytics.currency, 'INR');
  assert.equal(analytics.totalGroupExpensesMinor, '3001');
  ok(await call(b.page, '/v1/dashboard'), 'dashboard read');
  ok(await call(b.page, '/v1/activity'), 'activity read');
  console.log('Authenticated read models passed. Checking browser search filters');
  await b.page.goto(`${localWeb}/dashboard/search`);
  await b.page.getByLabel('Search expenses').fill(tag);
  const currencyFilter = b.page.getByLabel('Currency', { exact: true });
  await expect(b.page.getByLabel('Minimum amount')).toHaveAttribute('placeholder', '₹0.00');
  await expect(currencyFilter).toHaveValue('INR');
  await b.page.getByRole('link', { name: `${tag} one minor unit` }).waitFor();
  await b.page.getByLabel('Minimum amount').fill('999');
  await b.page.getByText('No expenses found', { exact: true }).waitFor();
  console.log('One-minor-unit rounding, invalid percentage atomicity, search, activity, dashboard and analytics passed');

  const receiptFile = fs.readFileSync('public/avatars/coral.png');
  const upload = ok(await call(a.page, `${base}/receipts/upload-requests`, 'POST', {
    expenseId: created[1].id, contentType: 'image/png', sizeBytes: receiptFile.length,
  }), 'receipt upload request');
  const uploadUrl = new URL(upload.uploadUrl, localApi);
  assert.equal(uploadUrl.origin, new URL(localApi).origin);
  const put = await a.page.evaluate(async ({ url, bytes }) => {
   const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: Uint8Array.from(bytes) });
   const error = response.ok ? undefined : (await response.json().catch(() => ({}))).error?.code;
   return { status: response.status, error };
  }, { url: uploadUrl.href, bytes: [...receiptFile] });
  assert.equal(put.status, 204, `local signed receipt upload: ${put.error ?? put.status}`);
  const receipt = ok(await call(a.page, `${base}/receipts/${upload.id}/finalize`, 'POST', {}), 'receipt finalize');
  assert.equal(receipt.status, 'READY');
  const reference = ok(await call(b.page, `${base}/receipts/${receipt.id}/url`), 'member receipt read');
  const view = new URL(reference.url, localApi);
  assert.equal(view.origin, new URL(localApi).origin);
  assert.deepEqual(Buffer.from(await (await fetch(view)).arrayBuffer()), receiptFile);
  const deniedReceipt = await call(e.page, `${base}/receipts/${receipt.id}/url`);
  assert.equal(deniedReceipt.status, 404);
  assert.equal(deniedReceipt.code, 'NOT_FOUND');
  assert.equal(await prisma.receipt.count({ where: { id: receipt.id, status: 'READY' } }), 1);
  assert.equal((await call(b.page, `${base}/receipts/${receipt.id}`, 'DELETE')).status, 403);

  await a.page.goto(`${localWeb}/dashboard/groups/${group.id}`);
  await a.page.getByRole('button', { name: new RegExp(`${tag} EXACT`) }).click();
  const receiptDialog = a.page.getByRole('dialog', { name: `${tag} EXACT` });
  const removeButton = receiptDialog.getByRole('button', { name: 'Remove receipt 1' });
  await removeButton.click();
  await receiptDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(receiptDialog.getByRole('button', { name: 'Receipt 1', exact: true })).toBeVisible();
  await removeButton.click();
  await receiptDialog.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(receiptDialog.getByRole('button', { name: 'Add Receipt', exact: true })).toBeVisible();
  assert.equal((await call(a.page, `${base}/receipts/${receipt.id}`, 'DELETE')).status, 204);
  assert.equal((await call(a.page, `${base}/receipts/${receipt.id}/url`)).status, 404);
  assert.equal((await prisma.receipt.findUnique({ where: { id: receipt.id } })).status, 'DELETED');

  const picker = a.page.waitForEvent('filechooser');
  await receiptDialog.getByRole('button', { name: 'Add Receipt', exact: true }).click();
  await (await picker).setFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: receiptFile });
  await expect(receiptDialog.getByRole('button', { name: 'Receipt 1', exact: true })).toBeVisible();
  assert.equal(await prisma.receipt.count({ where: { expenseId: created[1].id, status: 'READY' } }), 1);
  console.log('Private receipt upload, authorization, browser removal and reattachment passed using the local storage adapter');

  const [f, g] = await createActors(browser, [6, 7]);
  for (const member of [d, e, f, g]) {
   ok(await call(member.page, `/v1/group-invites/${encodeURIComponent(invite.token)}/accept`, 'POST', {}), 'dinner member joins');
  }
  const repeat = ok(await call(b.page, `/v1/group-invites/${encodeURIComponent(invite.token)}/accept`, 'POST', {}), 'repeat invitation acceptance');
  assert.equal(repeat.alreadyMember, true);

  // Shared food and individual drinks subtotal 14,690 minor units. An 8% tax rounds to 1,175.
  // Starting charges are 1,234, 1,749, 2,698, 2,800, 2,100, 2,099 and 2,010.
  // The four extra tax units go to positions 2, 6, 3 and 7 by fractional remainder.
  const dinnerAllocations = ['1332', '1889', '2914', '3024', '2268', '2267', '2171'];
  const dinner = ok(await call(a.page, `${base}/expenses`, 'POST', {
   title: `${tag} seven-person dinner`, totalMinor: '15865', currency: 'INR',
   payers: [{ userId: a.id, amountMinor: '10000' }, { userId: d.id, amountMinor: '5865' }],
   split: {
    type: 'EXACT',
    participants: [a, b, c, d, e, f, g].map(({ id }, index) => ({ userId: id, amountMinor: dinnerAllocations[index] })),
   },
  }, randomUUID()), 'seven-person dinner');
  assert.deepEqual(dinner.allocations.map(row => row.allocationMinor), dinnerAllocations);
  assert.equal(dinner.allocations.reduce((total, row) => total + BigInt(row.allocationMinor), 0n), 15865n);
  assert.equal((await balances()).size, 7);
  const revoked = await call(a.page, `${base}/invites/current`, 'DELETE');
  assert.equal(revoked.status, 204);
  const stale = await fetch(`${localApi}/v1/group-invites/${encodeURIComponent(invite.token)}`);
  assert.equal(stale.status, 410);
  assert.equal((await stale.json()).error.code, 'GROUP_INVITE_REVOKED');
  console.log('Seven-person dinner, repeated invitation, invitation revocation and seven-member zero sum passed');

  await a.page.goto(`${localWeb}/dashboard/groups/${group.id}`);
  await a.page.getByRole('button', { name: 'Add Expense', exact: true }).click();
  const dialog = a.page.getByRole('dialog', { name: 'Add an Expense' });
  const interfaceTitle = `${tag} browser multi-payer`;
  await dialog.getByLabel('Description', { exact: true }).fill(interfaceTitle);
  await dialog.getByLabel('Amount', { exact: true }).fill('10.00');
  await dialog.getByRole('button', { name: 'More than one payer' }).click();
  await dialog.getByLabel('Release check paid', { exact: true }).fill('7.01');
  await dialog.getByLabel('Mobile profile verification paid', { exact: true }).fill('2.99');
  const submit = dialog.getByRole('button', { name: 'Add Expense', exact: true });
  await a.page.context().setOffline(true);
  await a.page.waitForFunction(() => !navigator.onLine);
  await expect(submit).toBeDisabled();
  await a.page.context().setOffline(false);
  await a.page.waitForFunction(() => navigator.onLine);
  assert.equal(await prisma.expense.count({ where: { title: interfaceTitle } }), 0);
  await submit.click();
  await dialog.waitFor({ state: 'hidden' });
  const saved = await prisma.expense.findFirst({ where: { title: interfaceTitle }, include: { payments: true } });
  assert.equal(saved?.totalMinor, 1000n);
  assert.deepEqual(new Map(saved.payments.map(row => [row.userId, row.contributionMinor])), new Map([[a.id, 701n], [b.id, 299n]]));
  console.log('Browser multi-payer form and offline write boundary passed');

  await a.page.getByRole('button', { name: new RegExp(interfaceTitle) }).click();
  const expenseDetails = a.page.getByRole('dialog', { name: interfaceTitle });
  await expenseDetails.getByRole('button', { name: 'Edit expense' }).click();
  await expenseDetails.getByLabel('Amount', { exact: true }).fill('12.00');
  await expenseDetails.getByLabel('Amount paid by Release check', { exact: true }).fill('8.25');
  await expenseDetails.getByLabel('Amount paid by Mobile profile verification', { exact: true }).fill('3.75');
  await expenseDetails.getByLabel('Split method', { exact: true }).click();
  await a.page.getByRole('option', { name: 'Percentage', exact: true }).click();
  for (const input of await expenseDetails.getByRole('textbox', { name: /^Percentage for / }).all()) {
   await input.fill('0');
  }
  await expenseDetails.getByLabel('Percentage for Release check').fill('60');
  await expenseDetails.getByLabel('Percentage for Mobile profile verification').fill('40');
  await expenseDetails.getByRole('button', { name: 'Save changes' }).click();
  await expect(expenseDetails.getByRole('button', { name: 'Edit expense' })).toBeVisible();
  const edited = ok(await call(b.page, `${base}/expenses/${saved.id}`), 'edited expense visible in second session');
  assert.equal(edited.version, 2);
  assert.equal(edited.totalMinor, '1200');
  assert.equal(edited.split.type, 'PERCENTAGE');
  assert.deepEqual(new Map(edited.payers.map(row => [row.userId, row.contributionMinor])), new Map([[a.id, '825'], [b.id, '375']]));
  const allocations = new Map(edited.allocations.map(row => [row.userId, row.allocationMinor]));
  assert.equal(allocations.get(a.id), '720');
  assert.equal(allocations.get(b.id), '480');
  assert.equal(await prisma.expenseRevision.count({ where: { expenseId: saved.id } }), 2);
  console.log('Advanced expense edit passed in the browser and matched a second session and both stored revisions');

  const ownershipGroup = ok(await call(a.page, '/v1/groups', 'POST', { name: `${tag} ownership`, currency: 'INR' }), 'create ownership group');
  const lifecycle = `/v1/groups/${ownershipGroup.id}`;
  assert.equal((await call(a.page, lifecycle + '/leave', 'POST')).status, 409);
  ok(await call(a.page, lifecycle + '/members', 'POST', { userId: b.id }), 'add accepted friend for transfer');
  assert.equal((await call(b.page, lifecycle + '/ownership', 'POST', { userId: a.id })).status, 403);
  const transferred = ok(await call(a.page, lifecycle + '/ownership', 'POST', { userId: b.id }), 'transfer group ownership');
  assert.deepEqual(new Map(transferred.members.map(({ userId, role }) => [userId, role])), new Map([[a.id, 'MEMBER'], [b.id, 'ADMIN']]));
  assert.equal((await call(a.page, lifecycle, 'PATCH', { isArchived: true })).status, 403);
  const beforeArchive = ok(await call(b.page, lifecycle + '/invites', 'POST'), 'create pre-archive invite');
  ok(await call(b.page, lifecycle, 'PATCH', { isArchived: true }), 'archive as successor');
  assert.equal((await call(b.page, lifecycle + '/invites', 'POST')).status, 409);
  const archived = ok(await call(b.page, '/v1/groups?archived=true'), 'list archived groups');
  assert(archived.some(({ id }) => id === ownershipGroup.id));
  const active = ok(await call(b.page, '/v1/groups'), 'list active groups');
  assert(!active.some(({ id }) => id === ownershipGroup.id));
  ok(await call(b.page, lifecycle, 'PATCH', { isArchived: false }), 'restore as successor');
  assert.equal((await call(a.page, '/v1/group-invites/' + encodeURIComponent(beforeArchive.token))).status, 410);
  assert.equal((await call(a.page, lifecycle + '/leave', 'POST')).status, 204);
  assert.equal((await call(a.page, lifecycle)).status, 404);
  assert.equal((await call(b.page, lifecycle + '/leave', 'POST')).status, 409);
  console.log('Ownership transfer, archive and restore, invite retirement and last-administrator protection passed');

  await a.page.reload();
  await a.page.waitForFunction(() => Boolean(window.Clerk?.session?.user));
  assert.equal(ok(await call(a.page, '/v1/me'), 'reload profile').id, a.id);
  await a.page.evaluate(() => window.Clerk.signOut());
  await a.page.goto(`${localWeb}/dashboard`);
  await a.page.waitForURL(url => url.pathname === '/login');
  console.log('Clerk browser refresh and sign-out passed');
 } finally {
  await browser.close();
  for (const userId of providers) await clerk(`/users/${encodeURIComponent(userId)}`, 'DELETE').catch(() => console.log('Disposable Clerk cleanup failed'));
  console.log(`Attempted cleanup for ${providers.length} disposable Clerk users`);
  await prisma.$disconnect();
 }
}
main().catch(error => {
 const frame = error.stack?.split('\n').find(line => line.includes('isolated-live-check.mjs'))?.trim();
 console.error(`${error.name}: ${error.message.split('\n')[0]}`, frame ?? '');
 process.exitCode = 1;
});
