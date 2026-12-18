import app from './app.js';
import { closePool } from './config/db.js';
import env from './config/env.js';

const server = app.listen(env.port, () => {
  console.log(
    `[PPDB API] Server berjalan di http://localhost:${env.port} (mode: ${env.nodeEnv})`,
  );
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[PPDB API] Menerima sinyal ${signal}. Menutup server dan koneksi database...`);

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error('[PPDB API] Gagal menutup HTTP server:', serverErr);
    }
    try {
      await closePool();
      console.log('[PPDB API] Pool MySQL ditutup dengan aman.');
      process.exit(serverErr ? 1 : 0);
    } catch (dbErr) {
      console.error('[PPDB API] Gagal menutup pool MySQL:', dbErr);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
