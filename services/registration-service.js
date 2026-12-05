const mongoose=require('mongoose');
const Event=require('../Event');
const Registration=require('../Registration');
class DomainError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
// All mutations of the same event take a write on that event inside a transaction.
// Concurrent attempts conflict and the driver retries with a fresh snapshot.
async function lockEvent(id,session){
  const event=await Event.findOneAndUpdate({_id:id},{$inc:{revision:1}},{session,new:true});
  if(!event)throw new DomainError(404,'Event not found');
  return event;
}
async function apply(user,eventId){
  return mongoose.connection.transaction(async session=>{
    const event=await lockEvent(eventId,session);
    const [registration]=await Registration.create([{userId:user.registerId,userName:user.name,eventId:event._id,eventTitle:event.title,status:'Pending'}],{session});
    return registration;
  });
}
async function decide(id,status,actor){
  if(!['Approved','Rejected'].includes(status))throw new DomainError(400,'Invalid decision');
  return mongoose.connection.transaction(async session=>{
    const registration=await Registration.findById(id).session(session);
    if(!registration)throw new DomainError(404,'Registration not found');
    if(registration.status!=='Pending')throw new DomainError(409,'Registration already decided');
    const event=await lockEvent(registration.eventId,session);
    if(status==='Approved'){
      const occupied=await Registration.countDocuments({eventId:event._id,status:'Approved'}).session(session);
      if(occupied>=event.seats)throw new DomainError(409,'Event is full');
    }
    registration.status=status;
    registration.decidedBy=actor;
    registration.decidedAt=new Date();
    await registration.save({session});
    return registration;
  });
}
async function removeEvent(id){
  return mongoose.connection.transaction(async session=>{
    await lockEvent(id,session);
    if(await Registration.exists({eventId:id}).session(session))throw new DomainError(409,'Event has registrations');
    await Event.deleteOne({_id:id},{session});
  });
}
// Atomic first-write-wins check-in; retries cannot replace the original audit metadata.
async function checkIn(id,actor){
  if(typeof actor!=='string'||!actor.trim())throw new DomainError(400,'Invalid actor');
  const updated=await Registration.findOneAndUpdate(
    {_id:id,status:'Approved',attendedAt:null},
    {$set:{attendedAt:new Date(),attendedBy:actor}},
    {new:true,runValidators:true});
  if(updated)return {registration:updated,changed:true};
  const current=await Registration.findById(id);
  if(!current)throw new DomainError(404,'Registration not found');
  if(current.status!=='Approved')throw new DomainError(409,'Only approved registrations can check in');
  if(!current.attendedAt)throw new DomainError(409,'Check-in conflict; retry');
  return {registration:current,changed:false};
}
module.exports={apply,decide,removeEvent,checkIn,DomainError};
