import os
import json
import logging
from datetime import datetime
from flask import Flask, jsonify, request
import akshare as ak
import pandas as pd

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

if not os.path.exists(DATA_DIR):
    os.makedirs(DATA_DIR)


def safe_float(val):
    """安全转换浮点数"""
    try:
        return float(val)
    except (ValueError, TypeError):
        return 0.0


def get_limit_up_stocks():
    """获取连板票数据"""
    try:
        logger.info("开始获取连板票数据...")

        # 获取涨停板数据
        try:
            df = ak.stock_zt_pool_em(date=datetime.now().strftime('%Y%m%d'))
        except Exception:
            # 涨停池接口失败时，使用全量A股筛选
            df = ak.stock_zh_a_spot_em()
            df = df[df['涨跌幅'] >= 9.5]

        stocks = []
        for _, row in df.iterrows():
            stock = {
                'code': str(row.get('代码', '')),
                'name': str(row.get('名称', '')),
                'height': 1,  # 默认首板
                'themes': []
            }

            # 尝试获取题材信息
            try:
                theme_str = str(row.get('所属行业', ''))
                if theme_str and theme_str != 'nan':
                    stock['themes'] = [t.strip() for t in theme_str.split('+')[:3]]
                else:
                    stock['themes'] = ['未分类']
            except Exception:
                stock['themes'] = ['未分类']

            # 尝试获取连板高度
            try:
                height = row.get('连板数', None)
                if height and str(height) != 'nan':
                    stock['height'] = int(height)
            except Exception:
                pass

            stocks.append(stock)

        # 按连板高度降序排序
        stocks.sort(key=lambda x: x['height'], reverse=True)

        logger.info(f"成功获取 {len(stocks)} 只连板票")
        return stocks

    except Exception as e:
        logger.error(f"获取连板票数据失败: {str(e)}")
        raise


def get_market_data(days=60):
    """获取大盘数据（上证指数）"""
    try:
        logger.info("开始获取大盘数据...")

        df = ak.stock_zh_index_daily(symbol="sh000001")

        # 取最近N天数据
        df = df.tail(days)

        market_data = {
            'index': '上证指数',
            'updateTime': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'dates': df['date'].astype(str).tolist(),
            'kline': []
        }

        for _, row in df.iterrows():
            kline_item = {
                'date': str(row['date']),
                'open': safe_float(row['open']),
                'close': safe_float(row['close']),
                'high': safe_float(row['high']),
                'low': safe_float(row['low']),
                'volume': safe_float(row['volume'])
            }
            market_data['kline'].append(kline_item)

        logger.info(f"成功获取 {len(market_data['kline'])} 天大盘数据")
        return market_data

    except Exception as e:
        logger.error(f"获取大盘数据失败: {str(e)}")
        raise


