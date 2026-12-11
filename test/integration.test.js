require('dotenv').config();

const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const authRoutes = require('../routes/authRoutes');
const donorRoutes = require('../routes/donorRoutes');
const Donor = require('../models/Donor');

const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;
const testEmail = `integration-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
let server;
let baseUrl;
let databaseConnected = false;

before(async () => {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to run the MongoDB integration test.');
  }
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }

  await mongoose.connect(mongoUri);
  databaseConnected = true;
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/donors', donorRoutes);
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  try {
    if (databaseConnected) {
      await Donor.deleteOne({ email: testEmail });
    }
  } finally {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    if (databaseConnected && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
});

async function post(path, body, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

async function get(path, token) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  return fetch(`${baseUrl}${path}`, { headers });
}

async function put(path, body, token) {
  return fetch(`${baseUrl}${path}`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function patch(path, body, token) {
  return fetch(`${baseUrl}${path}`, {
    method: 'PATCH',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

test('MongoDB-backed registration, login, donor APIs, consent, and availability integrate', async () => {
  const registration = {
    name: 'Integration Donor',
    email: testEmail,
    password: 'integration-password',
    phone: '555-0199',
    bloodGroup: 'AB+',
    city: 'Integration City',
  };

  const registered = await post('/api/auth/register', registration);
  assert.equal(registered.status, 200);
  assert.match((await registered.json()).message, /registration request received/i);

  const storedDonor = await Donor.findOne({ email: testEmail }).select('+password');
  assert.ok(storedDonor);
  assert.notEqual(storedDonor.password, registration.password);
  assert.equal(await require('bcryptjs').compare(registration.password, storedDonor.password), true);

  const login = await post('/api/auth/login', {
    email: testEmail,
    password: registration.password,
  });
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  assert.equal(Object.hasOwn(loginBody.user, 'password'), false);
  assert.equal(jwt.verify(loginBody.token, jwtSecret).sub, storedDonor._id.toString());

  const id = storedDonor._id.toString();
  const publicProfileResponse = await get(`/api/donors/${id}`);
  assert.equal(publicProfileResponse.status, 200);
  const publicProfile = await publicProfileResponse.json();
  assert.equal(publicProfile.donor.email, undefined);
  assert.equal(publicProfile.donor.phone, undefined);
  assert.equal(publicProfile.donor.password, undefined);

  const search = await get('/api/donors?bloodGroup=AB%2B&city=Integration%20City');
  assert.equal(search.status, 200);
  const donors = (await search.json()).donors;
  assert.ok(donors.some((donor) => donor._id.toString() === id));

  const profileUpdate = await put(`/api/donors/${id}`, {
    city: 'Integration City Updated',
    shareContactInfo: true,
  }, loginBody.token);
  assert.equal(profileUpdate.status, 200);
  const updatedProfile = (await profileUpdate.json()).donor;
  assert.equal(updatedProfile.city, 'Integration City Updated');
  assert.equal(updatedProfile.email, testEmail);
  assert.equal(updatedProfile.phone, registration.phone);

  const availableSearch = await get('/api/donors?bloodGroup=AB%2B&city=Integration%20City%20Updated');
  const availableDonors = (await availableSearch.json()).donors;
  const consentedDonor = availableDonors.find((donor) => donor._id.toString() === id);
  assert.ok(consentedDonor);
  assert.equal(consentedDonor.email, testEmail);

  const availability = await patch(`/api/donors/${id}/availability`, {
    isAvailable: false,
  }, loginBody.token);
  assert.equal(availability.status, 200);
  assert.equal((await availability.json()).donor.isAvailable, false);

  const unauthenticatedUpdate = await put(`/api/donors/${id}`, { city: 'Unauthorized' }, '');
  assert.equal(unauthenticatedUpdate.status, 401);
});
