import type { Metadata } from 'next'
import { publicCatalog } from '@/lib/catalog'
import './style.css'
export const metadata: Metadata = {
  title: publicCatalog.name + ' | Cardápio digital', description: 'Monte seu pedido e envie pelo WhatsApp.',
  manifest: '/manifest.webmanifest', appleWebApp: { capable: true, statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' }
}
export const viewport = { themeColor: '#151412' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
