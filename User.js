const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  registerId: { type: String, required: true, unique: true },
  name:       { type: String, required: true },
  password:   { type: String, required: true },
  role:       { type: String, enum: ['student', 'admin'], default: 'student' }
});

module.exports = mongoose.model('User', UserSchema);