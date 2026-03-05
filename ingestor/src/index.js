const cron = require('node-cron');
const config = require('./config');
const storage = require('./services/storage');
const emailService = require('./services/email');

async function runTasks() {
  console.log(`\n[${new Date().toISOString()}] Iniciando ciclo de ingesta...`);
  try {
    // 1. Ensure storage is initialized
    await storage.init();
    
    // 2. Fetch and process unseen emails
    await emailService.processUnseenEmails();
    
    console.log(`[${new Date().toISOString()}] Ciclo de ingesta finalizado.`);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Error en el ciclo de ingesta:`, err);
  }
}

async function start() {
  console.log('=== SoftRestaurant Ingestor Iniciado ===');
  console.log(`Cron schedule: ${config.cronSchedule}`);
  console.log(`Configurado para mailbox: ${config.imap.mailbox}`);
  
  // Run once immediately on startup
  await runTasks();

  // Schedule cron job
  cron.schedule(config.cronSchedule, async () => {
    await runTasks();
  });
}

// Global error handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

start();
