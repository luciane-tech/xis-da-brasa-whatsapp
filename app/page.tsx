import { publicCatalog } from '@/lib/catalog'
import Storefront from './storefront'

export default function Home() {
  return <Storefront catalog={publicCatalog} />
}
