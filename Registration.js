const mongoose = require('mongoose');

const RegistrationSchema = new mongoose.Schema({
  userId:     { type: String, required: true },
  userName:   { type: String, required: true },
  eventId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  eventTitle: { type: String, required: true },
  decidedBy: { type: String },
  decidedAt: { type: Date },
  attendedAt: { type: Date },
  attendedBy: { type: String },
  status:     { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' }
}, { timestamps: true });

RegistrationSchema.index({ userId: 1, eventId: 1 }, { unique: true });
RegistrationSchema.index({ eventId: 1, status: 1 });
module.exports = mongoose.model('Registration', RegistrationSchema);
