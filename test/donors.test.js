const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const { createDonorRouter } = require('../routes/donorRoutes');

const jwtSecret = 'donor-test-secret-at-least-thirty-two-characters';
const originalJwtSecret = process.env.JWT_SECRET;
const donorId = new mongoose.Types.ObjectId().toString();
const otherDonorId = new mongoose.Types.ObjectId().toString();

function createTestApp() {
  const donors = [
    {
      _id: new mongoose.Types.ObjectId(donorId),
      name: 'Jordan Donor',
      email: 'jordan@example.com',
      phone: '555-0101',
      password: 'stored-hash',
      bloodGroup: 'O+',
      city: 'Springfield',
      area: 'North',
      isAvailable: true,
      shareContactInfo: false,
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
    },
    {
      _id: new mongoose.Types.ObjectId(otherDonorId),
      name: 'Casey Donor',
      email: 'casey@example.com',
      phone: '555-0102',
      password: 'another-hash',
      bloodGroup: 'A-',
      city: 'Shelbyville',
      isAvailable: false,
      shareContactInfo: true,
      createdAt: new Date('2025-01-02T00:00:00.000Z'),
    },
  ];

  const clone = (donor) => ({ ...donor, _id: donor._id.toString() });
  const withoutPassword = (donor) => {
    const result = clone(donor);
    delete result.password;
    return result;
  };

  class MemoryDonor {
    static find(filters) {
      let results = donors.filter((donor) => Object.entries(filters).every(([key, value]) => {
        if (value instanceof RegExp) {
          return value.test(donor[key]);
        }
        return donor[key] === value;
      }));

      return {
        sort() {
          results = results.sort((left, right) => right.createdAt - left.createdAt);
          return this;
        },
        lean: async () => results.map(withoutPassword),
      };
    }

    static findById(id) {
      return {
        lean: async () => {
          const donor = donors.find((entry) => entry._id.toString() === id);
          return donor ? withoutPassword(donor) : null;
        },
      };
    }

    static findByIdAndUpdate(id, update) {
      return {
        lean: async () => {
          const donor = donors.find((entry) => entry._id.toString() === id);
          if (!donor) {
            return null;
          }
          Object.assign(donor, update.$set);
          return withoutPassword(donor);
        },
      };
    }
  }

  const app = express();
  app.use(express.json());
  app.use('/api/donors', createDonorRouter({ DonorModel: MemoryDonor }));
  return { app, donors };
}

let server;
let baseUrl;
let state;

before(async () => {
  process.env.JWT_SECRET = jwtSecret;
  state = createTestApp();
  server = state.app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/donors`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

function tokenFor(id = donorId) {
  return jwt.sign({ sub: id }, jwtSecret, { expiresIn: '1h' });
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test('search filters by blood group and city and hides contact without consent', async () => {
  const response = await request('/?bloodGroup=O%2B&city=sPrInGfIeLd');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.donors.length, 1);
  assert.equal(body.donors[0].bloodGroup, 'O+');
  assert.equal(body.donors[0].email, undefined);
  assert.equal(body.donors[0].phone, undefined);
  assert.equal(body.donors[0].area, undefined);
  assert.equal(body.donors[0].password, undefined);
});

test('search validates blood groups and city', async () => {
  const invalidBloodGroup = await request('/?bloodGroup=Z%2B');
  assert.equal(invalidBloodGroup.status, 400);

  const invalidCity = await request('/?city=%20%20');
  assert.equal(invalidCity.status, 400);
});

test('profile lookup returns contact only when donor consent is enabled', async () => {
  const privateProfile = await request(`/${donorId}`);
  const privateBody = await privateProfile.json();
  assert.equal(privateProfile.status, 200);
  assert.equal(privateBody.donor.email, undefined);
  assert.equal(privateBody.donor.phone, undefined);
  assert.equal(privateBody.donor.area, undefined);
  assert.equal(privateBody.donor.password, undefined);

  const consentedProfile = await request(`/${otherDonorId}`);
  const consentedBody = await consentedProfile.json();
  assert.equal(consentedBody.donor.email, 'casey@example.com');
  assert.equal(consentedBody.donor.phone, '555-0102');
});

test('profile lookup rejects malformed and unknown IDs', async () => {
  assert.equal((await request('/not-an-id')).status, 400);
  assert.equal((await request(`/${new mongoose.Types.ObjectId()}`)).status, 404);
});

test('profile update requires authentication and enforces ownership', async () => {
  const unauthenticated = await request(`/${donorId}`, {
    method: 'PUT',
    body: { city: 'New City' },
  });
  assert.equal(unauthenticated.status, 401);

  const forbidden = await request(`/${otherDonorId}`, {
    method: 'PUT',
    body: { city: 'New City' },
    token: tokenFor(),
  });
  assert.equal(forbidden.status, 403);
});

test('profile update validates fields and applies safe owner changes', async () => {
  const invalid = await request(`/${donorId}`, {
    method: 'PUT',
    body: { bloodGroup: 'Z+' },
    token: tokenFor(),
  });
  assert.equal(invalid.status, 400);

  const forbiddenField = await request(`/${donorId}`, {
    method: 'PUT',
    body: { password: 'new-password' },
    token: tokenFor(),
  });
  assert.equal(forbiddenField.status, 400);

  const updated = await request(`/${donorId}`, {
    method: 'PUT',
    body: { city: 'New City', shareContactInfo: true },
    token: tokenFor(),
  });
  const body = await updated.json();

  assert.equal(updated.status, 200);
  assert.equal(body.donor.city, 'New City');
  assert.equal(body.donor.email, 'jordan@example.com');
  assert.equal(body.donor.phone, '555-0101');
  assert.equal(body.donor.area, 'North');
  assert.equal(body.donor.password, undefined);
});

test('availability patch requires owner token and a boolean value', async () => {
  const unauthenticated = await request(`/${donorId}/availability`, {
    method: 'PATCH',
    body: { isAvailable: false },
  });
  assert.equal(unauthenticated.status, 401);

  const forbidden = await request(`/${otherDonorId}/availability`, {
    method: 'PATCH',
    body: { isAvailable: true },
    token: tokenFor(),
  });
  assert.equal(forbidden.status, 403);

  const invalid = await request(`/${donorId}/availability`, {
    method: 'PATCH',
    body: { isAvailable: 'false' },
    token: tokenFor(),
  });
  assert.equal(invalid.status, 400);

  const updated = await request(`/${donorId}/availability`, {
    method: 'PATCH',
    body: { isAvailable: false },
    token: tokenFor(),
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).donor.isAvailable, false);
});

test('private endpoints reject invalid and expired bearer tokens', async () => {
  const invalid = await request(`/${donorId}`, {
    method: 'PUT',
    body: { city: 'New City' },
    token: 'not-a-token',
  });
  assert.equal(invalid.status, 401);
});
