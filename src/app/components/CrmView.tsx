import { useState, useRef } from "react";
import {
  Users, Phone, Mail, Building2, Plus, Edit2, Trash2, X,
  Upload, ChevronDown, ChevronUp, Calendar, Check, Clock,
  FileText, Tag, Search, Filter, ShieldBan, AlertTriangle, RotateCcw, Link2
} from "lucide-react";
import { format, addDays, parseISO } from "date-fns";
import {
  CrmContact, TouchTask, KanbanStatus, TASK_COLORS, Task,
  TOUCH_SCHEDULE_DAYS, KANBAN_COLUMNS, RU_MONTHS_SHORT, SOURCE_OPTIONS
} from "./calendarTypes";

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

// Format phone to +7 900 900 99 99
function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  let d = digits;
  if (d.startsWith("8") && d.length === 11) d = "7" + d.slice(1);
  if (d.startsWith("7") && d.length === 11) {
    return `+7 ${d.slice(1,4)} ${d.slice(4,7)} ${d.slice(7,9)} ${d.slice(9,11)}`;
  }
  if (d.length === 10) {
    return `+7 ${d.slice(0,3)} ${d.slice(3,6)} ${d.slice(6,8)} ${d.slice(8,10)}`;
  }
  return raw; // fallback if unrecognized format
}
function dateToStr(d: Date) { return format(d, "yyyy-MM-dd"); }

import { TouchSetting, defaultTouchSettings } from "./calendarTypes";

interface CrmViewProps {
  contacts: CrmContact[];
  touchTasks: TouchTask[];
  calendarTasks?: Task[];
  touchSettings?: TouchSetting[];
  onContactsChange: (c: CrmContact[]) => void;
  onTouchTasksChange: (t: TouchTask[]) => void;
  onAddToCalendar: (task: Task) => void;
}

