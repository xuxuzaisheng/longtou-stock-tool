# 龙头战法工具 - 后端

## 项目概述
这是一个基于Node.js的龙头战法工具后端API，提供数据接口服务。

## 技术栈
- Node.js 18+
- Express
- CORS
- Axios

## 功能特性
- 提供连板票数据API
- 提供大盘数据API
- 数据同步接口
- 错误处理和日志记录

## 部署说明（Replit）
1. 在Replit中创建新项目
2. 上传此目录的所有文件
3. 运行命令：`npm install`
4. 运行命令：`node index.js`
5. 应用将在端口3001启动

## API接口
- `GET /api/stocks` - 获取连板票列表
- `GET /api/market` - 获取大盘数据
- `POST /api/sync` - 手动同步数据

## 数据存储
- 数据存储在`../data/`目录
- 连板票数据：`stock_data.json`
- 大盘数据：`market_data.json`

## 错误处理
- 前端请求重试：3次，间隔3秒
- 后端定时任务重试：60秒间隔，当日最多2次
- 详细的错误日志记录

## 注意事项
- 确保Python服务已正确配置
- CORS已全局启用
- 数据同步通过调用Python服务实现