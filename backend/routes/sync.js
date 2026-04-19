const express = require('express');
const router = express.Router();
const axios = require('axios');
const { exec } = require('child_process');

// 手动同步数据
router.post('/', async (req, res) => {
  try {
    // 调用Python服务进行数据同步
    exec('python ../python-service/app.py', (error, stdout, stderr) => {
      if (error) {
        console.error(`执行Python脚本错误: ${error}`);
        return res.status(500).json({ error: '数据同步失败' });
      }

      console.log('Python脚本输出:', stdout);
      res.json({ message: '数据同步成功' });
    });
  } catch (error) {
    console.error('同步数据失败:', error);
    res.status(500).json({ error: '同步数据失败' });
  }
});

module.exports = router;