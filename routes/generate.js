const express = require("express");
const { query } = require("../db");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

// Вызов модели Anthropic (ключ хранится на сервере, не на клиенте)
async function askClaude(system, content) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) throw new Error("LLM " + res.status);
  const data = await res.json();
  return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
}

function extractJSON(t) {
  t = t.replace(/```json/g, "").replace(/```/g, "").trim();
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s >= 0) t = t.slice(s, e + 1);
  return JSON.parse(t);
}

async function getSettings(userId) {
  const { rows } = await query("SELECT company, settings FROM users WHERE id=$1", [userId]);
  const s = rows[0] || {};
  return { company: s.company || "Артлайн Дизаин", ...(s.settings || {}) };
}

// POST /api/generate/smeta  { desc }
router.post("/smeta", async (req, res) => {
  const { desc } = req.body || {};
  if (!desc) return res.status(400).json({ error: "Нужно описание стенда (desc)" });
  const st = await getSettings(req.user.id);
  const hints = st.priceHints ? `\nОриентиры по ценам и наименованиям (прайс компании):\n${st.priceHints}` : "";
  const sys = `Ты опытный сметчик компании ${st.company} (${st.city || "Москва"}). По описанию составь ЧЕРНОВИК сметы с наценкой ~${st.markup ?? 20}%. Верни СТРОГО компактный JSON без markdown, короткие ключи:
{"sec":[{"t":"Раздел","r":[{"n":"наименование","u":"ед","q":число,"p":ценаЗаЕд,"h":нормоЧасы}]}]}
Разделы: Конструкции, Отделка, Электрика и свет, Мультимедиа, Мебель, Графика/печать, Монтаж и логистика — только релевантные. Всего 14-20 позиций. Цены реалистичны в рублях.${hints}`;
  try {
    res.json(extractJSON(await askClaude(sys, desc)));
  } catch {
    res.status(502).json({ error: "Не удалось сформировать смету, повторите" });
  }
});

// POST /api/generate/kp  { brief: {client,event,dates,area,budget,scope} }
router.post("/kp", async (req, res) => {
  const b = req.body?.brief || {};
  if (!b.client) return res.status(400).json({ error: "Нужен как минимум клиент (brief.client)" });
  const st = await getSettings(req.user.id);
  const brief = Object.entries(b).map(([k, v]) => `${k}: ${v || "—"}`).join("\n");
  const sys = `Ты руководитель проектов компании ${st.company} (застройка стендов, ${st.city || "Москва"}). По брифу составь КП. Верни СТРОГО JSON без markdown:
{"title":"...","intro":"2-3 предложения","understanding":"1-2 предложения","scope":[{"title":"Раздел","items":["работа"]}],"timeline":[{"phase":"Этап","dur":"срок"}],"pricing":"ориентир стоимости","why":["довод","довод","довод"],"cta":"следующий шаг"}
scope 4-6 разделов по 2-4 пункта, timeline 3-4, why 3. Конкретно, без клише.`;
  try {
    res.json(extractJSON(await askClaude(sys, brief)));
  } catch {
    res.status(502).json({ error: "Не удалось собрать КП, повторите" });
  }
});

module.exports = router;
