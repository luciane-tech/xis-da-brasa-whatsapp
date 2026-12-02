import type { MetadataRoute } from 'next'
import { publicCatalog as catalog } from '@/lib/catalog'
export const dynamic = 'force-static'
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: catalog.name, short_name: catalog.name.slice(0, 18), lang: 'pt-BR',
    description: 'Cardápio digital e pedidos', start_url: '/', scope: '/', display: 'standalone',
    theme_color: '#151412', background_color: '#151412',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  }
}
