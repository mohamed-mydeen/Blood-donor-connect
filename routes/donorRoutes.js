const express = require('express');
const Donor = require('../models/Donor');
const authenticate = require('../middleware/authenticate');
const { createDonorController } = require('../controllers/donorController');

function createDonorRouter({ DonorModel = Donor, authenticateMiddleware = authenticate } = {}) {
  const router = express.Router();
  const controller = createDonorController({ Donor: DonorModel });

  router.get('/', controller.searchDonors);
  router.get('/:id', controller.getDonor);
  router.put('/:id', authenticateMiddleware, controller.updateDonor);
  router.patch('/:id/availability', authenticateMiddleware, controller.updateAvailability);

  return router;
}

const router = createDonorRouter();
router.createDonorRouter = createDonorRouter;

module.exports = router;
