require('dotenv').config();

module.exports = {
  imap: {
    host: process.env.IMAP_HOST,
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    user: process.env.IMAP_USER,
    pass: process.env.IMAP_PASS,
    tls: process.env.IMAP_TLS === 'true',
    mailbox: process.env.IMAP_MAILBOX || 'INBOX',
    sender: process.env.IMAP_SENDER || 'kadmielrestaurantesc@gmail.com',
    subject: process.env.IMAP_SUBJECT || 'Corte',
  },
  dataDir: process.env.DATA_DIR || '../data/softrestaurant',
  cronSchedule: process.env.CRON_SCHEDULE || '*/30 * * * *',
  cutoffHour: process.env.CUTOFF_HOUR || '06:00'
};
