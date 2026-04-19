const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const MARKET_FILE = path.join(__dirname, '../../data/market_data.json');

// 获取大盘数据
router.get('/', (req, res) => {
  try {
    let marketData = {};

    if (fs.existsSync(MARKET_FILE)) {
      const data = fs.readFileSync(MARKET_FILE, 'utf8');
      marketData = JSON.parse(data);
    }

    res.json(marketData);
  } catch (error) {
    console.error('获取大盘数据失败:', error);
    res.status(500).json({ error: '获取数据失败' });
  }
});

module.exports = router;