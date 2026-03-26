const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
require('dotenv').config();

const User  = require('./models/User');
const Event = require('./models/Event');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  await User.deleteMany({});
  await Event.deleteMany({});

  const adminPass   = await bcrypt.hash('admin123', 10);
  const studentPass = await bcrypt.hash('student123', 10);

  await User.insertMany([
    { registerId: 'ADMIN001', name: 'Admin', password: adminPass, role: 'admin' },
    { registerId: '24MID0072', name: 'Purushothaman', password: studentPass, role: 'student' },
  ]);

  await Event.insertMany([
    { title: 'Hackathon 2025',        category: 'Technical', date: '2025-04-10', venue: 'Tech Block A',    seats: 100, description: '24-hour coding challenge.' },
    { title: 'Cultural Fest',         category: 'Cultural',  date: '2025-04-18', venue: 'Main Auditorium', seats: 300, description: 'Annual cultural fest.' },
    { title: 'AI Workshop',           category: 'Workshop',  date: '2025-04-22', venue: 'Seminar Hall 2',  seats: 60,  description: 'Hands-on ML/AI session.' },
    { title: 'Sports Meet',           category: 'Sports',    date: '2025-04-28', venue: 'Ground Arena',    seats: 200, description: 'Inter-dept sports.' },
  ]);

  console.log('✅ Seeded successfully!');
  process.exit();
});