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

  // Parse command line arguments
  // Example: node src/backfill-runner.js --start 2026-03-01 --end 2026-03-05
  const args = process.argv.slice(2);
  let startDate = null;
  let endDate = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--start' && args[i + 1]) {
      startDate = args[i + 1];
    } else if (args[i] === '--end' && args[i + 1]) {
      endDate = args[i + 1];
    }
  }

  if (startDate) console.log(`Start Date: ${startDate}`);
  if (endDate) console.log(`End Date: ${endDate}`);

  await storage.init();
  await backfillService.run({ startDate, endDate });
  console.log('=== Backfill Runner Finalizado ===');
  process.exit(0);
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

main();
