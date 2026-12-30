import fs from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run build:site` makes the published site: Operator v2, Config Console and Driver app, served under /BlackBox/.
// A static host has no router, so each part gets its own copy of the page and 404.html opens the deeper links.
const sitePages = {
  name: 'site-pages',
  closeBundle() {
    for (const p of ['admin', 'config', 'driver']) { fs.mkdirSync(`dist-site/${p}`, { recursive: true }); fs.copyFileSync('dist-site/index.html', `dist-site/${p}/index.html`) }
    fs.copyFileSync('dist-site/index.html', 'dist-site/404.html')
    fs.writeFileSync('dist-site/.nojekyll', '')
  },
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'site' ? [sitePages] : [])],
  ...(mode === 'site' ? { base: '/BlackBox/', build: { outDir: 'dist-site' } } : {}),
  server: { port: 5181 },
}))
