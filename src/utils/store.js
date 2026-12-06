/* ==========================================================================
   store.js — SpendSmart data layer
   All localStorage I/O, calculations, and constants.
   ========================================================================== */
import { Auth } from "./auth";

const SCHEMA_VERSION = 1;
export const EVENT_CHANGE = "ss:datachanged";

// ── Category definitions (single source of truth) ─────────────────────────
export const CATEGORIES = [
  {
    id: "food",
    label: "Food & Drinks",
    hex: "#F87171",
    iconType: "food",
  },
  {
    id: "education",
    label: "Education",
    hex: "#818CF8",
    iconType: "education",
  },
  {
    id: "transport",
    label: "Transport",
    hex: "#38BDF8",
    iconType: "transport",
  },
  {
    id: "entertainment",
    label: "Entertainment",
    hex: "#FCD34D",
    iconType: "entertainment",
  },
  {
    id: "shopping",
    label: "Shopping",
    hex: "#F472B6",
    iconType: "shopping",
  },
  {
    id: "health",
    label: "Health",
    hex: "#34D399",
    iconType: "health",
  },
  {
    id: "utilities",
    label: "Utilities",
    hex: "#FB923C",
    iconType: "utilities",
  },
  {
    id: "other",
    label: "Other",
    hex: "#A78BFA",
    iconType: "other",
  },
];

// Income category options (not budgeted; shown in transaction list as category)
export const INCOME_CATEGORIES = [
  { id: "allowance", label: "Allowance", icon: "💰", hex: "#10B981" },
  { id: "stipend", label: "Stipend / Salary", icon: "💰", hex: "#10B981" },
  { id: "scholarship", label: "Scholarship", icon: "💰", hex: "#10B981" },
  { id: "gift", label: "Gift", icon: "💰", hex: "#10B981" },
  { id: "other_income", label: "Other", icon: "💰", hex: "#10B981" },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const INCOME_CATEGORY_MAP = Object.fromEntries(INCOME_CATEGORIES.map((c) => [c.id, c]));

// Multi-select income source chips used in onboarding
export const INCOME_SOURCES = ["Parents", "Part-time job", "Scholarship", "Other"];

// Default category budget splits (% of monthly budget) by living situation
export const DEFAULT_SPLITS = {
  hostel: { food: 35, education: 15, transport: 8, entertainment: 10, shopping: 8, health: 5, utilities: 7, other: 12 },
  pg: { food: 30, education: 12, transport: 12, entertainment: 8, shopping: 6, health: 5, utilities: 17, other: 10 },
  home: { food: 20, education: 20, transport: 20, entertainment: 12, shopping: 10, health: 5, utilities: 5, other: 8 },
};

export const GOAL_COLORS = ["green", "indigo", "amber", "purple", "red"];

// ── Low-level storage ─────────────────────────────────────────────────────

function readRaw(key) {
  try {
    return { ok: true, value: localStorage.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

function writeRaw(key, value) {
  try {
    localStorage.setItem(key, value);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENT_CHANGE, { detail: { key } }));
    }
    return { ok: true };
  } catch (e) {
    if (e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014)) {
      return { ok: false, quota: true, message: "Storage full. Delete old data and try again." };
    }
    return { ok: false, message: String((e && e.message) || "Storage error.") };
  }
}

function removeRaw(key) {
  try {
    localStorage.removeItem(key);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENT_CHANGE, { detail: { key } }));
    }
  } catch {
    /* silent */
  }
}

