const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '../../logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

const logger = {
  info: (message) => {
    const logMessage = `[${new Date().toISOString()}] INFO: ${message}\n`;
    fs.appendFileSync(LOG_FILE, logMessage);
    console.log(logMessage.trim());
  },

  error: (message) => {
    const logMessage = `[${new Date().toISOString()}] ERROR: ${message}\n`;
    fs.appendFileSync(LOG_FILE, logMessage);
    console.error(logMessage.trim());
  },

  warn: (message) => {
    const logMessage = `[${new Date().toISOString()}] WARN: ${message}\n`;
    fs.appendFileSync(LOG_FILE, logMessage);
    console.warn(logMessage.trim());
  }
};

module.exports = logger;