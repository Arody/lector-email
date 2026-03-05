/**
 * Standalone backfill runner.
 * Can be spawned as a child process from the admin API.
 * Usage:  node src/backfill-runner.js
 */
require('dotenv').config();
const storage = require('./services/storage');
const backfillService = require('./services/backfill');

async function main() {
  console.log('=== SoftRestaurant Backfill Runner ===');
  await storage.init();
  await backfillService.run();
  console.log('=== Backfill Runner Finalizado ===');
  process.exit(0);
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

main();
