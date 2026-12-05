const router=require('express').Router();
const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const User=require('./User');
const {registrationInput,registerId}=require('./validation');
router.post('/register',async(req,res,next)=>{
  let input;try{input=registrationInput(req.body);}catch(e){return res.status(400).json({msg:e.message});}
  try{
    await User.create({...input,password:await bcrypt.hash(input.password,12)});
    res.status(201).json({msg:'Registered successfully'});
  }catch(e){if(e.code===11000)return res.status(409).json({msg:'User already exists'});next(e);}
});
router.post('/login',async(req,res,next)=>{
  const {registerId:uid,password}=req.body||{};
  if(!registerId(uid)||typeof password!=='string'||Buffer.byteLength(password,'utf8')>72)return res.status(401).json({msg:'Invalid credentials'});
  try{
    const user=await User.findOne({registerId:uid});
    if(!user||!await bcrypt.compare(password,user.password))return res.status(401).json({msg:'Invalid credentials'});
    const token=jwt.sign({},process.env.JWT_SECRET,{subject:String(user._id),algorithm:'HS256',issuer:'campus-events',audience:'campus-api',expiresIn:'1h'});
    res.json({token,role:user.role,name:user.name,registerId:user.registerId});
  }catch(e){next(e);}
});
module.exports=router;
