// server.js — LumenLog Frontend Static Server
// Chạy: node server.js
// Serve React build (dist/) trên port 7100
// PM2: pm2 start server.js --name lumenlog-frontend

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 7100;
const DIST_DIR = path.join(__dirname, 'dist');

// Serve static files từ dist/
app.use(express.static(DIST_DIR, {
  maxAge: '1d',
  etag: true,
}));

// React Router — tất cả route đều trả về index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 LumenLog Frontend running on port ${PORT}`);
});
