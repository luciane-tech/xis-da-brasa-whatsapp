import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join, extname, resolve, sep } from 'node:path'

const root = resolve('out')
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain'
}
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const file = resolve(join(root, pathname === '/' ? 'index.html' : pathname))
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error()
    response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
    if (pathname.startsWith('/_next/static/')) response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    if (request.method === 'HEAD') return response.end()
    createReadStream(file).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
})
const flag = process.argv.indexOf('--port')
const port = Number(flag < 0 ? process.env.PORT ?? 3000 : process.argv[flag + 1])
server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
