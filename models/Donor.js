const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

// Define the donor profile fields and their validation/default values.
const donorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  phone: {
    type: String,
    required: true,
  },
  bloodGroup: {
    type: String,
    required: true,
    enum: bloodGroups,
  },
  city: {
    type: String,
    required: true,
  },
  area: {
    type: String,
  },
  shareContactInfo: {
    type: Boolean,
    default: false,
  },
  lastDonationDate: {
    type: Date,
  },
  isAvailable: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Hash passwords only when first set or changed, never re-hashing a stored hash.
donorSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);
});

module.exports = mongoose.model('Donor', donorSchema);
