const path = require("path");
const express = require("express");
const Database = require("better-sqlite3");

const app = express();
const port = Number(process.env.PORT || 3000);
const databasePath = process.env.DATABASE_PATH || path.join(__dirname, "data", "app.db");

const db = new Database(databasePath);
db.pragma("foreign_keys = ON");

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const now = () => new Date().toISOString();

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS strategies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      summary TEXT DEFAULT '',
      metric TEXT DEFAULT '',
      horizon TEXT DEFAULT '',
      status TEXT DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS needs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      strategy_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      evidence TEXT DEFAULT '',
      impact TEXT DEFAULT '',
      priority TEXT DEFAULT 'medium',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(strategy_id) REFERENCES strategies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS initiatives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      need_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      spec TEXT DEFAULT '',
      owner TEXT DEFAULT '',
      target_date TEXT DEFAULT '',
      status TEXT DEFAULT 'planned',
      progress INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(need_id) REFERENCES needs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      initiative_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      owner TEXT DEFAULT '',
      status TEXT DEFAULT 'todo',
      progress INTEGER DEFAULT 0,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(initiative_id) REFERENCES initiatives(id) ON DELETE CASCADE
    );
  `);

  const strategyCount = db.prepare("SELECT COUNT(*) AS count FROM strategies").get().count;
  if (strategyCount > 0) {
    return;
  }

  const insertStrategy = db.prepare(`
    INSERT INTO strategies (title, summary, metric, horizon, status, created_at, updated_at)
    VALUES (@title, @summary, @metric, @horizon, @status, @created_at, @updated_at)
  `);
  const insertNeed = db.prepare(`
    INSERT INTO needs (strategy_id, title, evidence, impact, priority, created_at, updated_at)
    VALUES (@strategy_id, @title, @evidence, @impact, @priority, @created_at, @updated_at)
  `);
  const insertInitiative = db.prepare(`
    INSERT INTO initiatives (need_id, title, spec, owner, target_date, status, progress, created_at, updated_at)
    VALUES (@need_id, @title, @spec, @owner, @target_date, @status, @progress, @created_at, @updated_at)
  `);
  const insertTask = db.prepare(`
    INSERT INTO tasks (initiative_id, title, owner, status, progress, note, created_at, updated_at)
    VALUES (@initiative_id, @title, @owner, @status, @progress, @note, @created_at, @updated_at)
  `);

  const timestamp = now();
  const strategyId = insertStrategy.run({
    title: "AI Support Experience を 90 日で一本化する",
    summary: "顧客が迷わず自己解決し、必要時のみ人に引き継がれる導線を作る。",
    metric: "問い合わせ一次解決率 62% → 80%",
    horizon: "Q3 2026",
    status: "active",
    created_at: timestamp,
    updated_at: timestamp
  }).lastInsertRowid;

  const needA = insertNeed.run({
    strategy_id: strategyId,
    title: "問い合わせ前に、状況に合った回答候補をすぐ見つけたい",
    evidence: "インタビュー 12 件中 9 件が『探す場所が多すぎる』と回答",
    impact: "サポート流入の削減と初回解決率の改善",
    priority: "high",
    created_at: timestamp,
    updated_at: timestamp
  }).lastInsertRowid;

  const needB = insertNeed.run({
    strategy_id: strategyId,
    title: "営業・CS・開発が同じ方針線上で仕様判断したい",
    evidence: "Teams 口頭合意のみで後追いできない案件が継続発生",
    impact: "仕様の手戻り削減、意思決定の再利用",
    priority: "high",
    created_at: timestamp,
    updated_at: timestamp
  }).lastInsertRowid;

  const initiativeA = insertInitiative.run({
    need_id: needA,
    title: "ケース別ガイド面の再設計",
    spec: "問い合わせ種別、契約プラン、緊急度で分岐し、最短回答へ誘導する。",
    owner: "CS Platform",
    target_date: "2026-07-15",
    status: "in_progress",
    progress: 48,
    created_at: timestamp,
    updated_at: timestamp
  }).lastInsertRowid;

  const initiativeB = insertInitiative.run({
    need_id: needB,
    title: "方針から仕様までを一本で追える決裁テンプレート",
    spec: "顧客根拠、仕様メモ、進捗を同じ画面に集約し、更新履歴も残す。",
    owner: "Product Ops",
    target_date: "2026-06-28",
    status: "planned",
    progress: 18,
    created_at: timestamp,
    updated_at: timestamp
  }).lastInsertRowid;

  insertTask.run({
    initiative_id: initiativeA,
    title: "現行 FAQ 導線の離脱箇所を分析",
    owner: "Mika",
    status: "done",
    progress: 100,
    note: "上位 3 パターンの離脱点を確認済み",
    created_at: timestamp,
    updated_at: timestamp
  });

  insertTask.run({
    initiative_id: initiativeA,
    title: "新導線のモバイル UI を作成",
    owner: "Ken",
    status: "doing",
    progress: 55,
    note: "FAQ から会話型案内へ遷移設計中",
    created_at: timestamp,
    updated_at: timestamp
  });

  insertTask.run({
    initiative_id: initiativeB,
    title: "口頭合意の議事ログ運用を要件化",
    owner: "Aya",
    status: "todo",
    progress: 10,
    note: "Teams 会議の decision log 自動転記方式を比較中",
    created_at: timestamp,
    updated_at: timestamp
  });
}

function listTree() {
  const strategies = db.prepare("SELECT * FROM strategies ORDER BY updated_at DESC, id DESC").all();
  const needs = db.prepare("SELECT * FROM needs ORDER BY id ASC").all();
  const initiatives = db.prepare("SELECT * FROM initiatives ORDER BY id ASC").all();
  const tasks = db.prepare("SELECT * FROM tasks ORDER BY id ASC").all();

  const taskMap = new Map();
  for (const task of tasks) {
    if (!taskMap.has(task.initiative_id)) {
      taskMap.set(task.initiative_id, []);
    }
    taskMap.get(task.initiative_id).push(task);
  }

  const initiativeMap = new Map();
  for (const initiative of initiatives) {
    const attachedTasks = taskMap.get(initiative.id) || [];
    const computedProgress = attachedTasks.length
      ? Math.round(attachedTasks.reduce((sum, task) => sum + Number(task.progress || 0), 0) / attachedTasks.length)
      : Number(initiative.progress || 0);
    const record = {
      ...initiative,
      progress: computedProgress,
      tasks: attachedTasks
    };
    if (!initiativeMap.has(initiative.need_id)) {
      initiativeMap.set(initiative.need_id, []);
    }
    initiativeMap.get(initiative.need_id).push(record);
  }

  const needMap = new Map();
  for (const need of needs) {
    const attachedInitiatives = initiativeMap.get(need.id) || [];
    const computedProgress = attachedInitiatives.length
      ? Math.round(attachedInitiatives.reduce((sum, initiative) => sum + Number(initiative.progress || 0), 0) / attachedInitiatives.length)
      : 0;
    const record = {
      ...need,
      progress: computedProgress,
      initiatives: attachedInitiatives
    };
    if (!needMap.has(need.strategy_id)) {
      needMap.set(need.strategy_id, []);
    }
    needMap.get(need.strategy_id).push(record);
  }

  return strategies.map((strategy) => {
    const attachedNeeds = needMap.get(strategy.id) || [];
    const computedProgress = attachedNeeds.length
      ? Math.round(attachedNeeds.reduce((sum, need) => sum + Number(need.progress || 0), 0) / attachedNeeds.length)
      : 0;
    return {
      ...strategy,
      progress: computedProgress,
      needs: attachedNeeds
    };
  });
}

function ensureText(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function clampProgress(value) {
  const number = Number(value);
  if (Number.isNaN(number)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(number)));
}

function touchStrategy(strategyId) {
  if (!strategyId) {
    return;
  }
  db.prepare("UPDATE strategies SET updated_at = ? WHERE id = ?").run(now(), strategyId);
}

function strategyIdForNeed(needId) {
  const row = db.prepare("SELECT strategy_id FROM needs WHERE id = ?").get(needId);
  return row ? row.strategy_id : null;
}

function strategyIdForInitiative(initiativeId) {
  const row = db.prepare(`
    SELECT needs.strategy_id AS strategy_id
    FROM initiatives
    JOIN needs ON needs.id = initiatives.need_id
    WHERE initiatives.id = ?
  `).get(initiativeId);
  return row ? row.strategy_id : null;
}

function updateInitiativeProgressFromTasks(initiativeId) {
  const rows = db.prepare("SELECT progress FROM tasks WHERE initiative_id = ?").all(initiativeId);
  const progress = rows.length
    ? Math.round(rows.reduce((sum, row) => sum + Number(row.progress || 0), 0) / rows.length)
    : 0;
  db.prepare("UPDATE initiatives SET progress = ?, updated_at = ? WHERE id = ?").run(progress, now(), initiativeId);
  touchStrategy(strategyIdForInitiative(initiativeId));
}

initDatabase();

app.get("/api/tree", (req, res) => {
  res.json({ strategies: listTree() });
});

app.post("/api/strategies", (req, res) => {
  const timestamp = now();
  const result = db.prepare(`
    INSERT INTO strategies (title, summary, metric, horizon, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    ensureText(req.body.title, "Untitled Main Line"),
    ensureText(req.body.summary),
    ensureText(req.body.metric),
    ensureText(req.body.horizon),
    ensureText(req.body.status, "draft"),
    timestamp,
    timestamp
  );
  res.status(201).json({ id: result.lastInsertRowid });
});

