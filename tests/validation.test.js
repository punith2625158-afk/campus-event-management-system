const test=require('node:test'),assert=require('node:assert/strict');
const v=require('../validation');
test('public registration cannot choose admin',()=>assert.equal(v.registrationInput({registerId:'student01',name:'Test',password:'long-password',role:'admin'}).role,'student'));
test('invalid credentials and query objects rejected',()=>{assert.throws(()=>v.registrationInput({registerId:{$ne:null},name:'Test',password:'long-password'}));assert.equal(v.password('😀'.repeat(20)),false);});
test('event inputs restricted and dates checked',()=>{const e={title:'Demo',category:'Technical',venue:'Room',date:'2027-01-02',seats:10,unexpected:'ignored'};assert.equal(v.eventInput(e).unexpected,undefined);assert.throws(()=>v.eventInput({...e,date:'2027-02-30'}));assert.throws(()=>v.eventInput({...e,seats:0}));});
test('status decisions and identifiers restricted',()=>{assert.equal(v.statuses.has('Pending'),false);assert.equal(v.id({$ne:null}),false);assert.equal(v.id('a'.repeat(24)),true);});
