'use strict';

const products = [
  {id: 1, name: 'Detergente neutro 500 ml', sku: 'LIM-001', stock: 24, price: 249, volume: 219},
  {id: 2, name: 'Desinfetante lavanda 2 L', sku: 'LIM-002', stock: 12, price: 890},
  {id: 3, name: 'Água sanitária 1 L', sku: 'LIM-003', stock: 8, price: 499}
];
const currency = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
const money = cents => currency.format(cents / 100);
const byId = id => document.getElementById(id);
const cart = new Map();
const checkout = byId('checkout');
const search = byId('search');
let completed = false;
const unitPrice = (product, quantity) => product.volume && quantity >= 6 ? product.volume : product.price;
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

function render(focus) {
  const filter = normalize(search.value);
  byId('catalog').innerHTML = products.filter(product => normalize(product.name + ' ' + product.sku).includes(filter)).map(product => {
    const quantity = cart.get(product.id) || 0;
    const available = product.stock - (completed ? quantity : 0);
    const volume = product.volume ? ' <small>A partir de 6: ' + money(product.volume) + ' por un.</small>' : '';
    return '<article class="product"><div><strong>' + product.name + '</strong><small>' + product.sku + ' · ' + available +
      ' un. em estoque</small><b>' + money(product.price) + '</b>' + volume + '</div><button type="button" class="secondary" aria-label="Adicionar ' +
      product.name + '" data-product="' + product.id + '" data-change="1" ' + (completed || quantity >= product.stock ? 'disabled' : '') + '>Adicionar</button></article>';
  }).join('') || '<p class="muted">Nenhum produto encontrado.</p>';

  let total = 0;
  byId('cart').innerHTML = products.filter(product => cart.has(product.id)).map(product => {
    const quantity = cart.get(product.id);
    const price = unitPrice(product, quantity);
    total += quantity * price;
    const count = completed ? quantity + ' un.' : '<button type="button" class="secondary" aria-label="Retirar uma unidade de ' + product.name +
      '" data-product="' + product.id + '" data-change="-1">−</button><span>' + quantity + '</span><button type="button" class="secondary" aria-label="Somar uma unidade de ' +
      product.name + '" data-product="' + product.id + '" data-change="1" ' + (quantity >= product.stock ? 'disabled' : '') + '>+</button>';
    return '<div class="cart-line"><div><strong>' + product.name + '</strong><small>' + money(price) + ' por un.' +
      (price < product.price ? ' · Preço por volume' : '') + '</small></div><div class="counter">' + count + '</div></div>';
  }).join('') || '<p class="muted">Adicione um produto para começar.</p>';
  byId('total').textContent = money(total);
  checkout.querySelector('button').disabled = !cart.size;
  if (focus) (focus.map(selector => document.querySelector(selector)).find(Boolean) || search).focus();
  return total;
}
search.addEventListener('input', () => render());
document.addEventListener('click', event => {
  const button = event.target.closest('[data-product]');
  if (!button || completed) return;
  const id = Number(button.dataset.product);
  const product = products.find(item => item.id === id);
  const change = Number(button.dataset.change);
  const quantity = (cart.get(id) || 0) + change;
  if (quantity < 0 || quantity > product.stock) return;
  if (quantity) cart.set(id, quantity);
  else cart.delete(id);
  const container = quantity ? '#' + button.closest('#catalog, #cart').id : '#catalog';
  const opposite = container === '#catalog' ? 1 : quantity === product.stock ? -1 : change;
  const control = container + ' [data-product="' + id + '"][data-change="' + (quantity ? opposite : 1) + '"]:not(:disabled)';
  render([control, '#cart [data-product="' + id + '"][data-change="-1"]:not(:disabled)']);
  byId('status').textContent = product.name + ' · ' + quantity + ' no carrinho';
});
checkout.addEventListener('submit', event => {
  event.preventDefault();
  if (!cart.size || completed) return;
  completed = true;
  const total = render();
  const onAccount = byId('payment').value === 'tab';
  const units = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  byId('result-details').textContent = units + ' un. baixadas no estoque de exemplo. ' +
    (onAccount ? 'Residencial Primavera ficou com ' + money(total) + ' em aberto.' : money(total) + ' recebidos no caixa simulado.');
  checkout.hidden = true;
  byId('result').hidden = false;
  byId('status').textContent = '';
  byId('result-title').focus();
});
byId('reset').addEventListener('click', () => {
  completed = false;
  cart.clear();
  checkout.reset();
  search.value = '';
  checkout.hidden = false;
  byId('result').hidden = true;
  render();
  search.focus();
});
render();