app.patch("/api/strategies/:id", (req, res) => {
  db.prepare(`
    UPDATE strategies
    SET title = ?, summary = ?, metric = ?, horizon = ?, status = ?, updated_at = ?
    WHERE id = ?
  `).run(
    ensureText(req.body.title, "Untitled Main Line"),
    ensureText(req.body.summary),
    ensureText(req.body.metric),
    ensureText(req.body.horizon),
    ensureText(req.body.status, "draft"),
    now(),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete("/api/strategies/:id", (req, res) => {
  db.prepare("DELETE FROM strategies WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

app.post("/api/needs", (req, res) => {
  const timestamp = now();
  const result = db.prepare(`
    INSERT INTO needs (strategy_id, title, evidence, impact, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(req.body.strategyId),
    ensureText(req.body.title, "Untitled Need"),
    ensureText(req.body.evidence),
    ensureText(req.body.impact),
    ensureText(req.body.priority, "medium"),
    timestamp,
    timestamp
  );
  touchStrategy(Number(req.body.strategyId));
  res.status(201).json({ id: result.lastInsertRowid });
});

app.patch("/api/needs/:id", (req, res) => {
  const needId = Number(req.params.id);
  db.prepare(`
    UPDATE needs
    SET title = ?, evidence = ?, impact = ?, priority = ?, updated_at = ?
    WHERE id = ?
  `).run(
    ensureText(req.body.title, "Untitled Need"),
    ensureText(req.body.evidence),
    ensureText(req.body.impact),
    ensureText(req.body.priority, "medium"),
    now(),
    needId
  );
  touchStrategy(strategyIdForNeed(needId));
  res.json({ ok: true });
});

app.delete("/api/needs/:id", (req, res) => {
  const needId = Number(req.params.id);
  const strategyId = strategyIdForNeed(needId);
  db.prepare("DELETE FROM needs WHERE id = ?").run(needId);
  touchStrategy(strategyId);
  res.json({ ok: true });
});

app.post("/api/initiatives", (req, res) => {
  const timestamp = now();
  const result = db.prepare(`
    INSERT INTO initiatives (need_id, title, spec, owner, target_date, status, progress, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(req.body.needId),
    ensureText(req.body.title, "Untitled Initiative"),
    ensureText(req.body.spec),
    ensureText(req.body.owner),
    ensureText(req.body.targetDate),
    ensureText(req.body.status, "planned"),
    clampProgress(req.body.progress),
    timestamp,
    timestamp
  );
  touchStrategy(strategyIdForNeed(Number(req.body.needId)));
  res.status(201).json({ id: result.lastInsertRowid });
});

app.patch("/api/initiatives/:id", (req, res) => {
  const initiativeId = Number(req.params.id);
  db.prepare(`
    UPDATE initiatives
    SET title = ?, spec = ?, owner = ?, target_date = ?, status = ?, progress = ?, updated_at = ?
    WHERE id = ?
  `).run(
    ensureText(req.body.title, "Untitled Initiative"),
    ensureText(req.body.spec),
    ensureText(req.body.owner),
    ensureText(req.body.targetDate),
    ensureText(req.body.status, "planned"),
    clampProgress(req.body.progress),
    now(),
    initiativeId
  );
  touchStrategy(strategyIdForInitiative(initiativeId));
  res.json({ ok: true });
});

app.delete("/api/initiatives/:id", (req, res) => {
  const initiativeId = Number(req.params.id);
  const strategyId = strategyIdForInitiative(initiativeId);
  db.prepare("DELETE FROM initiatives WHERE id = ?").run(initiativeId);
  touchStrategy(strategyId);
  res.json({ ok: true });
});

app.post("/api/tasks", (req, res) => {
  const timestamp = now();
  const initiativeId = Number(req.body.initiativeId);
  const result = db.prepare(`
    INSERT INTO tasks (initiative_id, title, owner, status, progress, note, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    initiativeId,
    ensureText(req.body.title, "Untitled Task"),
    ensureText(req.body.owner),
    ensureText(req.body.status, "todo"),
    clampProgress(req.body.progress),
    ensureText(req.body.note),
    timestamp,
    timestamp
  );
  updateInitiativeProgressFromTasks(initiativeId);
  res.status(201).json({ id: result.lastInsertRowid });
});

app.patch("/api/tasks/:id", (req, res) => {
  const taskId = Number(req.params.id);
  const existing = db.prepare("SELECT initiative_id FROM tasks WHERE id = ?").get(taskId);
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  db.prepare(`
    UPDATE tasks
    SET title = ?, owner = ?, status = ?, progress = ?, note = ?, updated_at = ?
    WHERE id = ?
  `).run(
    ensureText(req.body.title, "Untitled Task"),
    ensureText(req.body.owner),
    ensureText(req.body.status, "todo"),
    clampProgress(req.body.progress),
    ensureText(req.body.note),
    now(),
    taskId
  );

  updateInitiativeProgressFromTasks(existing.initiative_id);
  res.json({ ok: true });
});

app.delete("/api/tasks/:id", (req, res) => {
  const taskId = Number(req.params.id);
  const existing = db.prepare("SELECT initiative_id FROM tasks WHERE id = ?").get(taskId);
  if (existing) {
    db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId);
    updateInitiativeProgressFromTasks(existing.initiative_id);
  }
  res.json({ ok: true });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, () => {
  console.log(`Northstar Thread running on http://localhost:${port}`);
});
