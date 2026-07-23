-- Схема БД Expo Helper (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  company       TEXT,
  -- профиль, который подставляется в генерацию (город, наценка, прайс-подсказки)
  settings      JSONB NOT NULL DEFAULT '{"city":"Москва","markup":20,"priceHints":""}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('Смета','КП')),
  client      TEXT,
  sum         NUMERIC DEFAULT 0,
  payload     JSONB NOT NULL,          -- сохранённая структура сметы/КП
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id, created_at DESC);

-- Биллинг (заглушка: тарифы, подписки, счета)
CREATE TABLE IF NOT EXISTS subscriptions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan        TEXT NOT NULL,           -- 'start' | 'team' | 'pro'
  status      TEXT NOT NULL DEFAULT 'trial',  -- 'trial' | 'active' | 'past_due' | 'canceled'
  period      TEXT NOT NULL DEFAULT 'month',  -- 'month' | 'year'
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS invoices (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan        TEXT NOT NULL,
  amount_net  NUMERIC NOT NULL,        -- без НДС
  vat_rate    NUMERIC NOT NULL DEFAULT 22,
  amount_total NUMERIC NOT NULL,       -- с НДС
  status      TEXT NOT NULL DEFAULT 'issued', -- 'issued' | 'paid' | 'canceled'
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
