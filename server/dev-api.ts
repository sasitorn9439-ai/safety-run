import type { Plugin } from 'vite';
import { announceVoice } from './announce-voice.js';
import { admin, dailyLeaderboard, finish, leaderboard, normId, start, wardrobe, type Reply } from './handlers.js';
import type { ServerResponse } from 'node:http';
import path from 'node:path';
import { createMemoryStore } from './memory-store.js';
import { createMemoryTourStore } from './tour-store.js';
import { tournament } from './tournament.js';

/**
 * Serves /api/* while `vite` is running, so the game works without Postgres: kept in memory and saved to .dev-data/store.json. Also stands in for Supabase Realtime
 * in the tournament (GET /api/relay is a server-sent event stream per room, POST /api/relay sends to it) and maps /tournament to its page.
 */
export function devApi(): Plugin {
  return {
    name: 'safety-run-dev-api',
    apply: 'serve',
    // the saved store changes on every run; the file watcher has no business with it
    config: () => ({ server: { watch: { ignored: ['**/.dev-data/**'] } } }),
    configureServer(server) {
      process.env.ADMIN_KEY ||= 'dev';
      const dataFile = path.join(server.config.root, '.dev-data', 'store.json');
      const store = createMemoryStore(dataFile), tours = createMemoryTourStore();
      const relay = new Map<string, Set<ServerResponse>>();
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname === '/announce') { req.url = '/announce.html' + url.search; return next(); }
        if (url.pathname === '/tournament') { req.url = '/tournament.html' + url.search; return next(); }
        if (url.pathname === '/api/relay' && req.method === 'GET') {
          const room = url.searchParams.get('room') || '';
          res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
          res.write(':ok\n\n');
          const set = relay.get(room) ?? new Set();
          relay.set(room, set.add(res));
          req.on('close', () => set.delete(res));
          return;
        }
        if (!url.pathname.startsWith('/api/')) return next();
        const send = (r: Reply) => {
          res.statusCode = r.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(r.body));
        };
        try {
          let body: Record<string, unknown> = {};
          if (req.method === 'POST') {
            const chunks: Buffer[] = [];
            for await (const c of req) chunks.push(c as Buffer);
            try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { /* empty body */ }
          }
          const ua = String(req.headers['user-agent'] || '');
          const route = url.pathname.slice(5);
          const post = req.method === 'POST';
          if (route === 'start' && post) return send(await start(store, body, ua));
          if (route === 'finish' && post) return send(await finish(store, body));
          if (route === 'admin' && post) return send(await admin(store, body));
          if (route === 'announce-voice' && post) return send(await announceVoice(store, body));
          if (route === 'wardrobe' && post) return send(await wardrobe(store, body));
          // local only: this route exists in the vite dev server, there is no api/ function for it, so production can't hand out boxes
          if (route === 'dev-boxes' && post) {
            await store.grantBoxes([normId(body.id)], Math.max(1, Math.min(100, Math.floor(Number(body.n) || 10))));
            return send(await wardrobe(store, { id: body.id }));
          }
          if (route === 'tournament' && post) return send(await tournament(store, tours, body));
          if (route === 'relay' && post) {
            for (const r of relay.get(String(body.room)) ?? []) r.write(`data: ${JSON.stringify(body.msg)}\n\n`);
            return send({ status: 200, body: {} });
          }
          if (route === 'leaderboard' && req.method === 'GET') return send(await leaderboard(store, url.searchParams.get('id')));
          if (route === 'daily' && req.method === 'GET') return send(await dailyLeaderboard(store, url.searchParams.get('id'), url.searchParams.get('day')));
          send({ status: 404, body: { error: 'not_found' } });
        } catch (e) {
          console.error(e);
          send({ status: 500, body: { error: 'server' } });
        }
      });
      server.config.logger.info(`  [dev-api] /api/* is served locally, saved in ${path.relative(server.config.root, dataFile)} (delete it to start over). Admin key: ${process.env.ADMIN_KEY}`);
    },
  };
}
