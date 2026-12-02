'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, Sandwich, Clock, Flame, Home, MapPin, Menu, MessageCircle, Minus, Plus, Search, ShoppingBag, Smartphone, Trash2, Truck, Utensils, X } from 'lucide-react'
import { cartSchema, checkDelivery, checkPayment, checkSchedule, customerSchema, isOpen, message, money, normalize, quote, weekdays, whatsappUrl, type Catalog, type Customer, type Line, type Product } from '@/lib/model'

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
type Editor = { product: Product; line: Line }
const storageKey = 'brasa-cart-v1'
const steps = ['Seus dados', 'Entrega', 'Pagamento', 'Revisão']
const empty = { name: '', phone: '', note: '', street: '', number: '', district: '', complement: '', reference: '', city: '', schedule: '' }
type Form = typeof empty & { mode: Customer['mode']; payment: Customer['payment']; cash: string; needsChange: boolean }
export function Brand({ name }: { name: string }) {
  return <a className="brand" href="/"><span className="brand-icon"><Flame size={27} fill="currentColor" /></span><span>{name}</span></a>
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { dialog?.close() }
  }, [])
  return <dialog ref={ref} className="modal" aria-label={title} onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-content"><header className="modal-head"><h2>{title}</h2><button className="icon-btn" aria-label="Fechar" onClick={close}><X /></button></header>{children}</div>
  </dialog>
}
function Stepper({ value, update, min = 1 }: { value: number; update: (n: number) => void; min?: number }) {
  return <div className="stepper"><button type="button" aria-label="Diminuir quantidade" disabled={value <= min} onClick={() => update(value - 1)}><Minus size={16} /></button>
    <output aria-label="Quantidade">{value}</output><button type="button" aria-label="Aumentar quantidade" disabled={value >= 99} onClick={() => update(value + 1)}><Plus size={16} /></button></div>
}

