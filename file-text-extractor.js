const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let XLSX = null;
try { XLSX = require('xlsx'); } catch (error) { /* optional */ }

const cache = new Map();
const MAX_TEXT = 60000;

function decodeEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function readZipTextEntries(filePath, matcher) {
  const buffer = fs.readFileSync(filePath);
  let eocd = -1;
  const minimum = Math.max(0, buffer.length - 65557);
  for (let index = buffer.length - 22; index >= minimum; index--) {
    if (buffer.readUInt32LE(index) === 0x06054b50) { eocd = index; break; }
  }
  if (eocd < 0) return {};
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const found = {};
  for (let number = 0; number < count; number++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.slice(offset + 46, offset + 46 + nameLength).toString('utf8');
    if (matcher(name)) {
      try {
        const localNameLength = buffer.readUInt16LE(localOffset + 26);
        const localExtraLength = buffer.readUInt16LE(localOffset + 28);
        const start = localOffset + 30 + localNameLength + localExtraLength;
        let data = buffer.slice(start, start + compressedSize);
        if (method === 8) data = zlib.inflateRawSync(data);
        else if (method !== 0) data = Buffer.alloc(0);
        found[name] = data.toString('utf8');
      } catch (error) { /* skip broken entry */ }
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return found;
}

function extractDocx(filePath) {
  const entries = readZipTextEntries(filePath, function (name) {
    return name === 'word/document.xml' || /^word\/(header|footer)\d*\.xml$/.test(name);
  });
  let text = '';
  Object.keys(entries).forEach(function (name) {
    const matches = entries[name].match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
    matches.forEach(function (tag) {
      text += decodeEntities(tag.replace(/<[^>]+>/g, '')) + ' ';
    });
  });
  return text.slice(0, MAX_TEXT);
}

function extractPptx(filePath) {
  const entries = readZipTextEntries(filePath, function (name) {
    return /^ppt\/(slides|notesSlides)\/.*\.xml$/.test(name);
  });
  let text = '';
  Object.keys(entries).forEach(function (name) {
    const matches = entries[name].match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    matches.forEach(function (tag) {
      text += decodeEntities(tag.replace(/<[^>]+>/g, '')) + ' ';
    });
  });
  return text.slice(0, MAX_TEXT);
}

function extractXlsx(filePath) {
  if (!XLSX) return '';
  const book = XLSX.readFile(filePath, { type: 'file', cellDates: false });
  let text = '';
  for (const sheetName of book.SheetNames) {
    text += sheetName + ' ';
    const rows = XLSX.utils.sheet_to_json(book.Sheets[sheetName], { header: 1, raw: false, defval: '' });
    for (let index = 0; index < rows.length && text.length < MAX_TEXT; index++) {
      text += rows[index].filter(function (value) {
        return value != null && String(value).trim();
      }).join(' ') + ' ';
    }
    if (text.length >= MAX_TEXT) break;
  }
  return text.slice(0, MAX_TEXT);
}

function extractForSearch(paths) {
  const result = {};
  (Array.isArray(paths) ? paths : []).forEach(function (rawPath) {
    const filePath = String(rawPath || '');
    if (!filePath) return;
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return;
      const stamp = stat.mtimeMs + ':' + stat.size;
      const cached = cache.get(filePath);
      if (cached && cached.stamp === stamp) {
        result[filePath] = cached.text;
        return;
      }
      const extension = path.extname(filePath).toLowerCase();
      let text = '';
      if (extension === '.xlsx' || extension === '.xlsm' || extension === '.xls') text = extractXlsx(filePath);
      else if (extension === '.docx') text = extractDocx(filePath);
      else if (extension === '.pptx') text = extractPptx(filePath);
      cache.set(filePath, { stamp: stamp, text: text });
      result[filePath] = text;
    } catch (error) {
      result[filePath] = '';
    }
  });
  return result;
}

module.exports = {
  extractForSearch: extractForSearch
};