def get_stock_detail(code):
    """获取个股详情"""
    try:
        logger.info(f"开始获取个股详情: {code}")

        # 获取个股实时行情
        spot_df = ak.stock_zh_a_spot_em()
        stock_row = spot_df[spot_df['代码'] == code]

        if stock_row.empty:
            return {'error': '未找到该股票'}

        row = stock_row.iloc[0]

        detail = {
            'code': code,
            'name': str(row.get('名称', '')),
            'updateTime': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'basic': {
                'open': safe_float(row.get('今开', 0)),
                'lastClose': safe_float(row.get('昨收', 0)),
                'high': safe_float(row.get('最高', 0)),
                'low': safe_float(row.get('最低', 0)),
                'price': safe_float(row.get('最新价', 0)),
                'change': safe_float(row.get('涨跌额', 0)),
                'changePercent': safe_float(row.get('涨跌幅', 0)),
            },
            'volume': {
                'volume': safe_float(row.get('成交量', 0)),
                'amount': safe_float(row.get('成交额', 0)),
                'turnover': safe_float(row.get('换手率', 0)),
                'amplitude': safe_float(row.get('振幅', 0)),
            },
            'valuation': {
                'pe': safe_float(row.get('市盈率-动态', 0)),
                'pb': safe_float(row.get('市净率', 0)),
            },
            'themes': str(row.get('所属行业', '未分类')).split('+')[:3],
            'height': 1
        }

        # 获取日K线数据
        try:
            kline_df = ak.stock_zh_a_hist(symbol=code, period="daily", adjust="qfq")
            kline_df = kline_df.tail(60)

            detail['kline'] = {
                'daily': []
            }

            for _, krow in kline_df.iterrows():
                detail['kline']['daily'].append({
                    'date': str(krow.get('日期', '')),
                    'open': safe_float(krow.get('开盘', 0)),
                    'close': safe_float(krow.get('收盘', 0)),
                    'high': safe_float(krow.get('最高', 0)),
                    'low': safe_float(krow.get('最低', 0)),
                    'volume': safe_float(krow.get('成交量', 0)),
                })

            # 获取周K线
            try:
                week_df = ak.stock_zh_a_hist(symbol=code, period="weekly", adjust="qfq")
                week_df = week_df.tail(30)
                detail['kline']['weekly'] = []
                for _, krow in week_df.iterrows():
                    detail['kline']['weekly'].append({
                        'date': str(krow.get('日期', '')),
                        'open': safe_float(krow.get('开盘', 0)),
                        'close': safe_float(krow.get('收盘', 0)),
                        'high': safe_float(krow.get('最高', 0)),
                        'low': safe_float(krow.get('最低', 0)),
                        'volume': safe_float(krow.get('成交量', 0)),
                    })
            except Exception:
                detail['kline']['weekly'] = []

            # 获取月K线
            try:
                month_df = ak.stock_zh_a_hist(symbol=code, period="monthly", adjust="qfq")
                month_df = month_df.tail(24)
                detail['kline']['monthly'] = []
                for _, krow in month_df.iterrows():
                    detail['kline']['monthly'].append({
                        'date': str(krow.get('日期', '')),
                        'open': safe_float(krow.get('开盘', 0)),
                        'close': safe_float(krow.get('收盘', 0)),
                        'high': safe_float(krow.get('最高', 0)),
                        'low': safe_float(krow.get('最低', 0)),
                        'volume': safe_float(krow.get('成交量', 0)),
                    })
            except Exception:
                detail['kline']['monthly'] = []

        except Exception as e:
            logger.warning(f"获取K线数据失败: {str(e)}")
            detail['kline'] = {'daily': [], 'weekly': [], 'monthly': []}

        logger.info(f"成功获取个股详情: {code}")
        return detail

    except Exception as e:
        logger.error(f"获取个股详情失败: {str(e)}")
        raise


def save_data_to_file(data, filename):
    """保存数据到文件"""
    try:
        filepath = os.path.join(DATA_DIR, filename)
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        logger.info(f"数据已保存到 {filepath}")
    except Exception as e:
        logger.error(f"保存数据失败: {str(e)}")


# === Flask路由 ===

@app.route('/api/stocks', methods=['GET'])
def api_stocks():
    """获取连板票数据"""
    try:
        stocks_data = get_limit_up_stocks()
        save_data_to_file(stocks_data, 'stock_data.json')
        return jsonify(stocks_data)
    except Exception as e:
        logger.error(f"API请求失败: {str(e)}")
        return jsonify({'error': '获取连板票数据失败'}), 500


@app.route('/api/market', methods=['GET'])
def api_market():
    """获取大盘数据"""
    try:
        market_data = get_market_data()
        save_data_to_file(market_data, 'market_data.json')
        return jsonify(market_data)
    except Exception as e:
        logger.error(f"API请求失败: {str(e)}")
        return jsonify({'error': '获取大盘数据失败'}), 500


@app.route('/api/stock/<code>', methods=['GET'])
def api_stock_detail(code):
    """获取个股详情"""
    try:
        detail = get_stock_detail(code)
        return jsonify(detail)
    except Exception as e:
        logger.error(f"API请求失败: {str(e)}")
        return jsonify({'error': '获取个股详情失败'}), 500


@app.route('/api/sync', methods=['POST'])
def api_sync():
    """手动同步所有数据"""
    try:
        logger.info("开始同步数据...")

        stocks_data = get_limit_up_stocks()
        save_data_to_file(stocks_data, 'stock_data.json')

        market_data = get_market_data()
        save_data_to_file(market_data, 'market_data.json')

        logger.info("数据同步完成")
        return jsonify({'message': '数据同步成功', 'stocksCount': len(stocks_data)})
    except Exception as e:
        logger.error(f"数据同步失败: {str(e)}")
        return jsonify({'error': '数据同步失败'}), 500


@app.route('/api/health', methods=['GET'])
def api_health():
    """健康检查"""
    return jsonify({'status': 'ok', 'timestamp': datetime.now().isoformat()})


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3002))
    app.run(host='0.0.0.0', port=port)