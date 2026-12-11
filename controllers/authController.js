const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUserFields = [
  '_id',
  'name',
  'email',
  'phone',
  'bloodGroup',
  'city',
  'area',
  'lastDonationDate',
  'isAvailable',
  'createdAt',
];

function toPublicUser(user) {
  const publicUser = {};
  for (const field of publicUserFields) {
    if (user[field] !== undefined) {
      publicUser[field] = user[field];
    }
  }
  return publicUser;
}

function createAuthController({ Donor, jwtSecret }) {
  function ensureJwtConfigured() {
    if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
      const error = new Error('Authentication requires a JWT_SECRET of at least 32 characters.');
      error.status = 500;
      throw error;
    }
  }

  function createToken(user) {
    ensureJwtConfigured();
    return jwt.sign({ sub: String(user._id) }, jwtSecret, { expiresIn: '1h' });
  }

  async function register(req, res) {
    const {
      name,
      email,
      password,
      phone,
      bloodGroup,
      city,
    } = req.body || {};
    const missingFields = [];

    for (const [field, value] of Object.entries({
      name,
      email,
      password,
      phone,
      bloodGroup,
      city,
    })) {
      if (typeof value !== 'string' || value.trim() === '') {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      return res.status(400).json({
        message: 'Required fields are missing.',
        errors: missingFields.map((field) => `${field} is required.`),
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Invalid email address.',
        errors: ['email must be a valid email address.'],
      });
    }

    try {
      ensureJwtConfigured();
      if (await Donor.findOne({ email: normalizedEmail })) {
        return res.status(200).json({
          message: 'Registration request received. Please sign in.',
        });
      }

      const donor = new Donor({
        name: name.trim(),
        email: normalizedEmail,
        password,
        phone: phone.trim(),
        bloodGroup: bloodGroup.trim(),
        city: city.trim(),
        area: typeof req.body.area === 'string' ? req.body.area.trim() : undefined,
      });
      await donor.save();

      return res.status(200).json({
        message: 'Registration request received. Please sign in.',
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(200).json({
          message: 'Registration request received. Please sign in.',
        });
      }

      if (error.name === 'ValidationError') {
        return res.status(400).json({ message: error.message });
      }

      console.error('Registration failed:', error);
      return res.status(error.status || 500).json({
        message: error.status ? error.message : 'Unable to register at this time.',
      });
    }
  }

  async function login(req, res) {
    const { email, password } = req.body || {};
    const missingFields = [];

    if (typeof email !== 'string' || email.trim() === '') {
      missingFields.push('email');
    }
    if (typeof password !== 'string' || password === '') {
      missingFields.push('password');
    }

    if (missingFields.length > 0) {
      return res.status(400).json({
        message: 'Required fields are missing.',
        errors: missingFields.map((field) => `${field} is required.`),
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Invalid email address.',
        errors: ['email must be a valid email address.'],
      });
    }

    try {
      ensureJwtConfigured();
      const donor = await Donor.findOne({ email: normalizedEmail }).select('+password');
      if (!donor || !(await bcrypt.compare(password, donor.password))) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      return res.status(200).json({
        message: 'Login successful.',
        user: toPublicUser(donor),
        token: createToken(donor),
      });
    } catch (error) {
      console.error('Login failed:', error);
      return res.status(error.status || 500).json({
        message: error.status ? error.message : 'Unable to log in at this time.',
      });
    }
  }

  return { register, login };
}

module.exports = { createAuthController };
