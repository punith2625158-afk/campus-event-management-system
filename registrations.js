const express      = require('express');
const router       = express.Router();
const Registration = require('../models/Registration');
const auth         = require('../middleware/auth');

router.post('/', auth, async (req, res) => {
  try {
    const { eventId, eventTitle } = req.body;
    const duplicate = await Registration.findOne({ userId: req.user.registerId, eventId });
    if (duplicate) return res.status(400).json({ msg: 'Already registered for this event' });
    const reg = new Registration({
      userId: req.user.registerId,
      userName: req.user.name,
      eventId,
      eventTitle,
      status: 'Pending'
    });
    await reg.save();
    res.json(reg);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.get('/my', auth, async (req, res) => {
  try {
    const regs = await Registration.find({ userId: req.user.registerId });
    res.json(regs);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.get('/all', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Admins only' });
    const regs = await Registration.find().sort({ createdAt: -1 });
    res.json(regs);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.patch('/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Admins only' });
    const reg = await Registration.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    );
    res.json(reg);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;