const express = require('express');
const { rateLimit } = require('express-rate-limit');
const Donor = require('../models/Donor');
const { createAuthController } = require('../controllers/authController');

function createAuthRouter({
  DonorModel = Donor,
  jwtSecret = process.env.JWT_SECRET,
  rateLimitOptions = {},
} = {}) {
  const router = express.Router();
  const controller = createAuthController({ Donor: DonorModel, jwtSecret });
  const createLimiter = (message) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    ...rateLimitOptions,
    handler: (req, res) => res.status(429).json({ message }),
  });

  router.post('/register', createLimiter('Too many registration attempts. Please try again later.'), controller.register);
  router.post('/login', createLimiter('Too many login attempts. Please try again later.'), controller.login);

  return router;
}

const router = createAuthRouter();
router.createAuthRouter = createAuthRouter;

module.exports = router;
