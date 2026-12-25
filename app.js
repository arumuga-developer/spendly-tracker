const STORAGE_KEY = "spendly_expenses_v1";
const BUDGET_KEY = "spendly_budgets_v1";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const CAT_COLORS = {
  Food: "#fbbf24",
  Travel: "#38bdf8",
  Bills: "#f87171",
  Shopping: "#c084fc",
  Other: "#94a3b8",
};

const form = document.getElementById("expense-form");
const dateInput = document.getElementById("date");
const categoryFilter = document.getElementById("category-filter");
const searchInput = document.getElementById("search");
const exportBtn = document.getElementById("export-csv");

const pickerWrap = document.getElementById("month-picker");
const triggerBtn = document.getElementById("month-trigger");
const popover = document.getElementById("month-popover");
const monthLabel = document.getElementById("month-label");
const pickerYearEl = document.getElementById("picker-year");
const monthGrid = document.getElementById("month-grid");
const yearPrev = document.getElementById("year-prev");
const yearNext = document.getElementById("year-next");
const monthClear = document.getElementById("month-clear");
const monthThis = document.getElementById("month-this");

const budgetInput = document.getElementById("budget-input");
const budgetSaveBtn = document.getElementById("budget-save");
const budgetStatusEl = document.getElementById("budget-status");
const budgetBarWrap = document.getElementById("budget-bar-wrap");
const budgetFillEl = document.getElementById("budget-fill");
const budgetSpentEl = document.getElementById("budget-spent");
const budgetRemainingEl = document.getElementById("budget-remaining");

const donutSegmentsEl = document.getElementById("donut-segments");
const donutLegendEl = document.getElementById("donut-legend");
const donutTotalEl = document.getElementById("donut-total");

const listEl = document.getElementById("expense-list");
const emptyEl = document.getElementById("empty-state");
const totalSpentEl = document.getElementById("total-spent");
const txCountEl = document.getElementById("tx-count");
const topCatEl = document.getElementById("top-category");
const topCatAmtEl = document.getElementById("top-category-amt");
const dailyAvgEl = document.getElementById("daily-avg");

const todayISO = new Date().toISOString().slice(0, 10);
if (dateInput) dateInput.value = todayISO;

let expenses = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let budgets = JSON.parse(localStorage.getItem(BUDGET_KEY) || "{}");
let selectedMonth = todayISO.slice(0, 7);
let pickerYear = Number(selectedMonth.slice(0, 4)) || new Date().getFullYear();

const formatINR = (num) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function saveBudgets() {
  localStorage.setItem(BUDGET_KEY, JSON.stringify(budgets));
}

function getActiveBudgetKey() {
  return selectedMonth || "all";
}

function syncBudgetInput() {
  if (!budgetInput) return;
  const val = budgets[getActiveBudgetKey()];
  budgetInput.value = val ? String(val) : "";
}

function syncMonthLabel() {
  if (!monthLabel) return;
  if (!selectedMonth) {
    monthLabel.textContent = "All Months";
  } else {
    const [y, m] = selectedMonth.split("-");
    monthLabel.textContent = `${MONTHS_FULL[Number(m) - 1]} ${y}`;
  }
  syncBudgetInput();
}

