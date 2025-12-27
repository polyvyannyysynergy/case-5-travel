const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const session = require('express-session');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: 'secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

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
    role TEXT DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Авторы
  db.run(`CREATE TABLE IF NOT EXISTS authors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  )`);

  // Категории
  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  )`);

  // Книги
  db.run(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    year INTEGER NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) DEFAULT 0,
    rental_price_2w DECIMAL(10, 2) DEFAULT 0,
    rental_price_1m DECIMAL(10, 2) DEFAULT 0,
    rental_price_3m DECIMAL(10, 2) DEFAULT 0,
    is_available INTEGER DEFAULT 1,
    status TEXT DEFAULT 'available',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES authors(id),
    FOREIGN KEY (category_id) REFERENCES categories(id)
  )`);

  // Аренды/покупки
  db.run(`CREATE TABLE IF NOT EXISTS rentals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    rental_period TEXT,
    start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    end_date DATETIME,
    price DECIMAL(10, 2) NOT NULL,
    status TEXT DEFAULT 'active',
    reminder_sent INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (book_id) REFERENCES books(id)
  )`);

  // Создать администратора
  db.get('SELECT * FROM users WHERE role = ?', ['admin'], (err, admin) => {
    if (!admin) {
      bcrypt.hash('admin123', 10, (err, hash) => {
        if (!err) {
          db.run('INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
            ['admin', 'admin@library.com', hash, 'admin']);
        }
      });
    }
  });

  // Тестовые данные
  db.get('SELECT COUNT(*) as count FROM authors', [], (err, row) => {
    if (row && row.count === 0) {
      const authors = ['Лев Толстой', 'Фёдор Достоевский', 'Александр Пушкин', 'Антон Чехов', 'Иван Тургенев'];
      authors.forEach(author => {
        db.run('INSERT INTO authors (name) VALUES (?)', [author]);
      });
      
      db.get('SELECT COUNT(*) as count FROM categories', [], (err, row) => {
        if (row && row.count === 0) {
          const categories = ['Роман', 'Детектив', 'Фантастика', 'Поэзия', 'Драма'];
          categories.forEach(category => {
            db.run('INSERT INTO categories (name) VALUES (?)', [category], function() {
              // После создания всех категорий добавить книги
              setTimeout(() => {
                addTestBooks();
              }, 200);
            });
          });
        }
      });
    }
  });
});

function addTestBooks() {
  db.get('SELECT id FROM authors WHERE name = ?', ['Лев Толстой'], (err, author) => {
    if (author) {
      db.get('SELECT id FROM categories WHERE name = ?', ['Роман'], (err, category) => {
        if (category) {
          db.run(`INSERT OR IGNORE INTO books (title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['Война и мир', author.id, category.id, 1869, 'Эпический роман о войне 1812 года', 1500, 200, 350, 900]);
          db.run(`INSERT OR IGNORE INTO books (title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['Анна Каренина', author.id, category.id, 1877, 'Роман о трагической любви', 1200, 180, 300, 800]);
        }
      });
    }
  });
  
  db.get('SELECT id FROM authors WHERE name = ?', ['Фёдор Достоевский'], (err, author) => {
    if (author) {
      db.get('SELECT id FROM categories WHERE name = ?', ['Роман'], (err, category) => {
        if (category) {
          db.run(`INSERT OR IGNORE INTO books (title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['Преступление и наказание', author.id, category.id, 1866, 'Психологический роман о студенте Раскольникове', 1000, 150, 250, 700]);
        }
      });
    }
  });
  
  db.get('SELECT id FROM authors WHERE name = ?', ['Александр Пушкин'], (err, author) => {
    if (author) {
      db.get('SELECT id FROM categories WHERE name = ?', ['Поэзия'], (err, category) => {
        if (category) {
          db.run(`INSERT OR IGNORE INTO books (title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['Евгений Онегин', author.id, category.id, 1833, 'Роман в стихах', 800, 120, 200, 550]);
        }
      });
    }
  });
}

// Middleware
function requireAuth(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Требуется авторизация' });
  }
}

function requireAdmin(req, res, next) {
  if (req.session.userId && req.session.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Требуются права администратора' });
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
        req.session.role = 'user';
        res.json({ success: true, userId: this.lastID, username, role: 'user' });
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
        req.session.role = user.role;
        res.json({ success: true, userId: user.id, username: user.username, role: user.role });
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
    res.json({ userId: req.session.userId, username: req.session.username, role: req.session.role });
  } else {
    res.status(401).json({ error: 'Не авторизован' });
  }
});

