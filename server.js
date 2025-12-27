const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const session = require('express-session');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.use(session({
  secret: 'secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

// Настройка загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'travel-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Только изображения разрешены!'));
    }
  }
});

// База данных
const db = new sqlite3.Database('database.db');

// Инициализация базы данных
db.serialize(() => {
  // Пользователи
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Путешествия
  db.run(`CREATE TABLE IF NOT EXISTS travels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    location_name TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    image_url TEXT,
    cost DECIMAL(10, 2),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Создать тестового пользователя
  db.get('SELECT * FROM users WHERE username = ?', ['admin'], (err, admin) => {
    if (!admin) {
      bcrypt.hash('admin123', 10, (err, hash) => {
        if (!err) {
          db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
            ['admin', 'admin@travel.com', hash]);
        }
      });
    }
  });
});

// Middleware
function requireAuth(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Требуется авторизация' });
  }
}

// API - Аутентификация
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Все поля обязательны' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.run('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, hashedPassword],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint')) {
            return res.status(400).json({ error: 'Пользователь уже существует' });
          }
          return res.status(500).json({ error: 'Ошибка регистрации' });
        }
        req.session.userId = this.lastID;
        req.session.username = username;
        res.json({ success: true, userId: this.lastID, username });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Введите имя пользователя и пароль' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) return res.status(500).json({ error: 'Ошибка сервера' });
    if (!user) return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });

    try {
      const match = await bcrypt.compare(password, user.password);
      if (match) {
        req.session.userId = user.id;
        req.session.username = user.username;
        res.json({ success: true, userId: user.id, username: user.username });
      } else {
        res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
      }
    } catch (error) {
      res.status(500).json({ error: 'Ошибка сервера' });
    }
  });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (req.session.userId) {
    res.json({ userId: req.session.userId, username: req.session.username });
  } else {
    res.status(401).json({ error: 'Не авторизован' });
  }
});

// API - Путешествия
app.post('/api/travels', requireAuth, upload.single('image'), (req, res) => {
  const { title, description, location_name, latitude, longitude, cost } = req.body;
  const userId = req.session.userId;
  
  if (!title || !location_name) {
    return res.status(400).json({ error: 'Название и местоположение обязательны' });
  }

  let imageUrl = null;
  if (req.file) {
    imageUrl = '/uploads/' + req.file.filename;
  }

  db.run(`INSERT INTO travels (user_id, title, description, location_name, latitude, longitude, image_url, cost)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, title, description || '', location_name, latitude || null, longitude || null, imageUrl, cost || null],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Ошибка создания путешествия' });
      }
      res.json({ success: true, travelId: this.lastID });
    }
  );
});

app.get('/api/travels', (req, res) => {
  const { user_id } = req.query;
  let query = `SELECT t.*, u.username 
    FROM travels t
    JOIN users u ON t.user_id = u.id`;
  const params = [];

  if (user_id) {
    query += ` WHERE t.user_id = ?`;
    params.push(user_id);
  }

  query += ` ORDER BY t.created_at DESC`;

  db.all(query, params, (err, travels) => {
    if (err) {
      return res.status(500).json({ error: 'Ошибка получения путешествий' });
    }
    res.json(travels);
  });
});

app.get('/api/travels/:id', (req, res) => {
  const { id } = req.params;

  db.get(`SELECT t.*, u.username 
    FROM travels t
    JOIN users u ON t.user_id = u.id
    WHERE t.id = ?`, [id], (err, travel) => {
    if (err) {
      return res.status(500).json({ error: 'Ошибка получения путешествия' });
    }
    if (!travel) {
      return res.status(404).json({ error: 'Путешествие не найдено' });
    }
    res.json(travel);
  });
});

app.get('/api/my-travels', requireAuth, (req, res) => {
  const userId = req.session.userId;

  db.all(`SELECT * FROM travels WHERE user_id = ? ORDER BY created_at DESC`, [userId], (err, travels) => {
    if (err) {
      return res.status(500).json({ error: 'Ошибка получения путешествий' });
    }
    res.json(travels);
  });
});

app.delete('/api/travels/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const userId = req.session.userId;

  // Проверка, что путешествие принадлежит пользователю
  db.get('SELECT * FROM travels WHERE id = ? AND user_id = ?', [id, userId], (err, travel) => {
    if (err) {
      return res.status(500).json({ error: 'Ошибка проверки путешествия' });
    }
    if (!travel) {
      return res.status(404).json({ error: 'Путешествие не найдено или нет доступа' });
    }

    // Удалить изображение, если есть
    if (travel.image_url) {
      const imagePath = path.join(__dirname, travel.image_url);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    db.run('DELETE FROM travels WHERE id = ?', [id], function(err) {
      if (err) {
        return res.status(500).json({ error: 'Ошибка удаления путешествия' });
      }
      res.json({ success: true });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
