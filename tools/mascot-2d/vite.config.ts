import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { mascotVariant } from '../../src/render/flat/mascot-variant.js';

const OUT = resolve(import.meta.dirname, '../../assets/mascot-2d');
const LOW_POLY_OUT = resolve(import.meta.dirname, '../../assets/mascot-low-poly');

/** Dev-only: the baker writes each PNG and manifest to its sprite folder. */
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
          const lowPoly = request.searchParams.get('mascot') === 'low-poly';
          const variant = lowPoly ? mascotVariant(request.searchParams.get('variant')) : null;
          const root = lowPoly ? LOW_POLY_OUT : OUT;
          const file = variant ? resolve(root, 'options', variant, rel) : resolve(root, rel);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({ root: import.meta.dirname, plugins: [save()], server: { port: 5181 }, cacheDir: resolve(import.meta.dirname, '../../node_modules/.vite-mascot-2d') });
