const express = require("express");
const { query } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth); // все маршруты требуют авторизации

// GET /api/projects — список проектов пользователя
router.get("/", async (req, res) => {
  const { rows } = await query(
    "SELECT id, type, client, sum, created_at FROM projects WHERE user_id=$1 ORDER BY created_at DESC",
    [req.user.id]
  );
  res.json(rows);
});

// GET /api/projects/:id — один проект с payload
router.get("/:id", async (req, res) => {
  const { rows } = await query("SELECT * FROM projects WHERE id=$1 AND user_id=$2", [req.params.id, req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: "Не найдено" });
  res.json(rows[0]);
});

// POST /api/projects — сохранить смету/КП
router.post("/", async (req, res) => {
  const { type, client, sum, payload } = req.body || {};
  if (!["Смета", "КП"].includes(type) || !payload)
    return res.status(400).json({ error: "Нужны type ('Смета'|'КП') и payload" });
  const { rows } = await query(
    "INSERT INTO projects (user_id, type, client, sum, payload) VALUES ($1,$2,$3,$4,$5) RETURNING id, type, client, sum, created_at",
    [req.user.id, type, client || null, sum || 0, JSON.stringify(payload)]
  );
  res.status(201).json(rows[0]);
});

// DELETE /api/projects/:id
router.delete("/:id", async (req, res) => {
  const { rowCount } = await query("DELETE FROM projects WHERE id=$1 AND user_id=$2", [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ error: "Не найдено" });
  res.json({ ok: true });
});

module.exports = router;
