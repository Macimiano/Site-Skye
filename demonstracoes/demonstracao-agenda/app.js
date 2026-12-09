import {zone,id,clock,today,offset,hour,mins,active,available,slots,notice,record,canManage,finish,seed,transact,contactIssue} from './domain.js';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),date=v=>v.split('-').reverse().join('/');
const route=()=>location.hash.slice(1).split('/'),go=r=>{if(location.hash==='#'+r)draw();else location.hash=r};
const note=m=>{$('notice').textContent=m;if(m)$('notice').scrollIntoView({block:'nearest'})};
const card=h=>'<article class="card">'+h+'</article>',link=(r,l)=>'<a class="btn" href="#'+esc(r)+'">'+esc(l)+'</a>';
const btn=(act,label,key='')=>'<button type="button" data-act="'+act+'" data-key="'+esc(key)+'">'+esc(label)+'</button>';
const input=(key,label,value='',type='text',attrs='required')=>'<label>'+label+'<input type="'+type+'" name="'+key+'" value="'+esc(value)+'" '+attrs+'></label>';
const select=(key,label,options,val='')=>'<label>'+label+'<select name="'+key+'">'+options.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
const check=(key,label,yes)=>'<label><input type="checkbox" name="'+key+'" '+(yes?'checked':'')+'> '+esc(label)+'</label>';
const area=(key,label,value)=>'<label>'+label+'<textarea name="'+key+'" rows="3">'+esc(value)+'</textarea></label>';
const form=(key,body,label='Salvar',target='')=>'<form class="panel" data-form="'+key+'" data-key="'+esc(target)+'">'+body+'<button class="primary">'+label+'</button></form>';
const person=(s,k)=>s.clients.find(c=>c.id===k),pro=(s,k)=>s.staff.find(p=>p.id===k),appt=(s,k)=>s.appts.find(a=>a.id===k);
const choices=arr=>arr.map(x=>[x.id,x.name]),plain=arr=>arr.map(x=>[x,x]),none='<p>Nenhum registro para esta seleção.</p>';
let s,agendaDay=today(),staff='',week=true,remDay=offset(today(),1),remStaff='',remFilter='',draft={},kind='Lembrete',clientQuery='',busy=false;
const channel=new BroadcastChannel('skye-agenda-changes');
const currentDraft=()=>{try{return JSON.parse(sessionStorage.getItem('skye-agenda-rascunho'))||{}}catch{return {}}};
draft=currentDraft();
function saveDraft(){sessionStorage.setItem('skye-agenda-rascunho',JSON.stringify(draft))}
function begin(pub,a=null){
 draft={public:pub,request:id(),service:a?.service||'',staff:a?.staff||'',day:a?.day||offset(today(),1),move:a?.id||'',rev:a?.rev,token:pub?a?.token:'',client:a?.client||'',notes:a?.notes||'',start:null};saveDraft();go('marcar');
}
function agendaCard(a){return card('<div class="row"><span class="time">'+hour(a.start)+' – '+hour(a.start+a.duration)+'</span><span class="badge">'+esc(a.status)+'</span></div><h3>'+esc(person(s,a.client).name)+'</h3><p>'+esc(a.title)+' · '+esc(pro(s,a.staff).name)+' · '+money(a.price)+'</p>'+(a.notes?'<p>'+esc(a.notes)+'</p>':'')+link('atendimento/'+a.id,'Ver atendimento'))}
const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
function calendarDay(day){
 const index=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7;
 const appointments=s.appts.filter(a=>a.day===day&&(!staff||staff===a.staff)).sort((a,b)=>a.start-b.start);
 const blocks=s.blocks.filter(b=>b.day<=day&&b.until>=day&&(!staff||staff===b.staff));
 const entries=appointments.map(a=>({start:a.start,html:
   '<a class="calendar-entry" href="#atendimento/'+esc(a.id)+'"><b>'+hour(a.start)+' – '+hour(a.start+a.duration)+'</b><h3>'+esc(person(s,a.client).name)+'</h3><small>'+esc(a.title)+' · '+esc(pro(s,a.staff).name)+'</small><small class="cal-status">'+esc(a.status)+'</small></a>'}));
 for(const b of blocks)entries.push({start:b.start,html:'<div class="calendar-block"><b>'+hour(b.start)+' – '+hour(b.end)+'</b><p>Bloqueio · '+esc(pro(s,b.staff).name)+'</p>'+esc(b.reason)+'</div>'});
 entries.sort((a,b)=>a.start-b.start);
 const isToday=day===today();
 return '<section class="calendar-day'+(isToday?' is-today':'')+'"><h2>'+weekdays[index]+' <span>'+date(day).slice(0,5)+'</span>'+(isToday?' <small>Hoje</small>':'')+'</h2><div class="cal-items">'+(entries.map(e=>e.html).join('')||'<small>Sem agendamentos</small>')+'</div></section>';
}
function agenda(){
 const monday=offset(agendaDay,-((new Date(agendaDay+'T12:00:00Z').getUTCDay()+6)%7));
 const days=week?Array.from({length:7},(_,i)=>offset(monday,i)):[agendaDay];
 const period=week?date(monday).slice(0,5)+' a '+date(days[6]):date(agendaDay);
 const tomorrow=offset(today(),1);
 return '<div class="row"><strong>'+(week?'Semana':'Dia')+' · '+period+'</strong>'+btn('week',week?'Mostrar dia':'Mostrar semana')+'</div>'+
 '<div class="calendar-nav">'+btn('prevPeriod',week?'← Anterior':'← Dia anterior')+btn('todayCalendar','Hoje')+btn('nextPeriod',week?'Próxima →':'Próximo dia →')+'</div>'+
 '<div class="grid">'+input('agendaDay','Data da agenda',agendaDay,'date')+select('staff','Profissional',[['','Todos'],...choices(s.staff)],staff)+'</div>'+
 '<div class="actions">'+btn('manual','Agendar manualmente')+link('cliente','Agendar como cliente')+'</div>'+
 '<div class="calendar'+(week?' weekly':'')+'">'+days.map(calendarDay).join('')+'</div>'+
 '<div class="hero"><h2>Avisar clientes de amanhã</h2><p>'+date(tomorrow)+' · '+s.appts.filter(a=>active(a)&&a.day===tomorrow).length+' atendimentos</p>'+btn('openTomorrow','Abrir central de avisos')+'</div>';
}
function booking(){
 const services=s.services.filter(v=>v.on&&(!draft.public||v.public)&&s.staff.some(p=>p.on&&v.staff.includes(p.id))),v=services.find(x=>x.id===draft.service);
 const pick=slots(s,draft),people=s.staff.filter(p=>v?.staff.includes(p.id)&&p.on);
 return form('booking',select('service','Serviço ou combo',[['','Escolha um serviço'],...services.map(v=>[v.id,v.name+' · '+v.duration+' min · '+money(v.price)])],draft.service)+(v?'<p>'+esc(v.desc)+'</p>'+select('bookingStaff','Profissional',[['','Sem preferência'],...choices(people)],draft.staff)+input('bookingDay','Dia',draft.day,'date','required min="'+today()+'" max="'+offset(today(),s.horizon)+'"')+'<h2>Horários disponíveis</h2><div class="times">'+(pick.map(z=>'<label><input type="radio" name="slot" required value="'+z.start+'" '+(draft.start===z.start?'checked':'')+'> '+hour(z.start)+'</label>').join('')||none)+'</div>':'')+
 (!draft.public&&!draft.move?select('client','Cliente',[['','Novo cliente'],...choices(s.clients)],draft.client):'')+
 (!draft.move&&!draft.client?input('name','Nome fictício',draft.name)+input('phone','Telefone fictício com DDD',draft.phone,'tel')+check('remind','Autorizo lembretes pelo WhatsApp',draft.remind)+check('promo','Autorizo mensagens promocionais',draft.promo):'')+
 (!draft.public?area('notes','Observações operacionais',draft.notes):'')+'<p>O horário fica reservado após a confirmação.</p>','Revisar horário');
}
function review(){const v=s.services.find(v=>v.id===draft.service),p=pro(s,draft.assigned);if(!v||!p)return booking();return card('<h2>'+esc(v.name)+'</h2><p>'+date(draft.day)+' · '+hour(draft.start)+' · '+v.duration+' min</p><p>Com '+esc(p.name)+' · '+money(v.price)+'</p><p>'+esc(s.address)+'</p>')+'<div class="actions">'+link('marcar','Voltar e editar')+btn('confirm','Confirmar horário')+'</div>'}
function info(a){return card('<span class="badge">'+esc(a.status)+'</span><h2>'+esc(a.title)+'</h2><p>'+date(a.day)+' · '+hour(a.start)+' – '+hour(a.start+a.duration)+'</p><p>'+esc(pro(s,a.staff).name)+' · '+a.duration+' min · '+money(a.price)+'</p>'+esc(s.address)+'<p>Remarcação ou cancelamento pelo cliente até '+s.cutoff+' minutos antes.</p>')}
function appointment(a,pub){
 if(!a)return none;
 const unlocked=pub?canManage(s,a):active(a);
 return info(a)+(pub?btn('manageLink','Copiar link deste agendamento',a.token):'<h2>'+esc(person(s,a.client).name)+'</h2><p>'+esc(a.notes)+'</p>')+
 (unlocked?'<div class="actions">'+btn('move','Remarcar',pub?a.token:a.id)+(pub?btn('presence','Confirmar minha presença',a.token):({'Agendado':btn('arrive','Registrar chegada',a.id)+btn('absent','Não compareceu',a.id),'Chegou':btn('start','Iniciar atendimento',a.id),'Em atendimento':btn('finish','Concluir atendimento',a.id)})[a.status])+'</div><details><summary>Cancelar horário</summary>'+form('cancel',input('reason','Motivo do cancelamento'),'Confirmar cancelamento',pub?a.token:a.id)+'</details>':'')+
 (pub?'<p>'+esc(a.presence)+'</p>':link('mensagem/'+a.id,'Mensagens e presença')+' '+link('pessoa/'+a.client,'Ficha do cliente')+history(a));
}
function history(a){return '<details><summary>Histórico de contato e alterações ('+a.logs.length+')</summary>'+a.logs.map(l=>card(esc(l.date)+' · '+esc(l.action)+' · '+esc(l.by||'Agenda')+'<p>'+esc(l.text||'')+'</p>')).join('')+'</details>'}
function reminders(){
 const rows=s.appts.filter(a=>active(a)&&a.day===remDay&&(!remStaff||a.staff===remStaff)).sort((a,b)=>a.start-b.start);
 const sent=rows.filter(a=>notice(a)==='Envio registrado').length,issues=rows.filter(a=>contactIssue(person(s,a.client))).length;
 const list=rows.filter(a=>!remFilter||(remFilter==='pendente'?notice(a)!=='Envio registrado':remFilter==='contato'?contactIssue(person(s,a.client)):notice(a)===remFilter));
 return '<div class="actions">'+btn('tomorrow','Amanhã')+btn('today','Hoje sem aviso')+'</div><div class="grid">'+input('remDay','Data dos avisos',remDay,'date')+select('remStaff','Profissional',[['','Todos'],...choices(s.staff)],remStaff)+select('remFilter','Situação',[['','Todas'],['pendente','Avisos pendentes'],['Envio registrado','Envios registrados'],['contato','Pendências de contato']],remFilter)+'</div><div class="summary"><b>'+new Set(rows.map(a=>a.client)).size+' clientes · '+rows.length+' atendimentos</b><br>'+ (rows.length-sent)+' avisos pendentes · '+sent+' envios registrados<br>'+rows.filter(a=>a.presence==='Presença confirmada').length+' presenças confirmadas · '+issues+' pendências de contato</div>'+
 (list.map(a=>{const c=person(s,a.client);return card('<div class="row"><b class="time">'+hour(a.start)+'</b><span class="badge">'+notice(a)+'</span></div><h3>'+esc(c.name)+'</h3><p>'+esc(a.title)+' · '+esc(pro(s,a.staff).name)+'</p><p>'+esc(c.phone||'Sem telefone')+' · '+a.presence+'</p><p class="alert">'+contactIssue(c)+'</p>'+link('mensagem/'+a.id,'Revisar mensagem'))}).join('')||none);
}
function message(a){if(!a)return none;
 const c=person(s,a.client),tokens={nome:c.name,empresa:s.name,serviço:a.title,profissional:pro(s,a.staff).name,data:date(a.day),hora:hour(a.start),endereço:s.address,link_agendamento:''};
 const txt=s.templates[kind].replace(/\{([^}]+)\}/g,(_,k)=>tokens[k]||'').replace(/ +([.,!?])/g,'$1').replace(/ {2,}/g,' ');
 const issue=contactIssue(c,['Retorno','Fidelidade'].includes(kind));
 return link('avisos','← Central de avisos')+info(a)+card('<b>'+esc(c.name)+'</b><p>'+esc(c.phone||'Sem telefone')+' · '+a.presence+'</p><p>'+notice(a)+'</p>')+select('kind','Modelo da mensagem',plain(Object.keys(s.templates)),kind)+form('communication',area('text','Revisar mensagem',txt)+input('by','Responsável','Gestão demo')+'<p class="alert">'+issue+'</p><div class="actions">'+btn('copy','Copiar mensagem',a.id)+btn('wa','Simular abertura do WhatsApp',a.id)+'</div>','Registrar envio manual',a.id)+form('attendance',select('presence','Resposta do cliente',plain(['Aguardando resposta','Presença confirmada','Pediu remarcação']),a.presence)+input('by','Registrado por','Gestão demo'),'Registrar resposta',a.id)+btn('next','Próximo aviso pendente',a.id)+history(a);
}
function customers(){return input('search','Buscar cliente',clientQuery,'search','')+'<div id="matches">'+matches()+'</div>'+link('cadastro','Cadastrar cliente')}
function matches(){return s.clients.filter(c=>(c.name+' '+c.phone).toLowerCase().includes(clientQuery.toLowerCase())).map(c=>card(link('pessoa/'+c.id,c.name)+'<p>'+esc(c.phone||'Sem telefone')+'</p>')).join('')||none}
function customer(c){if(!c)return none;const list=s.appts.filter(a=>a.client===c.id).sort((a,b)=>b.day.localeCompare(a.day)||b.start-a.start),last=list.find(a=>a.status==='Concluído'),credits=s.credits.filter(x=>x.client===c.id);
 return card('<h2>'+esc(c.name)+'</h2><p>'+esc(c.phone||'Sem telefone')+' · '+esc(c.notes)+'</p><p>Lembretes '+(c.remind?'autorizados':'desativados')+' · Promoções '+(c.promo?'autorizadas':'desativadas')+'</p>'+link('cadastro/'+c.id,'Editar cadastro'))+'<h2>Fidelidade</h2>'+card('<b>'+credits.filter(x=>!x.reward&&!x.void).length+' de '+s.loyal.goal+' selos</b><p>'+esc(s.loyal.benefit)+'</p>')+s.rewards.filter(r=>r.client===c.id).map(r=>card('<b>'+esc(r.title)+'</b><p>'+esc(r.rules)+' · '+(r.expires?'Até '+date(r.expires):'Sem validade')+'</p>'+(r.review?'Revisão do gestor necessária. ':'')+(r.used?'Utilizado em '+date(appt(s,r.used).day):form('redeem',select('appointment','Vincular ao atendimento',list.filter(a=>active(a)||a.status==='Concluído').map(a=>[a.id,date(a.day)+' · '+a.title])),'Resgatar benefício',r.id)))).join('')+
 '<details><summary>Histórico de créditos</summary>'+credits.map(x=>card(date(appt(s,x.appt).day)+' · '+esc(appt(s,x.appt).title)+(x.void?' · Correção: '+esc(x.void):form('void',input('reason','Motivo da correção'),'Corrigir crédito',x.appt)))).join('')+'</details><h2>Último atendimento</h2>'+(last?agendaCard(last):none)+'<h2>Próximos horários</h2>'+(list.filter(a=>active(a)&&a.day>=today()).reverse().map(agendaCard).join('')||none)+'<details><summary>Histórico completo</summary>'+list.map(a=>'<b>'+date(a.day)+'</b>'+agendaCard(a)).join('')+'</details>';
}
function clientForm(c={}){return form('client',input('name','Nome',c.name)+input('phone','Telefone fictício com DDD',c.phone,'tel','')+area('notes','Observações',c.notes)+check('remind','Autoriza lembretes',c.remind)+check('promo','Autoriza promoções',c.promo)+'<p id="duplicates"></p>','Salvar cliente',c.id)}
function settings(){return '<details><summary>Estabelecimento e prazos</summary>'+form('settings',input('name','Estabelecimento',s.name)+input('address','Endereço',s.address)+num('lead','Antecedência mínima (min)',s.lead)+num('horizon','Limite futuro (dias)',s.horizon,1)+num('cutoff','Prazo para alterar (min)',s.cutoff))+'</details>'+
 '<details><summary>Serviços e combos</summary>'+s.services.map(serviceForm).join('')+serviceForm({})+'</details><details><summary>Profissionais e expediente</summary>'+s.staff.map(staffForm).join('')+staffForm({})+'</details>'+
 '<details><summary>Bloqueios, folgas e férias</summary>'+form('block',select('staff','Profissional',choices(s.staff))+input('day','De',today(),'date')+input('until','Até',today(),'date')+input('start','Início','09:00','time')+input('end','Fim','18:00','time')+input('reason','Motivo'))+s.blocks.map(b=>card(esc(b.reason)+' · '+date(b.day)+' – '+date(b.until)+' '+btn('unblock','Liberar bloqueio',b.id))).join('')+'</details>'+
 '<details><summary>Programa de fidelidade</summary>'+form('loyal','<p>Um selo por atendimento elegível concluído, inclusive combos.</p>'+num('goal','Meta de selos',s.loyal.goal,1)+input('benefit','Benefício',s.loyal.benefit)+num('valid','Validade em dias (0 = sem prazo)',s.loyal.valid)+input('rules','Regras de uso',s.loyal.rules)+s.services.map(v=>check('v_'+v.id,v.name,s.loyal.services.includes(v.id))).join(''))+'</details>'+
 '<details><summary>Modelos de mensagem</summary>'+Object.entries(s.templates).map(([k,t])=>form('template',area('text',esc(k),t),'Salvar modelo',k)).join('')+'</details>'}
