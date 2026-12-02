import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../catalog/cardapio.json' with { type: 'json' }
const demo = catalogSchema.parse(data)
import { cartSchema, catalogSchema, checkDelivery, checkPayment, checkSchedule, customerSchema, isOpen, message, quote, whatsappUrl } from '../lib/model.ts'

const line = { key: crypto.randomUUID(), productId: 'bacon', quantity: 2, extras: ['ovo', 'bacon'], note: 'Sem cebola' }
const customer = customerSchema.parse({
  name: 'Maria Silva', phone: '(55) 99999-9999', note: 'Ligar ao chegar', mode: 'delivery', street: 'Rua Modelo',
  number: '10', district: 'Vila da Brasa', city: '', reference: 'Praça', complement: 'Casa', payment: 'Dinheiro', change: 10000, schedule: ''
})
test('valida catálogo e reidrata carrinho sem aceitar quantidades inválidas', () => {
  assert.ok(catalogSchema.safeParse(demo).success)
  assert.deepEqual(cartSchema.parse(JSON.parse(JSON.stringify([line]))), [line])
  assert.ok(!cartSchema.safeParse([{ ...line, quantity: 0 }]).success)
})
test('calcula quantidades, adicionais, edição, remoção e endereço sem tarifa', () => {
  const fries = { key: crypto.randomUUID(), productId: 'batata', quantity: 1, extras: [], note: '' }
  assert.equal(quote(demo, [line, fries], customer).total, 9970)
  assert.equal(quote(demo, [{ ...line, quantity: 1, extras: ['ovo'] }], { mode: 'pickup', district: '' }).total, 3240)
  assert.equal(quote(demo, [fries], { ...customer, district: 'Outro bairro' }).fee, null)
  assert.equal(quote(demo, [], customer).lines.length, 0)
})
test('valida entrega, retirada, todos pagamentos e troco', () => {
  assert.equal(checkDelivery(demo, customer), '')
  assert.ok(checkDelivery(demo, { ...customer, district: '' }))
  assert.equal(checkDelivery(demo, { ...customer, mode: 'pickup', street: '', district: '', number: '' }), '')
  for (const payment of demo.payments) assert.equal(checkPayment(demo, { ...customer, payment }, 8000), '')
  assert.ok(checkPayment(demo, { ...customer, change: 5000 }, 8000))
  assert.equal(checkPayment(demo, { ...customer, change: null }, 8000), '')
})
test('respeita fuso, fechamento, virada da meia-noite e agendamento explícito', () => {
  assert.ok(isOpen(demo, new Date('2026-11-26T21:00:00Z')))
  assert.ok(!isOpen(demo, new Date('2026-11-27T02:00:00Z')))
  const overnight = { ...demo, hours: [{ day: 4, start: '22:00', end: '02:00' }] }
  assert.ok(isOpen(overnight, new Date('2026-11-27T04:00:00Z')))
  const now = new Date('2026-11-26T10:00:00Z')
  assert.ok(checkSchedule(demo, '', now))
  assert.ok(checkSchedule(demo, '2026-11-26T21:00:00Z', now))
  assert.equal(checkSchedule({ ...demo, scheduled: true }, '2026-11-26T21:00:00Z', now), '')
})
test('formata o pedido e preserva Unicode e quebras na URL do WhatsApp', () => {
  const body = message(demo, { ...quote(demo, [line], customer), customer, id: crypto.randomUUID() })
  for (const expected of ['🍔', '2x Xis Bacon', 'Sem cebola', 'Praça', 'Troco para:', 'TOTAL:']) assert.ok(body.includes(expected))
  assert.equal(new URL(whatsappUrl('5500000000000', body)).searchParams.get('text'), body)
  assert.equal(whatsappUrl('', body), '')
})

test('usa preço promocional no carrinho e rejeita desconto inválido', () => {
  const promoted = { ...demo, products: demo.products.map(p => p.id === 'bacon' ? { ...p, cents: 2500, regularCents: 2990 } : p) }
  assert.ok(catalogSchema.safeParse(promoted).success)
  assert.equal(quote(promoted, [line], customer).total, 7000)
  const invalid = { ...promoted, products: promoted.products.map(p => p.id === 'bacon' ? { ...p, regularCents: 2400 } : p) }
  assert.ok(!catalogSchema.safeParse(invalid).success)
})
