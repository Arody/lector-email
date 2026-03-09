const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const crypto = require('crypto');
const config = require('../config');
const storage = require('./storage');
const pdfParser = require('./parser/pdf');
const excelParser = require('./parser/excel');

class EmailService {
  constructor() {
    this.client = new ImapFlow({
      host: config.imap.host,
      port: config.imap.port,
      secure: config.imap.tls,
      auth: {
        user: config.imap.user,
        pass: config.imap.pass
      },
      logger: false // Set to true for debugging IMAP
    });
  }

  async processUnseenEmails() {
    console.log('[EmailService] Conectando a IMAP...');
    try {
      await this.client.connect();
    } catch (err) {
      console.error('[EmailService] Error conectando a IMAP:', err.message);
      return;
    }

    let lock;
    try {
      console.log(`[EmailService] Seleccionando mailbox: ${config.imap.mailbox}`);
      lock = await this.client.getMailboxLock(config.imap.mailbox);

      // Search for messages from the specific sender with the target subject in the last 24 hours
      // We no longer rely on 'unseen: true' to avoid missing emails that were opened manually.
      // The idempotency check (storage.isProcessed) will prevent duplicate processing.
      const searchCriteria = { 
        since: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
          from: config.imap.sender,
          subject: config.imap.subject
      };
      
      const messages = [];
      try {
        for await (const message of this.client.fetch(searchCriteria, { envelope: true })) {
          messages.push(message);
        }
      } catch (err) {
        console.log('[EmailService] No se encontraron mensajes o hubo un error en la busqueda:', err.message);
      }

      console.log(`[EmailService] Encontrados ${messages.length} mensajes no leidos que coinciden con los criterios.`);

      for (const msg of messages) {
        const messageId = msg.envelope.messageId;
        const subject = msg.envelope.subject || '';
        const sender = msg.envelope.from && msg.envelope.from.length > 0 ? msg.envelope.from[0].address : '';
        
        console.log(`[EmailService] Procesando mensaje ${messageId} - ${subject}`);

        // Local strict verification
        if (!sender.toLowerCase().includes(config.imap.sender.toLowerCase()) || 
            !subject.toLowerCase().includes(config.imap.subject.toLowerCase())) {
             console.log(`[EmailService] Mensaje ${messageId} descartado por filtro estricto local.`);
             continue;
        }

        // 1. Idempotency Check
        if (await storage.isProcessed(messageId)) {
          console.log(`[EmailService] Mensaje ${messageId} ya fue procesado. Ignorando.`);
          continue;
        }

        // 2. Download full email source and parse attachments
        const parsedEmail = await this.downloadAndParseEmail(msg.seq);
        
        if (!parsedEmail) {
          console.log(`[EmailService] Error al descargar/parsear mensaje ${messageId}.`);
          continue;
        }

        const attachments = this.extractTargetAttachments(parsedEmail);

        if (!attachments) {
          console.log(`[EmailService] Mensaje ${messageId} descartado: No cumple con la regla de 1 PDF + 1 XLS/XLSX`);
          continue;
        }

        console.log(`[EmailService] Adjuntos extraídos para ${messageId}.`);

        // Parse Data
        let parsedData = null;
        let productsSold = [];
        try {
            parsedData = await pdfParser.parse(attachments.pdf.content);
            productsSold = await excelParser.parse(attachments.xls.content);
        } catch (err) {
            console.error(`[EmailService] Error parseando datos para ${messageId}:`, err);
            continue;
        }

        const businessDate = parsedData.businessDate || new Date().toISOString().split('T')[0];
        const hash = crypto.createHash('md5').update(messageId).digest('hex').substr(0, 6);
        const caja = (parsedData.meta.caja || 'Desconocida').replace(/[\s\/\\:]/g, '_');
        const turno = (parsedData.meta.turno || '0').replace(/[\s\/\\:]/g, '_');
        
        // Final unique Key
        const uniqueKey = `SR_${businessDate}_T${turno}_${caja}_${hash}`;

        // Guardar RAW files
        const pdfPath = await storage.saveRawFile(businessDate, uniqueKey, attachments.pdf.filename, attachments.pdf.content);
        const xlsPath = await storage.saveRawFile(businessDate, uniqueKey, attachments.xls.filename, attachments.xls.content);

        console.log(`[EmailService] Archivos RAW guardados en ${pdfPath} y ${xlsPath}`);

        // Construct Final JSON
        const finalJson = {
          uniqueKey: uniqueKey,
          email: { 
             messageId: messageId, 
             receivedAt: parsedEmail.date ? parsedEmail.date.toISOString() : new Date().toISOString() 
          },
          ...parsedData, // Inject businessDate, period, meta, totals, payments
          productsSold: productsSold, // Now contains { header, groups, summary }
          files: {
             pdfPath: pdfPath,
             xlsPath: xlsPath
          }
        };

        // Save JSON
        await storage.saveParsedJson(businessDate, uniqueKey, finalJson);
        console.log(`[EmailService] Reporte guardado y procesado exitosamente: ${uniqueKey}`);

        // Marcar correo como procesado
        await storage.markAsProcessed(messageId, uniqueKey);

        // Opcional: Marcar como leido en IMAP (imapflow lo hace por defecto si NO se agrega { unseen: true } en flag removal, pero podemos ser explícitos)
        // await this.client.messageFlagsAdd(msg.uid, ['\\Seen']);
      }

    } catch (err) {
      console.error('[EmailService] Error procesando correos:', err);
    } finally {
      if (lock) lock.release();
      await this.client.logout();
      console.log('[EmailService] Sesión IMAP cerrada.');
    }
  }

  async downloadAndParseEmail(seq) {
    try {
      const message = await this.client.fetchOne(seq, { source: true }, { uid: false });
      if (!message || !message.source) return null;
      
      const parsed = await simpleParser(message.source);
      return parsed;
    } catch (err) {
      console.error(`[EmailService] Error descargando seq ${seq}:`, err.message);
      return null;
    }
  }

  extractTargetAttachments(parsedEmail) {
    let pdf = null;
    let xls = null;

    for (const att of parsedEmail.attachments) {
      const filename = att.filename ? att.filename.toLowerCase() : '';
      if (filename.endsWith('.pdf')) {
        pdf = { filename: att.filename, content: att.content };
      } else if (filename.endsWith('.xls') || filename.endsWith('.xlsx')) {
        xls = { filename: att.filename, content: att.content };
      }
    }

    if (!pdf || !xls) return null; // Debe tener ambos

    return { pdf, xls };
  }
}

module.exports = new EmailService();
