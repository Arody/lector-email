const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const config = require('../config');
const storage = require('./storage');
const pdfParser = require('./parser/pdf');
const excelParser = require('./parser/excel');

const BATCH_SIZE = 5;
const DELAY_BETWEEN_BATCHES_MS = 3000;
const DELAY_BETWEEN_EMAILS_MS = 500;

class BackfillService {
  constructor() {
    this.progressFile = path.resolve(__dirname, '..', config.dataDir, 'index', 'backfill_progress.json');
    this.running = false;
  }

  async getProgress() {
    try {
      const data = await fs.readFile(this.progressFile, 'utf8');
      return JSON.parse(data);
    } catch {
      return { status: 'idle', total: 0, processed: 0, skipped: 0, errors: 0, startedAt: null, lastUpdate: null };
    }
  }

  async saveProgress(progress) {
    progress.lastUpdate = new Date().toISOString();
    await fs.writeFile(this.progressFile, JSON.stringify(progress, null, 2));
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async run(options = {}) {
    if (this.running) {
      console.log('[Backfill] Ya hay un proceso de backfill en ejecución.');
      return { error: 'already_running' };
    }

    this.running = true;
    await storage.init();

    const progress = {
      status: 'connecting',
      total: 0,
      processed: 0,
      skipped: 0,
      errors: 0,
      startedAt: new Date().toISOString(),
      lastUpdate: null
    };
    await this.saveProgress(progress);

    const client = new ImapFlow({
      host: config.imap.host,
      port: config.imap.port,
      secure: config.imap.tls,
      auth: { user: config.imap.user, pass: config.imap.pass },
      logger: false
    });

    try {
      console.log('[Backfill] Conectando a IMAP...');
      await client.connect();
      
      const lock = await client.getMailboxLock(config.imap.mailbox);

      try {
        // Search ALL messages (not just unseen) matching sender + subject
        const searchCriteria = {
          from: config.imap.sender,
          subject: config.imap.subject
        };

        if (options.startDate) {
          searchCriteria.since = new Date(options.startDate);
          console.log(`[Backfill] Filtrando correos DESDE: ${options.startDate}`);
        }

        if (options.endDate) {
          const end = new Date(options.endDate);
          end.setDate(end.getDate() + 1); // before is strictly less than, so add 1 day to include the end date
          searchCriteria.before = end;
          console.log(`[Backfill] Filtrando correos HASTA: ${options.endDate}`);
        }
        
        console.log('[Backfill] Buscando todos los correos que coincidan...');
        progress.status = 'searching';
        await this.saveProgress(progress);

        // Collect all message UIDs first
        const allMessages = [];
        try {
          for await (const message of client.fetch(searchCriteria, { envelope: true })) {
            allMessages.push(message);
          }
        } catch (err) {
          console.log('[Backfill] Error buscando:', err.message);
        }

        progress.total = allMessages.length;
        progress.status = 'processing';
        await this.saveProgress(progress);
        console.log(`[Backfill] Total de correos encontrados: ${allMessages.length}. Procesando en lotes de ${BATCH_SIZE}...`);

        // Process in batches
        for (let batchStart = 0; batchStart < allMessages.length; batchStart += BATCH_SIZE) {
          const batch = allMessages.slice(batchStart, batchStart + BATCH_SIZE);
          const batchNum = Math.floor(batchStart / BATCH_SIZE) + 1;
          const totalBatches = Math.ceil(allMessages.length / BATCH_SIZE);
          console.log(`\n[Backfill] === Lote ${batchNum}/${totalBatches} (${batch.length} correos) ===`);

          for (const msg of batch) {
            const messageId = msg.envelope.messageId;
            const subject = msg.envelope.subject || '';
            const sender = msg.envelope.from && msg.envelope.from.length > 0 ? msg.envelope.from[0].address : '';

            // Local strict verification
            if (!sender.toLowerCase().includes(config.imap.sender.toLowerCase()) ||
                !subject.toLowerCase().includes(config.imap.subject.toLowerCase())) {
              progress.skipped++;
              await this.saveProgress(progress);
              continue;
            }

            // Idempotency check
            if (await storage.isProcessed(messageId)) {
              console.log(`  [Skip] ${messageId} ya procesado.`);
              progress.skipped++;
              await this.saveProgress(progress);
              continue;
            }

            try {
              // Download & parse full email
              const raw = await client.fetchOne(msg.uid, { source: true });
              if (!raw || !raw.source) {
                progress.errors++;
                await this.saveProgress(progress);
                continue;
              }

              const parsedEmail = await simpleParser(raw.source);
              
              // Extract attachments
              let pdf = null, xls = null;
              for (const att of (parsedEmail.attachments || [])) {
                const fn = att.filename ? att.filename.toLowerCase() : '';
                if (fn.endsWith('.pdf')) pdf = { filename: att.filename, content: att.content };
                else if (fn.endsWith('.xls') || fn.endsWith('.xlsx')) xls = { filename: att.filename, content: att.content };
              }

              if (!pdf || !xls) {
                console.log(`  [Skip] ${messageId} no tiene PDF+XLS`);
                progress.skipped++;
                await this.saveProgress(progress);
                continue;
              }

              // Parse data
              const parsedData = await pdfParser.parse(pdf.content);
              const productsSold = await excelParser.parse(xls.content);

              const businessDate = parsedData.businessDate || new Date().toISOString().split('T')[0];
              const hash = crypto.createHash('md5').update(messageId).digest('hex').substr(0, 6);
              const caja = (parsedData.meta.caja || 'Desconocida').replace(/[\s\/\\:]/g, '_');
              const turno = (parsedData.meta.turno || '0').replace(/[\s\/\\:]/g, '_');
              const uniqueKey = `SR_${businessDate}_T${turno}_${caja}_${hash}`;

              // Save RAW files
              const pdfPath = await storage.saveRawFile(businessDate, uniqueKey, pdf.filename, pdf.content);
              const xlsPath = await storage.saveRawFile(businessDate, uniqueKey, xls.filename, xls.content);

              // Construct & save JSON
              const finalJson = {
                uniqueKey,
                email: { messageId, receivedAt: parsedEmail.date ? parsedEmail.date.toISOString() : new Date().toISOString() },
                ...parsedData,
                productsSold,
                files: { pdfPath, xlsPath }
              };

              await storage.saveParsedJson(businessDate, uniqueKey, finalJson);
              await storage.markAsProcessed(messageId, uniqueKey);

              progress.processed++;
              await this.saveProgress(progress);
              console.log(`  [OK] ${uniqueKey}`);

            } catch (err) {
              console.error(`  [Error] ${messageId}:`, err.message);
              progress.errors++;
              await this.saveProgress(progress);
            }

            // Small delay between individual emails
            await this.sleep(DELAY_BETWEEN_EMAILS_MS);
          }

          // Larger delay between batches to not overload the server
          if (batchStart + BATCH_SIZE < allMessages.length) {
            console.log(`[Backfill] Pausa de ${DELAY_BETWEEN_BATCHES_MS / 1000}s antes del siguiente lote...`);
            await this.sleep(DELAY_BETWEEN_BATCHES_MS);
          }
        }

        progress.status = 'completed';
        await this.saveProgress(progress);
        console.log(`\n[Backfill] ¡Completado! Procesados: ${progress.processed}, Omitidos: ${progress.skipped}, Errores: ${progress.errors}`);

      } finally {
        lock.release();
      }

    } catch (err) {
      console.error('[Backfill] Error crítico:', err);
      const p = await this.getProgress();
      p.status = 'error';
      p.errorMessage = err.message;
      await this.saveProgress(p);
    } finally {
      await client.logout();
      this.running = false;
    }
  }
}

module.exports = new BackfillService();
