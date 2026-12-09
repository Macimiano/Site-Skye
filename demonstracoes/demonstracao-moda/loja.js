const $ = id => document.getElementById(id);
const money = n => (n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const now = () => new Date().toISOString();
const day = t => new Date(t).toLocaleDateString('pt-BR');
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const methods = ['PIX','Dinheiro','Débito','Crédito'];
const emptyDraft = () => ({items:[],client:'',mode:'',method:'',amount:''});
function seed(){
  const variants=config.products.flatMap((p,i)=>p.options.map(([size,color,stock],j)=>({id:i+'-'+j,name:p.name,price:p.price,size,color,stock,product:i})));
  const stamp=now();
  const sales=[['1-0',0,5000],['2-0',1,18000]].map(([id,client,amount],i)=>{
    const item={...variants.find(v=>v.id===id),qty:1};
    return {id:i+1,client:String(client),date:stamp,items:[item],payments:[{amount,method:'PIX',date:stamp}],history:[]};
  });
  return {variants,sales,moves:[],draft:emptyDraft()};
}
let state;
try{state=JSON.parse(localStorage.getItem(config.store))||seed()}catch{state=seed()}
function persist(){localStorage.setItem(config.store,JSON.stringify(state))}
function change(fn){const prior=structuredClone(state);try{fn();persist()}catch(error){state=prior;throw error}}
const total = items => items.reduce((a,i)=>a+i.price*i.qty,0);
const paid = sale => sale.payments.reduce((a,p)=>a+(p.reversed?0:p.amount),0);
const balance = sale => total(sale.items)-paid(sale);
const status = s => !balance(s)?'Paga':paid(s)?'Parcialmente paga':'A receber';
const clientName = s => config.clients[s.client]||'Sem identificação';
const note = msg => {$('notice').textContent=msg};
const link = (url,label) => '<a href="#'+url+'">'+label+'</a>';
const button = (label,action,id='') => '<button type="button" data-action="'+action+'" data-id="'+id+'">'+label+'</button>';
const opts = (arr,selected='') => '<option value="">Selecione</option>'+arr.map(x=>'<option '+(x===selected?'selected':'')+'>'+x+'</option>').join('');
const select = (name,label,html) => '<label>'+label+'<select name="'+name+'">'+html+'</select></label>';
const amountField = (name,label,value='') => '<label>'+label+'<input name="'+name+'" inputmode="decimal" value="'+esc(value)+'" placeholder="0,00"></label>';
function cents(v){if(!/^\d+(?:[.,]\d{1,2})?$/.test(v))throw Error('Informe um valor com até duas casas decimais.');return Math.round(Number(v.replace(',','.'))*100)}
const card = body => '<article class="card">'+body+'</article>';
const form = (kind,body,label) => '<form data-kind="'+kind+'">'+body+'<button class="primary">'+label+'</button></form>';
const search = label => '<label>'+label+'<input id="query" type="search"></label>';
const none = '<p>Nenhum resultado encontrado.</p>';
const paymentMode=['Integral','Parcial','A receber'];
const pageNames={'inicio':'Início','vendas':'Vendas','produtos':'Produtos','clientes':'Clientes','financeiro':'Financeiro'};
const icons=['⌂','▤','◇','◎','$'];
const route=()=>decodeURI(location.hash.slice(1)||'inicio').split('/');
function saleCard(s){return card('<div class="row"><strong>'+link('venda/'+s.id,'Venda #'+s.id)+'</strong><b>'+money(total(s.items))+'</b></div><p>'+clientName(s)+' · '+day(s.date)+'</p><small>'+status(s)+' · Saldo '+money(balance(s))+'</small>')}
function home(){
 const today=state.sales.filter(s=>day(s.date)===day(now()));
 const received=state.sales.flatMap(s=>s.payments).filter(p=>!p.reversed&&day(p.date)===day(now()));
 const tiles=[['Vendas de hoje',money(today.reduce((a,s)=>a+total(s.items),0)),'vendas/hoje'],['Recebido hoje',money(received.reduce((a,p)=>a+p.amount,0)),'financeiro/hoje'],['A receber',money(state.sales.reduce((a,s)=>a+balance(s),0)),'financeiro'],['Estoque baixo',state.variants.filter(v=>v.stock<=2).length+' variações','produtos/baixo']];
 return '<div class="hero"><h3>Balcão de vendas</h3><p>Atendimento da loja</p>'+button(state.draft.items.length?'Continuar venda':'Nova venda','new')+'</div><div class="grid">'+tiles.map(([l,n,url])=>'<a class="tile" href="#'+url+'">'+l+'<strong>'+n+'</strong></a>').join('')+'</div><div class="card row">'+link('financeiro','Receber pagamento')+link('clientes','Buscar cliente')+'</div><h2>Últimas vendas</h2>'+state.sales.slice(-2).reverse().map(saleCard).join('');
}
function productList(q='',filter='',selling=false){
 return config.products.map((p,i)=>{
 const variants=state.variants.filter(v=>v.product===i&&(filter!=='baixo'||v.stock<=2)&&(filter==='baixo'||!filter||filter===p.category)&&(p.name+' '+p.category+' '+v.color+' '+v.size).toLocaleLowerCase().includes(q.toLocaleLowerCase()));
 if(!variants.length)return '';
 const choices=variants.map(v=>'<option value="'+v.id+'" '+(selling&&!v.stock?'disabled':'')+'>'+v.size+' · '+v.color+' — '+(v.stock?v.stock+' disponíveis':'Esgotada')+'</option>').join('');
 return card('<div class="row"><div><small>'+p.category+'</small><h3>'+p.name+'</h3></div><span class="icon" aria-hidden="true">'+p.icon+'</span></div><p>'+p.description+'</p><b>'+money(p.price)+'</b>'+form(selling?'add':'stock',select('variant','Tamanho e cor',choices)+'<label>'+(selling?'Quantidade':'Ajuste de unidades (+ ou −)')+'<input name="qty" required type="number" step="1" '+(selling?'min="1" value="1"':'')+'></label>'+(selling?'':'<label>Motivo<input required name="reason" maxlength="120"></label>'),selling?'Adicionar peça':'Ajustar estoque'));
 }).join('')||none;
}
function details(s){
 const pending=balance(s);
 return '<p>'+link('vendas','← Vendas')+'</p>'+card('<h2>'+clientName(s)+'</h2>'+day(s.date)+' · '+status(s)+s.items.map(i=>'<p>'+i.name+' · '+i.size+' · '+i.color+'<br>'+i.qty+' × '+money(i.price)+' = '+money(i.qty*i.price)+'</p>').join('')+'<div class="summary">Total '+money(total(s.items))+'<br>Recebido '+money(paid(s))+'<br><b>Saldo '+money(pending)+'</b></div>')+
 (pending?form('receive',amountField('amount','Valor a receber',(pending/100).toFixed(2))+select('method','Forma de pagamento',opts(methods)),'Registrar recebimento'):'')+
 '<h2>Pagamentos</h2>'+ (s.payments.map((p,i)=>card('<b>'+money(p.amount)+' · '+p.method+'</b><p>'+day(p.date)+(p.reversed?' · Revertido':'')+'</p>'+(p.reversed?'':'<details><summary>Corrigir pagamento</summary>'+form('correct','<input type="hidden" name="index" value="'+i+'">'+select('operation','Tipo de correção',opts(['Trocar forma','Reverter recebimento']))+select('method','Nova forma (para troca)',opts(methods))+(s.client===''?select('owner','Cliente para saldo após reversão','<option value="">Selecione</option>'+config.clients.map((n,j)=>'<option value="'+j+'">'+n+'</option>').join('')):'')+'<label>Motivo<input required name="reason" maxlength="120"></label>','Aplicar correção')+'</details>'))).join('')||'<p>Nenhum pagamento registrado.</p>')+'<h2>Histórico de correções</h2>'+ (s.history.map(h=>card(day(h.date)+' · '+esc(h.text))).join('')||'<p>Nenhuma correção registrada.</p>');
}
function checkout(){
 const d=state.draft;
 return '<h2>Peças na venda</h2>'+ (d.items.map(i=>card('<strong>'+i.name+'</strong><p>'+i.size+' · '+i.color+' · '+i.qty+' × '+money(i.price)+'</p>'+button('Remover','remove',i.id))).join('')||'<p>Escolha a primeira peça abaixo.</p>')+
 form('checkout',select('client','Cliente','<option value="">Sem identificação</option>'+config.clients.map((n,i)=>'<option value="'+i+'" '+(String(i)===d.client?'selected':'')+'>'+n+'</option>').join(''))+select('mode','Situação do pagamento',opts(paymentMode,d.mode))+'<div id="methodBox">'+select('method','Forma de pagamento',opts(methods,d.method))+'</div><div id="amountBox">'+amountField('amount','Entrada recebida',d.amount)+'</div><div id="summary" class="summary"></div>','Concluir venda')+
 '<h2>Adicionar peças</h2>'+search('Pesquisar produto')+'<div id="list">'+productList('','',true)+'</div>';
}
function draftSummary(){const d=state.draft,t=total(d.items);let received=0;try{received=d.mode==='Integral'?t:d.mode==='Parcial'?cents(d.amount):0}catch{}$('methodBox').hidden=d.mode==='A receber';$('amountBox').hidden=d.mode!=='Parcial';$('summary').textContent='Total '+money(t)+' · Saldo '+money(t-received)}
function draw(){
 const [view,key]=route(); const screen=$('screen');
 const tab=({nova:'vendas',venda:'vendas',cliente:'clientes'})[view]||view;
 $('title').textContent=pageNames[view]||({nova:'Nova venda',venda:'Venda #'+key,cliente:config.clients[key]})[view]||'Início';
 document.querySelector('nav').innerHTML=Object.entries(pageNames).map(([k,n],i)=>'<a href="#'+k+'" '+(k===tab?'aria-current="page"':'')+'><i aria-hidden="true">'+icons[i]+'</i>'+n+'</a>').join('');
 const sale=state.sales.find(s=>String(s.id)===key);
 if(view==='nova'){screen.innerHTML=checkout();draftSummary()}
 else if(view==='venda'&&sale)screen.innerHTML=details(sale);
 else if(view==='produtos')screen.innerHTML=search('Pesquisar produto ou variação')+select('filter','Filtrar','<option value="">Todas as categorias</option><option>Roupas</option><option>Acessórios</option><option value="baixo" '+(key==='baixo'?'selected':'')+'>Estoque baixo</option>')+'<div id="list">'+productList('',key)+'</div><h2>Movimentações</h2>'+ (state.moves.slice().reverse().map(m=>card(day(m.date)+' · '+esc(m.text))).join('')||'<p>Nenhuma movimentação nesta sessão de demonstração.</p>');
 else if(view==='clientes')screen.innerHTML=search('Pesquisar cliente')+'<div id="list">'+clients('')+'</div>';
 else if(view==='cliente'&&config.clients[key]){const sales=state.sales.filter(s=>s.client===key);screen.innerHTML=card('Contato fictício · cliente'+(Number(key)+1)+'@example.invalid')+card('Recebido '+money(sales.reduce((a,s)=>a+paid(s),0))+' · Pendente '+money(sales.reduce((a,s)=>a+balance(s),0)))+'<h2>Compras e peças</h2>'+(sales.slice().reverse().map(s=>saleCard(s)+s.items.map(i=>'<p>'+i.qty+' × '+i.name+' · '+i.size+' · '+i.color+' · '+day(s.date)+'</p>').join('')).join('')||none)}
 else if(view==='vendas')screen.innerHTML=button('Nova venda','new')+'<h2>'+(key==='hoje'?'Vendas de hoje':'Todas as vendas')+'</h2>'+state.sales.filter(s=>key!=='hoje'||day(s.date)===day(now())).slice().reverse().map(saleCard).join('');
 else if(view==='financeiro'){screen.innerHTML='<div class="row">'+link('financeiro','Saldos pendentes')+link('financeiro/hoje','Recebido hoje')+'</div><h2>'+(key==='hoje'?'Recebimentos de hoje':'Vendas com saldo')+'</h2>'+(state.sales.map(s=>key==='hoje'?s.payments.filter(p=>!p.reversed&&day(p.date)===day(now())).map(p=>card(link('venda/'+s.id,'Venda #'+s.id)+' · '+p.method+' · '+money(p.amount))).join(''):balance(s)?saleCard(s):'').join('')||none)}
 else screen.innerHTML=home();
}
function clients(q){return config.clients.map((n,i)=>n.toLowerCase().includes(q.toLowerCase())?card(link('cliente/'+i,n)):'').join('')||none}
document.addEventListener('input',e=>{
 const f=e.target.closest('form');if(f?.dataset.kind==='checkout'){change(()=>{state.draft[e.target.name]=e.target.value});draftSummary();return}
 if(e.target.id==='query'||e.target.name==='filter'){const q=$('query').value;const [view]=route();$('list').innerHTML=view==='clientes'?clients(q):productList(q,document.querySelector('[name=filter]')?.value||'',view==='nova')}
});
function submit(kind,f){
 const v=state.variants.find(v=>v.id===f.variant),qty=Number(f.qty),d=state.draft;
 const s=state.sales.find(s=>String(s.id)===route()[1]);
 if(kind==='stock'||kind==='add'){
 if(!v||!Number.isSafeInteger(qty)||!qty)throw Error('Informe uma quantidade válida.');
 const item=d.items.find(i=>i.id===v.id);
 if(kind==='add'){if(qty<1||qty+(item?.qty||0)>v.stock)throw Error('Estoque insuficiente para essa variação.');if(item)item.qty+=qty;else d.items.push({...v,qty});return 'Peça adicionada à venda.'}
 if(v.stock+qty<0||!f.reason.trim())throw Error('Confira o estoque e informe o motivo.');
 v.stock+=qty;state.moves.push({date:now(),text:v.name+' · '+v.size+' · '+v.color+' · '+qty+' un. · '+f.reason.trim()});return 'Estoque atualizado.';
 }
 if(kind==='checkout'){
 const t=total(d.items);if(!t||!paymentMode.includes(f.mode))throw Error('Adicione uma peça e escolha a situação do pagamento.');
 const amount=f.mode==='Integral'?t:f.mode==='Parcial'?cents(f.amount):0;
 if(f.mode==='Parcial'&&(amount<=0||amount>=t))throw Error('A entrada precisa ser maior que zero e menor que o total.');
 if(amount<t&&!config.clients[f.client])throw Error('Escolha o cliente responsável pelo saldo.');
 if(amount&&!methods.includes(f.method))throw Error('Escolha a forma do pagamento.');
 const id=state.sales.length+1,date=now();
 for(const i of d.items){const variant=state.variants.find(v=>v.id===i.id);if(i.qty>variant.stock)throw Error('Estoque insuficiente para '+i.name);variant.stock-=i.qty;state.moves.push({date,text:'Venda #'+id+' · '+i.name+' · '+i.size+' · '+i.color+' · −'+i.qty+' un.'})}
 state.sales.push({id,date,client:f.client,items:d.items,payments:amount?[{date,amount,method:f.method}]:[],history:[]});state.draft=emptyDraft();return 'Venda registrada.';
 }
 if(kind==='receive'){const amount=cents(f.amount);if(!methods.includes(f.method)||amount<=0||amount>balance(s))throw Error('Confira a forma e o valor do recebimento.');s.payments.push({date:now(),amount,method:f.method});return 'Recebimento registrado.'}
 if(kind==='correct'){
 const p=s.payments[Number(f.index)],reason=f.reason.trim();if(!reason||p.reversed)throw Error('Confira o pagamento e o motivo.');
 let action;if(f.operation==='Trocar forma'&&methods.includes(f.method)&&f.method!==p.method){action=p.method+' → '+f.method;p.method=f.method}
 else if(f.operation==='Reverter recebimento'){if(!config.clients[s.client]){if(!config.clients[f.owner])throw Error('Escolha o cliente responsável pelo saldo.');s.client=f.owner}action='Reversão de '+p.method;p.reversed=true}
 else throw Error('Escolha a correção e, para troca, uma forma diferente.');
 s.history.push({date:now(),text:action+' · '+money(p.amount)+' · '+reason});return 'Correção registrada.';
 }
}
document.addEventListener('submit',e=>{e.preventDefault();const kind=e.target.dataset.kind;try{let msg;change(()=>{msg=submit(kind,Object.fromEntries(new FormData(e.target)))});if(kind==='checkout')location.hash='venda/'+state.sales.at(-1).id;draw();note(msg)}catch(err){note(err.message);$('notice').scrollIntoView({block:'center'})}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='new')location.hash='nova';if(b.dataset.action==='remove'){change(()=>{state.draft.items=state.draft.items.filter(i=>i.id!==b.dataset.id)});draw();note('Peça removida.')}});
$('reset').onclick=()=>{if(confirm('Reiniciar apenas a demonstração de Moda e Acessórios?')){change(()=>{state=seed()});location.hash='inicio';draw();note('Demonstração reiniciada.')}};
$('share').onclick=async()=>{const url=location.origin+location.pathname;try{if(navigator.share)await navigator.share({title:'SKYE Lojas — Moda e Acessórios',url});else{await navigator.clipboard.writeText(url);note('Link copiado.')}}catch(err){if(err.name!=='AbortError')note(url)}};
window.addEventListener('hashchange',()=>{draw();window.scrollTo(0,0)});
$('brand').textContent='SKYE Lojas / '+config.brand;document.documentElement.style.setProperty('--accent',config.accent);draw();
