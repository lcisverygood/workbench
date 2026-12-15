/* Workbench · 物流单号查询解析器
 * 纯逻辑模块：把 USPS 查询结果页的纯文本切成包裹卡片，判定状态并生成回填文本。
 * 既能被主进程 require，也能被浏览器 <script> 引入（挂到 window.TrackingParser）。
 *
 * 输出规则（prefixDate 为用户选择的日期，格式 MM/DD/YY）：
 *   Delivered                      -> {prefix} Echo.PD
 *   On the Way / Alert             -> {prefix} Echo.PD-On the way
 *   Expected Delivery on/by        -> {prefix} Echo.PD-Expected Delivery {Month Day}
 *   Delivery Attempt* / 可自提     -> {prefix} Echo.Awaiting Customer Pickup {MM/DD/YY} Raifah **
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TrackingParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MONTHS = {
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
  };
  var MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  function pad2(n) { return String(n).padStart(2, '0'); }

  // "December 11, 2026" / "December 11 2026" -> {month:12, day:11, year:2026, index}
  function findUSDate(text, fromIndex) {
    var re = /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:,)?\s+(\d{4})\b/gi;
    re.lastIndex = fromIndex || 0;
    var m = re.exec(text);
    if (!m) return null;
    return {
      month: MONTHS[m[1].toLowerCase()],
      day: parseInt(m[2], 10),
      year: parseInt(m[3], 10),
      index: m.index,
      raw: m[0]
    };
  }

  function usDateToMMDDYY(d) {
    if (!d) return '';
    return pad2(d.month) + '/' + pad2(d.day) + '/' + String(d.year).slice(-2);
  }

  // 把任意 Date 或 yyyy-mm-dd 解析成 MM/DD/YY
  function toPrefixDate(value) {
    if (!value) return '';
    var d = null;
    if (value instanceof Date) d = value;
    else {
      var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
      if (m) d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
      else d = new Date(value);
    }
    if (!d || isNaN(d.getTime())) return '';
    return pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + '/' + String(d.getFullYear()).slice(-2);
  }

  // 按 "Tracking Number:" 把整页文本切成一张张包裹卡片
  function splitCards(pageText) {
    var text = String(pageText || '');
    var marker = /tracking\s*number\s*[:\-]?/gi;
    var points = [];
    var m;
    while ((m = marker.exec(text)) !== null) points.push(m.index);
    if (!points.length) {
      return text.trim() ? [{ tracking: '', text: text.trim() }] : [];
    }
    var cards = [];
    for (var i = 0; i < points.length; i++) {
      var start = points[i];
      var end = i + 1 < points.length ? points[i + 1] : text.length;
      var block = text.slice(start, end).trim();
      if (!block) continue;
      // 取标题后紧跟的长数字作为单号（USPS 为 20+ 位数字，也兼容短号）
      var num = /(?:tracking\s*number\s*[:\-]?\s*)?\b(\d{10,30})\b/i.exec(block);
      cards.push({ tracking: num ? num[1] : '', text: block });
    }
    return cards;
  }

  // 判定单张卡片的状态类型
  function classify(cardText) {
    var t = String(cardText || '');
    // 状态关键词在文本中的位置，方便后面就近取事件日期
    var statusIndex = -1;
    var statusRaw = '';
    var kind = 'unknown';

    // 按优先级从高到低检查，命中即停（不能按出现位置取，否则 Alert / 可自提
    // 卡片里的历史 Delivered 会把真正状态覆盖掉）。
    var rules = [
      [/\bexpected\s+delivery\s+(?:on|by)\b/i, 'expected'],
      [/\bdelivery\s+attempt\b/i, 'awaiting'],
      [/\bavailable\s+for\s+pickup\b/i, 'awaiting'],
      [/\bon\s+the\s+way\b/i, 'ontheway'],
      [/\balert\b/i, 'ontheway'],
      [/\bdelivered\b/i, 'delivered']
    ];
    for (var i = 0; i < rules.length; i++) {
      var m = rules[i][0].exec(t);
      if (m) {
        statusIndex = m.index;
        statusRaw = m[0];
        kind = rules[i][1];
        break;
      }
    }

    return { kind: kind, statusRaw: statusRaw, statusIndex: statusIndex };
  }

  // Expected Delivery 卡片左侧大日历："MONDAY 14 December 2026" -> "December 14"
  function findExpectedDate(cardText) {
    var t = String(cardText || '');
    var m = /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b/i.exec(t);
    if (m) return MONTH_NAMES[MONTHS[m[2].toLowerCase()]] + ' ' + parseInt(m[1], 10);
    // 兜底：Expected Delivery 后面跟的 "December 14, 2026"
    var d = findUSDate(t, 0);
    return d ? (MONTH_NAMES[d.month] + ' ' + d.day) : '';
  }

  function renderOutput(kind, prefix, cardText) {
    if (!prefix) return '';
    if (kind === 'delivered') return prefix + ' Echo.PD';
    if (kind === 'ontheway') return prefix + ' Echo.PD-On the way';
    if (kind === 'expected') {
      var ed = findExpectedDate(cardText);
      return prefix + ' Echo.PD-Expected Delivery' + (ed ? ' ' + ed : '');
    }
    if (kind === 'awaiting') {
      var cls = classify(cardText);
      var d = findUSDate(cardText, cls.statusIndex >= 0 ? cls.statusIndex : 0);
      return prefix + ' Echo.Awaiting Customer Pickup ' + (d ? usDateToMMDDYY(d) : '') + ' Raifah **';
    }
    // 未识别：留空，界面里标出来让用户手动改
    return '';
  }

  // 解析整页文本
  function parseAll(pageText, prefixDateValue) {
    var prefix = toPrefixDate(prefixDateValue);
    var cards = splitCards(pageText);
    return cards.map(function (card) {
      var cls = classify(card.text);
      return {
        tracking: card.tracking,
        kind: cls.kind,
        status: cls.statusRaw,
        output: renderOutput(cls.kind, prefix, card.text),
        raw: card.text
      };
    });
  }

  /* ---------------- UPS 单号（1Z 开头）自动查询结果解析 ---------------- */

  function isUpsTracking(value) {
    return /^1Z[0-9A-Z]{16}$/i.test(String(value == null ? '' : value).replace(/[\s\-]/g, ''));
  }
  function isUspsTracking(value) {
    return /^\d{20,22}$/.test(String(value == null ? '' : value).replace(/[\s\-]/g, ''));
  }

  // "20261214" -> {month:12, day:14, year:2026}
  function parseUpsDate(value) {
    var m = /^(\d{4})(\d{2})(\d{2})$/.exec(String(value == null ? '' : value).trim());
    if (!m) return null;
    var month = parseInt(m[2], 10), day = parseInt(m[3], 10), year = parseInt(m[1], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { month: month, day: day, year: year };
  }

  // UPS Track API 返回：trackResponse.shipment[0].package[0]
  function upsPackageOf(json) {
    var shipments = json && json.trackResponse && json.trackResponse.shipment;
    if (!Array.isArray(shipments)) return null;
    for (var i = 0; i < shipments.length; i++) {
      var pkgs = shipments[i] && shipments[i].package;
      if (Array.isArray(pkgs) && pkgs.length) return pkgs[0];
    }
    return null;
  }

  var UPS_AWAITING_RE = /\b(delivery\s+attempt(?:ed)?|attempted\s+delivery|available\s+for\s+pickup|ready\s+for\s+pickup|held\s+for\s+pickup|receiver\s+not\s+available|will\s+attempt\s+delivery|awaiting\s+(?:customer|pickup)|pickup\s+at\s+(?:a\s+)?ups)\b/i;
  var UPS_LABEL_RE = /\b(label\s+created|shipper\s+created\s+a\s+label|order\s+processed|awaiting\s+shipment|billing\s+information\s+received)\b/i;

  function upsActivityTime(a) {
    return String((a && a.date) || '') + String((a && a.time) || '000000');
  }

  // 找预计 / 约定送达日期：deliveryDate 里 type 为 SDD / SCH / EST 的日期
  function upsScheduledDate(pkg) {
    var arr = (pkg && Array.isArray(pkg.deliveryDate)) ? pkg.deliveryDate : [];
    for (var i = 0; i < arr.length; i++) {
      var type = String((arr[i] && arr[i].type) || '').toUpperCase();
      if (type === 'SDD' || type === 'SCH' || type === 'EST') {
        var d = parseUpsDate(arr[i].date);
        if (d) return d;
      }
    }
    var d2 = parseUpsDate(pkg && pkg.estimatedDeliveryDate);
    return d2 || null;
  }

  function upsDeliveredDate(pkg) {
    var arr = (pkg && Array.isArray(pkg.deliveryDate)) ? pkg.deliveryDate : [];
    for (var i = 0; i < arr.length; i++) {
      var type = String((arr[i] && arr[i].type) || '').toUpperCase();
      if (type === 'DEL') {
        var d = parseUpsDate(arr[i].date);
        if (d) return d;
      }
    }
    return null;
  }

  // 把 UPS package 归类成与 USPS 相同的四类 + unknown
  function classifyUpsPackage(pkg) {
    var activities = (pkg && Array.isArray(pkg.activity)) ? pkg.activity.slice() : [];
    activities.sort(function (a, b) {
      var ta = upsActivityTime(a), tb = upsActivityTime(b);
      return ta < tb ? 1 : ta > tb ? -1 : 0; // 新的在前
    });
    var latest = activities[0] || null;
    var latestStatus = (latest && latest.status) || {};
    var cur = (pkg && pkg.currentStatus) || {};

    var headDesc = String(cur.description || latestStatus.description || '').trim();
    var headType = String(cur.type || latestStatus.type || '').toUpperCase();
    var headCode = String(cur.statusCode || latestStatus.statusCode || '').trim();
    var headShort = String(cur.code || latestStatus.code || '').trim();
    var latestDesc = String(latestStatus.description || '').trim();
    var latestType = String(latestStatus.type || '').toUpperCase();
    var latestCode = String(latestStatus.statusCode || '').trim();
    var headAll = headDesc + ' | ' + latestDesc;

    var delivered = headType === 'D' || latestType === 'D' || headCode === '011' || latestCode === '011' ||
      /\bdelivered\b/i.test(headDesc) || /\bdelivered\b/i.test(latestDesc);

    // 1) 派送失败 / 待自提（最新状态）
    var awaitingMatch = UPS_AWAITING_RE.exec(headAll);
    if (awaitingMatch && !delivered) {
      var evDate = null;
      for (var i = 0; i < activities.length; i++) {
        var desc = String((activities[i].status && activities[i].status.description) || '');
        if (UPS_AWAITING_RE.test(desc)) { evDate = parseUpsDate(activities[i].date); break; }
      }
      if (!evDate && latest) evDate = parseUpsDate(latest.date);
      var awaitText = UPS_AWAITING_RE.test(headDesc) ? headDesc : latestDesc;
      return { kind: 'awaiting', statusText: awaitText || 'Delivery Attempt', eventDate: evDate, sdd: null };
    }

    // 2) 已送达
    if (delivered) {
      var delDate = upsDeliveredDate(pkg);
      if (!delDate) {
        for (var j = 0; j < activities.length; j++) {
          var st = activities[j].status || {};
          if (String(st.type || '').toUpperCase() === 'D' || String(st.statusCode || '') === '011' || /\bdelivered\b/i.test(String(st.description || ''))) {
            delDate = parseUpsDate(activities[j].date);
            break;
          }
        }
      }
      return { kind: 'delivered', statusText: 'Delivered', eventDate: delDate, sdd: null };
    }

    // 3) 有预计送达日期
    var sdd = upsScheduledDate(pkg);
    if (sdd) {
      return { kind: 'expected', statusText: 'Expected Delivery', eventDate: null, sdd: sdd };
    }

    // 4) 还没揽收 / 只建了面单
    if (headType === 'M' || latestType === 'M' || UPS_LABEL_RE.test(headAll)) {
      return { kind: 'unknown', statusText: headDesc || latestDesc || 'Label Created', eventDate: null, sdd: null };
    }

    // 5) 运输途中 / 异常提醒
    if (activities.length || headDesc || latestDesc || headType || latestType) {
      return { kind: 'ontheway', statusText: latestDesc || headDesc || 'On the Way', eventDate: null, sdd: null };
    }

    return { kind: 'unknown', statusText: '未识别', eventDate: null, sdd: null };
  }

  // 解析单个 UPS 查询结果（json 为 Track API 返回体）
  function parseUpsDetails(tracking, json, prefixDateValue) {
    var code = String(tracking == null ? '' : tracking).replace(/[\s\-]/g, '').trim();
    var pkg = upsPackageOf(json);
    if (!pkg) {
      return { tracking: code, found: false, kind: 'unknown', status: '未查到', output: '' };
    }
    var info = classifyUpsPackage(pkg);
    var prefix = toPrefixDate(prefixDateValue);
    var output = '';
    if (prefix) {
      if (info.kind === 'delivered') output = prefix + ' Echo.PD';
      else if (info.kind === 'ontheway') output = prefix + ' Echo.PD-On the way';
      else if (info.kind === 'expected') {
        output = prefix + ' Echo.PD-Expected Delivery' + (info.sdd ? ' ' + MONTH_NAMES[info.sdd.month] + ' ' + info.sdd.day : '');
      } else if (info.kind === 'awaiting') {
        output = prefix + ' Echo.Awaiting Customer Pickup ' + (info.eventDate ? usDateToMMDDYY(info.eventDate) : '') + ' Raifah **';
      }
    }
    return { tracking: code, found: true, kind: info.kind, status: info.statusText, output: output };
  }

  /* ---------------- UPS 网页（模拟浏览器）查询结果解析 ---------------- */

  var MONTH_ABBR = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var UPS_WEB_AWAITING_RE = /\b(ready\s+for\s+customer\s+pickup|available\s+for\s+pickup|awaiting\s+customer\s+pickup|delivery\s+attempt(?:ed)?|attempted\s+delivery|receiver\s+not\s+available|held\s+for\s+pickup|will\s+attempt\s+delivery|pickup\s+at\s+(?:a\s+)?ups)\b/i;
  var UPS_WEB_LABEL_RE = /\b(label\s+created|order\s+processed|awaiting\s+shipment|billing\s+information\s+received|shipper\s+created\s+a\s+label)\b/i;
  var UPS_WEB_ALERT_RE = /\b(return(?:ed|ing)?\s+to\s+sender|returned|investigation|incomplete\s+documentation|exception|delayed|delay|held|reschedul\w*|undeliverable|damaged|weather|alert|claim|paperwork|clearance|customs)\b/i;
  var UPS_WEB_RETURN_RE = /\b(return(?:ed|ing)?\s+to\s+sender|returned)\b/i;

  // "cms.stapp.dec" + "07" -> {month:12, day:7}
  function parseCmsDate(detail) {
    if (!detail || !detail.dayNum) return null;
    var m = /([a-z]+)\s*$/i.exec(String(detail.monthCMSKey || ''));
    var month = 0;
    if (m) {
      var word = m[1].toLowerCase();
      month = MONTHS[word] || MONTH_ABBR[word.slice(0, 3)] || 0;
    }
    var day = parseInt(detail.dayNum, 10);
    if (!month || !day) return null;
    return { month: month, day: day };
  }

  // "12/07/2026" -> {month:12, day:7, year:2026}
  function parseSlashDate(value) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(value == null ? '' : value).trim());
    if (!m) return null;
    var month = parseInt(m[1], 10), day = parseInt(m[2], 10), year = parseInt(m[3], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { month: month, day: day, year: year };
  }

  // d 为 UPS 网页接口返回的紧凑对象：
  // { status, type, code, isDelivered, isUAP, delivered:{monthCMSKey,dayNum}, scheduled:{...}, attemptDate,
  //   currentMilestone:{name,date}, activities:[{scan,ms,date,code}] }
  function parseUpsWebTrack(tracking, d, prefixDateValue) {
    var code = String(tracking == null ? '' : tracking).replace(/[\s\-]/g, '').trim();
    var prefix = toPrefixDate(prefixDateValue);
    if (!d || typeof d !== 'object') return { tracking: code, found: false, kind: 'unknown', status: '未查到', output: '' };
    var statusRaw = String(d.status || '').trim();
    var curName = String((d.currentMilestone && d.currentMilestone.name) || '').trim();
    var type = String(d.type || '').toUpperCase();
    var codeNum = String(d.code || '').trim();
    if (!statusRaw && !curName && !codeNum) return { tracking: code, found: false, kind: 'unknown', status: '未查到', output: '' };

    var acts = Array.isArray(d.activities) ? d.activities : [];
    var headText = statusRaw + ' | ' + curName;

    // 1) 待取件 / 派送失败
    if (UPS_WEB_AWAITING_RE.test(headText)) {
      var evDate = parseSlashDate(d.currentMilestone && d.currentMilestone.date);
      if (!evDate) {
        for (var i = 0; i < acts.length; i++) {
          var a = acts[i] || {};
          if (UPS_WEB_AWAITING_RE.test(String(a.ms || '') + ' ' + String(a.scan || ''))) {
            evDate = parseSlashDate(a.date);
            if (evDate) break;
          }
        }
      }
      var outputWait = prefix ? (prefix + ' Echo.Awaiting Customer Pickup ' + (evDate ? usDateToMMDDYY(evDate) : '') + ' Raifah **') : '';
      return { tracking: code, found: true, kind: 'awaiting', status: statusRaw || curName || 'Awaiting Customer Pickup', output: outputWait };
    }

    // 2) 已送达（排除退回件）
    var isReturned = UPS_WEB_RETURN_RE.test(statusRaw) || UPS_WEB_RETURN_RE.test(curName) || codeNum === '034' || codeNum === '035';
    if (!isReturned && (statusRaw === 'Delivered' || codeNum === '011')) {
      return { tracking: code, found: true, kind: 'delivered', status: 'Delivered', output: prefix ? prefix + ' Echo.PD' : '' };
    }

    // 3) 预计送达
    var sched = parseCmsDate(d.scheduled);
    if (sched) {
      var outputExp = prefix ? (prefix + ' Echo.PD-Expected Delivery ' + MONTH_NAMES[sched.month] + ' ' + sched.day) : '';
      return { tracking: code, found: true, kind: 'expected', status: statusRaw || curName || 'Expected Delivery', output: outputExp };
    }

    // 4) 只建了面单 / 还没揽收（只看当前状态和最新一条记录，历史记录里的 Label Created 不算）
    var latestActText = acts.length ? (String(acts[0].scan || '') + ' ' + String(acts[0].ms || '')) : '';
    if (type === 'M' || UPS_WEB_LABEL_RE.test(headText) || UPS_WEB_LABEL_RE.test(latestActText)) {
      return { tracking: code, found: true, kind: 'unknown', status: statusRaw || curName || 'Label Created', output: '' };
    }

    // 5) 在途 / 异常提醒（退回、调查、延迟、清关资料不全……）
    if (UPS_WEB_ALERT_RE.test(headText) || type === 'X' || type === 'I') {
      return { tracking: code, found: true, kind: 'ontheway', status: statusRaw || curName || 'On the Way', output: prefix ? prefix + ' Echo.PD-On the way' : '' };
    }

    // 6) 其它有状态文本的情况：按在途处理，状态文字显示原始值方便人工核对
    if (statusRaw || curName) {
      return { tracking: code, found: true, kind: 'ontheway', status: statusRaw || curName, output: prefix ? prefix + ' Echo.PD-On the way' : '' };
    }
    return { tracking: code, found: false, kind: 'unknown', status: '未查到', output: '' };
  }

  return {
    MONTHS: MONTHS,
    pad2: pad2,
    findUSDate: findUSDate,
    usDateToMMDDYY: usDateToMMDDYY,
    toPrefixDate: toPrefixDate,
    parseCmsDate: parseCmsDate,
    parseSlashDate: parseSlashDate,
    parseUpsWebTrack: parseUpsWebTrack,
    splitCards: splitCards,
    classify: classify,
    findExpectedDate: findExpectedDate,
    renderOutput: renderOutput,
    parseAll: parseAll,
    isUpsTracking: isUpsTracking,
    isUspsTracking: isUspsTracking,
    parseUpsDate: parseUpsDate,
    upsPackageOf: upsPackageOf,
    upsScheduledDate: upsScheduledDate,
    classifyUpsPackage: classifyUpsPackage,
    parseUpsDetails: parseUpsDetails
  };
});
