const mongoose = require('mongoose');

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const publicFields = [
  '_id',
  'name',
  'bloodGroup',
  'city',
  'lastDonationDate',
  'isAvailable',
  'shareContactInfo',
  'createdAt',
];
const contactFields = ['email', 'phone', 'area'];
const profileUpdateFields = [
  'name',
  'email',
  'phone',
  'bloodGroup',
  'city',
  'area',
  'lastDonationDate',
  'isAvailable',
  'shareContactInfo',
];

function toPublicDonor(donor) {
  const result = {};
  for (const field of publicFields) {
    if (donor[field] !== undefined) {
      result[field] = donor[field];
    }
  }

  if (donor.shareContactInfo === true) {
    for (const field of contactFields) {
      if (donor[field] !== undefined) {
        result[field] = donor[field];
      }
    }
  }

  return result;
}

function validateId(id) {
  return mongoose.isValidObjectId(id);
}

function createDonorController({ Donor }) {
  async function searchDonors(req, res) {
    const { bloodGroup, city } = req.query;
    const filters = {};

    if (bloodGroup !== undefined) {
      if (typeof bloodGroup !== 'string' || !bloodGroups.includes(bloodGroup)) {
        return res.status(400).json({ message: 'Invalid blood group.' });
      }
      filters.bloodGroup = bloodGroup;
    }

    if (city !== undefined) {
      if (typeof city !== 'string' || city.trim() === '') {
        return res.status(400).json({ message: 'City must be a non-empty string.' });
      }
      filters.city = new RegExp(`^${escapeRegExp(city.trim())}$`, 'i');
    }

    try {
      const donors = await Donor.find(filters).sort({ createdAt: -1 }).lean();
      return res.status(200).json({ donors: donors.map(toPublicDonor) });
    } catch (error) {
      console.error('Donor search failed:', error);
      return res.status(500).json({ message: 'Unable to search donors at this time.' });
    }
  }

  async function getDonor(req, res) {
    if (!validateId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    try {
      const donor = await Donor.findById(req.params.id).lean();
      if (!donor) {
        return res.status(404).json({ message: 'Donor not found.' });
      }
      return res.status(200).json({ donor: toPublicDonor(donor) });
    } catch (error) {
      console.error('Donor lookup failed:', error);
      return res.status(500).json({ message: 'Unable to retrieve donor at this time.' });
    }
  }

  async function updateDonor(req, res) {
    if (String(req.user.id) !== String(req.params.id)) {
      return res.status(403).json({ message: 'You may only update your own profile.' });
    }

    if (!validateId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'A JSON object is required.' });
    }

    const update = {};
    for (const field of Object.keys(body)) {
      if (!profileUpdateFields.includes(field)) {
        return res.status(400).json({ message: `Field "${field}" cannot be updated.` });
      }
      update[field] = body[field];
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ message: 'At least one profile field is required.' });
    }

    if (update.bloodGroup !== undefined && !bloodGroups.includes(update.bloodGroup)) {
      return res.status(400).json({ message: 'Invalid blood group.' });
    }

    for (const field of ['name', 'email', 'phone', 'city', 'area']) {
      if (update[field] !== undefined
        && (typeof update[field] !== 'string' || update[field].trim() === '')) {
        return res.status(400).json({ message: `${field} must be a non-empty string.` });
      }
      if (typeof update[field] === 'string') {
        update[field] = update[field].trim();
      }
    }

    if (update.email !== undefined
      && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(update.email)) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }

    if (update.lastDonationDate !== undefined
      && update.lastDonationDate !== null
      && (typeof update.lastDonationDate !== 'string'
        || !Number.isFinite(Date.parse(update.lastDonationDate)))) {
      return res.status(400).json({ message: 'Invalid last donation date.' });
    }
    if (update.lastDonationDate !== undefined && update.lastDonationDate !== null) {
      update.lastDonationDate = new Date(update.lastDonationDate);
    }

    for (const field of ['isAvailable', 'shareContactInfo']) {
      if (update[field] !== undefined && typeof update[field] !== 'boolean') {
        return res.status(400).json({ message: `${field} must be a boolean.` });
      }
    }

    try {
      const donor = await Donor.findByIdAndUpdate(
        req.params.id,
        { $set: update },
        { new: true, runValidators: true, select: '-password' },
      ).lean();

      if (!donor) {
        return res.status(404).json({ message: 'Donor not found.' });
      }
      return res.status(200).json({ donor: toPublicDonor(donor) });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: 'Unable to update profile with those details.' });
      }
      if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({ message: 'Invalid profile data.' });
      }
      console.error('Donor update failed:', error);
      return res.status(500).json({ message: 'Unable to update donor at this time.' });
    }
  }

  async function updateAvailability(req, res) {
    if (String(req.user.id) !== String(req.params.id)) {
      return res.status(403).json({ message: 'You may only update your own profile.' });
    }

    if (!validateId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    if (!req.body || typeof req.body.isAvailable !== 'boolean'
      || Object.keys(req.body).length !== 1) {
      return res.status(400).json({
        message: 'Request must contain only a boolean isAvailable field.',
      });
    }

    try {
      const donor = await Donor.findByIdAndUpdate(
        req.params.id,
        { $set: { isAvailable: req.body.isAvailable } },
        { new: true, runValidators: true, select: '-password' },
      ).lean();

      if (!donor) {
        return res.status(404).json({ message: 'Donor not found.' });
      }
      return res.status(200).json({ donor: toPublicDonor(donor) });
    } catch (error) {
      console.error('Availability update failed:', error);
      return res.status(500).json({ message: 'Unable to update availability at this time.' });
    }
  }

  return { searchDonors, getDonor, updateDonor, updateAvailability };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { createDonorController, toPublicDonor };