export default function Storefront({ catalog }: { catalog: Catalog }) {
  const [open, setOpen] = useState<boolean | null>(null)
  const [cart, setCart] = useState<Line[]>([])
  const [ready, setReady] = useState(false)
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [panel, setPanel] = useState<'cart' | 'checkout' | 'install' | ''>('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [install, setInstall] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [offline, setOffline] = useState(false)
  const [toast, setToast] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<{ message: string; url: string } | null>(null)
  const [form, setForm] = useState<Form>({ ...empty, mode: catalog.delivery ? 'delivery' : 'pickup', payment: catalog.payments[0] ?? 'Pix', cash: '', needsChange: false })

  useEffect(() => {
    try {
      const saved = cartSchema.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? '[]'))
      if (saved.success) setCart(saved.data)
    } catch { /* storage can be disabled */ }
    setReady(true)
    const updateHours = () => setOpen(isOpen(catalog))
    updateHours()
    const timer = window.setInterval(updateHours, 15000)
    window.addEventListener('focus', updateHours)
    const onInstall = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent) }
    const onInstalled = () => { setInstall(null); setInstalled(true) }
    const onConnectionChange = () => setOffline(!navigator.onLine)
    onConnectionChange()
    window.addEventListener('online', onConnectionChange)
    window.addEventListener('offline', onConnectionChange)
    window.addEventListener('beforeinstallprompt', onInstall)
    window.addEventListener('appinstalled', onInstalled)
    setInstalled(window.matchMedia('(display-mode: standalone)').matches)
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', updateHours)
      window.removeEventListener('online', onConnectionChange)
      window.removeEventListener('offline', onConnectionChange)
      window.removeEventListener('beforeinstallprompt', onInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [catalog])
  useEffect(() => { if (ready) try { localStorage.setItem(storageKey, JSON.stringify(cart)) } catch {} }, [cart, ready])
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(''), 2400); return () => clearTimeout(timer) } }, [toast])

  const products = catalog.products.filter(p => p.active && (!category || p.category === category)
    && normalize(p.name + ' ' + p.description).includes(normalize(search)))
  const count = cart.reduce((n, line) => n + line.quantity, 0)
  const totals = quote(catalog, cart, form)
  const invalidCart = totals.lines.length !== cart.length
  const canOrder = open !== null && (open || catalog.scheduled) && (catalog.delivery || catalog.pickup) && catalog.payments.length > 0
  const address = encodeURIComponent(catalog.address)
  const hours = catalog.hours.length === 6 && [2, 3, 4, 5, 6, 0].every(day =>
    catalog.hours.some(h => h.day === day && h.start === '18:00' && h.end === '23:00'))
    ? 'Ter a Dom · 18h às 23h' : catalog.hours.map(h => weekdays[h.day] + ' ' + h.start + '–' + h.end).join(' · ') || 'Horário a definir'
  const edit = (product: Product, line?: Line) => setEditor({ product,
    line: line ? { ...line, extras: line.extras.filter(id => product.extras.some(e => e.id === id)) } :
      { productId: product.id, key: crypto.randomUUID(), extras: [], note: '', quantity: 1 } })
  const updateForm = <K extends keyof Form,>(key: K, value: Form[K]) => {
    setError('')
    setForm(current => ({ ...current, [key]: value }))
  }
  function readCustomer() {
    const cash = form.cash.trim()
    const change = form.payment === 'Dinheiro' && form.needsChange && step >= 2
      ? (/^\d+(?:[,.]\d{1,2})?$/.test(cash) ? Math.round(Number(cash.replace(',', '.')) * 100) : NaN) : null
    let schedule = ''
    if (form.schedule) {
      const date = new Date(form.schedule)
      if (Number.isFinite(+date)) schedule = date.toISOString()
    }
    return customerSchema.safeParse({ ...form, change, schedule })
  }
  function next() {
    setError('')
    if (!step) {
      if (!/\S+\s+\S+/.test(form.name.trim()) || !/^(?:55)?[1-9]\d{9,10}$/.test(form.phone.replace(/\D/g, ''))) {
        return setError('Informe nome completo e telefone com DDD.')
      }
    } else {
      const parsed = readCustomer()
      if (!parsed.success) return setError('Revise os dados e o valor informado para troco.')
      const customer = parsed.data
      const deliveryError = checkDelivery(catalog, customer) || checkSchedule(catalog, customer.schedule)
      if (deliveryError) return setError(deliveryError)
      if (step >= 2) {
        if (form.payment === 'Dinheiro' && form.needsChange && !form.cash.trim()) return setError('Informe o valor para troco.')
        const paymentError = checkPayment(catalog, customer, totals.total)
        if (paymentError) return setError(paymentError)
      }
      if (step === 3) {
        if (!navigator.onLine) return setError('Conecte-se à internet para enviar o pedido.')
        if (invalidCart || !cart.length) return
        const orderId = crypto.randomUUID()
        const body = message(catalog, { ...totals, id: orderId, customer })
        const url = whatsappUrl(catalog.whatsapp, body)
        setSent({ message: body, url })
        if (url) window.open(url, '_blank', 'noopener,noreferrer')
        return
      }
    }
    setStep(step + 1)
  }
  async function installApp() {
    if (!install) return setPanel('install')
    try { await install.prompt(); setInstalled((await install.userChoice).outcome === 'accepted') }
    catch { setPanel('install') } finally { setInstall(null) }
  }
  const summary = <div className="totals">
    <div><span>Produtos</span><span>{money(totals.subtotal)}</span></div>
    {panel === 'checkout' && form.mode === 'delivery' && <div><span>Taxa de entrega</span><span>{totals.fee === null ? 'A confirmar' : money(totals.fee)}</span></div>}
    <div className="total"><strong>{panel === 'checkout' && totals.fee === null ? 'Total conhecido' : 'Total'}</strong><strong>{money(panel === 'checkout' ? totals.total : totals.subtotal)}</strong></div>
  </div>
  const field = (name: keyof typeof empty, label: string, type = 'text', autocomplete?: string) =>
    <label>{label}<input value={form[name]} type={type} maxLength={name === 'name' || name === 'phone' ? 120 : 400} autoComplete={autocomplete}
      onChange={e => updateForm(name, e.target.value)} /></label>
  return <>
    <header className="topbar"><div className="shell top-inner">
      <Brand name={catalog.name} />
      <nav className={mobileMenu ? 'main-nav expanded' : 'main-nav'} aria-label="Principal">
        <a href="#inicio" onClick={() => setMobileMenu(false)}>Início</a><a href="#cardapio" onClick={() => setMobileMenu(false)}>Cardápio</a><a href="#contato" onClick={() => setMobileMenu(false)}>Contato</a>
      </nav>
      <div className="header-actions"><button className="btn head-cart" onClick={() => setPanel('cart')}><ShoppingBag size={17} /><span>Carrinho</span><b>{count}</b></button>
        <button className="icon-btn menu-toggle" aria-label="Menu" aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}><Menu /></button></div>
    </div></header>
    <main id="inicio">
      <section className="hero"><div className="shell hero-inner">
        <span className="hero-kicker"><Flame size={15} /> {catalog.name}</span>
        <h1>Xis prensado,<br /><em>recheio caprichado.</em></h1>
        <div className="hero-actions"><a href="#cardapio" className="btn primary"><Utensils size={17} /> Ver cardápio</a>
          <button className="btn secondary" onClick={() => count ? setPanel('cart') : document.getElementById('cardapio')?.scrollIntoView()}><ShoppingBag size={17} /> Fazer meu pedido</button></div>
      </div></section>
      <div className="shell info-strip">
        <div><span className="info-icon"><Clock size={22} /></span><div><strong>Funcionamento</strong><small>{hours}</small></div></div>
        <div><span className="info-icon"><Truck size={23} /></span><div><strong>{catalog.delivery && catalog.pickup ? 'Delivery e retirada' : catalog.delivery ? 'Delivery' : catalog.pickup ? 'Retirada no local' : 'Pedidos indisponíveis'}</strong><small>{catalog.delivery ? 'Taxa conforme o bairro' : 'Consulte a disponibilidade'}</small></div></div>
        <div><span className={'status ' + (open ? 'online' : '')}><i />{open === null ? 'Consultando horário' : open ? 'Aberto agora' : 'Fechado agora'}</span></div>
      </div>
      <section className="shell menu-section" id="cardapio">
        {offline && <p className="notice offline-notice" role="status">Você está offline. Reconecte-se para consultar a disponibilidade atual e finalizar.</p>}
        <div className="section-heading"><div><div className="eyebrow"><Flame size={15} /> CARDÁPIO DIGITAL</div><h2>Nosso cardápio</h2></div>
          <label className="search"><Search size={19} /><input aria-label="Buscar no cardápio" placeholder="Buscar no cardápio" value={search} onChange={e => setSearch(e.target.value)} /></label></div>
        <div className="categories" aria-label="Categorias">
          {['', ...catalog.categories].map((c, i) => <button key={c} aria-pressed={category === c} className={category === c ? 'selected' : ''} onClick={() => setCategory(c)}>
            {i === 0 ? <Utensils size={16} /> : i <= 2 ? <Sandwich size={18} /> : null}{c || 'Todos'}</button>)}
        </div>
        <div className="products">{products.map(product => <article className="product" key={product.id}>
          <button className="product-photo" onClick={() => edit(product)} aria-label={'Ver detalhes de ' + product.name}>
            {product.image ? <img src={product.image} alt="" loading="lazy" /> : <Sandwich size={52} />}
            {product.soldOut && <span className="soldout">Esgotado</span>}</button>
          <div className="product-body"><span className="product-cat">{product.category}</span><h3>{product.name}</h3><p>{product.description}</p>
            <div className="product-end"><div className="price-stack">
              {product.regularCents !== undefined && <del aria-label={'Preço original: ' + money(product.regularCents)}>{money(product.regularCents)}</del>}
              <strong>{money(product.cents)}</strong></div>
              <button className="add" disabled={product.soldOut} aria-label={'Adicionar ' + product.name} onClick={() => edit(product)}><Plus size={22} /></button></div>
          </div></article>)}</div>
        {!products.length && <p className="empty">Nenhum produto encontrado.</p>}
      </section>
      <section className="contact-section" id="contato"><div className="shell contact-grid">
        <div><div className="eyebrow"><MapPin size={16} /> CONTATO</div><h2>Encontre a lancheria</h2><p><Clock size={17} /> {hours}</p>
          {catalog.address && <p><MapPin size={17} /> {catalog.address}</p>}
          {catalog.whatsapp && <p><MessageCircle size={17} /> <a href={'tel:+' + catalog.whatsapp}>{catalog.whatsapp.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3')}</a></p>}
          <div className="contact-actions">
          {catalog.address && <a className="btn secondary" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination=' + address}>Como chegar</a>}
          {catalog.whatsapp && <a className="btn secondary" target="_blank" rel="noreferrer" href={whatsappUrl(catalog.whatsapp)}>Conversar no WhatsApp</a>}
          {catalog.social && <a className="btn secondary" target="_blank" rel="noreferrer" href={catalog.social}>Redes sociais</a>}
          {!installed && <button className="btn secondary" onClick={installApp}><Smartphone size={17} /> Instalar aplicativo</button>}</div></div>
        {catalog.address && <iframe title="Mapa da lancheria" loading="lazy" src={'https://maps.google.com/maps?q=' + address + '&output=embed'} />}
      </div></section>
    </main>
    <footer className="shell footer"><Brand name={catalog.name} /><span>{catalog.whatsapp ? 'Cardápio digital' : 'Projeto demonstrativo'}</span></footer>
    <nav className="mobile-nav" aria-label="Navegação móvel"><a href="#inicio"><Home />Início</a><a href="#cardapio"><Utensils />Cardápio</a><button onClick={() => setPanel('cart')}><ShoppingBag />Carrinho{count > 0 && <b>{count}</b>}</button><a href="#contato"><MapPin />Contato</a></nav>
    {toast && <div role="status" className="toast">{toast}</div>}
    {panel === 'cart' && !editor && <Modal title="Seu carrinho" close={() => setPanel('')}>
      {!cart.length && <div className="empty"><ShoppingBag size={32} /><p>Seu carrinho está vazio.</p><a className="btn primary" href="#cardapio" onClick={() => setPanel('')}>Ver cardápio <ArrowDown size={16} /></a></div>}
      {cart.map(line => {
        const details = totals.lines.find(l => l.key === line.key)
        const product = catalog.products.find(p => p.id === line.productId)
        return <div className="cart-line" key={line.key}><div><strong>{product?.name ?? 'Produto indisponível'}</strong>
          <small>{details ? money(details.subtotal) : 'Revise ou remova este item'}</small>
          {details?.additions.map(e => <small key={e.id}>+ {e.name}</small>)}{line.note && <small>{line.note}</small>}
          {product?.active && !product.soldOut && <button className="text-btn" onClick={() => edit(product, line)}>Editar item</button>}</div>
          <div><Stepper value={line.quantity} update={quantity => setCart(cart.map(l => l.key === line.key ? { ...l, quantity } : l))} />
            <button className="text-btn" onClick={() => setCart(cart.filter(l => l.key !== line.key))}><Trash2 size={16} /> Remover</button></div></div>
      })}
      {!!cart.length && <>{summary}{offline && <p className="notice">Conecte-se à internet para finalizar.</p>}{!canOrder && <p className="notice">{!open ? 'Finalização indisponível fora do horário de atendimento.' : 'Pedidos indisponíveis no momento.'}</p>}
        <div className="modal-actions"><button className="btn secondary" onClick={() => setPanel('')}>Continuar comprando</button>
          <button className="btn primary" disabled={!canOrder || invalidCart || offline} onClick={() => { setError(''); setStep(0); setSent(null); setPanel('checkout') }}>Finalizar pedido</button></div></>}
    </Modal>}
    {editor && <Modal title={editor.product.name} close={() => setEditor(null)}>
      {editor.product.image && <img className="detail-photo" src={editor.product.image} alt={editor.product.name} />}
      <p>{editor.product.description}</p>
      {editor.product.soldOut ? <p className="notice">Produto esgotado.</p> : <>
        <div className="split"><strong>{money(editor.product.cents)}</strong><Stepper value={editor.line.quantity} update={quantity => setEditor({ ...editor, line: { ...editor.line, quantity } })} /></div>
        {!!editor.product.extras.length && <fieldset><legend>Adicionais por unidade</legend>{editor.product.extras.map(e => <label className="choice" key={e.id}><input type="checkbox" checked={editor.line.extras.includes(e.id)}
          onChange={ev => setEditor({ ...editor, line: { ...editor.line, extras: ev.target.checked ? [...editor.line.extras, e.id] : editor.line.extras.filter(id => id !== e.id) } })} /><span>{e.name}</span><strong>+ {money(e.cents)}</strong></label>)}</fieldset>}
        <label>Observações do item<textarea maxLength={400} placeholder="Ex. sem cebola" value={editor.line.note} onChange={e => setEditor({ ...editor, line: { ...editor.line, note: e.target.value } })} /></label>
        <button className="btn primary wide" disabled={cart.length >= 60 && !cart.some(l => l.key === editor.line.key)} onClick={() => {
          const exists = cart.some(l => l.key === editor.line.key)
          setCart(exists ? cart.map(l => l.key === editor.line.key ? editor.line : l) : [...cart, editor.line])
          setEditor(null); setToast(exists ? 'Item atualizado.' : 'Adicionado ao carrinho.')
        }}>{cart.some(l => l.key === editor.line.key) ? 'Salvar item' : 'Adicionar ao carrinho'} · {money(quote(catalog, [editor.line]).subtotal)}</button>
      </>}
    </Modal>}
    {panel === 'checkout' && <Modal title={sent ? 'Pedido preparado' : 'Finalizar pedido'} close={() => setPanel('')}>
      {sent ? <><p>Envie a mensagem no WhatsApp. Seu pedido será confirmado após a resposta da lancheria.</p>
        {sent.url ? <a className="btn primary" href={sent.url} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Abrir WhatsApp</a> : <p className="notice">Demonstração. A mensagem abaixo seria aberta no WhatsApp com o número oficial cadastrado.</p>}
        {!sent.url && <pre className="message">{sent.message}</pre>}</> :
      <form onSubmit={e => { e.preventDefault(); next() }}>
        <ol className="steps">{steps.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined}>{i + 1}. {s}</li>)}</ol>
        {step === 0 && <>{field('name', 'Nome completo *', 'text', 'name')}{field('phone', 'Telefone com DDD *', 'tel', 'tel')}
          <label>Observações gerais<textarea maxLength={400} value={form.note} onChange={e => updateForm('note', e.target.value)} /></label></>}
        {step === 1 && <><fieldset><legend>Modalidade</legend>
          {catalog.delivery && <label className="choice"><input type="radio" checked={form.mode === 'delivery'} onChange={() => updateForm('mode', 'delivery')} /> Delivery</label>}
          {catalog.pickup && <label className="choice"><input type="radio" checked={form.mode === 'pickup'} onChange={() => updateForm('mode', 'pickup')} /> Retirada no local</label>}</fieldset>
          {form.mode === 'delivery' ? <><div className="form-grid">{field('street', 'Rua *', 'text', 'address-line1')}{field('number', 'Número *')}{field('district', 'Bairro *')}
            {field('city', 'Cidade' + (catalog.cityRequired ? ' *' : ''), 'text', 'address-level2')}{field('complement', 'Complemento')}{field('reference', 'Ponto de referência')}</div>
            <p className="notice">{totals.fee === null ? 'Taxa de entrega a confirmar pelo WhatsApp.' : 'Taxa de entrega de ' + money(totals.fee)}</p></> :
            <p className="notice">{catalog.address || 'Endereço de retirada a confirmar com a lancheria.'}</p>}
          {catalog.scheduled && field('schedule', 'Agendar no horário local do seu dispositivo' + (open ? ' (opcional)' : ' *'), 'datetime-local')}</>}
        {step === 2 && <><fieldset><legend>Forma de pagamento</legend>
          {catalog.payments.map(p => <label key={p} className="choice"><input type="radio" checked={form.payment === p} onChange={() => updateForm('payment', p)} /> {p}</label>)}</fieldset>
          {form.payment === 'Dinheiro' && <><label className="choice"><input type="checkbox" checked={form.needsChange} onChange={e => updateForm('needsChange', e.target.checked)} /> Precisa de troco?</label>
            {form.needsChange && <label>Troco para (R$)<input type="text" inputMode="decimal" value={form.cash} onChange={e => updateForm('cash', e.target.value)} /></label>}</>}</>}
        {step === 3 && <>
          <p><strong>{form.name}</strong><br />{form.phone}{form.note && <><br />{form.note}</>}</p>
          {totals.lines.map(l => <div className="cart-line" key={l.key}><div><strong>{l.quantity}× {l.name}</strong>{l.additions.map(e => <small key={e.id}>+ {e.name} · {money(e.cents)} por unidade</small>)}{l.note && <small>{l.note}</small>}</div><strong>{money(l.subtotal)}</strong></div>)}
          <p><strong>{form.mode === 'delivery' ? 'Delivery' : 'Retirada no local'}</strong><br />
            {form.mode === 'delivery' ? [form.street, form.number, form.district, form.city, form.complement, form.reference].filter(Boolean).join(', ') : catalog.address}
            {form.schedule && <><br />Agendamento: {new Date(form.schedule).toLocaleString('pt-BR', { timeZone: catalog.timezone })}</>}</p>
          <p><strong>{form.payment}</strong>{form.payment === 'Dinheiro' && <> · {form.needsChange ? 'Troco para ' + money(Math.round(Number(form.cash.replace(',', '.')) * 100)) : 'Sem troco'}</>}</p>
          {summary}<p className="notice">A lancheria confirma o pedido pelo WhatsApp.</p></>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions"><button className="btn secondary" type="button" onClick={() => { setError(''); step ? setStep(step - 1) : setPanel('cart') }}>Voltar</button>
          <button className="btn primary" type="submit">{step === 3 ? (catalog.whatsapp ? 'Abrir pedido no WhatsApp' : 'Visualizar pedido de demonstração') : 'Continuar'}</button></div>
      </form>}
    </Modal>}
    {panel === 'install' && <Modal title="Instalar aplicativo" close={() => setPanel('')}><p>No iPhone, abra o site no Safari, toque em <strong>Compartilhar</strong> e escolha <strong>Adicionar à Tela de Início</strong>.</p><p>No Android, abra o menu do Chrome e procure <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</p></Modal>}
  </>
}
