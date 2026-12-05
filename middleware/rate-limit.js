// Per-process, bounded fixed-window limiter. Do not trust arbitrary proxy headers.
function rateLimit({limit=12,windowMs=60000,maxKeys=10000,clock=Date.now}={}){
  if(!Number.isInteger(limit)||limit<1||windowMs<1||maxKeys<1)throw new Error('Invalid limiter settings');
  const buckets=new Map();
  return (req,res,next)=>{
    const now=clock(),key=req.ip||req.socket?.remoteAddress||'unknown';
    let b=buckets.get(key);
    if(!b||b.until<=now){
      if(buckets.size>=maxKeys){
        for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);
        if(buckets.size>=maxKeys&&!buckets.has(key))return res.status(429).set('Retry-After',String(Math.ceil(windowMs/1000))).json({msg:'Too many requests'});
      }
      b={count:0,until:now+windowMs};buckets.set(key,b);
    }
    if(b.count>=limit)return res.status(429).set('Retry-After',String(Math.max(1,Math.ceil((b.until-now)/1000)))).json({msg:'Too many requests'});
    b.count++;next();
  };
}
module.exports=rateLimit;
