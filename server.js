require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./db");

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "1mb" }));

// health
app.get("/api/health", (req, res) => res.json({ ok: true, service: "expo-helper", ts: Date.now() }));

// маршруты
app.use("/api/auth", require("./routes/auth"));
app.use("/api/projects", require("./routes/projects"));
app.use("/api/generate", require("./routes/generate"));
app.use("/api/billing", require("./routes/billing"));

// 404 + обработчик ошибок
app.use((req, res) => res.status(404).json({ error: "Маршрут не найден" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

const PORT = process.env.PORT || 3000;
db.init()
  .then(() => app.listen(PORT, () => console.log(`Expo Helper backend на :${PORT}`)))
  .catch((e) => {
    console.error("Не удалось инициализировать БД:", e.message);
    process.exit(1);
  });
