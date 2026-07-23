const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { query } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

function sign(user) {
  return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { email, password, company } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Нужны email и пароль" });
  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await query(
      "INSERT INTO users (email, password_hash, company) VALUES ($1,$2,$3) RETURNING id, email, company, settings",
      [email.toLowerCase().trim(), hash, company || null]
    );
    // при регистрации сразу заводим триал на тариф team на 7 дней
    await query(
      "INSERT INTO subscriptions (user_id, plan, status, expires_at) VALUES ($1,'team','trial', now() + interval '7 days')",
      [rows[0].id]
    );
    res.json({ token: sign(rows[0]), user: rows[0] });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "Такой email уже зарегистрирован" });
    res.status(500).json({ error: "Ошибка регистрации" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  const { rows } = await query("SELECT * FROM users WHERE email=$1", [(email || "").toLowerCase().trim()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password || "", user.password_hash)))
    return res.status(401).json({ error: "Неверный email или пароль" });
  res.json({ token: sign(user), user: { id: user.id, email: user.email, company: user.company, settings: user.settings } });
});

// GET /api/auth/me
router.get("/me", auth, async (req, res) => {
  const { rows } = await query("SELECT id, email, company, settings FROM users WHERE id=$1", [req.user.id]);
  res.json(rows[0]);
});

// PUT /api/auth/settings — профиль компании для генерации
router.put("/settings", auth, async (req, res) => {
  const { company, settings } = req.body || {};
  const { rows } = await query(
    "UPDATE users SET company=COALESCE($2,company), settings=COALESCE($3,settings) WHERE id=$1 RETURNING id, email, company, settings",
    [req.user.id, company ?? null, settings ? JSON.stringify(settings) : null]
  );
  res.json(rows[0]);
});

module.exports = router;