// API - Книги
app.get('/api/books', (req, res) => {
  const { category, author, year, sortBy } = req.query;
  let query = `SELECT b.*, a.name as author_name, c.name as category_name
    FROM books b
    JOIN authors a ON b.author_id = a.id
    JOIN categories c ON b.category_id = c.id
    WHERE 1=1`;
  const params = [];

  if (category) {
    query += ` AND c.name = ?`;
    params.push(category);
  }
  if (author) {
    query += ` AND a.name = ?`;
    params.push(author);
  }
  if (year) {
    query += ` AND b.year = ?`;
    params.push(year);
  }

  switch(sortBy) {
    case 'category':
      query += ` ORDER BY c.name, b.title`;
      break;
    case 'author':
      query += ` ORDER BY a.name, b.title`;
      break;
    case 'year':
      query += ` ORDER BY b.year DESC, b.title`;
      break;
    default:
      query += ` ORDER BY b.title`;
  }

  db.all(query, params, (err, books) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения книг' });
    res.json(books);
  });
});

app.get('/api/books/:id', (req, res) => {
  const { id } = req.params;
  db.get(`SELECT b.*, a.name as author_name, c.name as category_name
    FROM books b
    JOIN authors a ON b.author_id = a.id
    JOIN categories c ON b.category_id = c.id
    WHERE b.id = ?`, [id], (err, book) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения книги' });
    if (!book) return res.status(404).json({ error: 'Книга не найдена' });
    res.json(book);
  });
});

// API - Авторы и категории для фильтров
app.get('/api/authors', (req, res) => {
  db.all('SELECT DISTINCT a.* FROM authors a JOIN books b ON a.id = b.author_id ORDER BY a.name', [], (err, authors) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения авторов' });
    res.json(authors);
  });
});

app.get('/api/categories', (req, res) => {
  db.all('SELECT DISTINCT c.* FROM categories c JOIN books b ON c.id = b.category_id ORDER BY c.name', [], (err, categories) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения категорий' });
    res.json(categories);
  });
});

// API - Аренда/покупка
app.post('/api/books/:id/rent', requireAuth, (req, res) => {
  const { id } = req.params;
  const { type, rental_period } = req.body;
  const userId = req.session.userId;

  if (!type || (type === 'rent' && !rental_period)) {
    return res.status(400).json({ error: 'Укажите тип операции и период аренды' });
  }

  db.get('SELECT * FROM books WHERE id = ?', [id], (err, book) => {
    if (err || !book) return res.status(404).json({ error: 'Книга не найдена' });
    if (!book.is_available) return res.status(400).json({ error: 'Книга недоступна' });

    let price = 0;
    let endDate = null;

    if (type === 'buy') {
      price = book.price;
    } else if (type === 'rent') {
      const days = rental_period === '2w' ? 14 : rental_period === '1m' ? 30 : 90;
      price = rental_period === '2w' ? book.rental_price_2w : rental_period === '1m' ? book.rental_price_1m : book.rental_price_3m;
      endDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }

    db.run(`INSERT INTO rentals (user_id, book_id, type, rental_period, end_date, price, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, id, type, rental_period || null, endDate, price, 'active'],
      function(err) {
        if (err) return res.status(500).json({ error: 'Ошибка оформления заказа' });
        if (type === 'buy') {
          db.run('UPDATE books SET is_available = 0 WHERE id = ?', [id]);
        }
        res.json({ success: true, rentalId: this.lastID });
      }
    );
  });
});

app.get('/api/my-rentals', requireAuth, (req, res) => {
  const userId = req.session.userId;
  db.all(`SELECT r.*, b.title, a.name as author_name
    FROM rentals r
    JOIN books b ON r.book_id = b.id
    JOIN authors a ON b.author_id = a.id
    WHERE r.user_id = ?
    ORDER BY r.start_date DESC`, [userId], (err, rentals) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения аренд' });
    res.json(rentals);
  });
});

// АДМИН API
app.get('/api/admin/authors', requireAuth, requireAdmin, (req, res) => {
  db.all('SELECT * FROM authors ORDER BY name', [], (err, authors) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения авторов' });
    res.json(authors);
  });
});

app.post('/api/admin/authors', requireAuth, requireAdmin, (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Имя автора обязательно' });
  db.run('INSERT INTO authors (name) VALUES (?)', [name], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE constraint')) {
        return res.status(400).json({ error: 'Автор уже существует' });
      }
      return res.status(500).json({ error: 'Ошибка создания автора' });
    }
    res.json({ success: true, authorId: this.lastID });
  });
});

app.get('/api/admin/categories', requireAuth, requireAdmin, (req, res) => {
  db.all('SELECT * FROM categories ORDER BY name', [], (err, categories) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения категорий' });
    res.json(categories);
  });
});

app.post('/api/admin/categories', requireAuth, requireAdmin, (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Название категории обязательно' });
  db.run('INSERT INTO categories (name) VALUES (?)', [name], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE constraint')) {
        return res.status(400).json({ error: 'Категория уже существует' });
      }
      return res.status(500).json({ error: 'Ошибка создания категории' });
    }
    res.json({ success: true, categoryId: this.lastID });
  });
});

app.post('/api/admin/books', requireAuth, requireAdmin, (req, res) => {
  const { title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m, status } = req.body;
  if (!title || !author_id || !category_id || !year) {
    return res.status(400).json({ error: 'Заполните все обязательные поля' });
  }
  db.run(`INSERT INTO books (title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [title, author_id, category_id, year, description || '', price || 0, rental_price_2w || 0, rental_price_1m || 0, rental_price_3m || 0, status || 'available'],
    function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка создания книги' });
      res.json({ success: true, bookId: this.lastID });
    }
  );
});

app.put('/api/admin/books/:id', requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m, status, is_available } = req.body;
  db.run(`UPDATE books SET title = ?, author_id = ?, category_id = ?, year = ?, description = ?, 
    price = ?, rental_price_2w = ?, rental_price_1m = ?, rental_price_3m = ?, status = ?, is_available = ? WHERE id = ?`,
    [title, author_id, category_id, year, description, price, rental_price_2w, rental_price_1m, rental_price_3m, status, is_available ? 1 : 0, id],
    function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка обновления книги' });
      res.json({ success: true });
    }
  );
});

