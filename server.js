const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `circle_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.json());

const MAX_SLOTS = 30;
const ADMIN_PIN = '2027';
let circles = [];

app.get('/api/circles', (req, res) => {
  res.json({ circles, max: MAX_SLOTS });
});

app.post('/api/upload', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не получен' });
  if (circles.length >= MAX_SLOTS) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Все 30 шаров на ёлке уже заняты!' });
  }
  const item = {
    id: Date.now().toString(),
    url: `/uploads/${req.file.filename}`,
    createdAt: Date.now()
  };
  circles.push(item);
  io.emit('new_circle', { item, total: circles.length });
  res.json({ ok: true, item });
});

app.post('/api/clear', (req, res) => {
  if (req.body.pin !== ADMIN_PIN) return res.status(403).json({ error: 'Неверный PIN' });
  circles.forEach(c => {
    const filePath = path.join(__dirname, c.url);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  });
  circles = [];
  io.emit('clear_circles');
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Живая ёлка запущена: http://localhost:${PORT}`);
});