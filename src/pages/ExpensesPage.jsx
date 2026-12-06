import { useState, useEffect, useRef } from "react";
import { TopNav } from "../components/TopNav";
import { BottomNav } from "../components/BottomNav";
import { MeshBg } from "../components/MeshBg";
import { CategoryIcon } from "../components/CategoryIcon";
import { EmptyState } from "../components/EmptyState";
import { useRouter, useStore, useUI } from "../context/hooks";
import { Insights } from "../utils/insights";
const GEMINI_API_KEY =  import.meta.env.VITE_GEMINI_API_KEY 
const FILTER_PILLS = [
  { id: "all", label: "All" },
  { id: "food", label: "🍔 Food" },
  { id: "education", label: "📚 Education" },
  { id: "transport", label: "🚌 Transport" },
  { id: "entertainment", label: "🎬 Entertainment" },
  { id: "shopping", label: "🛍️ Shopping" },
  { id: "health", label: "💊 Health" },
  { id: "utilities", label: "⚡ Utilities" },
  { id: "other", label: "📦 Other" },
  { id: "income", label: "💰 Income" },
];

export function ExpensesPage() {
  const { hash } = useRouter();
  const { Store, profile: rawProfile } = useStore();
  const { toast, dateSectionLabel } = useUI();

  const today = Store.todayStr();
  const [todayYear, todayMonth] = today.split("-").map(Number);

  const [selectedYear, setSelectedYear] = useState(todayYear);
  const [selectedMonth, setSelectedMonth] = useState(todayMonth);
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showMobileForm, setShowMobileForm] = useState(
    () => hash === "#add" || hash === "#new" || hash === "#income"
  );

  // Add/Edit form state
  const [editingId, setEditingId] = useState("");
  const [txnType, setTxnType] = useState(() => (hash === "#income" ? "income" : "expense"));
  const [expTitle, setExpTitle] = useState("");
  const [expAmt, setExpAmt] = useState("");
  const [expCat, setExpCat] = useState("");
  const [expIncomeCat, setExpIncomeCat] = useState("");
  const [expDate, setExpDate] = useState(today);
  const [formErrors, setFormErrors] = useState({ title: "", amt: "", cat: "", date: "" });

  // AI Panel state
  const [focusedAiTxn, setFocusedAiTxn] = useState(null);
  const [aiState, setAiState] = useState("idle"); // 'idle' | 'loading' | 'result' | 'error'
  const [aiTips, setAiTips] = useState([]);
  const [aiErrorMsg, setAiErrorMsg] = useState("");

  const addFormCardRef = useRef(null);
  const expTitleRef = useRef(null);
  const expAmtRef = useRef(null);
  const expCatRef = useRef(null);
  const expIncomeCatRef = useRef(null);
  const expDateRef = useRef(null);
  const aiPanelRef = useRef(null);

  const sym = Store.currencySymbol();
  const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
  const monthDisplay = new Date(selectedYear, selectedMonth - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const resetForm = (nextType = "expense") => {
    setEditingId("");
    setExpTitle("");
    setExpAmt("");
    setExpCat("");
    setExpIncomeCat("");
    setExpDate(Store.todayStr());
    setTxnType(nextType);
    setFormErrors({ title: "", amt: "", cat: "", date: "" });
  };

  useEffect(() => {
    if (hash === "#add" || hash === "#new" || hash === "#income") {
      const t = window.setTimeout(() => {
        if (addFormCardRef.current) addFormCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        if (expTitleRef.current) expTitleRef.current.focus();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [hash]);

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash;
      if (h === "#add" || h === "#new") {
        resetForm("expense");
        setShowMobileForm(true);
      } else if (h === "#income") {
        resetForm("income");
        setShowMobileForm(true);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validateForm = () => {
    let valid = true;
    const errs = { title: "", amt: "", cat: "", date: "" };

    const titleVal = expTitle.trim();
    if (!titleVal || titleVal.length < 1 || titleVal.length > 60) {
      errs.title = "Description must be between 1 and 60 characters.";
      if (valid && expTitleRef.current) expTitleRef.current.focus();
      valid = false;
    }

    const amtRaw = expAmt.replace(/,/g, "").trim();
    const amtVal = parseFloat(amtRaw);
    if (!amtRaw || isNaN(amtVal) || amtVal <= 0) {
      errs.amt = "Please enter a valid amount greater than 0.";
      if (valid && expAmtRef.current) expAmtRef.current.focus();
      valid = false;
    } else if (amtVal > 10000000) {
      errs.amt = "Amount cannot exceed 10,000,000.";
      if (valid && expAmtRef.current) expAmtRef.current.focus();
      valid = false;
    } else {
      const dec = (amtRaw.split(".")[1] || "").length;
      if (dec > 2) {
        errs.amt = "Maximum 2 decimal places allowed.";
        if (valid && expAmtRef.current) expAmtRef.current.focus();
        valid = false;
      }
    }

    if (txnType === "expense") {
      if (!expCat) {
        errs.cat = "Please select an expense category.";
        if (valid && expCatRef.current) expCatRef.current.focus();
        valid = false;
      }
    } else {
      if (!expIncomeCat) {
        errs.cat = "Please select an income source.";
        if (valid && expIncomeCatRef.current) expIncomeCatRef.current.focus();
        valid = false;
      }
    }

    if (!expDate) {
      errs.date = "Please select a date.";
      if (valid && expDateRef.current) expDateRef.current.focus();
      valid = false;
    } else if (expDate > Store.todayStr()) {
      errs.date = "Date cannot be in the future.";
      if (valid && expDateRef.current) expDateRef.current.focus();
      valid = false;
    }

    setFormErrors(errs);
    return valid;
  };

  const handleSaveTransaction = () => {
    if (!validateForm()) return;

    const title = expTitle.trim();
    const amountMinor = Store.toMinor(expAmt);
    const category = txnType === "expense" ? expCat : expIncomeCat;
    const date = expDate;

    if (editingId) {
      const res = Store.updateTransaction(editingId, {
        title,
        amount: amountMinor,
        category,
        date,
        type: txnType,
      });
      if (res.ok) {
        toast("Transaction updated successfully", { type: "success" });
        resetForm();
        setShowMobileForm(false);
      } else {
        toast(res.message || "Failed to update transaction", { type: "error" });
      }
    } else {
      const res = Store.addTransaction({
        title,
        amount: amountMinor,
        category,
        date,
        type: txnType,
      });
      if (res.ok) {
        toast(`${txnType === "income" ? "Income" : "Expense"} logged successfully`, { type: "success" });
        resetForm();
        setShowMobileForm(false);
      } else {
        toast(res.message || "Failed to save transaction", { type: "error" });
      }
    }
  };

  const startEditTransaction = (t) => {
    resetForm(t.type || "expense");
    setEditingId(t.id);
    setExpTitle(t.title || "");
    setExpAmt(String(Store.fromMinor(t.amount)));
    setExpDate(t.date || Store.todayStr());
    if (t.type === "income") {
      setExpIncomeCat(t.category || "other_income");
    } else {
      setExpCat(t.category || "other");
    }
    setShowMobileForm(true);
    if (addFormCardRef.current) addFormCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    if (expTitleRef.current) expTitleRef.current.focus();
  };

  // ── Promises for AI Analysis & CSV Export ────────────────────────────────
  const gatherExpenseDataAsync = (focusTxn) => {
    return new Promise((resolve) => {
      const profile = Store.getProfile() || {};
      const monthTxns = Store.list({ month: monthKey, type: "expense" });
      const goals = Store.getGoals ? Store.getGoals() : [];

      const totalSpent = monthTxns.reduce((s, t) => s + t.amount, 0);
      const budget = profile.monthlyBudget || 0;
      const budgetLeft = budget - totalSpent;

      const top5 = [...monthTxns]
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map((t) => `  • ${t.title} (${Store.CATEGORY_MAP[t.category]?.label || t.category}): ${Store.fmt(t.amount)}`);

      const catMap = {};
      monthTxns.forEach((t) => {
        catMap[t.category] = (catMap[t.category] || 0) + t.amount;
      });
      const catLines = Object.entries(catMap)
        .sort((a, b) => b[1] - a[1])
        .map(([id, amt]) => `  • ${Store.CATEGORY_MAP[id]?.label || id}: ${Store.fmt(amt)}`);

      const goalLines = goals
        .filter((g) => !g.completedAt)
        .map((g) => `  • ${g.name}: saved ${Store.fmt(g.saved)} of ${Store.fmt(g.target)}`);

      resolve({
        profile,
        monthDisplay,
        totalSpent,
        budget,
        budgetLeft,
        top5,
        catLines,
        goalLines,
        focusTxn,
        txnCount: monthTxns.length,
      });
    });
  };

  const mockAiResponse = (data) => {
    const over = data.budgetLeft < 0;
    return Promise.resolve([
      over
        ? `You're ${Store.fmt(Math.abs(data.budgetLeft))} over budget this month. Try setting daily spending limits using the category budgets feature.`
        : `Great job! You still have ${Store.fmt(data.budgetLeft)} left in your budget. Consider moving some to a savings goal.`,
      `Your top spending category this month is ${data.catLines[0] ? data.catLines[0].replace("  • ", "").split(":")[0] : "miscellaneous"}. Look for one subscription or habit in this category to reduce or eliminate.`,
      data.goalLines.length > 0
        ? `You have ${data.goalLines.length} active savings goal(s). Even saving ${Store.fmt(5000)} extra per month can accelerate your progress significantly.`
        : `Setting a savings goal is a great next step. Head to the Goals page and create your first target!`,
      `Track every expense the moment you make it. Students who log in real-time spend 20% less than those who log at end of day. Your consistency streak matters!`,
    ]);
  };

  const buildGeminiPromise = (data) => {
    
    const profile = data.profile;
    const userName = profile.name || "Student";

    let prompt = `You are a friendly personal finance coach for a college student named ${userName}.\n\n`;
    prompt += `FINANCIAL SNAPSHOT for ${data.monthDisplay}:\n`;
    prompt += `• Total spent: ${Store.fmt(data.totalSpent)}\n`;
    if (data.budget > 0) {
      prompt += `• Monthly budget: ${Store.fmt(data.budget)}\n`;
      prompt += `• Budget remaining: ${Store.fmt(data.budgetLeft)} (${data.budgetLeft < 0 ? "OVER BUDGET" : "within budget"})\n`;
    }
    prompt += `• Transactions this month: ${data.txnCount}\n\n`;

    if (data.catLines.length > 0) {
      prompt += `SPENDING BY CATEGORY:\n${data.catLines.join("\n")}\n\n`;
    }
    if (data.top5.length > 0) {
      prompt += `TOP EXPENSES:\n${data.top5.join("\n")}\n\n`;
    }
    if (data.goalLines.length > 0) {
      prompt += `SAVINGS GOALS IN PROGRESS:\n${data.goalLines.join("\n")}\n\n`;
    }

    if (data.focusTxn) {
      const cat = Store.CATEGORY_MAP[data.focusTxn.category];
      prompt += `SPECIFIC TRANSACTION TO ANALYSE:\n`;
      prompt += `  "${data.focusTxn.title}" — ${Store.fmt(data.focusTxn.amount)} (${cat?.label || data.focusTxn.category}) on ${data.focusTxn.date}\n\n`;
      prompt += `Please give 4 specific, actionable tips:\n`;
      prompt += `1. Whether this specific expense is reasonable\n`;
      prompt += `2. How to reduce or optimise this type of spending\n`;
      prompt += `3. How cutting this expense category helps reach their savings goals\n`;
      prompt += `4. One concrete alternative or habit change\n`;
    } else {
      prompt += `Please give 4 specific, actionable tips to help ${userName} reduce spending and reach their savings goals faster.\n`;
      prompt += `Focus on: biggest spending categories, budget adherence, goal progress, and one concrete daily habit.\n`;
    }

    prompt += `\nFormat: Return ONLY a JSON array of 4 strings, each being one tip. No markdown, no extra text. Example: ["Tip 1 here","Tip 2 here","Tip 3 here","Tip 4 here"]`;

    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${GEMINI_API_KEY}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 512 },
    };

    if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE" || GEMINI_API_KEY.includes("Replace")) {
      console.log("no api key")
      return mockAiResponse(data);    
      
    }

    return fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((response) => {
        if (!response.ok) {
          if (response.status === 400 || response.status === 403) {
            return mockAiResponse(data);
          }
          throw new Error(`Gemini API error: ${response.status}`);
        }
        return response.json();
      })
      .then((json) => {
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        try {
          const tips = JSON.parse(text.trim());
          if (Array.isArray(tips) && tips.length > 0) return tips;
        } catch {
          const lines = text.split("\n").filter((l) => l.trim().length > 10).slice(0, 4);
          if (lines.length > 0) return lines;
        }
        throw new Error("Could not parse AI response");
      });
  };

  const analyseWithAI = (txn) => {
    setAiState("loading");
    setAiTips([]);
    setAiErrorMsg("");

    gatherExpenseDataAsync(txn || focusedAiTxn)
      .then((data) => buildGeminiPromise(data))
      .then((tips) => {
        setAiTips(tips);
        setAiState("result");
        toast("AI analysis complete! 🤖", { type: "success" });
      })
      .catch((err) => {
        console.error("AI analysis failed:", err);
        setAiErrorMsg(`Analysis failed: ${err.message}. Check your API key or try again.`);
        setAiState("error");
      });
  };

  const exportCSVAsync = () => {
    return new Promise((resolve, reject) => {
      try {
        const filters = { month: monthKey };
        if (activeFilter !== "all") {
          if (activeFilter === "income") filters.type = "income";
          else {
            filters.type = "expense";
            filters.category = activeFilter;
          }
        }
        if (searchQuery.trim()) filters.search = searchQuery.trim();

        const txns = Store.list(filters);
        if (txns.length === 0) {
          reject(new Error("No transactions to export"));
          return;
        }

        const headers = ["ID", "Date", "Type", "Title", "Category", "Amount"];
        const rows = [headers];

        txns.forEach((t) => {
          let catLabel = t.category;
          if (t.type === "expense") {
            const c = Store.CATEGORY_MAP[t.category];
            if (c) catLabel = c.label;
          } else {
            const inc = Store.INCOME_CATEGORY_MAP[t.category];
            if (inc) catLabel = inc.label;
          }
          const escapedTitle = `"${(t.title || "").replace(/"/g, '""')}"`;
          const dateCell = t.date ? `="${t.date}"` : '""';
          rows.push([
            t.id,
            dateCell,
            t.type,
            escapedTitle,
            `"${catLabel.replace(/"/g, '""')}"`,
            Store.fromMinor(t.amount).toFixed(2),
          ]);
        });

        const csvContent = rows.map((r) => r.join(",")).join("\r\n");
        const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        resolve({ url, count: txns.length, monthKey });
      } catch (e) {
        reject(e);
      }
    });
  };

  const handleExportCsvClick = (e) => {
    e.preventDefault();
    exportCSVAsync()
      .then(({ url, count, monthKey: mk }) => {
        const link = document.createElement("a");
        link.href = url;
        link.download = `spendsmart-expenses-${mk}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast(`Exported ${count} transactions as CSV`, { type: "success" });
      })
      .catch((err) => {
        toast(err.message || "Export failed", { type: "warn" });
      });
  };

  // ── Stats Strip Calculations ─────────────────────────────────────────────
  const profile = rawProfile || {};
  const currMonthTotals = Store.monthTotals(selectedYear, selectedMonth);
  const spentMinor = currMonthTotals.expenses;
  const prevM = selectedMonth === 1 ? 12 : selectedMonth - 1;
  const prevY = selectedMonth === 1 ? selectedYear - 1 : selectedYear;
  const prevMonthTotals = Store.monthTotals(prevY, prevM);

  let spentTrendText = "vs last month";
  let spentTrendClass = "stat-trend";
  let spentTrendVisible = false;
  if (prevMonthTotals.expenses > 0) {
    spentTrendVisible = true;
    const diff = Math.round(((spentMinor - prevMonthTotals.expenses) / prevMonthTotals.expenses) * 100);
    if (diff > 0) {
      spentTrendText = `↑ ${diff}% vs last month`;
      spentTrendClass = "stat-trend trend-down";
    } else if (diff < 0) {
      spentTrendText = `↓ ${Math.abs(diff)}% vs last month`;
      spentTrendClass = "stat-trend trend-up";
    } else {
      spentTrendText = "Same as last month";
    }
  }

  const monthlyBudget = profile.monthlyBudget || 0;
  const budgetLeftMinor = monthlyBudget - spentMinor;
  let budgetLeftText = Store.fmt(0);
  let budgetTrendText = "No budget set";
  let budgetTrendClass = "stat-trend";
  if (monthlyBudget > 0) {
    if (budgetLeftMinor >= 0) {
      budgetLeftText = Store.fmt(budgetLeftMinor);
      const pctRem = Math.round((budgetLeftMinor / monthlyBudget) * 100);
      budgetTrendText = `${pctRem}% remaining`;
      budgetTrendClass = "stat-trend trend-up";
    } else {
      const over = Math.abs(budgetLeftMinor);
      budgetLeftText = `-${Store.fmt(over)}`;
      budgetTrendText = `Over by ${Store.fmt(over)}`;
      budgetTrendClass = "stat-trend trend-down";
    }
  }

  const monthAllTxns = Store.list({ month: monthKey });
  const sevenDaysAgo = Store.addDays(today, -6);
  const weekTxns = Store.list({ startDate: sevenDaysAgo, endDate: today });

  const isCurrentCalendarMonth = selectedYear === todayYear && selectedMonth === todayMonth;
  const daysElapsed = isCurrentCalendarMonth ? Number(today.split("-")[2]) : Store.daysInMonth(selectedYear, selectedMonth);
  const avgDayMinor = Math.round(spentMinor / Math.max(1, daysElapsed));

  // ── Filtered Transactions & Date Grouping ────────────────────────────────
  const listFilters = { month: monthKey };
  if (activeFilter !== "all") {
    if (activeFilter === "income") listFilters.type = "income";
    else {
      listFilters.type = "expense";
      listFilters.category = activeFilter;
    }
  }
  if (searchQuery.trim()) listFilters.search = searchQuery.trim();
  const filteredTxns = Store.list(listFilters);

  const groupedTxns = {};
  filteredTxns.forEach((t) => {
    const d = t.date || today;
    if (!groupedTxns[d]) groupedTxns[d] = [];
    groupedTxns[d].push(t);
  });
  const sortedDates = Object.keys(groupedTxns).sort((a, b) => (b > a ? 1 : b < a ? -1 : 0));

  // ── Sidebar Data ─────────────────────────────────────────────────────────
  const catBudgets = profile.categoryBudgets || {};
  const totalBudget = profile.monthlyBudget || 0;
  const monthStart = `${monthKey}-01`;
  const monthEnd = `${monthKey}-${String(Store.daysInMonth(selectedYear, selectedMonth)).padStart(2, "0")}`;
  const catSpendMap = Store.byCategory(monthStart, monthEnd);
  const visibleCatBudgets = Store.CATEGORIES.filter(
    (cat) => (catBudgets[cat.id] || 0) > 0 || (catSpendMap[cat.id] || 0) > 0
  );

  const insights = Insights.generate();
  const topTip = insights.length > 0 ? insights[0] : null;

  // This Week Recap
  const dailySpend = Store.dailyTotals(sevenDaysAgo, today);
  let maxSpend = 0;
  let maxSpendDay = "";
  let zeroCount = 0;
  let weekTotal = 0;
  for (let i = 0; i < 7; i++) {
    const dayStr = Store.addDays(sevenDaysAgo, i);
    const s = dailySpend[dayStr] || 0;
    weekTotal += s;
    if (s === 0) zeroCount++;
    if (s > maxSpend) {
      maxSpend = s;
      maxSpendDay = dayStr;
    }
  }
  const highestDayText =
    maxSpend > 0 && maxSpendDay
      ? `${Store.parseDate(maxSpendDay)?.toLocaleDateString("en-US", { weekday: "long" }) || maxSpendDay} · ${Store.fmt(maxSpend)}`
      : "No spending yet";

  const weekCatTotals = Store.byCategory(sevenDaysAgo, today);
  let topCatId = "";
  let topCatAmt = 0;
  Object.keys(weekCatTotals).forEach((cid) => {
    if (weekCatTotals[cid] > topCatAmt) {
      topCatAmt = weekCatTotals[cid];
      topCatId = cid;
    }
  });
  const topCatObj = topCatId ? Store.CATEGORY_MAP[topCatId] : null;

  const toggleMobileForm = (e) => {
    e.preventDefault();
    setShowMobileForm((prev) => !prev);
    if (addFormCardRef.current) {
      addFormCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <>
      <MeshBg />
      <TopNav activePage="expenses" />

      <main className="page">
        {/* Page header */}
        <div className="page-header slide-up">
          <div className="page-eyebrow" id="pageEyebrow">
            <span className="eyebrow-dot"></span>
            <span id="eyebrowMonthText">{monthDisplay}</span>
          </div>
          <div className="page-title-row">
            <div>
              <h1 className="page-title">Expenses</h1>
              <p className="page-sub" id="pageSub">
                {`Tracking ${monthAllTxns.length} transactions this month · ${Store.fmt(spentMinor)} spent`}
              </p>
            </div>
            <div className="page-title-controls">
              <div className="month-switcher">
                <button
                  type="button"
                  className="month-nav-btn"
                  id="prevMonthBtn"
                  aria-label="Previous month"
                  onClick={() => {
                    if (selectedMonth === 1) {
                      setSelectedMonth(12);
                      setSelectedYear((y) => y - 1);
                    } else {
                      setSelectedMonth((m) => m - 1);
                    }
                  }}
                >
                  ‹
                </button>
                <span id="currentMonthLabel">{monthDisplay}</span>
                <button
                  type="button"
                  className="month-nav-btn"
                  id="nextMonthBtn"
                  aria-label="Next month"
                  onClick={() => {
                    if (selectedMonth === 12) {
                      setSelectedMonth(1);
                      setSelectedYear((y) => y + 1);
                    } else {
                      setSelectedMonth((m) => m + 1);
                    }
                  }}
                >
                  ›
                </button>
              </div>
              <div className="search-input-wrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="search-input"
                  id="searchBox"
                  placeholder="Search transactions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Summary stats */}
        <div className="stat-strip slide-up delay-1">
          <div className="stat-card">
            <div className="stat-icon stat-icon-red">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12l7-7 7 7" />
              </svg>
            </div>
            <div className="stat-value" id="statSpent">{Store.fmt(spentMinor)}</div>
            <div className="stat-label">Total Spent</div>
            <div
              className={spentTrendClass}
              id="statSpentTrend"
              style={{ display: spentTrendVisible ? "block" : "none" }}
            >
              {spentTrendText}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-green">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7 7 7-7" />
              </svg>
            </div>
            <div className="stat-value" id="statBudgetLeft">{budgetLeftText}</div>
            <div className="stat-label">Budget Left</div>
            <div className={budgetTrendClass} id="statBudgetTrend">{budgetTrendText}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-indigo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="4" width="22" height="16" rx="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
            </div>
            <div className="stat-value" id="statTxnCount">{monthAllTxns.length}</div>
            <div className="stat-label">Transactions</div>
            <div className="stat-trend trend-up" id="statTxnWeek">{`${weekTxns.length} this week`}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-amber">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h12" />
                <path d="M6 8h12" />
                <path d="m6 13 8.5 8" />
                <path d="M6 13h3" />
                <path d="M9 13c6.667 0 6.667-10 0-10" />
              </svg>
            </div>
            <div className="stat-value" id="statAvgDay">{Store.fmt(avgDayMinor)}</div>
            <div className="stat-label">Avg / Day</div>
            <div className="stat-trend" id="statAvgTrend">
              {isCurrentCalendarMonth ? `${daysElapsed} days elapsed` : "Monthly daily avg"}
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="two-col-layout">
          {/* LEFT — transaction list + filters */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section
              ref={addFormCardRef}
              className={`add-form-card slide-up delay-2${showMobileForm ? " show" : ""}`}
              id="addFormCard"
            >
              <input type="hidden" id="editTxnId" value={editingId} />
              <div className="segmented-control" id="expTypeToggle">
                <button
                  type="button"
                  className={`segment-btn${txnType === "expense" ? " active" : ""}`}
                  data-type="expense"
                  onClick={() => setTxnType("expense")}
                >
                  Expense
                </button>
                <button
                  type="button"
                  className={`segment-btn${txnType === "income" ? " active" : ""}`}
                  data-type="income"
                  onClick={() => setTxnType("income")}
                >
                  Income
                </button>
              </div>
              <div className="form-title" id="formTitleText">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span id="formTitleSpan">
                  {txnType === "income"
                    ? editingId
                      ? "Edit Income"
                      : "Add New Income"
                    : editingId
                    ? "Edit Expense"
                    : "Add New Expense"}
                </span>
              </div>
              <div className="form-grid">
                <div className="form-group" id="grpExpTitle">
                  <label className="form-label" htmlFor="expTitle">
                    Description <span style={{ color: "var(--red)" }}>*</span>
                  </label>
                  <input
                    ref={expTitleRef}
                    className="form-control"
                    id="expTitle"
                    type="text"
                    placeholder="e.g. Lunch at canteen"
                    maxLength={60}
                    aria-invalid={formErrors.title ? "true" : undefined}
                    aria-describedby={formErrors.title ? "expTitleErr" : undefined}
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                  />
                  <span className="field-error" id="expTitleErr" hidden={!formErrors.title}>
                    {formErrors.title}
                  </span>
                </div>
                <div className="form-group" id="grpExpAmt">
                  <label className="form-label" htmlFor="expAmt">
                    Amount (<span data-currency-symbol>{sym}</span>) <span style={{ color: "var(--red)" }}>*</span>
                  </label>
                  <input
                    ref={expAmtRef}
                    className="form-control"
                    id="expAmt"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-invalid={formErrors.amt ? "true" : undefined}
                    aria-describedby={formErrors.amt ? "expAmtErr" : undefined}
                    value={expAmt}
                    onChange={(e) => setExpAmt(e.target.value)}
                  />
                  <span className="field-error" id="expAmtErr" hidden={!formErrors.amt}>
                    {formErrors.amt}
                  </span>
                </div>
                <div className="form-group" id="grpExpCat" style={{ display: txnType === "expense" ? "block" : "none" }}>
                  <label className="form-label" htmlFor="expCat">
                    Category <span style={{ color: "var(--red)" }}>*</span>
                  </label>
                  <select
                    ref={expCatRef}
                    className="form-control"
                    id="expCat"
                    aria-invalid={txnType === "expense" && formErrors.cat ? "true" : undefined}
                    aria-describedby={txnType === "expense" && formErrors.cat ? "expCatErr" : undefined}
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value)}
                  >
                    <option value="">Select category…</option>
                    {Store.CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                  <span className="field-error" id="expCatErr" hidden={!(txnType === "expense" && formErrors.cat)}>
                    {formErrors.cat}
                  </span>
                </div>
                <div className="form-group" id="grpIncomeCat" style={{ display: txnType === "income" ? "block" : "none" }}>
                  <label className="form-label" htmlFor="expIncomeCat">
                    Income Source <span style={{ color: "var(--red)" }}>*</span>
                  </label>
                  <select
                    ref={expIncomeCatRef}
                    className="form-control"
                    id="expIncomeCat"
                    aria-invalid={txnType === "income" && formErrors.cat ? "true" : undefined}
                    aria-describedby={txnType === "income" && formErrors.cat ? "expIncomeCatErr" : undefined}
                    value={expIncomeCat}
                    onChange={(e) => setExpIncomeCat(e.target.value)}
                  >
                    <option value="">Select income source…</option>
                    {Store.INCOME_CATEGORIES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                  <span className="field-error" id="expIncomeCatErr" hidden={!(txnType === "income" && formErrors.cat)}>
                    {formErrors.cat}
                  </span>
                </div>
                <div className="form-group" id="grpExpDate">
                  <label className="form-label" htmlFor="expDate">
                    Date <span style={{ color: "var(--red)" }}>*</span>
                  </label>
                  <input
                    ref={expDateRef}
                    className="form-control"
                    id="expDate"
                    type="date"
                    max={today}
                    aria-invalid={formErrors.date ? "true" : undefined}
                    aria-describedby={formErrors.date ? "expDateErr" : undefined}
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                  />
                  <span className="field-error" id="expDateErr" hidden={!formErrors.date}>
                    {formErrors.date}
                  </span>
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: "14px" }}>
                <button
                  className="btn-ghost-sm"
                  id="cancelExpBtn"
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowMobileForm(false);
                  }}
                >
                  Cancel
                </button>
                <button className="btn-primary-sm" id="saveExpBtn" type="button" onClick={handleSaveTransaction}>
                  {txnType === "income"
                    ? editingId
                      ? "Update Income"
                      : "Save Income"
                    : editingId
                    ? "Update Expense"
                    : "Save Expense"}
                </button>
              </div>
            </section>

            {/* Filter bar */}
            <div className="filter-bar slide-up delay-2" id="filterBar">
              {FILTER_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  className={`filter-pill${activeFilter === pill.id ? " active" : ""}`}
                  data-filter={pill.id}
                  onClick={() => setActiveFilter(pill.id)}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Transaction list */}
            <section className="card slide-up delay-3">
              <div className="card-head">
                <div>
                  <h2 className="card-title">All Transactions</h2>
                  <p className="card-sub" id="txnSub">{`${monthDisplay} · ${filteredTxns.length} entries`}</p>
                </div>
                <a href="#" className="link-btn" id="exportCsvBtn" onClick={handleExportCsvClick}>
                  Export CSV →
                </a>
              </div>

              <div id="txnListContainer">
                {monthAllTxns.length === 0 ? (
                  <EmptyState
                    icon="📭"
                    title="No transactions this month"
                    desc="Start tracking your expenses and income for this month."
                    actionText="+ Add Your First Expense"
                    onAction={() => {
                      resetForm();
                      setShowMobileForm(true);
                      window.setTimeout(() => {
                        if (addFormCardRef.current) addFormCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                        if (expTitleRef.current) expTitleRef.current.focus();
                      }, 30);
                    }}
                  />
                ) : filteredTxns.length === 0 ? (
                  <EmptyState
                    icon="🔍"
                    title="No matching transactions"
                    desc="No entries match your active category filter or search query."
                    actionText="Clear Filters"
                    onAction={() => {
                      setActiveFilter("all");
                      setSearchQuery("");
                    }}
                  />
                ) : (
                  sortedDates.map((dStr) => (
                    <div key={dStr}>
                      <p className="date-group-heading">{dateSectionLabel(dStr)}</p>
                      <div className="txn-list">
                        {groupedTxns[dStr].map((t) => {
                          const isInc = t.type === "income";
                          const cat = Store.CATEGORY_MAP[t.category];
                          const incObj = Store.INCOME_CATEGORY_MAP[t.category];

                          const iconStyle = isInc
                            ? { background: "rgba(16, 185, 129, 0.15)", color: "var(--emerald-light)" }
                            : cat
                            ? { background: `${cat.hex}1f`, color: cat.hex }
                            : { background: "rgba(167, 139, 250, 0.15)", color: "var(--purple)" };

                          const chipStyle = isInc
                            ? { background: "rgba(16, 185, 129, 0.12)", color: "var(--emerald-light)" }
                            : cat
                            ? { background: `${cat.hex}1a`, color: cat.hex }
                            : {};

                          return (
                            <div key={t.id} className={`txn-row ${isInc ? "income-row" : ""}`}>
                              <span className="txn-icon" style={iconStyle}>
                                {isInc ? (
                                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M6 3h12" />
                                    <path d="M6 8h12" />
                                    <path d="m6 13 8.5 8" />
                                    <path d="M6 13h3" />
                                    <path d="M9 13c6.667 0 6.667-10 0-10" />
                                  </svg>
                                ) : (
                                  <CategoryIcon categoryId={t.category} size={15} strokeWidth={2} />
                                )}
                              </span>

                              <div className="txn-meta">
                                <p className="txn-name">{t.title || "Untitled"}</p>
                                <span className="txn-chip" style={chipStyle}>
                                  {isInc ? (incObj ? incObj.label : "Income") : cat ? cat.label : "Other"}
                                </span>
                              </div>

                              <div className="txn-right">
                                <p className={`txn-amt ${isInc ? "txn-credit" : "txn-debit"}`}>
                                  {`${isInc ? "+" : "−"}${Store.fmt(t.amount)}`}
                                </p>
                                {isInc && <span className="txn-badge-income">Income</span>}
                                <div className="txn-row-actions">
                                  <button
                                    type="button"
                                    className="txn-action-btn txn-action-edit"
                                    title="Edit transaction"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      startEditTransaction(t);
                                    }}
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    className="txn-action-btn txn-action-delete"
                                    title="Delete transaction"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const res = Store.removeTransaction(t.id);
                                      if (res.ok && res.removed) {
                                        toast(`Deleted "${t.title}"`, {
                                          type: "info",
                                          undoFn: () => {
                                            Store.undoRemove(res.removed);
                                          },
                                        });
                                      }
                                    }}
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    className="txn-action-btn txn-action-ai"
                                    title="Analyse with AI"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFocusedAiTxn(t);
                                      if (aiPanelRef.current) {
                                        aiPanelRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                                      }
                                      analyseWithAI(t);
                                    }}
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                                      <circle cx="7.5" cy="14.5" r="1.5" />
                                      <circle cx="16.5" cy="14.5" r="1.5" />
                                    </svg>
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* RIGHT — budget breakdown sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section className="card slide-up delay-2">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Category Budgets</h2>
                  <p className="card-sub" id="catBudgetSub">{`${monthDisplay} · ${Store.fmt(totalBudget)} total`}</p>
                </div>
              </div>

              <div className="budget-list" id="sidebarCatBudgetList">
                {visibleCatBudgets.length === 0 ? (
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", padding: "10px 0" }}>
                    No category budgets configured.
                  </p>
                ) : (
                  visibleCatBudgets.map((cat) => {
                    const budgetLimit = catBudgets[cat.id] || 0;
                    const spent = catSpendMap[cat.id] || 0;
                    const pctCat = budgetLimit > 0 ? Math.round((spent / budgetLimit) * 100) : 0;
                    const fillBg =
                      pctCat >= 100
                        ? "linear-gradient(90deg, #F87171, #EF4444)"
                        : pctCat >= 80
                        ? "linear-gradient(90deg, #FCD34D, #F59E0B)"
                        : "linear-gradient(90deg, #10B981, #34D399)";
                    return (
                      <div key={cat.id} className="budget-row">
                        <div className="budget-row-top">
                          <span className="budget-cat-name">
                            <span className="budget-cat-dot" style={{ background: cat.hex }}></span>
                            {` ${cat.label}`}
                          </span>
                          <span className="budget-amounts">
                            {budgetLimit > 0 ? (
                              <>
                                <strong>{Store.fmt(spent)}</strong> / {Store.fmt(budgetLimit)}
                              </>
                            ) : (
                              <>
                                <strong>{Store.fmt(spent)}</strong>{" "}
                                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>(No budget)</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="budget-track">
                          <div
                            className="budget-fill"
                            style={{ width: `${Math.min(pctCat, 100)}%`, background: fillBg }}
                          ></div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Spending tip */}
            <div className="tip-banner slide-up delay-3" id="expensesTipBanner" style={{ display: "flex" }}>
              <div className="tip-banner-icon">💡</div>
              <div className="tip-banner-body">
                <div className="tip-banner-title" id="expensesTipTitle">
                  {topTip ? topTip.title : "Smart Tip"}
                </div>
                <p className="tip-banner-msg" id="expensesTipMsg">
                  {topTip
                    ? topTip.desc
                    : "Log your expenses as soon as you make them to keep your streak and data accurate!"}
                </p>
              </div>
            </div>

            {/* AI Analysis Panel */}
            <div className="ai-panel slide-up delay-3" id="aiAnalysisPanel" ref={aiPanelRef}>
              <div className="ai-panel-header">
                <div className="ai-panel-icon">🤖</div>
                <div>
                  <div className="ai-panel-title">AI Expense Analyst</div>
                  <div className="ai-panel-sub">Powered by Gemini</div>
                </div>
              </div>
              <p className="ai-panel-desc">
                Send your expenses to AI and get personalised tips on reducing spending and reaching your savings goals faster.
              </p>
              <div
                id="aiFocusBadge"
                style={{
                  display: focusedAiTxn ? "flex" : "none",
                  alignItems: "center",
                }}
              >
                <span className="ai-panel-focus-badge">
                  🎯 Analysing: <span id="aiFocusTitle">{focusedAiTxn ? focusedAiTxn.title : ""}</span>
                </span>
                <button
                  type="button"
                  id="aiClearFocusBtn"
                  style={{ fontSize: "11px", color: "var(--text-muted)", marginLeft: "6px", cursor: "pointer" }}
                  onClick={() => setFocusedAiTxn(null)}
                >
                  ✕ clear
                </button>
              </div>
              <button
                type="button"
                className="btn-ai-analyse"
                id="aiAnalyseBtn"
                disabled={aiState === "loading"}
                onClick={() => analyseWithAI(focusedAiTxn || null)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                  <path d="M11 8v6M8 11h6" />
                </svg>
                Analyse My Expenses
              </button>
              <div className={`ai-loading${aiState === "loading" ? " active" : ""}`} id="aiLoading">
                <div className="ai-spinner"></div>
                <div className="ai-loading-text">Gemini is analysing your spending patterns…</div>
              </div>
              <div className={`ai-error${aiState === "error" ? " active" : ""}`} id="aiError">
                {aiErrorMsg}
              </div>
              <div className={`ai-result${aiState === "result" ? " active" : ""}`} id="aiResult">
                {aiTips.length > 0 && (
                  <>
                    <div className="ai-result-actions">
                      <span className="ai-result-tag">💡 Personalised Tips</span>
                      <button
                        type="button"
                        className="ai-dismiss-btn"
                        title="Close tips"
                        onClick={() => setAiState("idle")}
                      >
                        ✕ Close
                      </button>
                    </div>
                    {aiTips.map((tip, i) => (
                      <div key={i} className="ai-tip-item">
                        <div className="ai-tip-num">{i + 1}</div>
                        <div className="ai-tip-text">{tip}</div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Quick stats recap */}
            <section className="card slide-up delay-4">
              <h2 className="card-title" style={{ marginBottom: "14px" }}>This Week</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Highest spend day</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--red)" }} id="twHighestDay">
                    {highestDayText}
                  </span>
                </div>
                <div className="section-divider"></div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Zero-spend days</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--emerald-light)" }} id="twZeroDays">
                    {`${zeroCount} day${zeroCount === 1 ? "" : "s"} 🔥`}
                  </span>
                </div>
                <div className="section-divider"></div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Daily average</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)" }} id="twDailyAvg">
                    {Store.fmt(Math.round(weekTotal / 7))}
                  </span>
                </div>
                <div className="section-divider"></div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Top category</span>
                  <span
                    className="chip"
                    id="twTopCat"
                    style={{
                      fontSize: "11px",
                      background: topCatObj ? `${topCatObj.hex}22` : "rgba(255,255,255,0.06)",
                      color: topCatObj ? topCatObj.hex : "var(--text-muted)",
                    }}
                  >
                    {topCatId ? (topCatObj ? topCatObj.label : "Other") : "None"}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* FAB (mobile only) */}
      <a href="#" className="fab-add" id="fabAdd" aria-label="Add expense" onClick={toggleMobileForm}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </a>

      <BottomNav activePage="expenses" onMobileAdd={toggleMobileForm} />
    </>
  );
}
