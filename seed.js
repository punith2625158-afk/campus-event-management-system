const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');
require('dotenv').config({quiet:true});
const User=require('./User');
const {registerId,password}=require('./validation');
async function main(){
  const uid=process.env.ADMIN_ID||'ADMIN001',pw=process.env.ADMIN_PASSWORD;
  if(!process.env.MONGO_URI||!registerId(uid)||!password(pw))throw new Error('Set MONGO_URI, ADMIN_ID and a strong ADMIN_PASSWORD (10+ chars, <=72 bytes)');
  await mongoose.connect(process.env.MONGO_URI);await User.init();
  // Never erase data or silently elevate an existing student.
  const existing=await User.findOne({registerId:uid});
  if(existing){if(existing.role!=='admin')throw new Error('ID already belongs to a student');console.log('Admin already exists; unchanged');return;}
  await User.create({registerId:uid,name:'Administrator',password:await bcrypt.hash(pw,12),role:'admin'});
  console.log('Admin created');
}
main().catch(e=>{console.error('Seed failed:',e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
