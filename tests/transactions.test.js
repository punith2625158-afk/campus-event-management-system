const {test}=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const Event=require('../Event'),Registration=require('../Registration');
const service=require('../services/registration-service');
const uri=process.env.TEST_MONGO_URI;
test('concurrent approvals never exceed capacity; history and deletion protected',{skip:!uri},async()=>{
  await mongoose.connect(uri,{dbName:'campus_ci_'+process.pid});
  try{
    await Promise.all([Event.init(),Registration.init()]);
    const event=await Event.create({title:'Test',category:'Workshop',date:'2027-01-01',venue:'Room',seats:1});
    const first=await service.apply({registerId:'student1',name:'One'},event._id);
    const second=await service.apply({registerId:'student2',name:'Two'},event._id);
    const result=await Promise.allSettled([service.decide(first._id,'Approved','ADMIN'),service.decide(second._id,'Approved','ADMIN')]);
    assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(result.find(r=>r.status==='rejected').reason.status,409);
    assert.equal(await Registration.countDocuments({eventId:event._id,status:'Approved'}),1);
    const winner=await Registration.findOne({eventId:event._id,status:'Approved'});
    assert.equal(winner.decidedBy,'ADMIN');assert.ok(winner.decidedAt);
    await assert.rejects(service.decide(winner._id,'Rejected','ADMIN'),{status:409});
    const loser=await Registration.findOne({eventId:event._id,status:'Pending'});
    await assert.rejects(service.checkIn(loser._id,'ADMIN'),{status:409});
    const checkins=await Promise.all([service.checkIn(winner._id,'ADMIN-A'),service.checkIn(winner._id,'ADMIN-B')]);
    assert.equal(checkins.filter(r=>r.changed).length,1);
    assert.equal(checkins[0].registration.attendedBy,checkins[1].registration.attendedBy);
    const replay=await service.checkIn(winner._id,'ADMIN-C');
    assert.equal(replay.changed,false);
    assert.equal(+replay.registration.attendedAt,+checkins[0].registration.attendedAt);
    await assert.rejects(service.removeEvent(event._id),{status:409});
    await assert.rejects(service.apply({registerId:'student1',name:'One'},event._id),e=>e.code===11000);
  }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
