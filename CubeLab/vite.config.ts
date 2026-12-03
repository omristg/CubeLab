import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/** Writes sw.js with the list of built files, so the app works offline. */
function offline(): Plugin {
  return {
    name: 'cubelab-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const hash = createHash('sha256')
        const files: string[] = []
        const add = (name: string, content: string | Uint8Array) => {
          files.push(name)
          hash.update(name).update(content)
        }
        for (const [name, f] of Object.entries(bundle)) {
          if (/rubik-(?!latin|hebrew)/.test(name)) continue
          add(name, f.type === 'chunk' ? f.code : f.source)
        }
        add('manifest.webmanifest', readFileSync('public/manifest.webmanifest'))
        for (const f of readdirSync('public/icons').sort()) add(`icons/${f}`, readFileSync(join('public/icons', f)))
        const template = readFileSync('src/sw.js', 'utf8')
        hash.update(template)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: template
            .replace('__VERSION__', () => JSON.stringify(hash.digest('hex').slice(0, 12)))
            .replace('__FILES__', () => JSON.stringify(files)),
        })
      },
    },
  }
}

export default defineConfig({
  // Relative base: works under any GitHub Pages repository name.
  base: './',
  // OneDrive can lock a cache inside the project folder.
  cacheDir: join(tmpdir(), 'cubelab-vite'),
  plugins: [react(), offline()],
  test: { testTimeout: 30000 },
})
