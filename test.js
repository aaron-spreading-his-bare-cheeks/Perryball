'use strict';
const assert=require('node:assert/strict');
const {server,score}=require('./server');const questions=require('./questions');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 async function call(route,body,status=200){const res=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json();assert.equal(res.status,status,JSON.stringify(data));return data;}
 try{
 assert.equal(questions.length,50);for(const q of questions){assert(q.answers.some(a=>a.score===0));for(const a of q.answers){assert.equal(score(q,a.name).answer,a.name,`${q.id}: ${a.name}`);}}
 assert.equal(score(questions[0],'Sergio Aguero').answer,'Sergio Agüero');assert.equal(score(questions[0],'shearer').answer,'Alan Shearer');assert.equal(score(questions[0],'nonsense').points,100);
 assert.equal((await fetch(base)).status,200);
 const h=await call('create',{name:'Home',rounds:5,seconds:20});const H={room:h.state.room,token:h.token};
 assert.equal(h.state.phase,'lobby');await call('action',{...H,action:'start'},409);
 const g=await call('join',{room:H.room,name:'Away'});const G={room:H.room,token:g.token};
 await call('join',{room:H.room,name:'Intruder'},409);await call('state',{room:H.room,token:'bad'},401);await call('action',{...G,action:'start'},409);
 let s=await call('action',{...H,action:'start'});let used=[];
 for(let i=1;i<=5;i++){
 assert.equal(s.phase,'question');assert.equal(s.round,i);assert(!('answers' in s.question));assert(!('id' in s.question));used.push(s.question.prompt);
 let q=questions.find(q=>q.prompt===s.question.prompt);let a=q.answers.at(-1),b=q.answers[0];
 let locked=await call('action',{...H,action:'answer',round:i,answer:a.name});assert.equal(locked.myAnswer,a.name);assert.equal(locked.phase,'question');
 let remote=await call('state',G);assert.equal(remote.myAnswer,null);assert.equal(remote.players[0].locked,true);assert(!JSON.stringify(remote).includes(a.name)||remote.history.some(x=>JSON.stringify(x).includes(a.name))||remote.question.prompt.includes(a.name));
 await call('action',{...H,action:'answer',round:i,answer:b.name},409);
 let r=await call('action',{...G,action:'answer',round:i,answer:b.name});assert.equal(r.phase,'reveal');assert.equal(r.history.at(-1).results[0].points,0);assert.equal(r.history.at(-1).results[1].points,75);
 await call('action',{...H,action:'ready',round:i});s=await call('action',{...G,action:'ready',round:i});
 }
 assert.equal(s.phase,'finished');assert.equal(s.players[0].total,0);assert.equal(s.players[1].total,375);assert.equal(new Set(used).size,5);
 let rematch=await call('action',{...H,action:'rematch'});assert.equal(rematch.phase,'question');assert(!used.includes(rematch.question.prompt));assert.equal(rematch.players[1].total,0);
 console.log('PASS: 50-question answer validation; aliases; two independent sessions; private room; hidden answers; duplicate submission protection; complete 5-round match; accurate scores; rematch.');
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
