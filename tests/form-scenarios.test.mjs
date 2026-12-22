import {test} from 'node:test';
import assert from 'node:assert/strict';
import {harness,main,invited} from './support/google-fixture.mjs';

const menus={classic:'Klasyczne',vegetarian:'Wegetariańskie',vegan:'Wegańskie',child:'Dziecięce'};
for(const [menu,label] of Object.entries(menus)) for(const stay of ['yes','no']) {
  test(`attending: ${menu} menu and lodging ${stay}`,()=>{
    const h=harness();const result=h.send([{...invited,menu,stay}]);
    assert.equal(result.ok,true);assert.equal(result.count,1);
    assert.equal(h.tables.Zgloszenia[1][4],label);assert.equal(h.tables.Zgloszenia[1][5],stay==='yes'?'Tak':'Nie');
    assert.equal(h.tables.Zgloszenia[1][11],'');
  });
}
for(const [description,contact] of [
  ['email only',{email:'anna@example.com'}],['subaddress email',{email:'anna+slub@example.com'}],
  ['phone only',{phone:'600123456'}],['formatted phone',{phone:'+48 (600) 123-456'}],
  ['minimum phone length',{phone:'1234567'}],['maximum phone length',{phone:'+123456789012345'}],
  ['both contacts',{email:'a@example.com',phone:'600123456'}],['email with empty phone',{email:'a@example.com',phone:''}]
]) test(`contact accepted: ${description}`,()=>{
  const h=harness();assert.equal(h.send([{...invited,email:'',phone:'',...contact}]).ok,true);
});
for(const [description,contact] of [
  ['both empty',{email:'',phone:''}],['only spaces',{email:'  ',phone:'  '}],
  ['email without at',{email:'anna.example.com'}],['empty email local part',{email:'@example.com'}],
  ['empty email domain',{email:'anna@'}],['two at signs',{email:'anna@@example.com'}],['email internal spaces',{email:'a b@example.com'}],
  ['too few phone digits',{phone:'123456'}],['too many phone digits',{phone:'1234567890123456'}],
  ['phone letters',{phone:'600ABC123'}],['phone slash',{phone:'600/123/456'}],
  ['valid email does not excuse invalid phone',{email:'a@example.com',phone:'xyz'}],
  ['valid phone does not excuse invalid email',{email:'invalid',phone:'600123456'}]
]) test(`contact rejected: ${description}`,()=>{
  const h=harness();const result=h.send([{...invited,email:'',phone:'',...contact}]);
  assert.equal(result.code,'FIELDS');assert.equal(h.writes,0);assert.equal(h.tables.Zgloszenia.length,1);
});
for(const name of ['firstName','lastName']) for(const value of ['', '   ',null,42]) {
  test(`required ${name} rejects ${JSON.stringify(value)}`,()=>{
    const h=harness();const result=h.send([invited,{...invited,[name]:value}]);
    assert.equal(result.code,'FIELDS');assert.equal(result.personIndex,1);assert.ok(result.fields.includes(name));assert.equal(h.writes,0);
  });
}
for(const attendance of ['',null,'maybe',true]) test(`invalid attendance ${JSON.stringify(attendance)} is rejected`,()=>{
  const h=harness();assert.equal(h.send([{...invited,attendance}]).code,'FIELDS');assert.equal(h.writes,0);
});
for(const menu of ['',null,'unknown','toString','__proto__']) test(`invalid menu ${JSON.stringify(menu)} is rejected`,()=>{
  const h=harness();assert.equal(h.send([{...invited,menu}]).code,'FIELDS');assert.equal(h.writes,0);
});
for(const stay of ['',null,'unknown','unsure','toString','__proto__']) test(`invalid lodging ${JSON.stringify(stay)} is rejected`,()=>{
  const h=harness();assert.equal(h.send([{...invited,stay}]).code,'FIELDS');assert.equal(h.writes,0);
});
test('all guests declining attendance still save without menu or lodging',()=>{
  const h=harness();const people=Array.from({length:4},()=>({firstName:'Łukasz',lastName:'Żółć',attendance:'no',email:'a@example.com'}));
  assert.equal(h.send(people).ok,true);h.tables.Zgloszenia.slice(1).forEach(row=>{assert.equal(row[3],'Nie');assert.equal(row[4],'');assert.equal(row[5],'');});
});
test('mixed attendance keeps order, Unicode names and multiline optional answers',()=>{
  const h=harness();const notes='Pierwsza linia\nDruga linia ♡';
  assert.equal(h.send([{...invited,firstName:'Łucja',lastName:'Kowalska-Żak',notes,allergies:'Orzechy, mleko'},{firstName:'Jean-Luc',lastName:"O’Connor",attendance:'no',phone:'123456789'}]).ok,true);
  assert.equal(h.tables.Zgloszenia[1][1],'Łucja');assert.equal(h.tables.Zgloszenia[1][6],'Orzechy, mleko');assert.equal(h.tables.Zgloszenia[1][7],notes);
  assert.equal(h.tables.Zgloszenia[2][2],'O’Connor');assert.equal(h.tables.Zgloszenia[2][3],'Nie');
});
for(const count of [1,3,10,50,100,101]) test(`${count} guests stay in one complete submission`,()=>{
  const h=harness();const result=h.send(Array.from({length:count},(_,i)=>({...invited,firstName:`Gość ${i+1}`})));
  assert.equal(result.ok,true);assert.equal(result.count,count);
  const rows=(count>100?h.tables['Do sprawdzenia']:h.tables.Zgloszenia).slice(1);
  assert.equal(rows.length,count);assert.equal(rows.at(-1)[1],`Gość ${count}`);assert.equal(new Set(rows.map(r=>r[8])).size,1);
  if(count>100)assert.equal(h.tables.Zgloszenia.length,1);
});
for(const value of [[],null,{},'people',[null]]) test(`invalid guest array ${JSON.stringify(value)} never writes rows`,()=>{
  const h=harness();assert.equal(h.send(value).ok,false);assert.equal(h.writes,0);
});
for(const version of [undefined,7,'8',null]) test(`wrong protocol ${JSON.stringify(version)} never saves`,()=>{
  const h=harness();assert.equal(h.send([main],{version}).code,'VERSION');assert.equal(h.writes,0);
});
test('malformed JSON never writes and the next valid submission succeeds',()=>{
  const h=harness();assert.equal(h.context.doPost({postData:{contents:'not json'}}).ok,false);assert.equal(h.writes,0);assert.equal(h.send().ok,true);
});
test('missing spreadsheet configuration fails without writing',()=>{
  const h=harness();h.properties.delete('SPREADSHEET_ID');assert.equal(h.send().code,'SETUP');assert.equal(h.writes,0);
});
test('sheet write failure does not return success and retry releases the lock',()=>{
  const h=harness();h.cloud.failWrite=true;assert.equal(h.send([main,invited]).code,'SAVE');assert.equal(h.tables.Zgloszenia.length,1);
  h.cloud.failWrite=false;assert.equal(h.send([main,invited]).ok,true);assert.equal(h.tables.Zgloszenia.length,3);
});
test('lock timeout does not save and retry can proceed',()=>{
  const h=harness();h.cloud.failLock=true;assert.equal(h.send().code,'SAVE');assert.equal(h.tables.Zgloszenia.length,1);
  h.cloud.failLock=false;assert.equal(h.send().ok,true);
});
test('status panel failure cannot turn a confirmed write into an error',()=>{
  const h=harness();h.cloud.failStatus=true;assert.equal(h.send().ok,true);assert.equal(h.tables.Zgloszenia.length,2);
});
for(const prefix of ['=','+','-','@','\t','\r','\n']) test(`spreadsheet text prefix ${JSON.stringify(prefix)} stays text`,()=>{
  const h=harness();const value=prefix+'tekst';assert.equal(h.send([{...main,notes:value,allergies:value}]).ok,true);
  assert.equal(h.tables.Zgloszenia[1][6],"'"+value);assert.equal(h.tables.Zgloszenia[1][7],"'"+value);
});
