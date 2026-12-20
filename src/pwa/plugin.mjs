import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { URL, fileURLToPath } from 'node:url'

const workerSource = fileURLToPath(new URL('./worker.js', import.meta.url))
const icons = ['pwa/icon.svg', 'pwa/icon-192.png', 'pwa/icon-512.png']

/** Cache only build outputs and explicitly listed public app assets. */
export function islandPwa() {
  let publicDir
  return {
    name: 'island-post-pwa',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle: {
      order: 'post',
      async handler(_output, bundle) {
        if (!bundle['index.html']) this.error('Island PWA requires a static index.html.')
        if (!publicDir) this.error('Island PWA requires Vite publicDir.')
        const worker = await readFile(workerSource, 'utf8')
        const publicFiles = ['manifest.webmanifest', ...icons]
        const files = [...Object.keys(bundle).filter(name => !name.endsWith('.map')), ...publicFiles].sort()
        const hash = createHash('sha256').update(worker)
        this.addWatchFile(workerSource)
        for (const file of publicFiles) this.addWatchFile(resolve(publicDir, file))
        for (const name of files) {
          const entry = bundle[name]
          const contents = entry
            ? entry.type === 'asset' ? entry.source : entry.code
            : await readFile(resolve(publicDir, name))
          hash.update(JSON.stringify(name))
          hash.update(createHash('sha256').update(contents).digest())
        }
        this.emitFile({
          type: 'asset',
          fileName: 'island-post-sw.js',
          source: `const PRECACHE = ${JSON.stringify(files)};\nconst REVISION = "${hash.digest('hex')}";\n${worker}`,
        })
      },
    },
  }
}
