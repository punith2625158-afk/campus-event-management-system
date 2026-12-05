const jwt=require('jsonwebtoken');
const User=require('../User');
module.exports=async (req,res,next)=>{
  const m=/^Bearer ([^\s]+)$/i.exec(req.get('authorization')||'');
  if (!m) return res.status(401).json({msg:'Authentication required'});
  let claims;
  try {claims=jwt.verify(m[1],process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'campus-events',audience:'campus-api'});}
  catch {return res.status(401).json({msg:'Invalid or expired token'});}
  try {
    if (typeof claims.sub!=='string'||!/^[a-f0-9]{24}$/i.test(claims.sub)) return res.status(401).json({msg:'Invalid identity'});
    const user=await User.findById(claims.sub).select('registerId name role').lean();
    if(!user) return res.status(401).json({msg:'Unknown user'});
    req.user=user;next();
  } catch(e){next(e);}
};
