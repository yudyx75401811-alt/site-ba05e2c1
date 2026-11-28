-- 徒步时间计算器：联系留言与匿名事件（本站自己的 D1）。
-- shipsite_contact_messages 的列与 owner-accounts.md 的约定一致：
-- id = "msg_" + 16 位小写十六进制；payload 是含 name/email/message 的 JSON。
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name, occurred_at);
