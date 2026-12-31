
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, "gifts.sqlite"));
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  gift_title TEXT NOT NULL DEFAULT 'مفاجأة صغيرة',
  gift_description TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

app.disable("x-powered-by");
app.use(express.json({ limit: "30kb" }));
app.use(express.urlencoded({ extended: false }));

app.use(session({
  store: new SQLiteStore({
    db: "sessions.sqlite",
    dir: DATA_DIR
  }),
  name: "newyear.sid",
  secret: process.env.SESSION_SECRET || "development-secret-change-this",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30
});

function clean(value, max = 2000) {
  return String(value ?? "").trim().slice(0, max);
}

function requireUser(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      error: "سجّل الدخول أولاً."
    });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.isAdmin) {
    return res.status(403).json({
      error: "غير مصرح."
    });
  }
  next();
}

const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || "ChangeThisPassword123!";

if (!process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) {
  console.warn("يرجى ضبط إعدادات .env قبل نشر الموقع.");
}

// تسجيل الدخول
app.post("/api/login", loginLimiter, (req, res) => {
  const username = clean(req.body.username, 80);
  const password = String(req.body.password || "");

  if (!username || !password) {
    return res.status(400).json({
      error: "أدخل اسم المستخدم وكلمة المرور."
    });
  }

  if (
    username === adminUsername &&
    password === adminPassword
  ) {
    req.session.regenerate(err => {
      if (err) {
        return res.status(500).json({
          error: "تعذر بدء الجلسة."
        });
      }

      req.session.isAdmin = true;
      res.json({ admin: true });
    });

    return;
  }

  const user = db.prepare(`
    SELECT * FROM users
    WHERE username = ? AND active = 1
  `).get(username);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({
      error: "اسم المستخدم أو كلمة المرور غير صحيحة."
    });
  }

  req.session.regenerate(err => {
    if (err) {
      return res.status(500).json({
        error: "تعذر بدء الجلسة."
      });
    }

    req.session.userId = user.id;
    res.json({ admin: false });
  });
});

app.get("/api/me", (req, res) => {
  if (req.session.isAdmin) {
    return res.json({ admin: true });
  }

  if (!req.session.userId) {
    return res.json({ loggedIn: false });
  }

  const user = db.prepare(`
    SELECT id, username, display_name,
    message, gift_title, gift_description
    FROM users
    WHERE id = ? AND active = 1
  `).get(req.session.userId);

  if (!user) {
    return res.json({ loggedIn: false });
  }

  res.json({
    loggedIn: true,
    user
  });
});

// تسجيل الخروج
app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get(
  "/api/admin/users",
  adminLimiter,
  requireAdmin,
  (req, res) => {
    const users = db.prepare(`
      SELECT id, username, display_name,
      message, gift_title, gift_description,
      active, created_at
      FROM users
      ORDER BY id DESC
    `).all();

    res.json({ users });
  }
);

app.post(
  "/api/admin/users",
  adminLimiter,
  requireAdmin,
  (req, res) => {
    const username = clean(req.body.username, 80);
    const displayName = clean(req.body.displayName, 100);
    const password = String(req.body.password || "");
    const message = clean(req.body.message, 4000);
    const giftTitle = clean(req.body.giftTitle, 120) || "مفاجأة صغيرة";
    const giftDescription = clean(req.body.giftDescription, 4000);

    if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(username)) {
      return res.status(400).json({
        error: "اسم المستخدم يجب أن يكون 3 أحرف على الأقل وبالإنجليزية."
      });
    }

    if (!displayName) {
      return res.status(400).json({
        error: "اكتب الاسم الظاهر."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
      });
    }

    try {
      const info = db.prepare(`
        INSERT INTO users
        (username, display_name, password_hash,
        message, gift_title, gift_description)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        username,
        displayName,
        bcrypt.hashSync(password, 12),
        message,
        giftTitle,
        giftDescription
      );

      res.json({
        ok: true,
        id: info.lastInsertRowid
      });

    } catch {
      res.status(409).json({
        error: "اسم المستخدم مستخدم مسبقاً."
      });
    }
  }
);

app.put(
  "/api/admin/users/:id",
  adminLimiter,
  requireAdmin,
  (req, res) => {
    const id = Number(req.params.id);
    const displayName = clean(req.body.displayName, 100);
    const message = clean(req.body.message, 4000);
    const giftTitle = clean(req.body.giftTitle, 120) || "مفاجأة صغيرة";
    const giftDescription = clean(req.body.giftDescription, 4000);
    const active = req.body.active === false ? 0 : 1;

    if (!Number.isInteger(id) || id < 1 || !displayName) {
      return res.status(400).json({
        error: "بيانات غير صالحة."
      });
    }

    const result = db.prepare(`
      UPDATE users
      SET display_name = ?,
          message = ?,
          gift_title = ?,
          gift_description = ?,
          active = ?
      WHERE id = ?
    `).run(
      displayName,
      message,
      giftTitle,
      giftDescription,
      active,
      id
    );

    if (!result.changes) {
      return res.status(404).json({
        error: "المستخدم غير موجود."
      });
    }

    res.json({ ok: true });
  }
);

app.put(
  "/api/admin/users/:id/password",
  adminLimiter,
  requireAdmin,
  (req, res) => {
    const id = Number(req.params.id);
    const password = String(req.body.password || "");

    if (!Number.isInteger(id) || id < 1 || password.length < 8) {
      return res.status(400).json({
        error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل."
      });
    }

    const result = db.prepare(`
      UPDATE users
      SET password_hash = ?
      WHERE id = ?
    `).run(
      bcrypt.hashSync(password, 12),
      id
    );

    if (!result.changes) {
      return res.status(404).json({
        error: "المستخدم غير موجود."
      });
    }

    res.json({ ok: true });
  }
);

app.delete(
  "/api/admin/users/:id",
  adminLimiter,
  requireAdmin,
  (req, res) => {
    const result = db.prepare(`
      DELETE FROM users WHERE id = ?
    `).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        error: "المستخدم غير موجود."
      });
    }

    res.json({ ok: true });
  }
);

// ملفات الواجهة
app.use(express.static(path.join(__dirname, "public")));

app.get("*", (req, res) => {
  res.sendFile(
    path.join(__dirname, "public", "index.html")
  );
});

app.listen(PORT, () => {
  console.log(`Website running at http://localhost:${PORT}`);
});
