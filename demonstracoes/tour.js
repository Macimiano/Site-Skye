(() => {
  'use strict';

  const click = (selector, instruction) => ({selector, instruction, event: 'click'});
  const input = (selector, instruction, matches = value => value.trim().length >= 3) =>
    ({selector, instruction, event: 'input', matches});
  const change = (selector, instruction) => ({selector, instruction, event: 'change', matches: Boolean});
  const nav = view => '[data-action="navigate"][data-view="' + view + '"]';

  const tours = {
    people: {
      title: 'Skye People',
      steps: [
        click('#action','Confira a resposta e encaminhe a candidatura para entrevista.'),
        click('#clock','Abra Ponto e horas para conferir a jornada da equipe.'),
        click('#action','Aprove as horas extras e confira o novo saldo no banco de horas.')
      ]
    },
    limpeza: {
      title: 'Loja de produtos de limpeza',
      steps: [
        input('#search', 'Busque por detergente ou pelo código LIM-001.', value => /^(detergente|lim-001)$/i.test(value.trim())),
        click('#catalog [data-product="1"]', 'Adicione o detergente à venda.'),
        {...change('#payment', 'Troque o pagamento para Lançar na conta para testar o saldo a receber.'), matches: value => value === 'tab'},
        click('#checkout button[type="submit"]', 'Clique em Simular venda e confira a baixa e o saldo da conta.')
      ]
    },
    agenda: {
      title: 'Barbearias e salões',
      steps: [
        click('[data-act="manual"]', 'Na agenda, clique em Agendar manualmente.'),
        change('[name="service"]', 'Selecione um serviço para consultar os horários disponíveis.'),
        change('[name="slot"]', 'Escolha um dos horários abertos para o serviço.')
      ]
    },
    moda: {
      title: 'Moda e acessórios',
      steps: [
        click('[data-action="new"], a[href="#nova"]', 'Abra Nova venda.'),
        input('#query', 'Digite pelo menos três letras do nome de uma peça para pesquisar no catálogo.'),
        click('a[href="#produtos"]', 'Abra Produtos para consultar estoque e variações.')
      ]
    },
    acaiteria: {
      title: 'Açaíteria',
      steps: [
        click('[data-page="new-order"], [data-action="navigate-new"]', 'Abra Novo pedido para ver o cardápio.'),
        click('[data-action="add-product"]:not(:disabled)', 'Escolha um produto para ver as opções de montagem.'),
        click('[data-page="orders"]', 'Feche a janela do produto, se estiver aberta, e volte a Pedidos para acompanhar os atendimentos da loja.')
      ]
    },
    equipes: {
      title: 'Equipe de vendas',
      steps: [
        click('[data-page="carteira"], [data-to="carteira"]', 'Abra Clientes e carteira.'),
        input('#busca', 'Digite pelo menos três letras para buscar um cliente na carteira.'),
        click('[data-page="recuperacao"]', 'Abra Recuperação de clientes para ver quem precisa de acompanhamento.')
      ]
    },
    'corte-certo': {
      title: 'Distribuidoras · Corte Certo',
      steps: [
        click('[data-nav="clients"]', 'Abra Clientes para consultar a carteira.'),
        input('#search', 'Digite pelo menos três letras para buscar um cliente.'),
        click('[data-nav="inventory"]', 'Abra Estoque para conferir produtos, lotes e validade.')
      ]
    },
    restaurante: {
      title: 'Restaurante e lanchonete',
      steps: [
        click('[data-action="table"]', 'Selecione uma mesa livre e confirme a abertura da comanda.'),
        {selector:'form[data-form="new"]',instruction:'Confirme a abertura da comanda no formulário de Novo pedido.',event:'submit'},
        click('[data-action="product"]:not(:disabled)', 'Escolha um item do cardápio para a comanda.'),
        click(nav('kitchen'), 'Feche a janela do item, se estiver aberta, e abra Cozinha para acompanhar os pedidos em preparo.')
      ]
    },
    adega: {
      title: 'Adega e loja de bebidas',
      steps: [
        click(nav('stock'), 'Abra Estoque e reposição para consultar os lotes.'),
        input('#search', 'Digite pelo menos três letras para filtrar as bebidas no estoque.'),
        click(nav('returnables'), 'Abra Retornáveis e cauções para ver o controle de cascos.')
      ]
    },
    petshop: {
      title: 'Pet shop',
      steps: [
        click(nav('agenda'), 'Abra Agenda de atendimentos.'),
        click('[data-action="agenda-day"]', 'Selecione um dia no calendário para ver os atendimentos da data.'),
        click(nav('pets'), 'Abra Tutores e pets para consultar os cadastros.')
      ]
    },
    hospedagem: {
      title: 'Hotel e pousada',
      steps: [
        click('[data-tab="Calendário"]', 'Abra Calendário para consultar a ocupação.'),
        click('[data-action="calendar-day"]', 'Selecione uma data no calendário.'),
        click('[data-tab="Mapa"]', 'Abra Mapa para conferir a disponibilidade por quarto.')
      ]
    },
    lojas: {
      title: 'Lojas e comércio',
      steps: [
        click('[data-page="estoque"]', 'Abra Produtos e estoque para consultar o catálogo.'),
        click('[data-page="pdv"]', 'Abra Frente de caixa para conhecer a tela de venda.'),
        click('[data-page="relatorios"]', 'Abra Relatórios para conferir os resultados da loja.')
      ]
    }
  };

  const demo = location.pathname.match(/\/demonstracao-([\w-]+)(?:\/|$)/)?.[1];
  const tour = tours[demo];
  if (!tour) return;
  const segment = demo === 'lojas' ? new URLSearchParams(location.search).get('tipo') || 'mercadinho' : '';
  const memoryKey = 'skye-tour-v1:' + demo + ':' + segment;
  const tourScript = document.currentScript;
  const logo = new URL('../assets/logo-skye-recortada.png', tourScript.src).href;
  let index = -1;
  let transitionPending = false;
  let highlightQueued = false;

  const strip = document.createElement('section');
  strip.className = 'skye-tour-strip';
  strip.setAttribute('aria-label', 'Tour guiado da demonstração');
  const dialog = document.createElement('dialog');
  dialog.className = 'skye-tour-welcome';
  dialog.setAttribute('aria-labelledby', 'skye-tour-heading');
  dialog.innerHTML = '<img src="' + logo + '" alt="SKYE"><h2 id="skye-tour-heading">Boas-vindas à demonstração</h2>' +
    '<p><strong>' + tour.title + '</strong></p><p>Aprenda em três passos nas telas do sistema. Siga o destaque e realize cada ação para avançar.</p>' +
    '<div><button type="button" data-skye-start>Começar o tour</button><button type="button" data-skye-free>Explorar por conta própria</button></div>';
  if (tour.steps.length !== 3) dialog.querySelectorAll('p')[1].textContent =
    'Pratique nas telas do sistema. Siga o destaque e realize cada ação para avançar.';
  document.body.prepend(strip);
  document.body.append(dialog);

  function remember() {
    try { localStorage.setItem(memoryKey, 'seen'); } catch {}
  }
  function firstAccess() {
    try { return !localStorage.getItem(memoryKey); } catch { return true; }
  }
  function clearHighlight() {
    document.querySelectorAll('.skye-tour-target').forEach(control => control.classList.remove('skye-tour-target'));
  }
  function highlight(scroll = false) {
    clearHighlight();
    const step = tour.steps[index];
    if (!step) return;
    const controls = [...document.querySelectorAll(step.selector)].map(control =>
      step.event === 'submit' ? control.querySelector('button[type=submit], button:not([type])') : control
    ).filter(control => control?.getClientRects().length);
    for (const control of controls) control.classList.add('skye-tour-target');
    if (scroll && controls.length && demo==='people') {
      const rect=controls[0].getBoundingClientRect();
      if(rect.bottom>innerHeight-12) window.scrollBy(0,rect.bottom-innerHeight+12);
      else if(rect.top<strip.offsetHeight+10) window.scrollBy(0,rect.top-strip.offsetHeight-10);
    } else if (scroll && controls.length && controls[0].getBoundingClientRect().top < strip.offsetHeight) {
      controls[0].scrollIntoView({block: 'center'});
    }
  }
  function render(completed = false) {
    const contact = completed ? 'https://wa.me/5519981588431?text=' + encodeURIComponent(
      'Olá! Concluí o tour da demonstração de ' + tour.title + ' e gostaria de saber como o sistema funcionaria no meu negócio.'
    ) : '';
    const step = tour.steps[index];
    strip.innerHTML = step
      ? '<p role="status"><strong>Missão ' + (index + 1) + ' de ' + tour.steps.length + '</strong> <span>' +
        step.instruction + '</span></p><button type="button" data-skye-end>Encerrar tour</button>'
      : completed
        ? '<p role="status"><strong>Parabéns! Você concluiu o tour.</strong> Quer ver o sistema funcionando no seu negócio?</p>' +
          '<a class="skye-tour-contact" href="' + contact + '" target="_blank" rel="noopener noreferrer">Falar com a SKYE pelo WhatsApp</a>' +
          '<button type="button" data-skye-replay>Repetir tour</button>'
        : '<button type="button" data-skye-replay>Ver tour guiado</button>';
    if(demo==='people'){
      document.body.dataset.mission=step ? String(index+1) : '';
      if(completed) {
        const message = strip.querySelector('p');
        message.querySelector('strong').textContent = 'Tour concluído!';
        message.lastChild.textContent = ' Ana recebeu 45 min de crédito. O saldo passou de 00:45 para 01:30.';
      }
      if(step || completed) window.scrollTo(0,0);
    }
    highlight(true);
  }
  function start() {
    remember();
    index = 0;
    if (dialog.open) dialog.close();
    if (index === 0 && !document.querySelector(tour.steps[0].selector)) {
      const url = new URL(location.href);
      url.searchParams.set('tour', '1');
      url.hash = '';
      location.replace(url);
      return;
    }
    render();
    strip.querySelector('button').focus({preventScroll:true});
  }
  function finish(completed = false) {
    index = -1;
    render(completed);
  }
  function progress(event) {
    const step = tour.steps[index];
    if (!step || event.type !== step.event || transitionPending) return;
    const control = event.target.closest?.(step.selector);
    if (demo==='people' && control && control.id==='action' && control.dataset.mode!==(index===0?'jobs':'clock')) return;
    if (!control || control.disabled || (step.matches && !step.matches(control.value))) return;
    const current = index;
    transitionPending = true;
    window.setTimeout(() => {
      transitionPending = false;
      if (index !== current) return;
      index++;
      if (index >= tour.steps.length) finish(true);
      else render();
    }, 0);
  }
  dialog.querySelector('[data-skye-start]').addEventListener('click', start);
  dialog.querySelector('[data-skye-free]').addEventListener('click', () => { remember(); dialog.close(); });
  dialog.addEventListener('cancel', remember);
  strip.addEventListener('click', event => {
    if (event.target.closest('[data-skye-replay]')) dialog.showModal();
    if (event.target.closest('[data-skye-end]')) finish();
  });
  for (const event of ['click', 'input', 'change', 'submit']) document.addEventListener(event, progress, true);
  new MutationObserver(() => {
    if (index < 0 || highlightQueued) return;
    highlightQueued = true;
    requestAnimationFrame(() => { highlightQueued = false; highlight(); });
  }).observe(document.body, {childList: true, subtree: true});
  render();
  const url = new URL(location.href);
  if (url.searchParams.get('tour') === '1') {
    url.searchParams.delete('tour');
    history.replaceState(null, '', url);
    index = 0;
    render();
  } else if (firstAccess()) dialog.showModal();
})();
