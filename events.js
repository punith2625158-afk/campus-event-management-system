const router=require('express').Router();
const Event=require('./Event');
const Registration=require('./Registration');
const auth=require('./middleware/auth');
const {id,eventInput}=require('./validation');
router.get('/',auth,async(req,res,next)=>{try{res.json(await Event.find().sort({createdAt:-1}));}catch(e){next(e);}});
router.post('/',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  let input;try{input=eventInput(req.body);}catch(e){return res.status(400).json({msg:e.message});}
  try{res.status(201).json(await Event.create(input));}catch(e){next(e);}
});
router.delete('/:id',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  if(!id(req.params.id))return res.status(400).json({msg:'Invalid event ID'});
  try{
    // Avoid hard deletes of events with registration history. This is not transactional.
    if(await Registration.exists({eventId:req.params.id}))return res.status(409).json({msg:'Event has registrations'});
    const event=await Event.findByIdAndDelete(req.params.id);
    if(!event)return res.status(404).json({msg:'Event not found'});
    res.json({msg:'Deleted'});
  }catch(e){next(e);}
});
module.exports=router;
