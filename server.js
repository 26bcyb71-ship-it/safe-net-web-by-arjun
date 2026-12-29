// SafeNet server: serves the pages and saves quiz scores and scam reports.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, 'database.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY, score INTEGER, total INTEGER, date TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS scams (id INTEGER PRIMARY KEY, type TEXT, details TEXT, date TEXT DEFAULT CURRENT_TIMESTAMP);
`);

// Only these files can be opened from the browser
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
};

function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5000) req.destroy(); // block very large requests
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
    });
  });
}

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (req.method === 'GET' && files[url]) {
      const [name, type] = files[url];
      return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', name)), type);
    }
    if (req.method === 'GET' && url === '/api/scores')
      return send(res, 200, db.prepare('SELECT * FROM scores ORDER BY id').all());
    if (req.method === 'GET' && url === '/api/scams')
      return send(res, 200, db.prepare('SELECT * FROM scams ORDER BY id DESC').all());

    if (req.method === 'POST' && url === '/api/scores') {
      const { score, total } = await readBody(req);
      if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || score < 0 || score > total)
        return send(res, 400, { error: 'Invalid score' });
      // ? placeholders protect against SQL injection
      db.prepare('INSERT INTO scores (score, total) VALUES (?, ?)').run(score, total);
      return send(res, 201, { ok: true });
    }
    if (req.method === 'POST' && url === '/api/scams') {
      const { type, details } = await readBody(req);
      const text = String(details || '').trim();
      if (!type || !text) return send(res, 400, { error: 'Fill in both fields' });
      db.prepare('INSERT INTO scams (type, details) VALUES (?, ?)').run(String(type).slice(0, 30), text.slice(0, 300));
      return send(res, 201, { ok: true });
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, 400, { error: 'Bad request' });
  }
}).listen(process.env.PORT || 3000, () => console.log('SafeNet running at http://localhost:' + (process.env.PORT || 3000)));
