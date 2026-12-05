const express=require('express');
const mongoose=require('mongoose');
const cors=require('cors');
require('dotenv').config({quiet:true});
function createApp(){
  if(!process.env.JWT_SECRET||Buffer.byteLength(process.env.JWT_SECRET)<32||process.env.JWT_SECRET.startsWith('replace-with-'))throw new Error('Set a random JWT_SECRET of at least 32 bytes');
  const app=express();
  app.disable('x-powered-by');
  app.use(cors({origin:process.env.CORS_ORIGIN||'http://localhost:5173'}));
  app.use(express.json({limit:'32kb'}));
  app.get('/health',(_req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({status:mongoose.connection.readyState===1?'ok':'unavailable'}));
  app.use('/api/auth',require('./middleware/rate-limit')(),require('./auth'));
  app.use('/api/events',require('./events'));
  app.use('/api/registrations',require('./registrations'));
  app.use((_req,res)=>res.status(404).json({msg:'Not found'}));
  app.use((err,_req,res,_next)=>{
    if(err instanceof require('./services/registration-service').DomainError)return res.status(err.status).json({msg:err.message});
    const status=err.type==='entity.too.large'?413:err.type==='entity.parse.failed'||err.name==='ValidationError'||err.name==='CastError'?400:500;
    if(status===500)console.error('Request failed:',err.name);
    res.status(status).json({msg:status===500?'Internal server error':'Invalid request'});
  });
  return app;
}
async function start(){
  const app=createApp();
  if(!process.env.MONGO_URI)throw new Error('Set MONGO_URI');
  await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:5000});
  const hello=await mongoose.connection.db.admin().command({hello:1});
  if(!hello.setName&&hello.msg!=='isdbgrid')throw new Error('MongoDB replica set or sharded cluster required for transactions');
  // Fail startup on duplicate legacy registration records rather than silently disabling uniqueness.
  await Promise.all([require('./User').init(),require('./Registration').init(),require('./Event').init()]);
  const port=Number(process.env.PORT||5000);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
  const server=app.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Campus API listening on '+port));
  return server;
}
if(require.main===module)start().catch(e=>{console.error('Startup failed:',e.name);process.exit(1);});
module.exports={createApp,start};
