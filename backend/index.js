const express = require('express');
const cors = require('cors');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3001;
const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:3002';

// 中间件
app.use(cors());
app.use(express.json());

// 数据存储路径
const DATA_DIR = path.join(__dirname, 'data');
const STOCKS_FILE = path.join(DATA_DIR, 'stock_data.json');
const MARKET_FILE = path.join(DATA_DIR, 'market_data.json');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 从Python服务获取连板票数据
async function fetchStocksFromPython() {
  const response = await axios.get(`${PYTHON_SERVICE_URL}/api/stocks`, { timeout: 30000 });
  return response.data;
}

// 从Python服务获取大盘数据
async function fetchMarketFromPython() {
  const response = await axios.get(`${PYTHON_SERVICE_URL}/api/market`, { timeout: 30000 });
  return response.data;
}

// 从Python服务获取个股详情
async function fetchStockDetail(code) {
  const response = await axios.get(`${PYTHON_SERVICE_URL}/api/stock/${code}`, { timeout: 30000 });
  return response.data;
}

// 保存数据到本地JSON文件
function saveDataToFile(data, filePath) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// 读取本地JSON文件
function readDataFromFile(filePath) {
  if (fs.existsSync(filePath)) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }
  return null;
}

// === API路由 ===

// 获取连板票列表
app.get('/api/stocks', async (req, res) => {
  try {
    // 优先返回本地缓存
    const localData = readDataFromFile(STOCKS_FILE);
    if (localData) {
      return res.json(localData);
    }
    // 无缓存则实时请求Python服务
    const data = await fetchStocksFromPython();
    saveDataToFile(data, STOCKS_FILE);
    res.json(data);
  } catch (error) {
    console.error('获取连板票数据失败:', error.message);
    res.status(500).json({ error: '获取连板票数据失败，请稍后再试' });
  }
});

// 获取个股详情
app.get('/api/stocks/:code', async (req, res) => {
  try {
    const data = await fetchStockDetail(req.params.code);
    res.json(data);
  } catch (error) {
    console.error('获取个股详情失败:', error.message);
    res.status(500).json({ error: '获取个股详情失败，请稍后再试' });
  }
});

// 获取大盘数据
app.get('/api/market', async (req, res) => {
  try {
    const localData = readDataFromFile(MARKET_FILE);
    if (localData) {
      return res.json(localData);
    }
    const data = await fetchMarketFromPython();
    saveDataToFile(data, MARKET_FILE);
    res.json(data);
  } catch (error) {
    console.error('获取大盘数据失败:', error.message);
    res.status(500).json({ error: '获取大盘数据失败，请稍后再试' });
  }
});

// 手动触发数据同步
app.post('/api/sync', async (req, res) => {
  try {
    const [stocksData, marketData] = await Promise.all([
      fetchStocksFromPython(),
      fetchMarketFromPython()
    ]);
    saveDataToFile(stocksData, STOCKS_FILE);
    saveDataToFile(marketData, MARKET_FILE);
    res.json({ message: '数据同步成功', stocksCount: stocksData.length });
  } catch (error) {
    console.error('数据同步失败:', error.message);
    res.status(500).json({ error: '数据同步失败' });
  }
});

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// === 定时任务：每日16:10收盘数据同步（仅周一~周五）===

let syncRetryCount = 0;
const MAX_RETRY = 1;

cron.schedule('10 16 * * 1-5', async () => {
  console.log('[定时任务] 开始执行16:10收盘数据同步...');
  syncRetryCount = 0;
  await syncWithRetry();
});

async function syncWithRetry() {
  try {
    const [stocksData, marketData] = await Promise.all([
      fetchStocksFromPython(),
      fetchMarketFromPython()
    ]);
    saveDataToFile(stocksData, STOCKS_FILE);
    saveDataToFile(marketData, MARKET_FILE);
    console.log('[定时任务] 收盘数据同步成功');
  } catch (error) {
    syncRetryCount++;
    console.error(`[定时任务] 第${syncRetryCount}次同步失败:`, error.message);

    if (syncRetryCount <= MAX_RETRY) {
      console.log('[定时任务] 60秒后重试...');
      setTimeout(syncWithRetry, 60000);
    } else {
      console.error('[定时任务] 当日同步失败，不再重试');
      // 记录错误日志到文件
      const logDir = path.join(__dirname, 'logs');
      if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
      fs.appendFileSync(
        path.join(logDir, 'sync_error.log'),
        `[${new Date().toISOString()}] 收盘同步失败: ${error.message}\n`
      );
    }
  }
}

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`后端服务器运行在端口 ${PORT}`);
  console.log(`Python服务地址: ${PYTHON_SERVICE_URL}`);
});

module.exports = app;