function num(k,l,v,min=0){return input(k,l,v,'number','required min="'+min+'"')}
function serviceForm(v){return form('service',input('name','Serviço, combo ou avaliação',v.name)+area('desc','Descrição e condição de avaliação',v.desc)+input('price','Preço (R$)',v.price??0,'number','required min="0" step=".01"')+num('duration','Duração (min)',v.duration||45,1)+num('prep','Preparação (min)',v.prep??15)+s.staff.map(p=>check('p_'+p.id,p.name,v.staff?.includes(p.id))).join('')+check('on','Ativo',v.on??true)+check('public','Disponível ao público',v.public??true),v.id?'Salvar serviço':'Adicionar serviço',v.id)}
function staffForm(p){return form('staff',input('name','Nome do profissional',p.name)+['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((n,i)=>check('d'+i,n,p.days?.includes(i))).join('')+[['open','Início',540],['pause','Início da pausa',720],['resume','Fim da pausa',780],['close','Fim do expediente',1080]].map(([k,l,n])=>input(k,l,hour(p[k]??n),'time')).join('')+check('on','Ativo',p.on??true),p.id?'Salvar expediente':'Adicionar profissional',p.id)}
function draw(){const [r='prof',key]=route(),page=r||'prof',pub=['cliente','meu'].includes(page)||['marcar','revisar'].includes(page)&&draft.public;
 const pages={prof:['Agenda profissional',agenda],avisos:['Central de avisos',reminders],clientes:['Clientes',customers],config:['Configurações',settings],pessoa:['Ficha do cliente',()=>customer(person(s,key))],cadastro:['Cadastro',()=>clientForm(person(s,key))],atendimento:['Atendimento',()=>appointment(appt(s,key),false)],mensagem:['Mensagem e presença',()=>message(appt(s,key))],cliente:['Seu próximo horário',()=>'<div class="hero"><h2>'+esc(s.name)+'</h2><p>'+esc(s.address)+'</p>'+btn('public','Agendar horário')+'</div><h2>Serviços disponíveis</h2>'+s.services.filter(v=>v.on&&v.public&&s.staff.some(p=>p.on&&v.staff.includes(p.id))).map(v=>card('<h3>'+esc(v.name)+'</h3><p>'+esc(v.desc)+'</p>'+v.duration+' min · '+money(v.price))).join('')],meu:['Meu agendamento',()=>appointment(s.appts.find(a=>a.token===key),true)],marcar:['Escolher horário',booking],revisar:['Revisar agendamento',review]};
 const [title,render]=pages[page]||pages.prof;$('identity').textContent=s.name+' · São Paulo';$('title').textContent=title;$('screen').innerHTML=render();$('nav').innerHTML=pub?'':[['prof','Agenda'],['avisos','Avisos'],['clientes','Clientes'],['config','Ajustes']].map(([k,n])=>'<a class="'+(k===page?'current':'')+'" href="#'+k+'">'+n+'</a>').join('');
}
async function mutate(fn,msg){s=await transact(fn);channel.postMessage('refresh');draw();note(msg)}
function authorized(a,pub){if(!a||!active(a)||pub&&!canManage(s,a))throw Error('Alteração indisponível para este horário.')}
function contact(s,a,action,data){if(!a)throw Error('Atendimento indisponível.');const c=person(s,a.client),issue=contactIssue(c,['Fidelidade','Retorno'].includes(kind));if(issue)throw Error(issue);
 if(kind==='Lembrete'&&(!active(a)||a.day+' '+hour(a.start)<=clock()))throw Error('Este atendimento não aceita mais lembretes.');
 if(kind==='Cancelamento'&&a.status!=='Cancelado')throw Error('O horário ainda está ativo.');
 if(kind==='Fidelidade'&&!s.rewards.some(r=>r.client===c.id&&!r.used&&!r.review&&(!r.expires||r.expires>=today())))throw Error('Nenhum benefício disponível.');
 if(!data.text.trim()||!data.by.trim())throw Error('Informe a mensagem e o responsável.');
 if(a.logs.some(l=>l.kind===kind&&l.rev===a.rev&&l.action===action&&action==='Envio manual'))throw Error('Envio já registrado para esta versão.');
 a.logs.push({action,kind,rev:a.rev,text:data.text,by:data.by,date:clock()});
}
function draftFields(f){const data=Object.fromEntries(new FormData(f));Object.assign(draft,{name:data.name??draft.name,phone:data.phone??draft.phone,notes:data.notes??draft.notes,remind:!!data.remind,promo:!!data.promo});saveDraft()}
document.addEventListener('input',e=>{const el=e.target,f=el.closest('form');if(f?.dataset.form==='booking')draftFields(f);
 if(el.name==='search'){clientQuery=el.value;$('matches').innerHTML=matches()}
 if(f?.dataset.form==='client'&&['phone','name'].includes(el.name)){const data=Object.fromEntries(new FormData(f));$('duplicates').textContent=s.clients.some(c=>c.id!==f.dataset.key&&(c.name.toLowerCase()===data.name.trim().toLowerCase()||data.phone&&c.phone===data.phone))?'Possível duplicidade. Confira a ficha antes de cadastrar outra pessoa.':''}
});
document.addEventListener('change',e=>{const {name,value}=e.target;
 if(name==='agendaDay')agendaDay=value||today();else if(name==='staff'&&!e.target.closest('form'))staff=value;else if(name==='remDay')remDay=value;else if(name==='remStaff')remStaff=value;else if(name==='remFilter')remFilter=value;else if(name==='kind')kind=value;
 else if(['service','bookingStaff','bookingDay','client','slot'].includes(name)&&e.target.closest('[data-form=booking]')){const prop={service:'service',bookingStaff:'staff',bookingDay:'day',client:'client',slot:'start'}[name];draft[prop]=name==='slot'?Number(value):value;if(name==='service')draft.staff='';if(['service','bookingStaff','bookingDay'].includes(name))draft.start=null;saveDraft();if(name==='slot')return}else return;draw()});
async function action(b){const k=b.dataset.key,act=b.dataset.act,[r]=route(),pub=r==='meu';
 if(act==='public'||act==='manual'){if(draft.request&&!draft.saved&&!draft.move&&draft.public===(act==='public'))return go('marcar');return begin(act==='public')}
 if(act==='openTomorrow'){remDay=offset(today(),1);remStaff='';remFilter='';return go('avisos')}
 if(act==='manageLink'){const url=location.href.split('#')[0]+'#meu/'+k;try{await navigator.clipboard.writeText(url);note('Link individual copiado. Use neste navegador de demonstração.')}catch{note(url)}return}
 if(act==='todayCalendar'){agendaDay=today();return draw()}
 if(act==='prevPeriod'||act==='nextPeriod'){agendaDay=offset(agendaDay,(week?7:1)*(act==='prevPeriod'?-1:1));return draw()}
 if(act==='week'){week=!week;return draw()}
 if(act==='today'||act==='tomorrow'){remDay=offset(today(),act==='today'?0:1);remFilter=act==='today'?'pendente':'';return draw()}
 if(act==='share'){const url=location.href.split('#')[0]+'#cliente';try{await navigator.clipboard.writeText(url);note('Link de agendamento copiado.')}catch{note(url)}return}
 if(act==='reset'&&confirm('Reiniciar apenas SKYE Agenda neste navegador?')){await mutate(db=>Object.assign(db,seed()),'Demonstração reiniciada.');draft={};saveDraft();return go('prof')}
 if(act==='move'){const a=pub?s.appts.find(a=>a.token===k):appt(s,k);authorized(a,pub);return begin(pub,a)}
 if(act==='confirm'){let out;await mutate(db=>{out=record(db,draft)},'Horário confirmado.');agendaDay=out.day;draft.saved=true;saveDraft();return go(draft.public?'meu/'+out.token:'atendimento/'+out.id)}
 if(act==='next'){const rows=s.appts.filter(a=>a.id!==k&&active(a)&&a.day===remDay&&(!remStaff||a.staff===remStaff)&&notice(a)!=='Envio registrado'&&!contactIssue(person(s,a.client))).sort((a,b)=>a.start-b.start);return rows.length?go('mensagem/'+rows[0].id):note('Nenhum outro aviso pendente com contato habilitado.')}
 if(act==='copy'||act==='wa'){const d=Object.fromEntries(new FormData(b.closest('form')));const snapshot=appt(s,k).rev;if(act==='copy')contact(structuredClone(s),structuredClone(appt(s,k)),'Mensagem preparada',d);
 if(act==='copy')await navigator.clipboard.writeText(d.text);await mutate(db=>{const a=appt(db,k);if(a.rev!==snapshot)throw Error('Os dados mudaram. Revise a mensagem.');contact(db,a,act==='copy'?'Mensagem preparada':'WhatsApp aberto (simulado)',d)},act==='copy'?'Mensagem copiada.':'WhatsApp aberto em simulação. Revise o texto antes de registrar o envio manual.');return}
 if(act==='unblock')return mutate(db=>{db.blocks=db.blocks.filter(a=>a.id!==k)},'Bloqueio liberado.');
 if(['presence','arrive','start','absent','finish'].includes(act))await mutate(db=>{const a=pub?db.appts.find(x=>x.token===k):appt(db,k);if(act==='finish')return finish(db,a);authorized(a,pub);if(act==='presence'){a.presence='Presença confirmada';a.logs.push({action:a.presence,date:clock(),by:'Cliente'});return}const next={arrive:['Agendado','Chegou'],start:['Chegou','Em atendimento'],absent:['Agendado','Não compareceu']}[act];if(a.status!==next[0])throw Error('Confira a situação atual.');a.status=next[1]},'Atendimento atualizado.');
}
async function submit(f){const data=Object.fromEntries(new FormData(f)),type=f.dataset.form,key=f.dataset.key;
 if(type==='booking'){draftFields(f);const chosen=slots(s,draft).find(z=>z.start===draft.start);if(!chosen)throw Error('Escolha um horário disponível.');draft.assigned=chosen.staff;saveDraft();return go('revisar')}
 const oldRev=appt(s,key)?.rev;
 await mutate(db=>{const a=appt(db,key);
 if(type==='cancel'){const pub=route()[0]==='meu',item=pub?db.appts.find(a=>a.token===key):a;authorized(item,pub);if(!data.reason.trim())throw Error('Informe o motivo.');item.status='Cancelado';item.presence='Cancelou';item.rev++;item.logs.push({action:'Cancelamento',text:data.reason,date:clock(),by:pub?'Cliente':'Profissional'});}
 if(type==='communication'){if(a.rev!==oldRev)throw Error('O horário mudou. Revise o texto.');contact(db,a,'Envio manual',data)}
 if(type==='attendance'){authorized(a,false);a.presence=data.presence;a.logs.push({action:a.presence,by:data.by,date:clock()})}
 if(type==='client'){const c=person(db,key)||{id:id()};Object.assign(c,{name:data.name,phone:data.phone,notes:data.notes,remind:!!data.remind,promo:!!data.promo});if(!key)db.clients.push(c)}
 if(type==='settings')Object.assign(db,{name:data.name,address:data.address,lead:+data.lead,horizon:+data.horizon,cutoff:+data.cutoff});
 if(type==='service'){const v=db.services.find(v=>v.id===key)||{id:id()};Object.assign(v,{name:data.name,desc:data.desc,price:+data.price,duration:+data.duration,prep:+data.prep,staff:db.staff.filter(p=>data['p_'+p.id]).map(p=>p.id),on:!!data.on,public:!!data.public});if(!key)db.services.push(v)}
 if(type==='staff'){const p=pro(db,key)||{id:id()};const [open,pause,resume,close]=['open','pause','resume','close'].map(k=>mins(data[k]));if(!(open<close&&open<=pause&&pause<=resume&&resume<=close))throw Error('Confira a ordem dos horários de expediente e pausa.');Object.assign(p,{name:data.name,days:[0,1,2,3,4,5,6].filter(i=>data['d'+i]),open,pause,resume,close,on:!!data.on});if(!key)db.staff.push(p)}
 if(type==='block'){const start=mins(data.start),end=mins(data.end);if(data.until<data.day||end<=start)throw Error('Confira o período.');if(db.appts.some(a=>active(a)&&a.staff===data.staff&&a.day>=data.day&&a.day<=data.until&&start<a.start+a.duration+a.prep&&end>a.start))throw Error('Remarque primeiro os atendimentos que ocupam esse período.');db.blocks.push({...data,id:id(),start,end})}
 if(type==='template'){if(!data.text.trim())throw Error('Preencha o modelo.');db.templates[key]=data.text}
 if(type==='loyal'){db.ruleHistory.push({date:clock(),rules:db.loyal});db.loyal={goal:+data.goal,benefit:data.benefit,rules:data.rules,valid:+data.valid,services:db.services.filter(v=>data['v_'+v.id]).map(v=>v.id)}}
 if(type==='redeem'){const reward=db.rewards.find(r=>r.id===key),item=appt(db,data.appointment);if(!item||item.client!==reward.client||reward.used||reward.review||reward.expires&&reward.expires<today()||!active(item)&&item.status!=='Concluído')throw Error('Benefício ou atendimento indisponível.');reward.used=item.id}
 if(type==='void'){const credit=db.credits.find(c=>c.appt===key);if(credit.void||!data.reason.trim())throw Error('Confira o motivo da correção.');credit.void=data.reason;credit.corrected=clock();if(credit.reward)db.rewards.find(r=>r.id===credit.reward).review=true}
 },'Registro atualizado.');if(type==='client')go('clientes');
}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){if(route()[0]==='revisar'){s=await transact();draft.start=null;saveDraft();go('marcar')}note(e.message)}finally{busy=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)run(()=>action(b))});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target))});
window.addEventListener('hashchange',()=>{if(route()[0]==='mensagem')kind='Lembrete';draw();window.scrollTo(0,0)});
channel.onmessage=async()=>{if(document.querySelector('form:focus-within')||['marcar','mensagem','revisar'].includes(route()[0]))return;s=await transact();draw()};
try{s=await transact();draw()}catch(e){note('Não foi possível abrir o armazenamento da demonstração. '+e.message)}
