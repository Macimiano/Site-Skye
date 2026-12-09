export const zone='America/Sao_Paulo',id=()=>crypto.randomUUID();
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const clock=(t=new Date())=>fmt.format(t),today=()=>clock().slice(0,10);
export function offset(day,n){const t=new Date(day+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
export const mins=h=>Number(h.slice(0,2))*60+Number(h.slice(3)),hour=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export const active=a=>['Agendado','Chegou','Em atendimento'].includes(a.status);
export const upcoming=a=>a.status==='Agendado'&&a.day+' '+hour(a.start)>clock();
const overlap=(a,b,c,d)=>a<d&&c<b;
export function available(s,service,who,day,start,ignore=''){
 const v=s.services.find(x=>x.id===service),p=s.staff.find(x=>x.id===who);
 if(!v?.on||!p?.on||!v.staff.includes(who)||!p.days.includes(new Date(day+'T12:00:00Z').getUTCDay()))return false;
 const earliest=clock(new Date(Date.now()+s.lead*60000)),end=start+v.duration+v.prep;
 if(day+' '+hour(start)<earliest||day>offset(today(),s.horizon)||start<p.open||end>p.close||overlap(start,end,p.pause,p.resume))return false;
 return !s.blocks.some(b=>b.staff===who&&day>=b.day&&day<=b.until&&overlap(start,end,b.start,b.end))&&!s.appts.some(a=>a.id!==ignore&&a.staff===who&&a.day===day&&!['Cancelado','Não compareceu'].includes(a.status)&&overlap(start,end,a.start,a.start+a.duration+a.prep));
}
export function slots(s,draft){const result=[];for(let t=0;t<1440;t+=15){const p=s.staff.find(p=>(!draft.staff||p.id===draft.staff)&&available(s,draft.service,p.id,draft.day,t,draft.move));if(p)result.push({start:t,staff:p.id})}return result}
export const templates={
 'Confirmação':'Oi, {nome}! Seu horário de {serviço} está confirmado para {data}, às {hora}, com {profissional}, na {empresa}. {endereço}.',
 'Lembrete':'Oi, {nome}! Tudo bem? Passando para lembrar do seu horário de {serviço}, no dia {data}, às {hora}, com {profissional}, na {empresa}. Pode confirmar sua presença? Se precisar remarcar, avise por aqui.',
 'Alteração':'Oi, {nome}! Seu horário de {serviço} passou para {data}, às {hora}, com {profissional}.',
 'Cancelamento':'Oi, {nome}! O horário de {serviço} em {data}, às {hora}, foi cancelado.',
 'Fidelidade':'Oi, {nome}! Você tem um benefício disponível na {empresa}.',
 'Retorno':'Oi, {nome}! Gostaria de marcar um novo horário na {empresa}?'
};
export const contactIssue=(c,promo=false)=>!/^\d{10,13}$/.test((c.phone||'').replace(/\D/g,''))?'Telefone ausente ou inválido':!(promo?c.promo:c.remind)?'Sem autorização para este contato':'';
export function notice(a){const sent=a.logs.filter(e=>e.action==='Envio manual'&&e.kind==='Lembrete');if(sent.some(e=>e.rev===a.rev))return 'Envio registrado';if(sent.length)return 'Dados alterados — avisar novamente';return a.logs.filter(e=>e.kind==='Lembrete'&&e.rev===a.rev).at(-1)?.action||'A avisar'}
export function record(s,d){
 const v=s.services.find(v=>v.id===d.service),old=d.move?s.appts.find(a=>a.id===d.move):null;
 if(!old&&s.appts.some(a=>a.id===d.request))return s.appts.find(a=>a.id===d.request);
 if(old){if(!active(old)||old.rev!==d.rev)throw Error('Este atendimento mudou. Consulte a agenda novamente.');
 if(d.public&&(old.token!==d.token||!canManage(s,old)))throw Error('Prazo para alteração encerrado.')}
 if(!v||d.public&&!v.public||!available(s,d.service,d.assigned,d.day,d.start,d.move))throw Error('Horário indisponível. Escolha outro na lista.');
 let client=old?.client||(!d.public&&d.client);
 if(!client){if(!d.name?.trim()||!/^\d{10,13}$/.test((d.phone||'').replace(/\D/g,'')))throw Error('Informe nome e telefone fictícios com DDD.');client=id();s.clients.push({id:client,name:d.name.trim(),phone:d.phone,remind:!!d.remind,promo:!!d.promo,notes:''})}
 const a=old||{id:d.request,token:id(),client,status:'Agendado',logs:[],rev:0};
 Object.assign(a,{title:v.name,price:v.price,duration:v.duration,prep:v.prep,staff:d.assigned,service:v.id,day:d.day,start:d.start,notes:d.notes||old?.notes||'',presence:'Aguardando resposta',rev:a.rev+1});
 if(!old)s.appts.push(a);else a.logs.push({action:'Remarcação',date:clock(),rev:a.rev});
 return a;
}
export function canManage(s,a){return a.status==='Agendado'&&a.day+' '+hour(a.start)>=clock(new Date(Date.now()+s.cutoff*60000))}
export function finish(s,a){
 if(a.status==='Concluído')return;
 if(a.status!=='Em atendimento')throw Error('Inicie o atendimento antes de concluir.');
 a.status='Concluído';if(!s.loyal.services.includes(a.service)||s.credits.some(c=>c.appt===a.id))return;
 s.credits.push({client:a.client,appt:a.id,date:today()});
 const free=s.credits.filter(c=>c.client===a.client&&!c.reward&&!c.void);
 if(free.length>=s.loyal.goal){const r={id:id(),client:a.client,title:s.loyal.benefit,rules:s.loyal.rules,expires:s.loyal.valid?offset(today(),s.loyal.valid):'',used:''};s.rewards.push(r);free.slice(0,s.loyal.goal).forEach(c=>c.reward=r.id)}
}
export function seed(){
 const services=[['corte','Corte clássico',45,15,65],['combo','Combo corte e barba',60,15,95],['escova','Escova e finalização',90,15,120],['avaliar','Avaliação de coloração',30,0,0]].map(([id,name,duration,prep,price],i)=>({id,name,duration,prep,price,desc:['Corte e acabamento.','Corte e barba em um único horário.','Lavagem, escova e finalização.','Consulta gratuita. Procedimento e valor definidos depois.'][i],staff:i===1?['rui']:i>=2?['bia']:['rui','bia'],public:true,on:true}));
 const names=['Lia Prado','Caio Luz','Nina Vale','Davi Lima','Eva Reis'];
 const s={name:'Estúdio Ipê',address:'Rua das Flores, 120 · endereço fictício',lead:30,horizon:45,cutoff:120,services,staff:['rui','bia'].map((id,i)=>({id,name:i?'Bia Luz':'Rui Vale',days:[0,1,2,3,4,5,6],open:540,close:1080,pause:720,resume:780,on:true})),blocks:[],clients:names.map((name,i)=>({id:String(i),name,phone:i===2?'':'1190000000'+i,remind:i!==4,promo:i===0,notes:''})),appts:[],credits:[],rewards:[],templates:{...templates},loyal:{goal:5,services:['corte','combo','escova'],benefit:'Hidratação de cortesia',valid:90,rules:'Utilizar em um atendimento futuro.'},ruleHistory:[]};
 function ap(client,day,start,staff,service,status='Agendado'){const v=services.find(x=>x.id===service);const a={id:id(),token:id(),client:String(client),day,start,staff,service,title:v.name,price:v.price,duration:v.duration,prep:v.prep,status,rev:1,presence:'Aguardando resposta',notes:'',logs:[]};s.appts.push(a);return a}
 for(const [i,time,who,v] of [[0,540,'rui','corte'],[1,600,'rui','combo'],[2,660,'bia','avaliar'],[3,840,'bia','escova'],[4,990,'rui','corte'],[0,1020,'bia','avaliar']]){const a=ap(i,offset(today(),1),time,who,v);if(i===1||i===3){a.logs.push({kind:'Lembrete',action:'Envio manual',by:'Gestão demo',date:clock(),text:'Lembrete do horário combinado.',rev:1});if(i===1)a.presence='Presença confirmada';else {a.logs[0].text='Seu horário de escova estava marcado para 13h30.';a.rev++;a.logs.push({action:'Remarcação',text:'13:30 → 14:00',rev:2,date:clock(),by:'Gestão demo'})}}}
 ap(0,today(),600,'rui','corte','Em atendimento');ap(1,today(),960,'bia','corte');
 for(const [client,n] of [[0,4],[1,5],[3,6]])for(let j=n;j>0;j--){const a=ap(client,offset(today(),-j),540+client*60,'rui','corte','Em atendimento');finish(s,a);if(client===3&&j===1)s.rewards.find(r=>r.client==='3').used=a.id}
 return s;
}
let database;
export async function transact(update){if(!database)database=await new Promise((ok,no)=>{const req=indexedDB.open('skye-agenda-salao-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('demo');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
 return new Promise((ok,no)=>{const tx=database.transaction('demo','readwrite'),store=tx.objectStore('demo'),r=store.get('state');let state,err;
 r.onsuccess=()=>{try{state=r.result||seed();if(update)update(state);if(update||!r.result)store.put(state,'state')}catch(e){err=e;tx.abort()}};tx.oncomplete=()=>ok(state);tx.onabort=()=>no(err||tx.error);tx.onerror=()=>no(err||tx.error)});
}