app.delete('/api/admin/books/:id', requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM books WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка удаления книги' });
    res.json({ success: true });
  });
});

app.get('/api/admin/rentals', requireAuth, requireAdmin, (req, res) => {
  db.all(`SELECT r.*, b.title, u.username, a.name as author_name
    FROM rentals r
    JOIN books b ON r.book_id = b.id
    JOIN users u ON r.user_id = u.id
    JOIN authors a ON b.author_id = a.id
    ORDER BY r.start_date DESC`, [], (err, rentals) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения аренд' });
    res.json(rentals);
  });
});

app.get('/api/admin/reminders', requireAuth, requireAdmin, (req, res) => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const today = new Date().toISOString().split('T')[0];
  db.all(`SELECT r.*, b.title, u.username, u.email, a.name as author_name
    FROM rentals r
    JOIN books b ON r.book_id = b.id
    JOIN users u ON r.user_id = u.id
    JOIN authors a ON b.author_id = a.id
    WHERE r.type = 'rent' AND r.status = 'active'
    AND DATE(r.end_date) BETWEEN ? AND ? AND r.reminder_sent = 0
    ORDER BY r.end_date ASC`, [today, tomorrow], (err, rentals) => {
    if (err) return res.status(500).json({ error: 'Ошибка получения напоминаний' });
    res.json(rentals);
  });
});

app.post('/api/admin/reminders/:id/send', requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  db.run('UPDATE rentals SET reminder_sent = 1 WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка обновления напоминания' });
    res.json({ success: true });
  });
});

app.post('/api/admin/rentals/:id/complete', requireAuth, requireAdmin, (req, res) => {
  const { id } = req.params;
  db.get('SELECT book_id FROM rentals WHERE id = ?', [id], (err, rental) => {
    if (err || !rental) return res.status(404).json({ error: 'Аренда не найдена' });
    db.run('UPDATE rentals SET status = ? WHERE id = ?', ['completed', id], (err) => {
      if (err) return res.status(500).json({ error: 'Ошибка завершения аренды' });
      db.run('UPDATE books SET is_available = 1 WHERE id = ?', [rental.book_id], (err) => {
        if (err) return res.status(500).json({ error: 'Ошибка обновления статуса книги' });
        res.json({ success: true });
      });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
