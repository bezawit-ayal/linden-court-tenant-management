import { randomUUID } from 'node:crypto';
import { categories, floors } from '../src/data.js';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Send JSON data.');
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length <= 16_384) chunks.push(chunk);
  }
  if (length > 16_384) throw new RequestError(413, 'Request is too large.');
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Invalid JSON receives a validation error. */ }
  throw new RequestError(400, 'Send a valid JSON object.');
}

function field(value, label, limit, required = true) {
  const text = typeof value === 'string' ? value.trim() : '';
  if ((required && !text) || text.length > limit) {
    throw new RequestError(400, label + ' is missing or too long.');
  }
  return text;
}

function tenantFields(data) {
  if (!categories.includes(data.category) || !floors.includes(data.floor)) {
    throw new RequestError(400, 'Choose a valid category and floor.');
  }
  const details = {};
  for (const [key, label, max] of [
    ['contactName', 'Contact name', 100], ['contactEmail', 'Contact email', 150],
    ['contactPhone', 'Contact phone', 40], ['leaseEnd', 'Lease end', 10],
    ['leaseStatus', 'Lease status', 20], ['notes', 'Internal notes', 1000],
  ]) {
    if (Object.hasOwn(data, key)) details[key] = field(data[key], label, max, false);
  }
  if (details.leaseStatus && !['Active', 'Pending', 'Ended'].includes(details.leaseStatus)) {
    throw new RequestError(400, 'Choose a valid lease status.');
  }
  if (details.leaseEnd) {
    const date = new Date(details.leaseEnd);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(details.leaseEnd) ||
      Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== details.leaseEnd) {
      throw new RequestError(400, 'Enter a valid lease end date.');
    }
  }
  return {
    ...details,
    name: field(data.name, 'Tenant name', 100),
    category: data.category,
    floor: data.floor,
    unit: field(data.unit, 'Unit', 30),
    description: field(data.description, 'Description', 500),
  };
}

function submissionFields(data) {
  const feedback = data.type === 'Feedback';
  if (!['Feedback', 'Leasing', 'Advertising', 'General inquiry'].includes(data.type)) {
    throw new RequestError(400, 'Choose a valid submission type.');
  }
  const email = field(data.email, 'Email', 150, !feedback);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RequestError(400, 'Enter a valid email address.');
  if (feedback && !['1', '2', '3', '4', '5'].includes(data.rating)) {
    throw new RequestError(400, 'Choose a rating from 1 to 5.');
  }
  return {
    id: randomUUID(), name: field(data.name, 'Name', 100), email,
    type: data.type, message: field(data.message, 'Message', 1500),
    rating: feedback ? data.rating : null,
    created: new Date().toISOString(), status: 'New',
  };
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function requireChange(result) {
  if (!result.changes) throw new RequestError(404, 'This record no longer exists. Refresh and try again.');
}

export function createApi(db) {
  return async function api(req, res, next) {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith('/api/')) return next();
    try {
      const { method } = req;
      const match = path.match(/^\/api\/(tenants|submissions)\/([a-z0-9-]+)$/i);

      if (path === '/api/tenants' && method === 'GET') return send(res, 200, db.tenants());
      if (path === '/api/management/tenants' && method === 'GET') return send(res, 200, db.managementTenants());
      if (path === '/api/submissions' && method === 'GET') return send(res, 200, db.submissions());
      if (path === '/api/tenants' && method === 'POST') {
        const item = { id: randomUUID(), ...tenantFields(await readJson(req)) };
        db.addTenant(item);
        return send(res, 201, db.tenant(item.id));
      }
      if (path === '/api/submissions' && method === 'POST') {
        const item = submissionFields(await readJson(req));
        db.addSubmission(item);
        return send(res, 201, { id: item.id });
      }
      if (path === '/api/reset' && method === 'POST') {
        await readJson(req);
        db.reset();
        return send(res, 200, { tenants: db.managementTenants(), submissions: [] });
      }
      if (match) {
        const [, collection, id] = match;
        if (collection === 'tenants' && method === 'PUT') {
          const item = { id, ...tenantFields(await readJson(req)) };
          requireChange(db.editTenant(item));
          return send(res, 200, db.tenant(item.id));
        }
        if (collection === 'submissions' && method === 'PATCH') {
          const { status } = await readJson(req);
          if (!['New', 'Reviewed', 'Closed'].includes(status)) throw new RequestError(400, 'Choose a valid status.');
          requireChange(db.updateStatus(id, status));
          return send(res, 200, { id, status });
        }
        if (method === 'DELETE') {
          requireChange(collection === 'tenants' ? db.deleteTenant(id) : db.deleteSubmission(id));
          return send(res, 200, { id });
        }
      }
      return send(res, 404, { error: 'API route unavailable.' });
    } catch (error) {
      if (error instanceof RequestError) return send(res, error.status, { error: error.message });
      console.error(error);
      return send(res, 500, { error: 'Could not complete the database request.' });
    }
  };
}

