import { z } from 'zod'

const label = z.string().trim().min(1).max(120)
const optional = z.string().trim().max(400)
const price = z.number().int().min(0).max(10000000)
export const payments = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito'] as const
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const photo = z.string().max(800).refine(v => !v || /^\/(?!\/)|^https:\/\//.test(v))
export const productSchema = z.object({
  id: label, category: label, name: label, description: optional, cents: price, regularCents: price.optional(), image: photo,
  active: z.boolean(), soldOut: z.boolean(), extras: z.array(z.object({ id: label, name: label, cents: price })).max(25)
}).refine(product => product.regularCents === undefined || product.regularCents > product.cents, {
  path: ['regularCents'], message: 'O preço original deve ser maior que o promocional.'
})
export const catalogSchema = z.object({
  name: label, whatsapp: z.string().regex(/^(55[1-9]\d{9,10})?$/), address: optional,
  social: z.string().max(400).refine(v => !v || v.startsWith('https://')),
  timezone: label.refine(v => { try { new Intl.DateTimeFormat('pt-BR', { timeZone: v }); return true } catch { return false } }),
  hours: z.array(z.object({ day: z.number().int().min(0).max(6), start: clock, end: clock }).refine(v => v.start !== v.end)).max(28),
  delivery: z.boolean(), pickup: z.boolean(), cityRequired: z.boolean(), scheduled: z.boolean(),
  payments: z.array(z.enum(payments)).max(4),
  fees: z.array(z.object({ district: label, cents: price })).max(150),
  categories: z.array(label).max(40),
  products: z.array(productSchema).max(300)
}).superRefine((v, ctx) => {
  const unique = (values: string[]) => new Set(values).size === values.length
  if (!unique(v.categories) || !unique(v.products.map(p => p.id)) || !unique(v.fees.map(f => normalize(f.district))) ||
    v.products.some(p => !v.categories.includes(p.category) || !unique(p.extras.map(e => e.id)))) {
    ctx.addIssue({ code: 'custom', message: 'Categorias, produtos, adicionais e bairros devem ter identificadores únicos e válidos.' })
  }
})
export type Catalog = z.infer<typeof catalogSchema>
export type Product = z.infer<typeof productSchema>
export const lineSchema = z.object({
  key: z.uuid(), productId: label, quantity: z.number().int().min(1).max(99), extras: z.array(label).max(25), note: optional
})
export const cartSchema = z.array(lineSchema).max(60)
export type Line = z.infer<typeof lineSchema>
export const customerSchema = z.object({
  name: label.refine(v => /\S+\s+\S+/.test(v), 'Informe o nome completo.'),
  phone: label.refine(v => /^(?:55)?[1-9]\d{9,10}$/.test(v.replace(/\D/g, '')), 'Informe um telefone com DDD.'),
  note: optional, mode: z.enum(['delivery', 'pickup']), street: optional, number: optional, district: optional,
  complement: optional, reference: optional, city: optional,
  payment: z.enum(payments), change: z.union([price, z.null()]), schedule: z.string().max(30)
})
export type Customer = z.infer<typeof customerSchema>
export const money = (n: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n / 100)
export const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export function normalize(s: string) { return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase() }
export function isOpen(catalog: Catalog, date = new Date()) {
  const fields = new Intl.DateTimeFormat('en-US', {
    timeZone: catalog.timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date)
  const value = (key: string) => fields.find(f => f.type === key)?.value
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(value('weekday') ?? '')
  const time = value('hour') + ':' + value('minute')
  return catalog.hours.some(h => h.start < h.end
    ? h.day === day && time >= h.start && time < h.end
    : (h.day === day && time >= h.start) || ((h.day + 1) % 7 === day && time < h.end))
}
export function quote(catalog: Catalog, cart: Line[], customer?: Pick<Customer, 'mode' | 'district'>) {
  const lines = cart.flatMap(line => {
    const product = catalog.products.find(p => p.id === line.productId && p.active && !p.soldOut)
    if (!product) return []
    const extras = product.extras.filter(e => line.extras.includes(e.id))
    if (extras.length !== line.extras.length) return []
    return [{ ...line, name: product.name, cents: product.cents, additions: extras,
      subtotal: (product.cents + extras.reduce((sum, e) => sum + e.cents, 0)) * line.quantity }]
  })
  const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0)
  const fee = customer?.mode === 'delivery'
    ? catalog.fees.find(f => normalize(f.district) === normalize(customer.district))?.cents ?? null : 0
  return { lines, subtotal, fee, total: subtotal + (fee ?? 0) }
}
export function checkDelivery(catalog: Catalog, customer: Customer) {
  if (customer.mode === 'pickup') return catalog.pickup ? '' : 'Retirada indisponível.'
  if (!catalog.delivery) return 'Delivery indisponível.'
  if (!customer.street || !customer.number || !customer.district || (catalog.cityRequired && !customer.city)) {
    return 'Preencha os campos obrigatórios do endereço.'
  }
  return ''
}
export function checkPayment(catalog: Catalog, customer: Customer, total: number) {
  if (!catalog.payments.includes(customer.payment)) return 'Selecione uma forma de pagamento disponível.'
  if (customer.payment === 'Dinheiro' && customer.change !== null && customer.change < total) return 'O valor para troco deve cobrir o total conhecido.'
  return ''
}
export function checkSchedule(catalog: Catalog, schedule: string, now = new Date()) {
  if (!schedule) return isOpen(catalog, now) ? '' : 'A lancheria está fechada.'
  const date = new Date(schedule)
  return catalog.scheduled && Number.isFinite(+date) && +date > +now && +date <= +now + 7 * 86400000 && isOpen(catalog, date)
    ? '' : 'Escolha um horário de atendimento nos próximos sete dias.'
}
type Checkout = ReturnType<typeof quote> & { id: string; customer: Customer }
export function message(catalog: Catalog, order: Checkout) {
  const c = order.customer
  return [
    '🍔 NOVO PEDIDO — ' + catalog.name, 'Pedido #' + order.id.slice(0, 8).toUpperCase(),
    '', '👤 CLIENTE', 'Nome: ' + c.name, 'Telefone: ' + c.phone,
    '', '🛒 PEDIDO', ...order.lines.flatMap(line => [
      line.quantity + 'x ' + line.name + ' — ' + money(line.cents) + ' cada',
      ...line.additions.map(e => '+ ' + e.name + ' — ' + money(e.cents) + ' por unidade'),
      ...(line.note ? ['Observação: ' + line.note] : []), 'Subtotal: ' + money(line.subtotal), ''
    ]),
    ...(c.note ? ['📝 OBSERVAÇÕES', c.note, ''] : []),
    '🚚 ENTREGA', c.mode === 'delivery' ? 'Modalidade: Delivery' : 'Modalidade: Retirada',
    ...(c.mode === 'delivery' ? [
      'Rua: ' + c.street, 'Número: ' + c.number, 'Bairro: ' + c.district,
      ...(c.city ? ['Cidade: ' + c.city] : []), ...(c.complement ? ['Complemento: ' + c.complement] : []),
      ...(c.reference ? ['Referência: ' + c.reference] : [])
    ] : catalog.address ? ['Endereço: ' + catalog.address] : []),
    ...(c.schedule ? ['Agendamento: ' + new Date(c.schedule).toLocaleString('pt-BR', { timeZone: catalog.timezone })] : []),
    '', '💳 PAGAMENTO', 'Forma: ' + c.payment,
    ...(c.payment === 'Dinheiro' ? [c.change === null ? 'Sem troco' : 'Troco para: ' + money(c.change)] : []),
    '', '💰 RESUMO', 'Produtos: ' + money(order.subtotal),
    ...(c.mode === 'delivery' ? ['Taxa de entrega: ' + (order.fee === null ? 'a confirmar' : money(order.fee))] : []),
    (order.fee === null ? 'TOTAL CONHECIDO: ' : 'TOTAL: ') + money(order.total), '', '✅ Aguardo confirmação do pedido!'
  ].join('\n')
}
export function whatsappUrl(number: string, body?: string) {
  return number ? 'https://wa.me/' + number + (body ? '?text=' + encodeURIComponent(body) : '') : ''
}
