const router=require('express').Router();
const Registration=require('./Registration');
const auth=require('./middleware/auth');
const {id,statuses}=require('./validation');
const service=require('./services/registration-service');
router.post('/',auth,async(req,res,next)=>{
  if(req.user.role!=='student')return res.status(403).json({msg:'Students only'});
  if(!id(req.body?.eventId))return res.status(400).json({msg:'Invalid event ID'});
  try{res.status(201).json(await service.apply(req.user,req.body.eventId));}
  catch(e){if(e.code===11000)return res.status(409).json({msg:'Already registered for this event'});next(e);}
});
router.get('/my',auth,async(req,res,next)=>{try{res.json(await Registration.find({userId:req.user.registerId}).sort({createdAt:-1}));}catch(e){next(e);}});
router.get('/all',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  try{res.json(await Registration.find().sort({createdAt:-1}));}catch(e){next(e);}
});
router.patch('/:id',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  if(!id(req.params.id)||!statuses.has(req.body?.status))return res.status(400).json({msg:'Invalid ID or decision'});
  try{res.json(await service.decide(req.params.id,req.body.status,req.user.registerId));}catch(e){next(e);}
});
router.post('/:id/check-in',auth,async(req,res,next)=>{
  if(req.user.role!=='admin')return res.status(403).json({msg:'Admins only'});
  if(!id(req.params.id))return res.status(400).json({msg:'Invalid registration ID'});
  try{res.json(await service.checkIn(req.params.id,req.user.registerId));}catch(e){next(e);}
});
module.exports=router;
