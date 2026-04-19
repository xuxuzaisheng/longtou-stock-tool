import React, { useState, useEffect, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import './App.css';

const API_BASE = process.env.REACT_APP_API_BASE || '';

// 请求重试封装
async function fetchWithRetry(url, retries = 2, delay = 3000) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// === 主页面 ===
function HomePage({ onSelectStock }) {
  const [stocks, setStocks] = useState([]);
  const [marketData, setMarketData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [stocksRes, marketRes] = await Promise.all([
        fetchWithRetry(`${API_BASE}/api/stocks`),
        fetchWithRetry(`${API_BASE}/api/market`)
      ]);
      setStocks(stocksRes);
      setMarketData(marketRes);
    } catch (err) {
      setError('数据获取失败，请稍后再试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // 30分钟轮询
  useEffect(() => {
    const timer = setInterval(loadData, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadData]);

  if (loading) return <div className="flex items-center justify-center h-screen text-gray-500">加载中...</div>;
  if (error) return <div className="error-box">{error}</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onRefresh={loadData} />
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            <StockTable stocks={stocks} onSelect={onSelectStock} />
          </div>
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow p-4">
              <h2 className="text-sm font-medium text-gray-700 mb-3">上证指数</h2>
              <MarketKLine data={marketData} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// === 头部导航 ===
function Header({ onRefresh }) {
  const [syncing, setSyncing] = useState(false);
  return (
    <header className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 flex justify-between items-center h-14">
        <h1 className="text-lg font-semibold text-gray-900">龙头战法</h1>
        <button
          onClick={async () => { setSyncing(true); await onRefresh(); setSyncing(false); }}
          className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
          disabled={syncing}
        >
          {syncing ? '同步中...' : '刷新数据'}
        </button>
      </div>
    </header>
  );
}

// === 连板票表格 ===
function StockTable({ stocks, onSelect }) {
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ? stocks : stocks.filter(s => {
    if (filter === '1') return s.height === 1;
    if (filter === '2') return s.height === 2;
    return s.height >= 3;
  });

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-sm font-medium text-gray-700">连板票列表</h2>
        <div className="flex gap-2">
          {['all', '1', '2', '3+'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2 py-1 text-xs rounded ${filter === f ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {f === 'all' ? '全部' : f === '3+' ? '3板+' : f + '板'}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-gray-500 text-xs">
              <th className="py-2 text-left font-medium">名称</th>
              <th className="py-2 text-left font-medium">连板高度</th>
              <th className="py-2 text-left font-medium">题材</th>
              <th className="py-2 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(stock => (
              <tr key={stock.code} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="py-2.5 font-medium text-gray-900">{stock.name}</td>
                <td className="py-2.5">
                  <span className={`px-1.5 py-0.5 text-xs rounded font-medium
                    ${stock.height >= 5 ? 'bg-red-100 text-red-700' :
                      stock.height >= 3 ? 'bg-orange-100 text-orange-700' :
                      stock.height >= 2 ? 'bg-yellow-100 text-yellow-700' :
                      'bg-green-100 text-green-700'}`}>
                    {stock.height}板
                  </span>
                </td>
                <td className="py-2.5 text-gray-500">
                  {stock.themes.slice(0, 3).map((t, i) => (
                    <span key={i} className="inline-block mr-1 px-1.5 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                      {t}
                    </span>
                  ))}
                </td>
                <td className="py-2.5 text-right">
                  <button onClick={() => onSelect(stock.code, stock.name)}
                    className="text-blue-500 hover:text-blue-700 text-xs">详情</button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan="4" className="py-8 text-center text-gray-400">暂无数据</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// === 大盘K线图 ===
function MarketKLine({ data }) {
  if (!data || !data.kline || data.kline.length === 0) {
    return <div className="text-center text-gray-400 py-8 text-sm">暂无数据</div>;
  }

  const dates = data.kline.map(k => k.date);
  const klineData = data.kline.map(k => [k.open, k.close, k.low, k.high]);
  const volumes = data.kline.map(k => k.volume);

  const option = {
    animation: false,
    grid: [
      { left: '10%', right: '5%', top: '5%', height: '55%' },
      { left: '10%', right: '5%', top: '68%', height: '25%' }
    ],
    xAxis: [
      { type: 'category', data: dates, gridIndex: 0, axisLabel: { show: false } },
      { type: 'category', data: dates, gridIndex: 1, axisLabel: { fontSize: 9, rotate: 45 } }
    ],
    yAxis: [
      { type: 'value', gridIndex: 0, scale: true, splitLine: { lineStyle: { type: 'dashed' } } },
      { type: 'value', gridIndex: 1, scale: true, splitLine: { show: false } }
    ],
    series: [
      {
        name: 'K线',
        type: 'candlestick',
        data: klineData,
        xAxisIndex: 0,
        yAxisIndex: 0,
        itemStyle: { color: '#ef4444', color0: '#22c55e', borderColor: '#ef4444', borderColor0: '#22c55e' }
      },
      {
        name: '成交量',
        type: 'bar',
        data: volumes,
        xAxisIndex: 1,
        yAxisIndex: 1,
        itemStyle: { color: '#94a3b8' }
      }
    ],
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    dataZoom: [{ type: 'inside', xAxisIndex: [0, 1], start: 60, end: 100 }]
  };

  return <ReactECharts option={option} style={{ height: '320px' }} />;
}

// === 个股详情页 ===
function StockDetailPage({ code, name, onBack }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [klinePeriod, setKlinePeriod] = useState('daily');

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchWithRetry(`${API_BASE}/api/stocks/${code}`);
        setDetail(data);
      } catch (err) {
        setError('获取个股详情失败');
      } finally {
        setLoading(false);
      }
    })();
  }, [code]);

  if (loading) return <div className="flex items-center justify-center h-screen text-gray-500">加载中...</div>;
  if (error) return <div className="error-box">{error}</div>;
  if (!detail) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 flex items-center h-14">
          <button onClick={onBack} className="mr-4 text-gray-500 hover:text-gray-700 text-sm">&larr; 返回</button>
          <h1 className="text-lg font-semibold text-gray-900">{name} ({code})</h1>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* 基础信息 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            ['今开', detail.basic.open], ['昨收', detail.basic.lastClose],
            ['最高', detail.basic.high], ['最低', detail.basic.low],
            ['最新价', detail.basic.price], ['涨跌', detail.basic.change],
            ['涨跌幅', detail.basic.changePercent + '%']
          ].map(([label, val]) => (
            <div key={label} className="bg-white rounded-lg shadow p-3">
              <div className="text-xs text-gray-500">{label}</div>
              <div className={`text-sm font-medium mt-1 ${label === '涨跌幅' || label === '涨跌' ? (val >= 0 ? 'text-red-500' : 'text-green-500') : 'text-gray-900'}`}>
                {val}
              </div>
            </div>
          ))}
        </div>

        {/* 量能 + 估值 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            ['成交量', detail.volume.volume], ['成交额', detail.volume.amount],
            ['换手率', detail.volume.turnover + '%'], ['振幅', detail.volume.amplitude + '%'],
            ['PE', detail.valuation.pe], ['PB', detail.valuation.pb],
            ['连板', detail.height + '板'], ['题材', detail.themes.join(' / ')]
          ].map(([label, val]) => (
            <div key={label} className="bg-white rounded-lg shadow p-3">
              <div className="text-xs text-gray-500">{label}</div>
              <div className="text-sm font-medium text-gray-900 mt-1 truncate">{val}</div>
            </div>
          ))}
        </div>

        {/* K线图 */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-medium text-gray-700">K线图</h2>
            <div className="flex gap-2">
              {['daily', 'weekly', 'monthly'].map(p => (
                <button key={p} onClick={() => setKlinePeriod(p)}
                  className={`px-2 py-1 text-xs rounded ${klinePeriod === p ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'}`}>
                  {p === 'daily' ? '日K' : p === 'weekly' ? '周K' : '月K'}
                </button>
              ))}
            </div>
          </div>
          <StockKLine data={detail.kline} period={klinePeriod} />
        </div>
      </main>
    </div>
  );
}

// === 个股K线图 ===
function StockKLine({ data, period }) {
  const klineList = data[period] || [];
  if (klineList.length === 0) {
    return <div className="text-center text-gray-400 py-8 text-sm">暂无K线数据</div>;
  }

  const dates = klineList.map(k => k.date);
  const klineData = klineList.map(k => [k.open, k.close, k.low, k.high]);
  const volumes = klineList.map(k => k.volume);

  const option = {
    animation: false,
    grid: [
      { left: '8%', right: '3%', top: '5%', height: '55%' },
      { left: '8%', right: '3%', top: '68%', height: '22%' }
    ],
    xAxis: [
      { type: 'category', data: dates, gridIndex: 0, axisLabel: { show: false } },
      { type: 'category', data: dates, gridIndex: 1, axisLabel: { fontSize: 9, rotate: 45 } }
    ],
    yAxis: [
      { type: 'value', gridIndex: 0, scale: true, splitLine: { lineStyle: { type: 'dashed' } } },
      { type: 'value', gridIndex: 1, scale: true, splitLine: { show: false } }
    ],
    series: [
      {
        name: 'K线', type: 'candlestick', data: klineData,
        xAxisIndex: 0, yAxisIndex: 0,
        itemStyle: { color: '#ef4444', color0: '#22c55e', borderColor: '#ef4444', borderColor0: '#22c55e' }
      },
      {
        name: '成交量', type: 'bar', data: volumes,
        xAxisIndex: 1, yAxisIndex: 1,
        itemStyle: { color: '#94a3b8' }
      }
    ],
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    dataZoom: [{ type: 'inside', xAxisIndex: [0, 1], start: 50, end: 100 }]
  };

  return <ReactECharts option={option} style={{ height: '400px' }} />;
}

// === 主应用（路由） ===
function App() {
  const [page, setPage] = useState('home');
  const [selectedStock, setSelectedStock] = useState({ code: '', name: '' });

  const goToDetail = (code, name) => {
    setSelectedStock({ code, name });
    setPage('detail');
  };

  const goToHome = () => setPage('home');

  return page === 'home'
    ? <HomePage onSelectStock={goToDetail} />
    : <StockDetailPage code={selectedStock.code} name={selectedStock.name} onBack={goToHome} />;
}

export default App;