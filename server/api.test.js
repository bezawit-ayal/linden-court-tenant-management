import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createApi } from './api.js';
import { openDatabase } from './database.js';

test('API validates, saves, reloads, and resets database records', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'linden-court-test-'));
  const database = join(directory, 'test.sqlite');
  let db = openDatabase(database);
  async function call(method, url, body) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
    Object.assign(req, { method, url: '/api' + url, headers: { 'content-type': 'application/json' } });
    let status;
    let data;
    await createApi(db)(req, {
      writeHead(code) { status = code; },
      end(payload) { data = JSON.parse(payload); },
    }, () => assert.fail('API route unexpectedly passed through'));
    return { status, data };
  }

  try {
    assert.equal((await call('GET', '/tenants')).data.length, 6);
    assert.equal((await call('POST', '/tenants', {})).status, 400);
    const tenant = { name: 'Test Retailer', category: 'Retail', floor: 'Level 1', unit: '115', description: 'Test listing.' };
    const created = await call('POST', '/tenants', { ...tenant, contactEmail: 'manager@example.test', leaseEnd: '2027-05-31', leaseStatus: 'Active', notes: 'Private note' });
    assert.equal(created.status, 201);
    const tenantPath = '/tenants/' + created.data.id;
    assert.equal((await call('PUT', tenantPath, { ...tenant, name: 'Updated Retailer' })).status, 200);
    assert.equal((await call('POST', '/submissions', { name: 'Visitor', type: 'Leasing', message: 'Office space' })).status, 400);

    const leasing = await call('POST', '/submissions', {
      name: 'Visitor', email: 'visitor@example.test', type: 'Leasing', message: 'Office space',
    });
    const feedback = await call('POST', '/submissions', {
      name: 'Reviewer', type: 'Feedback', rating: '4', message: 'Helpful directory',
    });
    assert.equal(leasing.status, 201);
    assert.equal(feedback.status, 201);
    const advertising = await call('POST', '/submissions', {
      name: 'Advertiser', email: 'advertiser@example.test', type: 'Advertising',
      message: 'Package: 30 days\n\nRequest for next month.',
    });
    assert.equal(advertising.status, 201);
    const submissionPath = '/submissions/' + leasing.data.id;
    assert.equal((await call('PATCH', submissionPath, { status: 'Invalid' })).status, 400);
    assert.equal((await call('PATCH', submissionPath, { status: 'Reviewed' })).status, 200);

    db.close();
    db = openDatabase(database);
    assert.equal((await call('GET', '/tenants')).data.at(-1).name, 'Updated Retailer');
    const publicTenant = (await call('GET', '/tenants')).data.at(-1);
    assert.equal(publicTenant.contactEmail, undefined);
    assert.equal(publicTenant.notes, undefined);
    const staffTenant = (await call('GET', '/management/tenants')).data.at(-1);
    assert.equal(staffTenant.contactEmail, 'manager@example.test');
    assert.equal(staffTenant.leaseEnd, '2027-05-31');
    assert.equal(staffTenant.notes, 'Private note');
    const submissions = (await call('GET', '/submissions')).data;
    assert.equal(submissions.find(item => item.id === leasing.data.id).status, 'Reviewed');
    assert.equal(submissions.find(item => item.id === feedback.data.id).rating, '4');
    const advertisingRecord = submissions.find(item => item.id === advertising.data.id);
    assert.equal(advertisingRecord.type, 'Advertising');
    assert.match(advertisingRecord.message, /Package: 30 days/);
    assert.equal((await call('DELETE', tenantPath)).status, 200);
    assert.equal((await call('DELETE', tenantPath)).status, 404);
    assert.equal((await call('DELETE', submissionPath)).status, 200);
    assert.equal((await call('POST', '/reset', {})).data.tenants.length, 6);
    assert.deepEqual((await call('GET', '/submissions')).data, []);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
