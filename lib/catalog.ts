import data from '../catalog/cardapio.json'
import { catalogSchema } from './model'

const parsed = catalogSchema.safeParse(data)
if (!parsed.success) {
  const errors = parsed.error.issues.map(issue => issue.path.join('.') + ' — ' + issue.message)
  throw new Error('Corrija catalog/cardapio.json antes de publicar:\n' + errors.join('\n'))
}
const catalog = parsed.data
export const publicCatalog = {
  ...catalog, products: catalog.products.filter(product => product.active)
}
