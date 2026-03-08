import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Data file lives in /data/ — persists on Render disk
// On free Render tier without persistent disk, use /tmp fallback
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "..", "data");
// In Docker, DATA_DIR env is set to /app/data
const DATA_FILE = path.join(DATA_DIR, "planner.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

app.use(express.json({ limit: "10mb" }));

// Allow CORS for local dev (OPTIONS preflight)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// NOTE: express.static is registered AFTER all /api/* routes below

// Request logger for /api routes
app.use("/api", (req, _res, next) => {
  console.log(`[API] ${req.method} ${req.path}`);
  next();
});

// ── API: load all data ──────────────────────────────────────────
app.get("/api/data", (req, res) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      res.json(JSON.parse(raw));
    } else {
      res.json(null); // first run — client will use defaults
    }
  } catch (err) {
    console.error("Read error:", err);
    res.status(500).json({ error: "Failed to read data" });
  }
});

// ── API: save all data ──────────────────────────────────────────
app.post("/api/data", (req, res) => {
  try {
    const payload = req.body;
    payload.savedAt = new Date().toISOString();
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), "utf-8");
    res.json({ ok: true, savedAt: payload.savedAt });
  } catch (err) {
    console.error("Write error:", err);
    res.status(500).json({ error: "Failed to save data" });
  }
});

// ── API: download backup ────────────────────────────────────────
app.get("/api/backup", (req, res) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      res.setHeader("Content-Disposition", `attachment; filename="planner_backup_${ts}.json"`);
      res.setHeader("Content-Type", "application/json");
      res.send(raw);
    } else {
      res.status(404).json({ error: "No data yet" });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to read backup" });
  }
});

// ── API: restore from backup ────────────────────────────────────
app.post("/api/restore", (req, res) => {
  try {
    const payload = req.body;
    if (!payload.tasks) {
      return res.status(400).json({ error: "Invalid backup format" });
    }
    payload.restoredAt = new Date().toISOString();
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), "utf-8");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to restore" });
  }
});

// ── API: YClients config (save/load credentials) ───────────────
const YCLIENTS_CONFIG_FILE = path.join(DATA_DIR, "yclients_config.json");

app.get("/api/yclients/config", (req, res) => {
  try {
    if (fs.existsSync(YCLIENTS_CONFIG_FILE)) {
      res.json(JSON.parse(fs.readFileSync(YCLIENTS_CONFIG_FILE, "utf-8")));
    } else {
      res.json({ partnerToken: "", userToken: "", companyId: "", autoSync: false, syncIntervalHours: 24 });
    }
  } catch { res.status(500).json({ error: "Failed to read yclients config" }); }
});

app.post("/api/yclients/config", (req, res) => {
  try {
    fs.writeFileSync(YCLIENTS_CONFIG_FILE, JSON.stringify(req.body, null, 2), "utf-8");
    res.json({ ok: true });
  } catch { res.status(500).json({ error: "Failed to save yclients config" }); }
});

// ── API: YClients auth — get user token ────────────────────────
app.post("/api/yclients/auth", async (req, res) => {
  const { partnerToken, login, password } = req.body;
  if (!partnerToken || !login || !password)
    return res.status(400).json({ error: "partnerToken, login, password required" });
  try {
    const r = await fetch("https://api.yclients.com/api/v1/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/vnd.yclients.v2+json",
        "Authorization": `Bearer ${partnerToken}`,
      },
      body: JSON.stringify({ login, password }),
    });

    // Safe JSON parsing — YClients may return empty body on errors
    const rawText = await r.text();
    console.log(`[YClients auth] HTTP ${r.status}, body: ${rawText.slice(0, 300)}`);

    let data = {};
    try { data = JSON.parse(rawText); } catch (_) {
      return res.status(502).json({
        error: `YClients вернул не-JSON ответ (HTTP ${r.status}). Проверьте Partner Token и убедитесь, что YClients API доступен.`,
        raw: rawText.slice(0, 200),
      });
    }

    if (!r.ok) {
      return res.status(r.status).json({
        error: data.meta?.message || data.message || `YClients HTTP ${r.status}`,
      });
    }

    if (data.success && data.data?.user_token) {
      res.json({ ok: true, userToken: data.data.user_token });
    } else {
      res.status(401).json({
        error: data.meta?.message || data.message || "Авторизация не удалась. Проверьте логин и пароль.",
      });
    }
  } catch (err) {
    console.error("[YClients auth] error:", err);
    res.status(500).json({ error: String(err.message) });
  }
});

