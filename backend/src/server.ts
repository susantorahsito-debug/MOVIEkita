import { createApp } from './app';
import { env } from './config/env';
import { releaseExpiredSeatHolds } from './modules/bookings/seatHold.util';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`[MOVIEkita API] Running on http://localhost:${env.port} (${env.nodeEnv})`);
});

// Background worker: release expired seat holds every 60 seconds
const holdCleanupTimer = setInterval(async () => {
  try {
    const released = await releaseExpiredSeatHolds();
    if (released > 0) {
      console.info(`[SeatHoldWorker] Released ${released} expired seat hold(s).`);
    }
  } catch {
    // Ignore transient DB disconnect errors during local startup
  }
}, 60_000);

holdCleanupTimer.unref();

process.on('SIGTERM', () => {
  clearInterval(holdCleanupTimer);
  server.close();
});
