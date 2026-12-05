const test=require('node:test'),assert=require('node:assert/strict');
const rateLimit=require('../middleware/rate-limit');
test('fixed window permits only configured requests and then resets',()=>{
  let now=0;const run=rateLimit({limit:2,windowMs:1000,clock:()=>now});
  const request=ip=>{let result=200;const res={status(c){result=c;return this;},set(){return this;},json(){return this;}};run({ip},res,()=>{});return result;};
  assert.equal(request('a'),200);assert.equal(request('a'),200);assert.equal(request('a'),429);assert.equal(request('b'),200);now=1000;assert.equal(request('a'),200);
});
