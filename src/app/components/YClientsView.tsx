import { useState, useEffect } from "react";
import {
  RefreshCw, Check, X, Eye, EyeOff, AlertTriangle,
  Loader2, Users, Link2, Clock, ChevronDown, ChevronUp, Info
} from "lucide-react";

interface YClientsConfig {
  partnerToken: string;
  userToken: string;
  companyId: string;
  autoSync: boolean;
  syncIntervalHours: number;
  lastSync?: string;
  lastSyncAdded?: number;
  lastSyncTotal?: number;
}

const DEFAULT_CFG: YClientsConfig = {
  partnerToken: "",
  userToken: "",
  companyId: "",
  autoSync: false,
  syncIntervalHours: 24,
};

export function YClientsView() {
  const [cfg, setCfg] = useState<YClientsConfig>(DEFAULT_CFG);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPartnerToken, setShowPartnerToken] = useState(false);
  const [showUserToken, setShowUserToken] = useState(false);

  const [authStatus, setAuthStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [authError, setAuthError] = useState("");
  const [syncStatus, setSyncStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [syncResult, setSyncResult] = useState<{ total: number; added: number; skipped: number } | null>(null);
  const [syncError, setSyncError] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");
  const [showInstructions, setShowInstructions] = useState(false);

  // Load config on mount
  useEffect(() => {
    fetch("/api/yclients/config")
      .then(r => r.json())
      .then(data => setCfg({ ...DEFAULT_CFG, ...data }))
      .catch(() => {});
  }, []);

  const saveConfig = async (updated: YClientsConfig) => {
    setCfg(updated);
    await fetch("/api/yclients/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    setSaveStatus("saved");
    setTimeout(() => setSaveStatus("idle"), 2000);
  };

  const handleAuth = async () => {
    if (!cfg.partnerToken || !login || !password) return;
    setAuthStatus("loading");
    setAuthError("");
    try {
      const r = await fetch("/api/yclients/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerToken: cfg.partnerToken, login, password }),
      });
      const data = await r.json();
      if (data.ok && data.userToken) {
        const updated = { ...cfg, userToken: data.userToken };
        await saveConfig(updated);
        setAuthStatus("ok");
      } else {
        setAuthError(data.error || "Ошибка авторизации");
        setAuthStatus("error");
      }
    } catch (e: any) {
      setAuthError(e.message || "Ошибка сети");
      setAuthStatus("error");
    }
  };

  const handleSync = async () => {
    if (!cfg.partnerToken || !cfg.userToken || !cfg.companyId) return;
    setSyncStatus("loading");
    setSyncError("");
    setSyncResult(null);
    try {
      const r = await fetch("/api/yclients/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerToken: cfg.partnerToken,
          userToken: cfg.userToken,
          companyId: cfg.companyId,
        }),
      });
      const data = await r.json();
      if (data.ok) {
        setSyncResult({ total: data.total, added: data.added, skipped: data.skipped });
        setSyncStatus("ok");
        // Reload config to get updated lastSync
        const cfgR = await fetch("/api/yclients/config");
        const cfgData = await cfgR.json();
        setCfg({ ...DEFAULT_CFG, ...cfgData });
      } else {
        setSyncError(data.error || "Ошибка синхронизации");
        setSyncStatus("error");
      }
    } catch (e: any) {
      setSyncError(e.message || "Ошибка сети");
      setSyncStatus("error");
    }
  };

  const isReadyToSync = cfg.partnerToken && cfg.userToken && cfg.companyId;
  const isReadyToAuth = cfg.partnerToken && login && password;

  return (
    <div className="flex-1 overflow-auto bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-5 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500 flex items-center justify-center shadow-sm">
              <span className="text-white font-bold text-sm">YC</span>
            </div>
            <div>
              <h2 className="text-gray-900 font-bold text-lg">YClients → CRM</h2>
              <p className="text-xs text-gray-400">Синхронизация клиентов из YClients</p>
            </div>
          </div>
          {saveStatus === "saved" && (
            <span className="flex items-center gap-1.5 text-xs text-green-600 font-medium bg-green-50 px-3 py-1.5 rounded-xl">
              <Check className="w-3.5 h-3.5" />Сохранено
            </span>
          )}
        </div>
      </div>

      <div className="p-5 max-w-2xl mx-auto space-y-4">

        {/* How it works */}
        <div className="bg-violet-50 border border-violet-200 rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowInstructions(p => !p)}
            className="w-full flex items-center gap-3 px-5 py-4 hover:bg-violet-100/50 transition-colors"
          >
            <Info className="w-4 h-4 text-violet-500 flex-shrink-0" />
            <span className="text-sm font-semibold text-violet-800 flex-1 text-left">Как подключить YClients?</span>
            {showInstructions ? <ChevronUp className="w-4 h-4 text-violet-400" /> : <ChevronDown className="w-4 h-4 text-violet-400" />}
          </button>
          {showInstructions && (
            <div className="px-5 pb-5 space-y-3 text-sm text-violet-900">
              <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                <li>Зайдите в YClients → <strong>Настройки → Интеграция → API</strong> и получите <strong>Partner token</strong> (токен партнёра).</li>
                <li>Введите Partner token в поле ниже.</li>
                <li>Введите логин (телефон) и пароль от вашего аккаунта YClients — нажмите <strong>«Получить User token»</strong>. User token сохранится автоматически.</li>
                <li>Укажите <strong>Company ID</strong> — числовой ID вашей компании в YClients (виден в URL при открытии компании: <code className="bg-violet-100 px-1 rounded">yclients.com/company/<strong>123456</strong></code>).</li>
                <li>Нажмите <strong>«Синхронизировать»</strong> — новые клиенты появятся в CRM с тегом <code className="bg-violet-100 px-1 rounded">yclients</code>.</li>
              </ol>
              <p className="text-xs text-violet-600 bg-violet-100 rounded-xl px-3 py-2 flex gap-2">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                Уже существующие контакты (по номеру телефона) не дублируются — добавляются только новые.
              </p>
            </div>
          )}
        </div>

        {/* Step 1: Partner Token */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Шаг 1 — Partner Token</p>
          </div>
          <div className="p-5 space-y-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1.5 font-medium">
                Partner Token <span className="text-red-400">*</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showPartnerToken ? "text" : "password"}
                    value={cfg.partnerToken}
                    onChange={e => setCfg(p => ({ ...p, partnerToken: e.target.value }))}
                    onBlur={() => saveConfig(cfg)}
                    placeholder="Токен из настроек YClients → API"
                    className="w-full px-3 py-2.5 pr-10 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-violet-400 focus:bg-white transition-all font-mono"
                  />
                  <button
                    onClick={() => setShowPartnerToken(p => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPartnerToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Auth to get User Token */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Шаг 2 — User Token</p>
            {cfg.userToken && (
              <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                <Check className="w-3 h-3" />Получен
              </span>
            )}
          </div>
          <div className="p-5 space-y-3">
            {cfg.userToken ? (
              <div>
                <label className="block text-sm text-gray-600 mb-1.5 font-medium">User Token (сохранён)</label>
                <div className="relative">
                  <input
                    type={showUserToken ? "text" : "password"}
                    value={cfg.userToken}
                    onChange={e => setCfg(p => ({ ...p, userToken: e.target.value }))}
                    onBlur={() => saveConfig(cfg)}
                    className="w-full px-3 py-2.5 pr-10 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-violet-400 focus:bg-white transition-all font-mono"
                  />
                  <button
                    onClick={() => setShowUserToken(p => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showUserToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  onClick={() => setCfg(p => ({ ...p, userToken: "" }))}
                  className="mt-2 text-xs text-gray-400 hover:text-red-500 transition-colors"
                >
                  Сбросить и ввести заново
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-gray-600 mb-1.5 font-medium">Логин (телефон)</label>
                    <input
                      type="text"
                      value={login}
                      onChange={e => setLogin(e.target.value)}
                      placeholder="+79001234567"
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-violet-400 focus:bg-white transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-1.5 font-medium">Пароль</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2.5 pr-9 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-violet-400 focus:bg-white transition-all"
                      />
                      <button
                        onClick={() => setShowPassword(p => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleAuth}
                  disabled={!isReadyToAuth || authStatus === "loading"}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-500 text-white text-sm font-semibold hover:bg-violet-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {authStatus === "loading"
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Авторизация...</>
                    : authStatus === "ok"
                    ? <><Check className="w-4 h-4" />Готово</>
                    : <><Link2 className="w-4 h-4" />Получить User Token</>
                  }
                </button>
                {authStatus === "error" && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                    <X className="w-3.5 h-3.5 flex-shrink-0" />{authError}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Step 3: Company ID */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Шаг 3 — Company ID</p>
          </div>
          <div className="p-5">
            <label className="block text-sm text-gray-600 mb-1.5 font-medium">
              ID компании в YClients <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={cfg.companyId}
              onChange={e => setCfg(p => ({ ...p, companyId: e.target.value }))}
              onBlur={() => saveConfig(cfg)}
              placeholder="Например: 123456"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-violet-400 focus:bg-white transition-all"
            />
            <p className="text-xs text-gray-400 mt-1.5">
              Виден в URL при открытии компании: yclients.com/company/<strong>123456</strong>
            </p>
          </div>
        </div>

        {/* Sync button */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Шаг 4 — Синхронизация</p>
          </div>
          <div className="p-5 space-y-4">

            {/* Last sync info */}
            {cfg.lastSync && (
              <div className="flex items-center gap-3 px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-sm">
                <Clock className="w-4 h-4 text-green-500 flex-shrink-0" />
                <div>
                  <p className="text-green-800 font-medium">
                    Последняя синхронизация: {new Date(cfg.lastSync).toLocaleString("ru-RU")}
                  </p>
                  {cfg.lastSyncAdded !== undefined && (
                    <p className="text-green-600 text-xs mt-0.5">
                      Загружено из YClients: {cfg.lastSyncTotal} контактов · Добавлено новых: {cfg.lastSyncAdded}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Sync result */}
            {syncStatus === "ok" && syncResult && (
              <div className="flex items-start gap-3 px-4 py-3 bg-green-50 border border-green-200 rounded-xl">
                <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-green-800">
                  <p className="font-semibold">Синхронизация выполнена!</p>
                  <p className="text-xs mt-0.5 text-green-600">
                    Всего в YClients: <strong>{syncResult.total}</strong> ·
                    Добавлено новых: <strong className="text-green-700">{syncResult.added}</strong> ·
                    Пропущено (уже есть): <strong>{syncResult.skipped}</strong>
                  </p>
                </div>
              </div>
            )}

            {syncStatus === "error" && (
              <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                <X className="w-3.5 h-3.5 flex-shrink-0" />{syncError}
              </div>
            )}

            {!isReadyToSync && (
              <div className="flex items-center gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                Заполните Partner Token, User Token и Company ID чтобы начать синхронизацию
              </div>
            )}

            <button
              onClick={handleSync}
              disabled={!isReadyToSync || syncStatus === "loading"}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-violet-500 text-white text-sm font-bold hover:bg-violet-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              {syncStatus === "loading"
                ? <><Loader2 className="w-4 h-4 animate-spin" />Синхронизация...</>
                : <><RefreshCw className="w-4 h-4" /><Users className="w-4 h-4" />Синхронизировать клиентов из YClients</>
              }
            </button>
            <p className="text-xs text-gray-400 text-center">
              Загружает всех клиентов из YClients и добавляет в CRM только новых (без дублей по номеру телефона)
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
