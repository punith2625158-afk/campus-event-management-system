const router=require('express').Router();
const Event=require('./Event');
const Registration=require('./Registration');
const auth=require('./middleware/auth');
const {id,eventInput}=require('./validation');
const service=require('./services/registration-service');
router.get('/',auth,async(req,res,next)=>{
  try{
    const events=await Event.find().sort({createdAt:-1}).lean();
    const counts=await Registration.aggregate([{$match:{status:'Approved'}},{$group:{_id:'$eventId',count:{$sum:1}}}]);
    const byId=new Map(counts.map(x=>[String(x._id),x.count]));
    res.json(events.map(e=>({...e,remainingSeats:Math.max(0,e.seats-(byId.get(String(e._id))||0))})));
  }catch(e){next(e);}
});
router.post('/',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  let input;try{input=eventInput(req.body);}catch(e){return res.status(400).json({msg:e.message});}
  try{res.status(201).json(await Event.create(input));}catch(e){next(e);}
});
router.delete('/:id',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  if(!id(req.params.id))return res.status(400).json({msg:'Invalid event ID'});
  try{await service.removeEvent(req.params.id);res.json({msg:'Deleted'});}catch(e){next(e);}
});
module.exports=router;