// ── API: YClients sync clients → CRM ──────────────────────────
app.post("/api/yclients/sync", async (req, res) => {
  const { partnerToken, userToken, companyId } = req.body;
  if (!partnerToken || !userToken || !companyId)
    return res.status(400).json({ error: "partnerToken, userToken, companyId required" });

  try {
    // Paginate through all clients (max 200 per page)
    let page = 1;
    const allClients = [];
    while (true) {
      const r = await fetch(
        `https://api.yclients.com/api/v1/clients/${companyId}?page=${page}&count=200`,
        {
          headers: {
            "Accept": "application/vnd.yclients.v2+json",
            "Authorization": `Bearer ${partnerToken}, User ${userToken}`,
          },
        }
      );
      const rawText = await r.text();
      let data = {};
      try { data = JSON.parse(rawText); } catch (_) {
        return res.status(502).json({ error: `YClients вернул не-JSON (HTTP ${r.status})`, raw: rawText.slice(0, 200) });
      }
      if (!data.success) {
        return res.status(400).json({ error: data.meta?.message || "YClients API error" });
      }
      const batch = data.data ?? [];
      allClients.push(...batch);
      // If we got less than 200, we're done
      if (batch.length < 200) break;
      page++;
      // Safety cap: 50 pages = 10 000 clients
      if (page > 50) break;
    }

    // Load current planner data
    let plannerData = { contacts: [], touchTasks: [], tasks: [] };
    if (fs.existsSync(DATA_FILE)) {
      plannerData = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    }
    const existing = plannerData.contacts || [];
    const existingPhones = new Set(
      existing.map(c => c.phone?.replace(/\D/g, ""))
    );

    // Format phone helper
    const formatPhone = (raw) => {
      const d = String(raw || "").replace(/\D/g, "");
      let n = d;
      if (n.startsWith("8") && n.length === 11) n = "7" + n.slice(1);
      if (n.startsWith("7") && n.length === 11)
        return `+7 ${n.slice(1,4)} ${n.slice(4,7)} ${n.slice(7,9)} ${n.slice(9,11)}`;
      if (n.length === 10)
        return `+7 ${n.slice(0,3)} ${n.slice(3,6)} ${n.slice(6,8)} ${n.slice(8,10)}`;
      return raw;
    };

    // Merge: add only new contacts (by phone number)
    let added = 0;
    const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
    for (const yc of allClients) {
      const rawPhone = String(yc.phone || "").replace(/\D/g, "");
      if (!rawPhone || existingPhones.has(rawPhone)) continue;
      existingPhones.add(rawPhone);
      existing.push({
        id: genId(),
        name: yc.name || yc.phone || "Без имени",
        phone: formatPhone(yc.phone),
        email: yc.email || undefined,
        source: "yclients",
        notes: yc.comment || undefined,
        createdAt: new Date().toISOString().slice(0, 10),
        tags: ["yclients"],
      });
      added++;
    }

    // Save back
    plannerData.contacts = existing;
    plannerData.savedAt = new Date().toISOString();
    fs.writeFileSync(DATA_FILE, JSON.stringify(plannerData, null, 2), "utf-8");

    // Save sync timestamp to config
    if (fs.existsSync(YCLIENTS_CONFIG_FILE)) {
      const cfg = JSON.parse(fs.readFileSync(YCLIENTS_CONFIG_FILE, "utf-8"));
      cfg.lastSync = new Date().toISOString();
      cfg.lastSyncAdded = added;
      cfg.lastSyncTotal = allClients.length;
      fs.writeFileSync(YCLIENTS_CONFIG_FILE, JSON.stringify(cfg, null, 2), "utf-8");
    }

    res.json({ ok: true, total: allClients.length, added, skipped: allClients.length - added });
  } catch (err) {
    console.error("YClients sync error:", err);
    res.status(500).json({ error: String(err.message) });
  }
});

// ── 404 для неизвестных /api/* роутов (до express.static!) ────
// Без этого express.static может перехватить запрос если в dist/ есть папка api/
app.use("/api", (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// ── Serve built frontend (AFTER all /api/* routes) ────────────
const distPath = path.join(__dirname, "..", "dist");
app.use(express.static(distPath));

// ── Fallback: SPA routing ──────────────────────────────────────
app.get("*", (req, res) => {
  const indexPath = path.join(distPath, "index.html");
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send("Not found — run npm run build first");
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Planner server running on port ${PORT}`);
  console.log(`📁 Data file: ${DATA_FILE}`);
});
