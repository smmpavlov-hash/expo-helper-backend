const express = require("express");
const { query } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();

// Тарифы (цены без НДС, ₽/мес)
const PLANS = {
  start: { name: "Старт", monthly: 3900 },
  team: { name: "Команда", monthly: 9900 },
  pro: { name: "Про", monthly: null }, // по запросу
};
const VAT = 22;

// GET /api/billing/plans — публично
router.get("/plans", (req, res) => {
  res.json(Object.entries(PLANS).map(([id, p]) => ({ id, ...p, vat: VAT })));
});

router.use(auth);

// POST /api/billing/subscribe { plan, period }
// ЗАГЛУШКА: реального приёма денег нет. Создаёт подписку и счёт с НДС 22%.
// В бою здесь: генерация счёта в 1С/банке, проверка оплаты по расчётному счёту.
router.post("/subscribe", async (req, res) => {
  const { plan, period = "month" } = req.body || {};
  const p = PLANS[plan];
  if (!p || p.monthly == null) return res.status(400).json({ error: "Неизвестный тариф или тариф по запросу" });

  const months = period === "year" ? 10 : 1; // год = 10 месяцев (2 в подарок)
  const net = p.monthly * months;
  const total = Math.round(net * (1 + VAT / 100));

  const inv = await query(
    "INSERT INTO invoices (user_id, plan, amount_net, vat_rate, amount_total) VALUES ($1,$2,$3,$4,$5) RETURNING *",
    [req.user.id, plan, net, VAT, total]
  );
  const interval = period === "year" ? "1 year" : "1 month";
  await query(
    `INSERT INTO subscriptions (user_id, plan, status, period, expires_at)
     VALUES ($1,$2,'past_due',$3, now() + interval '${interval}')`,
    [req.user.id, plan, period]
  );
  res.status(201).json({
    invoice: inv.rows[0],
    note: "Счёт выставлен. Доступ активируется после поступления оплаты на расчётный счёт (заглушка).",
  });
});

// POST /api/billing/mark-paid/:invoiceId — ЗАГЛУШКА подтверждения оплаты
router.post("/mark-paid/:invoiceId", async (req, res) => {
  const { rows } = await query(
    "UPDATE invoices SET status='paid' WHERE id=$1 AND user_id=$2 RETURNING *",
    [req.params.invoiceId, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Счёт не найден" });
  await query("UPDATE subscriptions SET status='active' WHERE user_id=$1 AND status='past_due'", [req.user.id]);
  res.json({ ok: true, invoice: rows[0] });
});

// GET /api/billing/invoices
router.get("/invoices", async (req, res) => {
  const { rows } = await query("SELECT * FROM invoices WHERE user_id=$1 ORDER BY created_at DESC", [req.user.id]);
  res.json(rows);
});

module.exports = router;