function parseJSON(str, fallback) {
  if (str === null || str === undefined) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

// ── ID generation ─────────────────────────────────────────────────────────

function uid() {
  try {
    if (window.crypto && window.crypto.getRandomValues) {
      const b = new Uint8Array(8);
      window.crypto.getRandomValues(b);
      return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    /* fall through */
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ── Date helpers (local date only — never toISOString for "today") ─────────

export function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

export function parseDate(str) {
  if (!str || typeof str !== "string") return null;
  const [y, m, d] = str.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function dateStr(d) {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

export function addDays(str, n) {
  const d = parseDate(str);
  if (!d) return str;
  d.setDate(d.getDate() + n);
  return dateStr(d);
}

export function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

// ── Money helpers ─────────────────────────────────────────────────────────

export function toMinor(x) {
  if (typeof x === "string") {
    x = x.replace(/,/g, "").trim();
  }
  return Math.round(parseFloat(x) * 100) || 0;
}

export function fromMinor(x) {
  return (x || 0) / 100;
}

function _profileCurrency() {
  const p = getProfile();
  return (p && p.currency) || "INR";
}

export function currencySymbol() {
  const cur = _profileCurrency();
  return cur === "INR" ? "₹" : cur === "USD" ? "$" : cur === "EUR" ? "€" : "£";
}

export function fmt(minor) {
  const cur = _profileCurrency();
  const amount = (minor || 0) / 100;
  const locale = cur === "INR" ? "en-IN" : "en-US";
  const whole = (minor || 0) % 100 === 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: cur,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencySymbol()}${amount.toFixed(whole ? 0 : 2)}`;
  }
}

export function fmtCompact(minor) {
  const sym = currencySymbol();
  const amount = (minor || 0) / 100;
  if (amount >= 100000) return `${sym}${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `${sym}${(amount / 1000).toFixed(1)}K`;
  return `${sym}${Math.round(amount)}`;
}

// ── Profile ───────────────────────────────────────────────────────────────

export function getProfile() {
  const r = readRaw(Auth.userKey("profile"));
  if (!r.ok || r.value === null) return null;
  const p = parseJSON(r.value, null);
  if (!p || typeof p !== "object") return null;
  return p;
}

export function saveProfile(profile) {
  const data = { ...profile, schemaVersion: SCHEMA_VERSION };
  return writeRaw(Auth.userKey("profile"), JSON.stringify(data));
}

// ── Transaction helpers ───────────────────────────────────────────────────

function _loadTransactions() {
  const r = readRaw(Auth.userKey("transactions"));
  if (!r.ok || r.value === null) return [];
  const arr = parseJSON(r.value, []);
  if (!Array.isArray(arr)) return [];
  return arr.filter(
    (t) =>
      t &&
      typeof t === "object" &&
      typeof t.id === "string" &&
      (t.type === "expense" || t.type === "income") &&
      typeof t.amount === "number" &&
      typeof t.date === "string"
  );
}

function _saveTransactions(arr) {
  return writeRaw(Auth.userKey("transactions"), JSON.stringify(arr));
}

// ── Transaction CRUD ──────────────────────────────────────────────────────

export function addTransaction(t) {
  const txns = _loadTransactions();
  const newT = {
    id: uid(),
    type: t.type === "income" ? "income" : "expense",
    title: String(t.title || "").trim(),
    amount: Math.round(Number(t.amount) || 0),
    category: t.category || "other",
    date: t.date || todayStr(),
    createdAt: new Date().toISOString(),
    ...(t.sample ? { sample: true } : {}),
  };
  txns.push(newT);
  const result = _saveTransactions(txns);
  return { ...result, transaction: newT };
}

export function updateTransaction(id, updates) {
  const txns = _loadTransactions();
  const idx = txns.findIndex((t) => t.id === id);
  if (idx === -1) return { ok: false, message: "Transaction not found." };
  const updated = { ...txns[idx], ...updates, id, updatedAt: new Date().toISOString() };
  if (updates.amount !== undefined) updated.amount = Math.round(Number(updates.amount));
  txns[idx] = updated;
  return _saveTransactions(txns);
}

let _lastRemovedTxn = null;

export function removeTransaction(id) {
  const txns = _loadTransactions();
  const idx = txns.findIndex((t) => t.id === id);
  if (idx === -1) return { ok: false, removed: null };
  const removed = txns[idx];
  txns.splice(idx, 1);
  _lastRemovedTxn = removed;
  const result = _saveTransactions(txns);
  return { ...result, removed };
}

export function undoRemove(transaction) {
  const target = transaction || _lastRemovedTxn;
  if (!target || !target.id) return { ok: false };
  const txns = _loadTransactions();
  if (txns.some((t) => t.id === target.id)) return { ok: true };
  txns.push(target);
  txns.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  _lastRemovedTxn = null;
  return _saveTransactions(txns);
}

// ── Transaction queries ───────────────────────────────────────────────────

export function list(filters = {}) {
  let txns = _loadTransactions();
  if (filters.type) txns = txns.filter((t) => t.type === filters.type);
  if (filters.category) txns = txns.filter((t) => t.category === filters.category);
  if (filters.startDate) txns = txns.filter((t) => t.date >= filters.startDate);
  if (filters.endDate) txns = txns.filter((t) => t.date <= filters.endDate);
  if (filters.month) txns = txns.filter((t) => t.date.startsWith(filters.month));
  if (filters.search) {
    const q = String(filters.search).toLowerCase();
    txns = txns.filter((t) => t.title.toLowerCase().includes(q));
  }
  txns.sort((a, b) =>
    b.date > a.date ? 1 : b.date < a.date ? -1 : (b.createdAt || "") > (a.createdAt || "") ? 1 : -1
  );
  if (Number.isInteger(filters.limit) && filters.limit >= 0) {
    txns = txns.slice(0, filters.limit);
  }
  return txns;
}

export function totalsForRange(startDate, endDate) {
  const txns = list({ startDate, endDate });
  let income = 0,
    expenses = 0;
  for (const t of txns) {
    if (t.type === "income") income += t.amount;
    else expenses += t.amount;
  }
  return { income, expenses, net: income - expenses, count: txns.length };
}

export function byCategory(startDate, endDate) {
  const txns = list({ startDate, endDate, type: "expense" });
  const map = {};
  for (const t of txns) {
    map[t.category] = (map[t.category] || 0) + t.amount;
  }
  return map;
}

export function dailyTotals(startDate, endDate) {
  const txns = list({ startDate, endDate, type: "expense" });
  const map = {};
  for (const t of txns) {
    map[t.date] = (map[t.date] || 0) + t.amount;
  }
  return map;
}

export function monthTotals(year, month) {
  const mo = String(month).padStart(2, "0");
  const y = String(year);
  const end = `${y}-${mo}-${String(daysInMonth(year, month)).padStart(2, "0")}`;
  return totalsForRange(`${y}-${mo}-01`, end);
}

export function budgetUsage() {
  const profile = getProfile();
  if (!profile) return { total: 0, spent: 0, pct: 0, categoryUsage: {}, catSpent: {} };

  const today = todayStr();
  const [yStr, mStr] = today.split("-");
  const y = Number(yStr),
    m = Number(mStr);
  const mo = mStr;
  const start = `${yStr}-${mo}-01`;
  const end = `${yStr}-${mo}-${String(daysInMonth(y, m)).padStart(2, "0")}`;

  const txns = list({ type: "expense", startDate: start, endDate: end });
  let spent = 0;
  const catSpent = {};
  for (const t of txns) {
    spent += t.amount;
    catSpent[t.category] = (catSpent[t.category] || 0) + t.amount;
  }

  const total = profile.monthlyBudget || 0;
  const pct = total > 0 ? Math.round((spent / total) * 100) : 0;

  const catBudgets = profile.categoryBudgets || {};
  const categoryUsage = {};
  for (const cat of CATEGORIES) {
    const budget = catBudgets[cat.id] || 0;
    const s = catSpent[cat.id] || 0;
    const cp = budget > 0 ? Math.round((s / budget) * 100) : null;
    categoryUsage[cat.id] = { spent: s, budget, pct: cp };
  }

  return { total, spent, pct, categoryUsage, catSpent };
}

export function streak() {
  const profile = getProfile();
  if (!profile || !profile.monthlyBudget) return 0;

  const today = todayStr();
  const [yStr, mStr] = today.split("-");
  const y = Number(yStr),
    m = Number(mStr);
  const dailyBudget = Math.round(profile.monthlyBudget / daysInMonth(y, m));

  let count = 0,
    day = today;
  for (let i = 0; i < 366; i++) {
    const map = dailyTotals(day, day);
    if (map[day] === undefined || map[day] > dailyBudget) break;
    count++;
    day = addDays(day, -1);
  }
  return count;
}

// ── Goal helpers ──────────────────────────────────────────────────────────

function _loadGoals() {
  const r = readRaw(Auth.userKey("goals"));
  if (!r.ok || r.value === null) return [];
  const arr = parseJSON(r.value, []);
  if (!Array.isArray(arr)) return [];
  return arr.filter(
    (g) =>
      g &&
      typeof g === "object" &&
      typeof g.id === "string" &&
      typeof g.name === "string" &&
      typeof g.target === "number"
  );
}

function _saveGoals(arr) {
  return writeRaw(Auth.userKey("goals"), JSON.stringify(arr));
}

// ── Goal CRUD ─────────────────────────────────────────────────────────────

export function getGoals() {
  return _loadGoals();
}

export function getGoalById(id) {
  return _loadGoals().find((g) => g.id === id) || null;
}

export function addGoal(g) {
  const goals = _loadGoals();
  const savedMinor = Math.round(Number(g.saved) || 0);
  const newG = {
    id: uid(),
    name: String(g.name || "").trim(),
    emoji: String(g.emoji || "🎯"),
    target: Math.round(Number(g.target) || 0),
    saved: savedMinor,
    deadline: g.deadline || null,
    colorKey: g.colorKey || "green",
    createdAt: new Date().toISOString(),
    completedAt: null,
    contributions:
      savedMinor > 0 ? [{ id: uid(), amount: savedMinor, date: todayStr(), note: "Initial savings" }] : [],
  };
  if (newG.saved >= newG.target && newG.target > 0) {
    newG.completedAt = new Date().toISOString();
  }
  goals.push(newG);
  const result = _saveGoals(goals);
  return { ...result, goal: newG };
}

export function updateGoal(id, updates) {
  const goals = _loadGoals();
  const idx = goals.findIndex((g) => g.id === id);
  if (idx === -1) return { ok: false, message: "Goal not found." };
  const merged = { ...goals[idx], ...updates, id };
  if (updates.target !== undefined) merged.target = Math.round(Number(updates.target));
  if (updates.saved !== undefined) merged.saved = Math.round(Number(updates.saved));
  goals[idx] = merged;
  return _saveGoals(goals);
}

export function removeGoal(id) {
  const goals = _loadGoals();
  const idx = goals.findIndex((g) => g.id === id);
  if (idx === -1) return { ok: false };
  goals.splice(idx, 1);
  return _saveGoals(goals);
}

export function addContribution(goalId, amount) {
  const goals = _loadGoals();
  const idx = goals.findIndex((g) => g.id === goalId);
  if (idx === -1) return { ok: false, message: "Goal not found." };

  const g = goals[idx];
  const contrib = { id: uid(), amount: Math.round(Number(amount) || 0), date: todayStr() };
  g.contributions = Array.isArray(g.contributions) ? g.contributions : [];
  g.contributions.push(contrib);
  g.saved = (g.saved || 0) + contrib.amount;

  let completed = false;
  if (g.saved >= g.target && g.target > 0 && !g.completedAt) {
    g.completedAt = new Date().toISOString();
    completed = true;
  }
  goals[idx] = g;
  const result = _saveGoals(goals);
  return { ...result, goal: g, completed };
}

// ── Sample data seeding ───────────────────────────────────────────────────

export function seedSampleData() {
  const txns = _loadTransactions();
  if (txns.some((t) => t.sample === true)) return { ok: true, skipped: true };

  const today = todayStr();
  const samples = [
    { type: "income", title: "Monthly Allowance", amount: toMinor(8000), category: "allowance", date: addDays(today, -30) },
    { type: "income", title: "Scholarship", amount: toMinor(3000), category: "scholarship", date: addDays(today, -10) },
    { type: "income", title: "Part-time Work", amount: toMinor(5000), category: "stipend", date: addDays(today, -22) },
    { type: "expense", title: "Canteen Lunch", amount: toMinor(120), category: "food", date: addDays(today, -1) },
    { type: "expense", title: "Groceries", amount: toMinor(480), category: "food", date: addDays(today, -2) },
    { type: "expense", title: "Uber Ride", amount: toMinor(180), category: "transport", date: addDays(today, -3) },
    { type: "expense", title: "Netflix", amount: toMinor(499), category: "entertainment", date: addDays(today, -4) },
    { type: "expense", title: "Textbooks", amount: toMinor(740), category: "education", date: addDays(today, -5) },
    { type: "expense", title: "Swiggy Order", amount: toMinor(320), category: "food", date: addDays(today, -6) },
    { type: "expense", title: "Bus Pass", amount: toMinor(350), category: "transport", date: addDays(today, -7) },
    { type: "expense", title: "Spotify Premium", amount: toMinor(119), category: "entertainment", date: addDays(today, -8) },
    { type: "expense", title: "Mobile Recharge", amount: toMinor(299), category: "utilities", date: addDays(today, -9) },
    { type: "expense", title: "Canteen Dinner", amount: toMinor(95), category: "food", date: addDays(today, -11) },
    { type: "expense", title: "Online Course", amount: toMinor(499), category: "education", date: addDays(today, -12) },
    { type: "expense", title: "Protein Powder", amount: toMinor(850), category: "health", date: addDays(today, -13) },
    { type: "expense", title: "T-shirt", amount: toMinor(399), category: "shopping", date: addDays(today, -15) },
    { type: "expense", title: "Snacks", amount: toMinor(85), category: "food", date: addDays(today, -16) },
    { type: "expense", title: "Auto Ride", amount: toMinor(60), category: "transport", date: addDays(today, -17) },
    { type: "expense", title: "Movie Tickets", amount: toMinor(400), category: "entertainment", date: addDays(today, -18) },
    { type: "expense", title: "Electricity Bill", amount: toMinor(650), category: "utilities", date: addDays(today, -20) },
    { type: "expense", title: "Chai & Breakfast", amount: toMinor(75), category: "food", date: addDays(today, -23) },
    { type: "expense", title: "Study Materials", amount: toMinor(260), category: "education", date: addDays(today, -25) },
    { type: "expense", title: "Pharmacy", amount: toMinor(180), category: "health", date: addDays(today, -28) },
    { type: "expense", title: "Swiggy Order", amount: toMinor(280), category: "food", date: addDays(today, -35) },
    { type: "expense", title: "Notebook & Pens", amount: toMinor(150), category: "education", date: addDays(today, -40) },
  ];

  for (const s of samples) {
    txns.push({ id: uid(), ...s, createdAt: new Date().toISOString(), sample: true });
  }
  return _saveTransactions(txns);
}

export function resetAll() {
  removeRaw(Auth.userKey("profile"));
  removeRaw(Auth.userKey("transactions"));
  removeRaw(Auth.userKey("goals"));
  return { ok: true };
}

export const Store = {
  CATEGORIES,
  INCOME_CATEGORIES,
  CATEGORY_MAP,
  INCOME_CATEGORY_MAP,
  INCOME_SOURCES,
  DEFAULT_SPLITS,
  GOAL_COLORS,
  EVENT_CHANGE,
  todayStr,
  parseDate,
  dateStr,
  addDays,
  daysInMonth,
  toMinor,
  fromMinor,
  fmt,
  fmtCompact,
  currencySymbol,
  getProfile,
  saveProfile,
  addTransaction,
  updateTransaction,
  removeTransaction,
  undoRemove,
  list,
  totalsForRange,
  byCategory,
  dailyTotals,
  monthTotals,
  budgetUsage,
  streak,
  getGoals,
  getGoalById,
  addGoal,
  updateGoal,
  removeGoal,
  addContribution,
  addGoalContribution: addContribution,
  seedSampleData,
  resetAll,
};
