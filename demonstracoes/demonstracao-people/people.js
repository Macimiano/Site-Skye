const $=s=>document.querySelector(s)
const people=[
 ['Ana Lima','Vendedora','AL',20,'05 a 14 de janeiro',45,45,'08:00','12:00','13:00','17:45'],
 ['Bruno Reis','Estoquista','BR',15,'08 a 17 de fevereiro',-75,30,'10:00','13:00','14:00','18:30'],
 ['Clara Dias','Assistente','CD',25,'01 a 10 de março',0,60,'13:00','16:00','16:15','20:15']
]
const candidates=[
 ['Luísa Alves','2 anos em vendas','LA','Atendi clientes no caixa e ajudei na organização das prateleiras.','Eu conferiria a etiqueta com o cliente e chamaria o responsável para verificar a divergência.'],
 ['Rafael Costa','1 ano em atendimento','RC','Trabalhei no balcão de uma padaria e na reposição.','Eu ouviria o cliente e consultaria o preço cadastrado antes de concluir a venda.'],
 ['Bia Rocha','Primeiro emprego','BR','Participei da feira de negócios da escola, com atendimento ao público.','Eu pediria ajuda à supervisão e explicaria ao cliente o que está sendo verificado.']
]
const labels={
 jobs:['Vendedor de loja','3 candidaturas · Selecione uma pessoa para analisar.'],
 leave:['Equipe da loja','Escolha uma pessoa para programar 10 dias de férias.'],
 clock:['Ponto de novembro','Escolha uma jornada de 25/11 para conferir o saldo.']
}
let mode='jobs',selected=0
const applied=new Set()
const hh=n=>(n<0?'−':'')+String(Math.floor(Math.abs(n)/60)).padStart(2,'0')+':'+String(Math.abs(n)%60).padStart(2,'0')
const line=(label,v)=>`<div class="amount"><span>${label}</span><b>${v}</b></div>`
function draw(){
 const rows=mode==='jobs'?candidates:people
 const key=mode+selected,done=applied.has(key)
 $('#title').textContent=labels[mode][0]
 $('#hint').textContent=labels[mode][1]
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.id===mode))
 $('#list').innerHTML=rows.map(([name,role,initial,days,,,extra],i)=>{
 const ok=applied.has(mode+i)
 const status=mode==='jobs'?(ok?'Entrevista':'Recebida'):mode==='leave'?(ok?'Programadas':days+' dias'):(ok?'Aprovado':'+'+hh(extra))
 return `<button class="row" data-person="${i}" aria-pressed="${i===selected}"><span class="person"><span class="initial" aria-hidden="true">${initial}</span><span>${name}<small>${role}</small></span></span><span class="pill">${status}</span></button>`
 }).join('')
 const [name,,,a,b,opening,extra,...times]=rows[selected]
 let body,action,message
 if(mode==='jobs'){
 body=`<h3>Experiência informada</h3><p>${a}</p><h3>O preço na prateleira difere do caixa. Como você agiria?</h3><p class="box">“${b}”</p><small>A decisão é sua. A entrevista permite esclarecer os pontos que faltam.</small>`
 action=done?'Voltar para análise':'Encaminhar para entrevista'
 message='Etapa atualizada para entrevista.'
 }else if(mode==='leave'){
 body=`<p class="box">${b} de 2027 · 10 dias corridos</p>`+line('Dias de direito',a)+line('Dias programados',done?10:0)+line('Dias disponíveis',a-(done?10:0))
 action=done?'Cancelar programação':'Programar férias'
 message='10 dias reservados no período escolhido.'
 }else{
 const worked=[525,450,435][selected]
 body=`<div class="box">Entrada e saída · ${times[0]} – ${times[3]}<br>Intervalo · ${times[1]} – ${times[2]}</div>`+line('Jornada prevista',hh(worked-extra))+line('Horas trabalhadas',hh(worked))+line('Horas extras',hh(extra))+line('Saldo anterior',hh(opening))+line('Banco de horas',hh(opening+(done?extra:0)))
 action=done?'Estornar crédito':'Aprovar horas extras'
 message='Crédito lançado. As marcações originais foram preservadas.'
 }
 $('#detail').innerHTML=`<small>${({jobs:'CANDIDATURA',leave:'FÉRIAS',clock:'ESPELHO DO DIA'})[mode]}</small><h2>${name}</h2>${body}${done?'<p class="success">✓ '+message+'</p>':''}<button id="action" data-mode="${mode}" class="${done?'':'primary'}">${action}</button>`
 $('#action').onclick=()=>{if(done)applied.delete(key);else applied.add(key);draw();$('#action').focus({preventScroll:true})}
}
$('#list').onclick=e=>{const btn=e.target.closest('button');if(!btn)return;selected=Number(btn.dataset.person);draw();$('#list [aria-pressed=true]').focus({preventScroll:true});if(matchMedia('(max-width:760px)').matches)reveal($('#detail'))}
for(const btn of document.querySelectorAll('nav button'))btn.onclick=()=>{mode=btn.id;selected=0;draw()}
function reveal(el){
 const top=el.getBoundingClientRect().top-$('.skye-tour-strip').offsetHeight-10
 window.scrollBy(0,top)
}
$('#back').onclick=()=>{reveal($('nav'));$('#list [aria-pressed=true]').focus({preventScroll:true})}
function reset(){applied.clear();mode='jobs';selected=0;draw()}
$('#reset').onclick=()=>{document.querySelector('[data-skye-end]')?.click();reset();window.scrollTo(0,0)}
document.addEventListener('click',e=>{if(e.target.closest('[data-skye-start]'))reset()},true)
draw()
