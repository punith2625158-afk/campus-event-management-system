const router=require('express').Router();
const Registration=require('./Registration');
const Event=require('./Event');
const auth=require('./middleware/auth');
const {id,statuses}=require('./validation');
router.post('/',auth,async(req,res,next)=>{
  if(req.user.role!=='student')return res.status(403).json({msg:'Students only'});
  const eventId=req.body?.eventId;
  if(!id(eventId))return res.status(400).json({msg:'Invalid event ID'});
  try{
    const event=await Event.findById(eventId);
    if(!event)return res.status(404).json({msg:'Event not found'});
    const registration=await Registration.create({userId:req.user.registerId,userName:req.user.name,eventId:event._id,eventTitle:event.title,status:'Pending'});
    res.status(201).json(registration);
  }catch(e){if(e.code===11000)return res.status(409).json({msg:'Already registered for this event'});next(e);}
});
router.get('/my',auth,async(req,res,next)=>{try{res.json(await Registration.find({userId:req.user.registerId}).sort({createdAt:-1}));}catch(e){next(e);}});
router.get('/all',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  try{res.json(await Registration.find().sort({createdAt:-1}));}catch(e){next(e);}
});
router.patch('/:id',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  if(!id(req.params.id)||!statuses.has(req.body?.status))return res.status(400).json({msg:'Invalid ID or decision'});
  try{
    const registration=await Registration.findOneAndUpdate({_id:req.params.id,status:'Pending'},{$set:{status:req.body.status}},{new:true,runValidators:true});
    if(!registration)return res.status(409).json({msg:'No pending registration with this ID'});
    res.json(registration);
  }catch(e){next(e);}
});
module.exports=router;