function renderMonthGrid() {
  if (!pickerYearEl || !monthGrid) return;
  pickerYearEl.textContent = pickerYear;
  monthGrid.innerHTML = "";

  MONTHS.forEach((shortName, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    const ym = `${pickerYear}-${mm}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "month-cell" + (ym === selectedMonth ? " is-selected" : "");
    btn.textContent = shortName;
    btn.addEventListener("click", () => {
      selectedMonth = ym;
      popover.hidden = true;
      triggerBtn.setAttribute("aria-expanded", "false");
      syncMonthLabel();
      render();
    });
    monthGrid.appendChild(btn);
  });
}

if (triggerBtn && popover && pickerWrap) {
  triggerBtn.addEventListener("click", () => {
    const isOpen = !popover.hidden;
    popover.hidden = isOpen;
    triggerBtn.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) {
      if (selectedMonth) pickerYear = Number(selectedMonth.slice(0, 4));
      renderMonthGrid();
    }
  });

  yearPrev?.addEventListener("click", () => {
    pickerYear -= 1;
    renderMonthGrid();
  });

  yearNext?.addEventListener("click", () => {
    pickerYear += 1;
    renderMonthGrid();
  });

  monthClear?.addEventListener("click", () => {
    selectedMonth = "";
    popover.hidden = true;
    triggerBtn.setAttribute("aria-expanded", "false");
    syncMonthLabel();
    render();
  });

  monthThis?.addEventListener("click", () => {
    selectedMonth = todayISO.slice(0, 7);
    pickerYear = Number(selectedMonth.slice(0, 4));
    popover.hidden = true;
    triggerBtn.setAttribute("aria-expanded", "false");
    syncMonthLabel();
    render();
  });

  document.addEventListener("click", (e) => {
    if (!pickerWrap.contains(e.target)) {
      popover.hidden = true;
      triggerBtn.setAttribute("aria-expanded", "false");
    }
  });
}

budgetSaveBtn?.addEventListener("click", () => {
  const key = getActiveBudgetKey();
  const limit = Number(budgetInput?.value);
  if (limit > 0) {
    budgets[key] = limit;
  } else {
    delete budgets[key];
  }
  saveBudgets();
  render();
});

function getFilteredExpenses() {
  const cat = categoryFilter ? categoryFilter.value : "ALL";
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";

  return expenses.filter((item) => {
    const matchMonth = !selectedMonth || item.date.startsWith(selectedMonth);
    const matchCat = cat === "ALL" || item.category === cat;
    const matchQuery = !query || item.title.toLowerCase().includes(query);
    return matchMonth && matchCat && matchQuery;
  });
}

function renderBudget(totalSpent) {
  if (!budgetFillEl || !budgetStatusEl) return;
  const key = getActiveBudgetKey();
  const limit = Number(budgets[key] || 0);

  budgetSpentEl.textContent = `Spent: ${formatINR(totalSpent)}`;
  budgetFillEl.classList.remove("is-warn", "is-over");

  if (!(limit > 0)) {
    budgetFillEl.style.width = "0%";
    budgetBarWrap?.setAttribute("aria-valuenow", "0");
    budgetStatusEl.textContent = "No limit set for this view";
    budgetRemainingEl.textContent = "Remaining: —";
    return;
  }

  const pct = (totalSpent / limit) * 100;
  budgetFillEl.style.width = `${Math.min(pct, 100)}%`;
  budgetBarWrap?.setAttribute("aria-valuenow", String(Math.round(pct)));

  if (pct >= 100) {
    budgetFillEl.classList.add("is-over");
    budgetStatusEl.textContent = `Over budget (${Math.round(pct)}% of ${formatINR(limit)})`;
    budgetRemainingEl.textContent = `Exceeded: ${formatINR(totalSpent - limit)}`;
  } else if (pct >= 80) {
    budgetFillEl.classList.add("is-warn");
    budgetStatusEl.textContent = `Warning: ${Math.round(pct)}% of ${formatINR(limit)}`;
    budgetRemainingEl.textContent = `Remaining: ${formatINR(limit - totalSpent)}`;
  } else {
    budgetStatusEl.textContent = `${Math.round(pct)}% of ${formatINR(limit)} limit`;
    budgetRemainingEl.textContent = `Remaining: ${formatINR(limit - totalSpent)}`;
  }
}

function renderDonut(items, total) {
  if (!donutSegmentsEl || !donutLegendEl || !donutTotalEl) return;

  donutSegmentsEl.innerHTML = "";
  donutLegendEl.innerHTML = "";
  donutTotalEl.textContent = formatINR(total);

  const byCat = {};
  for (const x of items) {
    byCat[x.category] = (byCat[x.category] || 0) + Number(x.amount);
  }

  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (!entries.length || total <= 0) {
    donutLegendEl.innerHTML = `<li class="legend-row"><span class="legend-val">No data yet</span></li>`;
    return;
  }

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  for (const [cat, amt] of entries) {
    const share = amt / total;
    const dash = share * circumference;

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("class", "donut-seg");
    circle.setAttribute("cx", "70");
    circle.setAttribute("cy", "70");
    circle.setAttribute("r", String(radius));
    circle.setAttribute("stroke", CAT_COLORS[cat] || "#94a3b8");
    circle.setAttribute("stroke-dasharray", `${dash} ${circumference}`);
    circle.setAttribute("stroke-dashoffset", String(-offset));
    donutSegmentsEl.appendChild(circle);

    offset += dash;

    const li = document.createElement("li");
    li.className = "legend-row";
    li.innerHTML = `
      <span class="legend-left">
        <span class="legend-dot" style="background:${CAT_COLORS[cat] || "#94a3b8"}"></span>
        <span>${cat}</span>
      </span>
      <span class="legend-val">${Math.round(share * 100)}% · ${formatINR(amt)}</span>
    `;
    donutLegendEl.appendChild(li);
  }
}

function renderStats(items) {
  const total = items.reduce((sum, x) => sum + Number(x.amount), 0);
  totalSpentEl.textContent = formatINR(total);
  txCountEl.textContent = `${items.length} transaction${items.length === 1 ? "" : "s"}`;

  const byCat = {};
  const uniqueDays = new Set();

  for (const x of items) {
    byCat[x.category] = (byCat[x.category] || 0) + Number(x.amount);
    uniqueDays.add(x.date);
  }

  const topEntry = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  if (topEntry) {
    topCatEl.textContent = topEntry[0];
    topCatAmtEl.textContent = formatINR(topEntry[1]);
  } else {
    topCatEl.textContent = "—";
    topCatAmtEl.textContent = "₹0";
  }

  const avg = uniqueDays.size ? total / uniqueDays.size : 0;
  dailyAvgEl.textContent = formatINR(Math.round(avg));

  renderBudget(total);
  renderDonut(items, total);
}

function render() {
  const items = getFilteredExpenses();
  renderStats(items);

  listEl.innerHTML = "";
  emptyEl.hidden = items.length > 0;

  for (const item of items) {
    const li = document.createElement("li");
    li.className = "tx-row";

    const left = document.createElement("div");
    left.className = "tx-left";

    const badge = document.createElement("span");
    badge.className = `badge cat-${item.category}`;
    badge.textContent = item.category;

    const meta = document.createElement("div");
    const title = document.createElement("div");
    title.className = "tx-title";
    title.textContent = item.title;

    const date = document.createElement("div");
    date.className = "tx-date";
    date.textContent = item.date;

    meta.append(title, date);
    left.append(badge, meta);

    const right = document.createElement("div");
    right.className = "tx-right";

    const amt = document.createElement("span");
    amt.className = "tx-amount";
    amt.textContent = formatINR(Number(item.amount));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-delete";
    del.textContent = "Delete";
    del.addEventListener("click", () => {
      expenses = expenses.filter((x) => x.id !== item.id);
      save();
      render();
    });

    right.append(amt, del);
    li.append(left, right);
    listEl.appendChild(li);
  }
}

form?.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("title").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const category = document.getElementById("category").value;
  const date = dateInput?.value || todayISO;

  if (!title || !(amount > 0)) return;

  expenses.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title,
    amount,
    category,
    date,
  });

  save();
  form.reset();
  if (dateInput) dateInput.value = date;
  render();
});

[categoryFilter, searchInput].forEach((el) => el?.addEventListener("input", render));

exportBtn?.addEventListener("click", () => {
  const items = getFilteredExpenses();
  const rows = [
    ["Date", "Title", "Category", "Amount (INR)"],
    ...items.map((x) => [x.date, x.title, x.category, x.amount]),
  ];
  const csv = rows
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spendly-${selectedMonth || "all"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

syncMonthLabel();
render();
