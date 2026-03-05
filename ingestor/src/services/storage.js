const fs = require('fs/promises');
const path = require('path');
const config = require('../config');

class StorageService {
  constructor() {
    this.baseDir = path.resolve(__dirname, '..', config.dataDir);
    this.rawDir = path.join(this.baseDir, 'raw');
    this.parsedDir = path.join(this.baseDir, 'parsed');
    this.indexDir = path.join(this.baseDir, 'index');
    this.logsDir = path.join(this.baseDir, 'logs');
    this.indexFile = path.join(this.indexDir, 'processed.json');
  }

  async init() {
    // Ensure all required directories exist
    await fs.mkdir(this.rawDir, { recursive: true });
    await fs.mkdir(this.parsedDir, { recursive: true });
    await fs.mkdir(this.indexDir, { recursive: true });
    await fs.mkdir(this.logsDir, { recursive: true });

    // Ensure index file exists
    try {
      await fs.access(this.indexFile);
    } catch {
      await fs.writeFile(this.indexFile, JSON.stringify({ processed: {}, lastRun: null }, null, 2));
    }
  }

  async getIndex() {
    const data = await fs.readFile(this.indexFile, 'utf8');
    return JSON.parse(data);
  }

  async saveIndex(indexData) {
    await fs.writeFile(this.indexFile, JSON.stringify(indexData, null, 2));
  }

  async isProcessed(messageId) {
    const index = await this.getIndex();
    return !!index.processed[messageId];
  }

  async markAsProcessed(messageId, uniqueKey) {
    const index = await this.getIndex();
    index.processed[messageId] = {
      uniqueKey,
      processedAt: new Date().toISOString()
    };
    await this.saveIndex(index);
  }

  async saveRawFile(dateStr, uniqueKey, filename, buffer) {
    const dir = path.join(this.rawDir, dateStr, uniqueKey);
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, filename);
    await fs.writeFile(filePath, buffer);
    return filePath;
  }

  async saveParsedJson(dateStr, uniqueKey, data) {
    const dir = path.join(this.parsedDir, dateStr);
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, `${uniqueKey}.json`);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    return filePath;
  }
}

module.exports = new StorageService();
