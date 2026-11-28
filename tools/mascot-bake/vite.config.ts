import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const OUT = resolve(import.meta.dirname, '../../assets/mascot');
const LOW_POLY_OUT = resolve(import.meta.dirname, '../../assets/mascot-low-poly');

/** Dev-only: the baking page POSTs each PNG/JSON here and it lands in assets/mascot/. */
function save(): Plugin {
  return {
    name: 'mascot-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/save', (req, res) => {
        const request = new URL(req.url || '/', 'http://localhost');
        const rel = decodeURIComponent(request.pathname).replace(/^\/+/, '');
        if (req.method !== 'POST' || !/^[\w@.-]+(\/[\w@.-]+)*$/.test(rel) || rel.includes('..')) { res.statusCode = 400; res.end('bad path'); return; }
        const chunks: Buffer[] = [];
        req.on('data', c => chunks.push(c as Buffer));
        req.on('end', () => {
          const file = resolve(request.searchParams.get('mascot') === 'low-poly' ? LOW_POLY_OUT : OUT, rel);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({ root: import.meta.dirname, plugins: [save()], server: { port: 5180 }, cacheDir: resolve(import.meta.dirname, '../../node_modules/.vite-mascot') });