// ── Contact Modal ──────────────────────────────────────────────
function ContactModal({
  contact, onSave, onClose
}: { contact: CrmContact | null; onSave: (c: Omit<CrmContact, "id" | "createdAt">) => void; onClose: () => void }) {
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [source, setSource] = useState(contact?.source ?? "");
  const [customSource, setCustomSource] = useState(
    contact?.source && !["сайт","вк","инстаграм","телеграм","друзья","тик ток","реклама","рассылка","неизвестно"].includes(contact.source)
      ? contact.source : ""
  );
  const [notes, setNotes] = useState(contact?.notes ?? "");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>(contact?.tags ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Введите имя";
    if (!phone.trim()) e.phone = "Введите телефон";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const addTag = (v: string) => {
    const t = v.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-gray-900 text-base font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-500" />
            {contact ? "Редактировать контакт" : "Новый контакт"}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4 max-h-[72vh] overflow-y-auto">
          <div>
            <label className="block text-sm text-gray-600 mb-1.5 font-medium">Имя *</label>
            <input value={name} onChange={e => setName(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-all ${errors.name ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-blue-400 focus:bg-white"}`}
              placeholder="Иван Иванов" />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1.5 font-medium">Телефон *</label>
            <input value={phone} onChange={e => setPhone(e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-all ${errors.phone ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-blue-400 focus:bg-white"}`}
              placeholder="+7 900 000 00 00" />
            {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1.5 font-medium">Email</label>
              <input value={email} onChange={e => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all"
                placeholder="email@example.com" />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1.5 font-medium">Источник</label>
              <select value={source === "указать свою" || (!["сайт","вк","инстаграм","телеграм","друзья","тик ток","реклама","рассылка","неизвестно",""].includes(source)) ? "указать свою" : source}
                onChange={e => setSource(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all">
                <option value="">— выбрать —</option>
                {["сайт","вк","инстаграм","телеграм","друзья","тик ток","реклама","рассылка","неизвестно"].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="указать свою">✏️ указать свою</option>
              </select>
            </div>
          </div>
          {(source === "указать свою" || (source && !["сайт","вк","инстаграм","телеграм","друзья","тик ток","реклама","рассылка","неизвестно",""].includes(source))) && (
            <div>
              <label className="block text-sm text-gray-600 mb-1.5 font-medium">Свой источник</label>
              <input value={customSource} onChange={e => setCustomSource(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all"
                placeholder="Например: ярмарка, партнёр..." />
            </div>
          )}
          <div>
            <label className="block text-sm text-gray-600 mb-1.5 font-medium flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" />Теги</label>
            <div className="flex flex-wrap gap-1.5 p-2.5 border border-gray-200 rounded-xl bg-gray-50 min-h-[42px] focus-within:border-blue-400 focus-within:bg-white transition-all">
              {tags.map(t => (
                <span key={t} className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs">
                  #{t}
                  <button onClick={() => setTags(tags.filter(x => x !== t))}><X className="w-2.5 h-2.5" /></button>
                </span>
              ))}
              <input value={tagInput} onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagInput); } }}
                onBlur={() => { if (tagInput.trim()) addTag(tagInput); }}
                placeholder={tags.length === 0 ? "Добавьте тег..." : ""}
                className="flex-1 min-w-[100px] outline-none bg-transparent text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1.5 font-medium">Заметки</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all resize-none" />
          </div>
        </div>
        <div className="flex gap-3 px-6 py-4 bg-gray-50 border-t border-gray-100">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-white transition-all">Отмена</button>
          <button onClick={() => { if (validate()) onSave({ name, phone: formatPhone(phone), email, source: source === "указать свою" ? customSource : source, notes, tags }); }}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm text-white font-medium bg-blue-500 hover:bg-blue-600 transition-all">
            {contact ? "Сохранить" : "Добавить контакт"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Client Card ────────────────────────────────────────────────
function ClientCard({
  contact, touchTasks, calendarTasks, onEdit, onDelete, onUpdateTask, onBlacklist
}: {
  contact: CrmContact;
  touchTasks: TouchTask[];
  calendarTasks: import("./calendarTypes").Task[];
  onEdit: () => void;
  onDelete: () => void;
  onUpdateTask: (id: string, status: KanbanStatus) => void;
  onBlacklist: (reason: string) => void;
}) {
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [expanded, setExpanded] = useState(false);
  const tasks = touchTasks.filter(t => t.contactId === contact.id);
  const pending = tasks.filter(t => t.status !== "done");
  const done = tasks.filter(t => t.status === "done");
  const sorted = [...tasks].sort((a, b) => a.date.localeCompare(b.date));
  const next = pending.sort((a, b) => a.date.localeCompare(b.date))[0];

  // Last completed touch task
  const lastDone = [...done].sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date))[0];
  // Touch number = position in full sorted schedule
  const touchIndex = (t: TouchTask) => sorted.findIndex(x => x.id === t.id) + 1;
  // Calendar task for this contact
  const clientCalTasks = calendarTasks.filter(t => t.clientId === contact.id);
  // Assignee from matching calendar task
  const getAssignee = (tt: TouchTask) => {
    const ct = clientCalTasks.find(t => t.id === tt.id);
    return ct?.assignees?.[0]?.name ?? null;
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-violet-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {contact.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 truncate">{contact.name}</p>
              <p className="text-sm text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3" />{formatPhone(contact.phone)}</p>
            </div>
          </div>
          <div className="flex gap-1 flex-shrink-0">
            <button onClick={onEdit} className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-colors" title="Редактировать"><Edit2 className="w-3.5 h-3.5" /></button>
            <button
              onClick={() => { const url = `${window.location.origin}${window.location.pathname}?contact=${contact.id}`; navigator.clipboard.writeText(url); }}
              className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-colors" title="Скопировать ссылку на карточку">
              <Link2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setShowBlacklistModal(true)} className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors" title="В чёрный список"><ShieldBan className="w-3.5 h-3.5" /></button>
            <button onClick={onDelete} className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors" title="Удалить"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        {(contact.email || contact.source) && (
          <div className="mt-2 space-y-1">
            {contact.source && (
              <p className="text-xs text-gray-500 flex items-center gap-1.5">
                <span className="w-3 h-3 text-center leading-none">📍</span>
                {contact.source}
              </p>
            )}
            {contact.email && <p className="text-xs text-gray-500 flex items-center gap-1.5"><Mail className="w-3 h-3" />{contact.email}</p>}
          </div>
        )}

        {contact.tags && contact.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {contact.tags.map(tag => (
              <span key={tag} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-xs">#{tag}</span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-orange-400" />{pending.length} звонков</span>
            <span className="flex items-center gap-1"><Check className="w-3 h-3 text-green-500" />{done.length} выполнено</span>
          </div>
          {next && (
            <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              След: {format(parseISO(next.date), "dd.MM")}
            </span>
          )}
        </div>

        {/* Activity info: last done + next */}
        {(lastDone || next) && (
          <div className="mt-2 space-y-1.5">
            {lastDone && (
              <div className="flex gap-2 px-3 py-2 bg-green-50 rounded-xl">
                <Check className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-green-700">Последнее касание</span>
                    <span className="text-xs text-green-500 font-mono">#{touchIndex(lastDone)}</span>
                    <span className="text-xs text-gray-400">{format(parseISO(lastDone.completedAt ?? lastDone.date), "dd.MM.yyyy")}</span>
                    {getAssignee(lastDone) && (
                      <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">{getAssignee(lastDone)}</span>
                    )}
                  </div>
                  {lastDone.notes && (
                    <p className="text-xs text-gray-500 mt-0.5 truncate" title={lastDone.notes}>💬 {lastDone.notes}</p>
                  )}
                  {!lastDone.notes && (
                    <p className="text-xs text-gray-400 mt-0.5 truncate">{lastDone.title}</p>
                  )}
                </div>
              </div>
            )}
            {next && (
              <div className="flex gap-2 px-3 py-2 bg-blue-50 rounded-xl">
                <Calendar className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-blue-700">Следующее касание</span>
                    <span className="text-xs text-blue-500 font-mono">#{touchIndex(next)}</span>
                    <span className="text-xs text-gray-500">{format(parseISO(next.date), "dd.MM.yyyy")}</span>
                    {getAssignee(next) && (
                      <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full">{getAssignee(next)}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">{next.title}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Task history toggle */}
      {tasks.length > 0 && (
        <>
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-full px-4 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 font-medium flex items-center justify-between hover:bg-gray-100 transition-colors"
          >
            <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />История касаний ({tasks.length})</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {expanded && (
            <div className="max-h-64 overflow-y-auto">
              {tasks.sort((a, b) => a.date.localeCompare(b.date)).map(task => {
                const col = KANBAN_COLUMNS.find(c => c.id === task.status);
                const d = parseISO(task.date);
                return (
                  <div key={task.id} className="px-4 py-2.5 border-t border-gray-50 flex items-center justify-between gap-2 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: col?.color }} />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-700 truncate">{task.title}</p>
                        <p className="text-xs text-gray-400">{d.getDate()} {RU_MONTHS_SHORT[d.getMonth()]} {d.getFullYear()}</p>
                      </div>
                    </div>
                    <select
                      value={task.status}
                      onChange={e => onUpdateTask(task.id, e.target.value as KanbanStatus)}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none bg-white cursor-pointer flex-shrink-0"
                      style={{ color: col?.color }}
                    >
                      {KANBAN_COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Blacklist modal */}
      {showBlacklistModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setShowBlacklistModal(false); setBlacklistReason(""); }} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                <ShieldBan className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">В чёрный список</p>
                <p className="text-xs text-gray-400">{contact.name}</p>
              </div>
            </div>
            <label className="block text-sm text-gray-600 mb-1.5 font-medium">Причина (необязательно)</label>
            <textarea
              value={blacklistReason}
              onChange={e => setBlacklistReason(e.target.value)}
              placeholder="Спамит, грубит, не перезванивает..."
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-orange-400 focus:bg-white transition-all resize-none mb-4"
            />
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-4 flex gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700">Все будущие задачи «к выполнению» будут сняты из канбана и календаря.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setShowBlacklistModal(false); setBlacklistReason(""); }}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                Отмена
              </button>
              <button onClick={() => { onBlacklist(blacklistReason); setShowBlacklistModal(false); setBlacklistReason(""); }}
                className="flex-1 px-4 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition-colors flex items-center justify-center gap-1.5">
                <ShieldBan className="w-3.5 h-3.5" />
                Внести
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main CRM View ──────────────────────────────────────────────
export function CrmView({ contacts, touchTasks, calendarTasks = [], touchSettings, onContactsChange, onTouchTasksChange, onAddToCalendar }: CrmViewProps) {
  const activeTouchDays = (touchSettings ?? defaultTouchSettings()).filter(s => s.enabled);
  const [search, setSearch] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<CrmContact | null>(null);
  const [importError, setImportError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = contacts.filter(c => {
    if (c.isBlacklisted) return false;
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.source ?? "").toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;
    if (filterFrom || filterTo) {
      // Show contacts that have at least one touch task within the period
      const from = filterFrom || "0000-01-01";
      const to = filterTo || "9999-12-31";
      const hasTouchInRange = touchTasks.some(t =>
        t.contactId === c.id && t.date >= from && t.date <= to
      );
      if (!hasTouchInRange) return false;
    }
    return true;
  });

  const handleSaveContact = (data: Omit<CrmContact, "id" | "createdAt">) => {
    if (editingContact) {
      onContactsChange(contacts.map(c => c.id === editingContact.id ? { ...data, id: editingContact.id, createdAt: editingContact.createdAt } : c));
    } else {
      const newContact: CrmContact = { ...data, id: genId(), createdAt: dateToStr(new Date()) };
      onContactsChange([...contacts, newContact]);
      // Auto-create touch tasks
      createTouchTasksForContact(newContact);
    }
    setModalOpen(false);
    setEditingContact(null);
  };

  const createTouchTasksForContact = (contact: CrmContact) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const newTasks: TouchTask[] = activeTouchDays.map((setting, i) => ({
      id: genId(),
      contactId: contact.id,
      title: `Касание #${i + 1} (день ${setting.day}) — ${contact.name}`,
      date: dateToStr(addDays(today, setting.day)),
      status: "todo" as KanbanStatus,
      notes: setting.message || undefined,
    }));
    onTouchTasksChange([...touchTasks, ...newTasks]);

    // Add to calendar as tasks
    newTasks.forEach(tt => {
      onAddToCalendar({
        id: tt.id,
        title: tt.title,
        startDate: tt.date,
        endDate: tt.date,
        color: "#06B6D4",
        category: "CRM звонок",
        description: `Плановый звонок клиенту ${contact.name} (${contact.phone})`,
        tags: ["crm", "звонок"],
        isCommunication: true,
        status: "todo",
        clientId: contact.id,
      });
    });
  };

  const handleDeleteContact = (id: string) => {
    onContactsChange(contacts.filter(c => c.id !== id));
    onTouchTasksChange(touchTasks.filter(t => t.contactId !== id));
  };

  const handleBlacklist = (contactId: string, reason: string) => {
    const today = new Date().toISOString().slice(0, 10);
    // Mark contact as blacklisted
    onContactsChange(contacts.map(c =>
      c.id === contactId
        ? { ...c, isBlacklisted: true, blacklistReason: reason, blacklistedAt: today }
        : c
    ));
    // Move all future pending touch tasks to "deleted" status
    onTouchTasksChange(touchTasks.map(t =>
      t.contactId === contactId && t.status === "todo" && t.date >= today
        ? { ...t, status: "deleted" as KanbanStatus }
        : t
    ));
  };

  const handleUpdateTask = (taskId: string, status: KanbanStatus) => {
    onTouchTasksChange(touchTasks.map(t =>
      t.id === taskId ? { ...t, status, completedAt: status === "done" ? dateToStr(new Date()) : undefined } : t
    ));
  };

  // CSV Import
  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const lines = text.split(/\r?\n/).filter(l => l.trim());
        if (lines.length < 2) { setImportError("CSV файл пуст или содержит только заголовок"); return; }

        // ── Определяем разделитель автоматически ──────────────
        // Считаем вхождения ; , \t в первой строке и берём победителя
        const firstLine = lines[0];
        const counts = {
          ";": (firstLine.match(/;/g) || []).length,
          ",": (firstLine.match(/,/g) || []).length,
          "\t": (firstLine.match(/\t/g) || []).length,
        };
        const sep = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

        // ── Умный парсер одной строки CSV ─────────────────────
        // Корректно обрабатывает поля в кавычках, содержащие разделитель
        function parseLine(line: string): string[] {
          const result: string[] = [];
          let field = "";
          let inQuotes = false;
          for (let ci = 0; ci < line.length; ci++) {
            const ch = line[ci];
            if (ch === '"') {
              if (inQuotes && line[ci + 1] === '"') { field += '"'; ci++; }
              else inQuotes = !inQuotes;
            } else if (!inQuotes && line.slice(ci, ci + sep.length) === sep) {
              result.push(field.trim());
              field = "";
              ci += sep.length - 1;
            } else {
              field += ch;
            }
          }
          result.push(field.trim());
          return result;
        }

        const header = parseLine(lines[0]).map(h => h.toLowerCase().replace(/"/g, "").trim());
        const phoneIdx = header.findIndex(h => h.includes("phone") || h.includes("телефон") || h.includes("номер") || h === "tel");
        const nameIdx  = header.findIndex(h => h.includes("name") || h.includes("имя") || h.includes("фио") || h.includes("контакт"));
        const emailIdx = header.findIndex(h => h.includes("email") || h.includes("почта") || h.includes("mail"));
        const companyIdx = header.findIndex(h => h.includes("company") || h.includes("компания") || h.includes("организация") || h.includes("фирма"));

        if (phoneIdx === -1) {
          setImportError(`Не найдена колонка с телефоном. Обнаружены колонки: ${header.join(", ")}. Ожидается: phone / телефон / номер`);
          return;
        }

        const newContacts: CrmContact[] = [];
        const newTouchTasks: TouchTask[] = [];
        const today = new Date(); today.setHours(0, 0, 0, 0);

        for (let i = 1; i < lines.length; i++) {
          const cols = parseLine(lines[i]);
          const rawPhone = cols[phoneIdx]?.trim();
          if (!rawPhone) continue;
          const phone = formatPhone(rawPhone);

          const existing = contacts.find(c => c.phone === phone);
          if (existing) continue; // skip duplicates

          const name = nameIdx >= 0 ? cols[nameIdx]?.trim() : `Контакт ${phone}`;
          const contact: CrmContact = {
            id: genId(),
            name: name || `Контакт ${phone}`,
            phone,
            email: emailIdx >= 0 ? cols[emailIdx]?.trim() : undefined,
            company: companyIdx >= 0 ? cols[companyIdx]?.trim() : undefined,
            createdAt: dateToStr(today),
          };
          newContacts.push(contact);

          activeTouchDays.forEach((setting, idx) => {
            newTouchTasks.push({
              id: genId(),
              contactId: contact.id,
              title: `Касание #${idx + 1} (день ${setting.day}) — ${contact.name}`,
              date: dateToStr(addDays(today, setting.day)),
              status: "todo",
              notes: setting.message || undefined,
            });
          });
        }

        if (newContacts.length === 0) { setImportError("Нет новых контактов для импорта (все дубликаты)"); return; }

        onContactsChange([...contacts, ...newContacts]);

        // Add touch tasks + calendar tasks
        const calTasks = newTouchTasks.map(tt => {
          const contact = newContacts.find(c => c.id === tt.contactId)!;
          return {
            id: tt.id,
            title: tt.title,
            startDate: tt.date,
            endDate: tt.date,
            color: "#06B6D4",
            category: "CRM звонок",
            description: `Плановый звонок: ${contact.name} (${contact.phone})`,
            tags: ["crm", "звонок"],
            isCommunication: true,
            status: "todo" as KanbanStatus,
            clientId: contact.id,
          };
        });
        onTouchTasksChange([...touchTasks, ...newTouchTasks]);
        calTasks.forEach(t => onAddToCalendar(t));

        alert(`Импортировано ${newContacts.length} контактов. Создано ${newTouchTasks.length} задач на обзвон.`);
      } catch {
        setImportError("Ошибка разбора CSV файла");
      }
    };
    reader.readAsText(file, "utf-8");
    if (fileRef.current) fileRef.current.value = "";
  };

  const totalPending = touchTasks.filter(t => t.status !== "done").length;
  const totalDone = touchTasks.filter(t => t.status === "done").length;
  const overdueCount = touchTasks.filter(t => t.status !== "done" && t.date < dateToStr(new Date())).length;

  return (
    <div className="flex-1 overflow-auto bg-slate-50">
      {/* CRM Header */}
      <div className="bg-white border-b border-gray-200 px-5 py-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-gray-900 font-bold text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-500" />
              CRM — Клиентская база
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {contacts.length} контактов · {totalPending} звонков ожидает · {totalDone} выполнено
              {overdueCount > 0 && <span className="text-red-500 ml-2">· {overdueCount} просрочено!</span>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Импорт CSV
            </button>
            <button
              onClick={() => { setEditingContact(null); setModalOpen(true); }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Добавить
            </button>
          </div>
        </div>

        {importError && (
          <div className="mt-3 px-4 py-2.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center justify-between">
            {importError}
            <button onClick={() => setImportError("")}><X className="w-4 h-4" /></button>
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Поиск по имени, телефону, компании..."
              className="flex-1 text-sm bg-transparent outline-none" />
            {search && <button onClick={() => setSearch("")} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>}
          </div>
          <button onClick={() => setShowDateFilter(p => !p)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition-colors ${showDateFilter || filterFrom || filterTo ? "bg-blue-50 border-blue-300 text-blue-600" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            <Filter className="w-3.5 h-3.5" />
            Период звонков
            {(filterFrom || filterTo) && <span className="w-2 h-2 rounded-full bg-blue-500" />}
          </button>
          {(filterFrom || filterTo) && (
            <button onClick={() => { setFilterFrom(""); setFilterTo(""); }}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-500 text-sm hover:bg-red-100">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {(filterFrom || filterTo) && (
            <span className="text-xs text-blue-600 font-medium">{filtered.length} из {contacts.length} контактов</span>
          )}
        </div>

        {showDateFilter && (
          <div className="mt-2 flex items-center gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
            <span className="text-xs text-blue-700 font-medium whitespace-nowrap">Период звонков:</span>
            <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-blue-200 text-sm bg-white outline-none focus:border-blue-400" />
            <span className="text-gray-400 text-sm">—</span>
            <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-blue-200 text-sm bg-white outline-none focus:border-blue-400" />
            <span className="text-xs text-blue-500">Показывает контакты с касаниями в выбранном периоде</span>
          </div>
        )}

        {/* CSV format hint */}
        <div className="mt-2 px-3 py-2 bg-blue-50 rounded-xl text-xs text-blue-600">
          💡 Разделитель определяется автоматически (<strong>;</strong> или <strong>,</strong> или Tab). Колонки: <strong>phone/телефон</strong>, <strong>name/имя</strong> (опц.), <strong>email</strong>, <strong>company/компания</strong>. Задачи на обзвон — 2 года.
        </div>
      </div>

      {/* Contact Grid */}
      <div className="p-5">
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-25" />
            <p className="text-sm">{search ? "Контакты не найдены" : "Нет контактов. Добавьте вручную или импортируйте CSV"}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map(contact => (
              <ClientCard
                key={contact.id}
                contact={contact}
                touchTasks={touchTasks.filter(t => t.contactId === contact.id)}
                calendarTasks={calendarTasks}
                onBlacklist={(reason) => handleBlacklist(contact.id, reason)}
                onEdit={() => { setEditingContact(contact); setModalOpen(true); }}
                onDelete={() => handleDeleteContact(contact.id)}
                onUpdateTask={handleUpdateTask}
              />
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <ContactModal
          contact={editingContact}
          onSave={handleSaveContact}
          onClose={() => { setModalOpen(false); setEditingContact(null); }}
        />
      )}
    </div>
  );
}
