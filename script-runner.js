'use strict';

// 销售订单处理工具的无头复刻逻辑。
// 规则（与 销售订单处理工具.exe 一致）：
// 1. 寄售平台只保留 Stadium Goods / STOCKX / SURGE / TikTok Shop（大小写不敏感）
// 2. KNET 订单状态：SURGE、TikTok Shop 全部保留；STOCKX、Stadium Goods 只保留 need_to_ship / did_not_ship
// 3. 在「出库时间」和「平台账户」之间插入「承运商」列，按 trackingCode 长度映射：
//    10 -> DHL, 22 -> USPS, 12 -> FEDEX, 18 -> UPS
// 结果写入 workbench/output/原名_处理后.xlsx

const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const KEEP_PLATFORMS = ['stadium goods', 'stockx', 'surge', 'tiktok shop'];
const OPEN_PLATFORMS = ['surge', 'tiktok shop'];
const KEEP_STATUS = ['need_to_ship', 'did_not_ship'];
const CARRIER_BY_LENGTH = { 10: 'DHL', 22: 'USPS', 12: 'FEDEX', 18: 'UPS' };

function isKept(row) {
  const platform = String(row['寄售平台'] || '').trim().toLowerCase();
  if (KEEP_PLATFORMS.indexOf(platform) < 0) return false;
  if (OPEN_PLATFORMS.indexOf(platform) >= 0) return true;
  const status = String(row['KNET订单状态'] || '').trim().toLowerCase();
  return KEEP_STATUS.indexOf(status) >= 0;
}

function carrierFor(row) {
  const code = String(row['trackingCode'] == null ? '' : row['trackingCode']).trim();
  return CARRIER_BY_LENGTH[code.length] || '';
}

// 原脚本会把价格类字段写成数值单元格，其余（订单号、尺码、trackingCode 等）保持文本。
const NUMERIC_FIELDS = ['销售价格', 'Knet到手价', '服务费', '商家到手价', '成本', '预估利润'];
function normalizeValue(header, value) {
  if (NUMERIC_FIELDS.indexOf(header) < 0) return value;
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return value;
}

function runSalesOrder(inputPath, outputDir) {
  if (!inputPath || !fs.existsSync(inputPath)) throw new Error('输入文件不存在：' + inputPath);
  fs.mkdirSync(outputDir, { recursive: true });

  const workbook = XLSX.readFile(inputPath, { cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('输入文件没有工作表');
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
  // 表头行的样式信息（数字格式等）直接沿用原始 sheet，保证数值类型一致
  const headers = [];
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
  for (let col = range.s.c; col <= range.e.c; col += 1) {
    const address = XLSX.utils.encode_cell({ r: range.s.r, c: col });
    const cell = sheet[address];
    headers.push(cell ? String(cell.v) : '');
  }

  const kept = rows.filter(isKept);
  const outHeaders = [];
  let inserted = false;
  const carrierIndex = headers.indexOf('承运商');
  headers.forEach(function (header, index) {
    if (header === '承运商') return;
    outHeaders.push(header);
    const afterIndex = carrierIndex >= 0 ? carrierIndex - 1 : headers.indexOf('平台账户') - 1;
    if (index === afterIndex && !inserted) {
      outHeaders.push('承运商');
      inserted = true;
    }
  });
  if (!inserted) outHeaders.push('承运商');

  const outRows = kept.map(function (row) {
    const out = {};
    outHeaders.forEach(function (header) {
      out[header] = header === '承运商' ? carrierFor(row) : normalizeValue(header, row[header] == null ? '' : row[header]);
    });
    return out;
  });

  const base = path.basename(inputPath, path.extname(inputPath));
  const outputPath = path.join(outputDir, base + '_处理后.xlsx');
  const newSheet = XLSX.utils.json_to_sheet(outRows, { header: outHeaders });
  const newBook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(newBook, newSheet, sheetName);
  XLSX.writeFile(newBook, outputPath, { bookType: 'xlsx' });

  const stats = fs.statSync(outputPath);
  const log = [
    '脚本：销售订单处理工具（无头运行）',
    '输入：' + inputPath,
    '读取 ' + rows.length + ' 行，保留 ' + kept.length + ' 行',
    '平台过滤：仅保留 Stadium Goods / STOCKX / SURGE / TikTok Shop',
    '状态过滤：SURGE / TikTok Shop 全保留；STOCKX / Stadium Goods 仅 need_to_ship / did_not_ship',
    '已插入「承运商」列（按 trackingCode 长度）',
    '输出：' + outputPath,
    '文件大小：' + stats.size + ' 字节',
    '完成'
  ].join('\n');
  return { ok: true, outputPath: outputPath, log: log, kept: kept.length, total: rows.length };
}

function runSalesOrderBatch(inputPaths, outputDir) {
  const logs = [];
  const outputs = [];
  for (const input of inputPaths) {
    const result = runSalesOrder(input, outputDir);
    logs.push(result.log);
    outputs.push(result.outputPath);
  }
  return {
    ok: true,
    log: logs.join('\n\n'),
    outputs: outputs
  };
}

module.exports = {
  runSalesOrder: runSalesOrder,
  runSalesOrderBatch: runSalesOrderBatch
};
