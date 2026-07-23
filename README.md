# Expo Helper — бэкенд-скелет

Серверная половина продукта: регистрация/вход, хранение проектов по пользователям, генерация смет и КП (ключ модели живёт на сервере, не на клиенте), заглушка биллинга с НДС 22%.

Стек: **Node.js (Express) + PostgreSQL + JWT**. Это скелет для развёртывания и расширения, не финальный продакшн.

## Запуск локально

```bash
# 1. Зависимости
npm install

# 2. Настройки
cp .env.example .env
#   — впишите DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY

# 3. Поднимите PostgreSQL и создайте базу
createdb expohelper

# 4. Инициализация таблиц (или произойдёт автоматически при старте)
npm run initdb

# 5. Старт
npm start        # или npm run dev — с авто-перезапуском
```

Проверка: `GET http://localhost:3000/api/health`

## Развёртывание в РФ (152-ФЗ)

Разворачивайте на облаке с серверами в России (Selectel, Timeweb Cloud, Yandex Cloud). База и файлы — в РФ. Для управляемого PostgreSQL раскомментируйте `ssl` в `db.js`.

## API

Все ответы — JSON. Авторизация: заголовок `Authorization: Bearer <token>`.

### Аутентификация
| Метод | Путь | Тело | Что делает |
|---|---|---|---|
| POST | `/api/auth/register` | `{email, password, company}` | Регистрация + 7-дневный триал, возвращает `token` |
| POST | `/api/auth/login` | `{email, password}` | Вход, возвращает `token` |
| GET | `/api/auth/me` | — | Профиль текущего пользователя |
| PUT | `/api/auth/settings` | `{company, settings:{city,markup,priceHints}}` | Профиль компании для генерации |

### Проекты (нужен токен)
| Метод | Путь | Тело | Что делает |
|---|---|---|---|
| GET | `/api/projects` | — | Список смет/КП пользователя |
| GET | `/api/projects/:id` | — | Один проект с содержимым |
| POST | `/api/projects` | `{type:'Смета'|'КП', client, sum, payload}` | Сохранить |
| DELETE | `/api/projects/:id` | — | Удалить |

### Генерация (нужен токен)
| Метод | Путь | Тело | Что делает |
|---|---|---|---|
| POST | `/api/generate/smeta` | `{desc}` | Черновик сметы (JSON `{sec:[…]}`), считает по прайсу из настроек |
| POST | `/api/generate/kp` | `{brief:{client,event,dates,area,budget,scope}}` | КП (JSON) |

### Биллинг — ЗАГЛУШКА (нужен токен, кроме `/plans`)
| Метод | Путь | Тело | Что делает |
|---|---|---|---|
| GET | `/api/billing/plans` | — | Тарифы (цены без НДС, ставка НДС) |
| POST | `/api/billing/subscribe` | `{plan:'start'|'team', period:'month'|'year'}` | Создаёт счёт с НДС 22% и подписку `past_due` |
| POST | `/api/billing/mark-paid/:invoiceId` | — | Имитация подтверждения оплаты → подписка `active` |
| GET | `/api/billing/invoices` | — | Счета пользователя |

## Что доделать до продакшна

- **Реальный биллинг**: выставление счёта в 1С/банке, сверка оплаты по расчётному счёту, счета-фактуры с НДС 22%. Сейчас — заглушка.
- **Проверка доступа по подписке** (middleware, блокирующий генерацию при `status != active/trial`).
- **Загрузка прайса из Excel** на сервере (эндпоинт + парсинг в `settings.priceHints` или отдельную таблицу).
- **Лимиты и учёт использования** по тарифу (кол-во смет на «Старте»).
- **Валидация входных данных** (например, zod/joi), rate-limiting, логирование.
- **Уведомление в Роскомнадзор** и политика конфиденциальности перед сбором реальных данных.
- **Подключение фронтенда**: заменить прямые вызовы Anthropic из артефакта на вызовы этих эндпоинтов.

## Структура

```
server.js            — точка входа, middleware, маршруты
db.js                — пул PostgreSQL + init схемы
schema.sql           — таблицы: users, projects, subscriptions, invoices
middleware/auth.js   — проверка JWT
routes/auth.js       — регистрация, вход, профиль, настройки
routes/projects.js   — CRUD проектов
routes/generate.js   — генерация сметы и КП через модель
routes/billing.js    — тарифы, подписки, счета (заглушка)
```
