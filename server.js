'use strict';
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const questions=require('./questions');
const rooms=new Map(), MAX_ROOMS=1000, TTL=6*3600000;
const norm=s=>String(s??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ø/g,'o').replace(/ł/g,'l').replace(/[^a-z0-9]/g,'');
function distance(a,b){let d=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=d[0];d[0]=i;for(let j=1;j<=b.length;j++){let old=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(a[i-1]!==b[j-1]));prev=old;}}return d[b.length];}
function score(q,raw){let n=norm(raw);if(!n)return {raw:'',answer:null,points:100,valid:false};const variants=a=>[a.name,...a.aliases].map(norm);let exact=q.answers.filter(a=>variants(a).includes(n));if(!exact.length){let surname=q.answers.filter(a=>norm(a.name.split(' ').at(-1))===n);if(surname.length===1&&n.length>=4)exact=surname;}if(!exact.length&&n.length>=6){const near=q.answers.filter(a=>variants(a).some(v=>Math.abs(v.length-n.length)<=1&&distance(n,v)===1));if(near.length===1)exact=near;}const a=exact.length===1?exact[0]:null;return {raw,answer:a?.name||null,points:a?.score??100,valid:!!a};}
function fail(status,message){throw Object.assign(Error(message),{status});}
const randomId=()=>crypto.randomBytes(16).toString('hex');
function code(){let c;do{c=crypto.randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(c));return c;}
function name(n){return String(n||'').trim().slice(0,24)||'Player';}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function selectQuestions(r){const pool=shuffle(questions.filter(q=>!r.used.has(q.id)));if(pool.length<r.rounds){r.used.clear();return selectQuestions(r);}const chosen=[];let prev='';while(chosen.length<r.rounds){let i=pool.findIndex(q=>q.category!==prev);if(i<0)i=0;const q=pool.splice(i,1)[0];chosen.push(q);prev=q.category;r.used.add(q.id);}return chosen;}
function startRound(r){r.phase='question';r.answers={};r.ready=new Set();r.deadline=Date.now()+r.seconds*1000;}
function reveal(r){if(r.phase!=='question')return;const q=r.deck[r.index];const results=r.players.map(p=>{const result=score(q,r.answers[p.id]||'');p.total+=result.points;return {name:p.name,seat:p.seat,...result};});r.history.push({question:q.prompt,category:q.category,results,answers:q.answers.map(({name,score})=>({name,score})).sort((a,b)=>a.score-b.score),source:q.source});r.phase='reveal';r.deadline=null;}
function tick(r){if(r.phase==='question'&&Date.now()>=r.deadline)reveal(r);}
function advance(r){if(r.index+1>=r.deck.length){r.phase='finished';r.deadline=null;}else{r.index++;startRound(r);}}
function start(r){r.deck=selectQuestions(r);r.index=0;r.history=[];r.players.forEach(p=>p.total=0);startRound(r);}
function state(r,p){tick(r);const q=r.deck?.[r.index];return {room:r.code,phase:r.phase,seat:p.seat,host:p.seat===0,rounds:r.rounds,seconds:r.seconds,round:r.index+1,deadline:r.deadline,serverNow:Date.now(),players:r.players.map(x=>({seat:x.seat,name:x.name,total:x.total,locked:Object.hasOwn(r.answers||{},x.id),ready:r.ready?.has(x.id)||false,online:Date.now()-x.lastSeen<15000})),question:r.phase==='question'?{prompt:q.prompt,category:q.category}:null,myAnswer:r.phase==='question'?r.answers[p.id]??null:null,history:r.phase==='question'?r.history.map(({question,results})=>({question,results})):r.history};}
function create(b){if(rooms.size>=MAX_ROOMS)fail(503,'Too many rooms. Try again later.');const r={code:code(),players:[],phase:'lobby',rounds:[5,7,10].includes(b.rounds)?b.rounds:7,seconds:[20,30,45,60].includes(b.seconds)?b.seconds:30,index:0,history:[],used:new Set(),last:Date.now()};rooms.set(r.code,r);return join(r,b);}
function join(r,b){if(r.phase!=='lobby'||r.players.length>=2)fail(409,'This room is full or the match has started.');const p={id:randomId(),seat:r.players.length,name:name(b.name),total:0,lastSeen:Date.now()};r.players.push(p);r.last=Date.now();return {token:p.id,state:state(r,p)};}
function getRoom(c){const r=rooms.get(String(c||'').toUpperCase());if(!r)fail(404,'Room not found or expired. Create a new room.');return r;}
function auth(r,token){const p=r.players.find(p=>p.id===token);if(!p)fail(401,'Your player session is no longer valid.');p.lastSeen=r.last=Date.now();return p;}
function action(r,p,b){tick(r);switch(b.action){case 'start':if(p.seat!==0||r.phase!=='lobby'||r.players.length!==2)fail(409,'Wait for two players and let the host start.');start(r);break;
case 'answer':if(r.phase!=='question'||b.round!==r.index+1)fail(409,'This round is closed.');if(Object.hasOwn(r.answers,p.id))fail(409,'Your answer is already locked.');r.answers[p.id]=String(b.answer??'').trim().slice(0,100);if(r.players.every(x=>Object.hasOwn(r.answers,x.id)))reveal(r);break;
case 'ready':if(r.phase!=='reveal'||b.round!==r.index+1)fail(409,'This round is closed.');r.ready.add(p.id);if(r.players.every(x=>r.ready.has(x.id)))advance(r);break;
case 'rematch':if(p.seat!==0||r.phase!=='finished')fail(409,'Only the host can start a rematch after the match.');start(r);break;
default:fail(400,'Unknown action.');}return state(r,p);}
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>8192)fail(413,'Request too large.');}try{return JSON.parse(s||'{}');}catch{fail(400,'Invalid JSON.');}}
const html=fs.readFileSync(path.join(__dirname,'public','index.html'));
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(req.method==='GET'&&u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});return res.end(html);}if(req.method==='GET'&&u.pathname==='/health')return send(res,200,{ok:true});if(req.method==='POST'&&u.pathname.startsWith('/api/')){const b=await body(req);if(u.pathname==='/api/create')return send(res,200,create(b));const r=getRoom(b.room);if(u.pathname==='/api/join')return send(res,200,join(r,b));const p=auth(r,b.token);if(u.pathname==='/api/state')return send(res,200,state(r,p));if(u.pathname==='/api/action')return send(res,200,action(r,p,b));}send(res,404,{error:'Not found.'});}catch(e){send(res,e.status||500,{error:e.status?e.message:'Server error.'});if(!e.status)console.error(e);}});
setInterval(()=>{for(const [k,r] of rooms){if(Date.now()-r.last>TTL)rooms.delete(k);else tick(r);}},1000).unref();
if(require.main===module)server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Premier Lowball running on port '+server.address().port));
module.exports={server,score};
