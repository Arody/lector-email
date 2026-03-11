const config = require('./config');
const storage = require('./services/storage');
const emailService = require('./services/email');

async function start() {
  console.log('=== SoftRestaurant Ingestor Iniciado ===');
  console.log(`Configurado para escucha activa en mailbox: ${config.imap.mailbox}`);
  
  // 1. Ensure storage is initialized
  await storage.init();

  // 2. Start the IMAP IDLE listener
  await emailService.startListener();
}

// Global error handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

start();
