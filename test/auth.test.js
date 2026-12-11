const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const { after, before, test } = require('node:test');
const { createAuthRouter } = require('../routes/authRoutes');

const jwtSecret = 'test-secret-with-more-than-thirty-two-characters';

function createTestApp({ rateLimitOptions } = {}) {
  const donors = [];
  let nextId = 1;

  class MemoryDonor {
    constructor(fields) {
      Object.assign(this, fields);
      this._id = String(nextId++);
      this.isAvailable = true;
      this.createdAt = new Date();
    }

    async save() {
      if (donors.some((donor) => donor.email === this.email)) {
        const error = new Error('Duplicate email');
        error.code = 11000;
        throw error;
      }
      this.password = await bcrypt.hash(this.password, 4);
      donors.push(this);
      return this;
    }

    static findOne({ email }) {
      const donor = donors.find((entry) => entry.email === email) || null;
      return {
        select: async () => donor,
        then(resolve, reject) {
          return Promise.resolve(donor).then(resolve, reject);
        },
      };
    }
  }

  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter({
    DonorModel: MemoryDonor,
    jwtSecret,
    rateLimitOptions: rateLimitOptions || { limit: 100 },
  }));
  return { app, donors };
}

let server;
let baseUrl;
let appState;

before(async () => {
  appState = createTestApp();
  server = appState.app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function post(path, body, url = baseUrl) {
  return fetch(`${url}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const registration = {
  name: 'Taylor Donor',
  email: 'taylor@example.com',
  password: 'strong-password',
  phone: '555-0100',
  bloodGroup: 'O+',
  city: 'Springfield',
};

test('register rejects missing required fields and malformed email', async () => {
  const missing = await post('register', { name: 'Taylor' });
  assert.equal(missing.status, 400);
  assert.ok((await missing.json()).errors.length > 0);

  const malformed = await post('register', { ...registration, email: 'not-an-email' });
  assert.equal(malformed.status, 400);
  assert.match((await malformed.json()).message, /email/i);

  const shortPassword = await post('register', {
    ...registration,
    email: 'short-password@example.com',
    password: '1234567',
  });
  assert.equal(shortPassword.status, 400);
  assert.match((await shortPassword.json()).message, /8 characters/);
});

test('register stores a password hash and returns a safe generic acknowledgment', async () => {
  const response = await post('register', registration);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(appState.donors.length, 1);
  assert.notEqual(appState.donors[0].password, registration.password);
  assert.equal(await bcrypt.compare(registration.password, appState.donors[0].password), true);
  assert.equal(JSON.stringify(body).includes('password'), false);
  assert.equal(JSON.stringify(body).includes(appState.donors[0].password), false);
});

test('register gives the same response for duplicate emails regardless of case', async () => {
  const created = await post('register', {
    ...registration,
    email: 'duplicate-response@example.com',
  });
  const duplicate = await post('register', {
    ...registration,
    email: 'DUPLICATE-RESPONSE@example.com',
  });
  const createdBody = await created.json();
  const duplicateBody = await duplicate.json();

  assert.equal(created.status, 200);
  assert.equal(duplicate.status, 200);
  assert.deepEqual(duplicateBody, createdBody);
});

test('login returns a token and safe profile, and rejects invalid credentials', async () => {
  const successful = await post('login', {
    email: registration.email,
    password: registration.password,
  });
  const body = await successful.json();

  assert.equal(successful.status, 200);
  assert.equal(Object.hasOwn(body.user, 'password'), false);
  assert.equal(JSON.stringify(body).includes(appState.donors[0].password), false);
  assert.equal(jwt.verify(body.token, jwtSecret).sub, appState.donors[0]._id);

  const invalid = await post('login', {
    email: registration.email,
    password: 'wrong-password',
  });
  assert.equal(invalid.status, 401);
  assert.equal((await invalid.json()).message, 'Invalid email or password.');
});

test('login validates required fields and email format', async () => {
  const missing = await post('login', { email: '' });
  assert.equal(missing.status, 400);

  const malformed = await post('login', { email: 'bad-email', password: 'secret' });
  assert.equal(malformed.status, 400);

  const shortPassword = await post('login', {
    email: registration.email,
    password: '1234567',
  });
  assert.equal(shortPassword.status, 400);
  assert.match((await shortPassword.json()).message, /8 characters/);
});

test('login and registration rate limits return JSON 429 responses', async () => {
  const limitedApp = createTestApp({
    rateLimitOptions: {
      windowMs: 60_000,
      limit: 2,
    },
  });
  const limitedServer = limitedApp.app.listen(0);
  await new Promise((resolve) => limitedServer.once('listening', resolve));
  const limitedUrl = `http://127.0.0.1:${limitedServer.address().port}/api/auth`;

  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await post('login', {
        email: 'limited@example.com',
        password: 'incorrect-password',
      }, limitedUrl);
      assert.equal(response.status, 401);
    }

    const loginLimited = await post('login', {
      email: 'limited@example.com',
      password: 'incorrect-password',
    }, limitedUrl);
    assert.equal(loginLimited.status, 429);
    assert.match((await loginLimited.json()).message, /too many login/i);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await post('register', {
        ...registration,
        email: `limited-${attempt}@example.com`,
      }, limitedUrl);
      assert.equal(response.status, 200);
    }

    const registrationLimited = await post('register', {
      ...registration,
      email: 'limited-last@example.com',
    }, limitedUrl);
    assert.equal(registrationLimited.status, 429);
    assert.match((await registrationLimited.json()).message, /too many registration/i);
  } finally {
    await new Promise((resolve, reject) => {
      limitedServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
