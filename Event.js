const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  category:    { type: String, required: true },
  date:        { type: String, required: true },
  venue:       { type: String, required: true },
  seats:       { type: Number, required: true },
  description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Event', EventSchema);