import { defineConfig } from 'vite';
import { openDatabase } from './server/database.js';
import { createApi } from './server/api.js';

function attachApi(server) {
  const db = openDatabase();
  server.middlewares.use(createApi(db));
  server.httpServer?.once('close', () => db.close());
}

export default defineConfig({
  plugins: [{ name: 'linden-court-api', configureServer: attachApi, configurePreviewServer: attachApi }],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});

