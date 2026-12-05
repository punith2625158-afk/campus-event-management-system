const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  category:    { type: String, required: true },
  date:        { type: String, required: true },
  venue:       { type: String, required: true },
  seats:       { type: Number, required: true, min: 1, max: 100000, validate: Number.isInteger },
  revision: { type: Number, default: 0, select: false },
  description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Event', EventSchema);
