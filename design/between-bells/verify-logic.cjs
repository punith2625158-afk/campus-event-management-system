/* No-dependency test for the real inline script's DOM updates and event handlers. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Element {
  constructor(){this.children=[];this.attr={};this.events={};this.classList={toggle(){}}}
  append(...xs){this.children.push(...xs)}
  replaceChildren(...xs){this.children=xs}
  setAttribute(k,v){this.attr[k]=v}
  removeAttribute(k){delete this.attr[k]}
  addEventListener(k,fn){this.events[k]=fn}
}
const source=fs.readFileSync(__dirname+'/index.html','utf8');
const els=Object.fromEntries([...source.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
Object.assign(els.from,{value:'lib'});Object.assign(els.to,{value:'lab'});Object.assign(els.budget,{value:'10'});
vm.runInNewContext(source.match(/<script>([\s\S]*?)<\/script>/)[1],{document:{getElementById:id=>els[id],createElement:()=>new Element()}});
const submit=()=>els.plan.events.submit({preventDefault(){}});
assert.equal(els.routes.children.length,3);
assert.equal(els.fit.textContent,'4 min to spare');
els.step.checked=true;submit();
assert.equal(els.routes.children.length,2);
assert.equal(els.fit.textContent,'1 min to spare');
els.routes.children[1].events.click();
assert.equal(els.routes.children[1].attr['aria-pressed'],'true');
assert.equal(els.fit.textContent,'2 min over your time');
assert.equal(els['map-path'].attr.d,'M70 98 V66 H430 V98');
els.cover.checked=true;submit();
assert.equal(els.routes.children.length,1);
els.to.value='uni';submit();
assert.equal(els.routes.children.length,0);
assert.equal(els.details.hidden,true);
assert.match(els.error.textContent,/No route matches/);
els.to.value='lib';submit();
assert.equal(els.announce.textContent,'Choose two different places.');
assert.equal(els['map-path'].attr.d,'');
els.cover.checked=false;els.step.checked=false;
els.from.value='lab';els.to.value='lib';els.budget.value='6';submit();
assert.equal(els.fit.textContent,'Arrives just in time');
assert.match(els.directions.children[1].textContent,/East stairway/);
assert.equal(els.error.hidden,true);
console.log('PASS: default ranking, hard filters, selection state, late/exact timing, map update, empty/same-place recovery, reverse direction');
