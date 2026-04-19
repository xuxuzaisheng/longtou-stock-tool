const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const STOCKS_FILE = path.join(__dirname, '../../data/stock_data.json');

// 获取连板票列表
router.get('/', (req, res) => {
  try {
    let stocks = [];

    if (fs.existsSync(STOCKS_FILE)) {
      const data = fs.readFileSync(STOCKS_FILE, 'utf8');
      stocks = JSON.parse(data);
    }

    res.json(stocks);
  } catch (error) {
    console.error('获取连板票数据失败:', error);
    res.status(500).json({ error: '获取数据失败' });
  }
});

// 获取个股详情
router.get('/:code', (req, res) => {
  const { code } = req.params;

  try {
    // 这里应该调用Python服务获取个股详情
    // 暂时返回模拟数据
    const mockData = {
      code,
      name: '测试股票',
      height: 3,
      themes: ['题材1', '题材2', '题材3'],
      basic: {
        open: 10.0,
        close: 10.2,
        high: 10.5,
        low: 9.5,
        change: 0.4,
        changePercent: 4.08
      },
      volume: {
        volume: 123456,
        amount: 12345678,
        turnover: 5.6,
       振幅: 10.2
      },
      valuation: {
        pe: 15.2,
        pb: 2.3
      }
    };

    res.json(mockData);
  } catch (error) {
    console.error('获取个股详情失败:', error);
    res.status(500).json({ error: '获取数据失败' });
  }
});

module.exports = router;