const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxtUCo4t6PybRe6HOJmm_zN2XRdpymDfdTDyEoQbXN1XYmdbj-wkh0N_HlMb37gUqUQWQ/exec";

const STORAGE_KEY = "biereFinance_v1";
const BUDGET_KEY = "biereFinance_budget_monthly";

let transactions = [];
let pieChart = null;
let barChart = null;

function loadTransactions() {
  const raw = localStorage.getItem(STORAGE_KEY);
  transactions = raw ? JSON.parse(raw) : [];
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function loadBudget() {
  const raw = localStorage.getItem(BUDGET_KEY);
  if (!raw) return { amount: 0, month: currentMonthKey() };
  try {
    const data = JSON.parse(raw);
    return data;
  } catch {
    return { amount: 0, month: currentMonthKey() };
  }
}

function saveBudget(budget) {
  localStorage.setItem(BUDGET_KEY, JSON.stringify(budget));
}

function generateId() {
  return Date.now().toString();
}

function currentMonthKey(date = new Date()) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

function isInSelectedPeriod(tx, period) {
  const txDate = new Date(tx.date);
  const today = new Date();
  const sameDay =
    txDate.getFullYear() === today.getFullYear() &&
    txDate.getMonth() === today.getMonth() &&
    txDate.getDate() === today.getDate();

  if (period === "today") return sameDay;
  if (period === "month") {
    return (
      txDate.getFullYear() === today.getFullYear() &&
      txDate.getMonth() === today.getMonth()
    );
  }
  return true;
}

function renderSummary() {
  const period = document.getElementById("periodSelect").value;
  let income = 0;
  let expense = 0;

  transactions.forEach((tx) => {
    if (!isInSelectedPeriod(tx, period)) return;
    if (tx.type === "income") income += tx.amount;
    if (tx.type === "expense") expense += tx.amount;
  });

  const balance = income - expense;

  document.getElementById("totalIncome").textContent = income.toLocaleString("th-TH");
  document.getElementById("totalExpense").textContent = expense.toLocaleString("th-TH");
  document.getElementById("totalBalance").textContent = balance.toLocaleString("th-TH");

  const incomeHeader = document.getElementById("totalIncomeHeader");
  const expenseHeader = document.getElementById("totalExpenseHeader");
  const balanceHeader = document.getElementById("totalBalanceHeader");

  if (incomeHeader && expenseHeader && balanceHeader) {
    incomeHeader.textContent = income.toLocaleString("th-TH");
    expenseHeader.textContent = expense.toLocaleString("th-TH");
    balanceHeader.textContent = balance.toLocaleString("th-TH");
  }

  const greetingChip = document.getElementById("greetingChip");
  if (greetingChip) {
    const now = new Date();
    const hour = now.getHours();
    let text = "วันนี้";
    if (hour < 12) text = "สวัสดีตอนเช้า ☀️";
    else if (hour < 18) text = "สวัสดีตอนบ่าย 🌤️";
    else text = "สวัสดียามเย็น 🌙";
    greetingChip.textContent = text;
  }

  updateBudgetUI();
  updateCharts();
}

function renderTransactions() {
  const listEl = document.getElementById("transactionList");
  const badge = document.getElementById("countBadge");
  listEl.innerHTML = "";

  const period = document.getElementById("periodSelect").value;

  const filtered = transactions
    .filter((tx) => isInSelectedPeriod(tx, period))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  if (badge) {
    badge.textContent = filtered.length + " รายการ";
  }

  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.textContent = "ยังไม่มีรายการในช่วงเวลานี้";
    li.style.fontSize = "0.8rem";
    li.style.opacity = "0.7";
    listEl.appendChild(li);
    return;
  }

  filtered.forEach((tx) => {
    const li = document.createElement("li");
    li.className = "transaction-item";

    const main = document.createElement("div");
    main.className = "transaction-main";

    const title = document.createElement("div");
    title.className = "transaction-title";
    title.textContent = `${tx.category} • ${tx.wallet}`;

    const meta = document.createElement("div");
    meta.className = "transaction-meta";
    const d = new Date(tx.date);
    const dateStr = d.toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    meta.textContent = `${dateStr}${tx.description ? " • " + tx.description : ""}`;

    main.appendChild(title);
    main.appendChild(meta);

    const amount = document.createElement("div");
    amount.className = "transaction-amount " + tx.type;
    const sign = tx.type === "income" ? "+" : "-";
    amount.textContent = `${sign}${tx.amount.toLocaleString("th-TH")}`;

    li.appendChild(main);
    li.appendChild(amount);

    listEl.appendChild(li);
  });
}

// Budget

function getMonthlyExpenseTotal() {
  const key = currentMonthKey();
  let total = 0;
  transactions.forEach((tx) => {
    if (tx.type !== "expense") return;
    const d = new Date(tx.date);
    if (currentMonthKey(d) === key) {
      total += tx.amount;
    }
  });
  return total;
}

function updateBudgetUI() {
  const budgetData = loadBudget();
  const thisMonthKey = currentMonthKey();

  const used = getMonthlyExpenseTotal();
  const budgetTotalEl = document.getElementById("budgetTotal");
  const usedEl = document.getElementById("budgetUsed");
  const percentEl = document.getElementById("budgetPercentText");
  const noteEl = document.getElementById("budgetNote");
  const fillEl = document.getElementById("budgetProgressFill");
  const inputEl = document.getElementById("budgetInput");

  if (!budgetData || !budgetData.amount || budgetData.month !== thisMonthKey) {
    budgetTotalEl.textContent = "0";
    usedEl.textContent = used.toLocaleString("th-TH");
    percentEl.textContent = "0%";
    noteEl.textContent = "ยังไม่ตั้งงบสำหรับเดือนนี้";
    fillEl.style.width = "0%";
    inputEl.value = "";
    return;
  }

  const total = budgetData.amount;
  budgetTotalEl.textContent = total.toLocaleString("th-TH");
  usedEl.textContent = used.toLocaleString("th-TH");

  let percent = total > 0 ? (used / total) * 100 : 0;
  if (percent > 999) percent = 999;
  percentEl.textContent = percent.toFixed(0) + "%";

  if (percent < 80) {
    noteEl.textContent = "ใช้ไปแล้ว " + percent.toFixed(0) + "% ของงบ";
  } else if (percent <= 100) {
    noteEl.textContent = "ระวัง! ใกล้ครบงบเดือนนี้แล้ว";
  } else {
    noteEl.textContent = "เกินงบเดือนนี้แล้ว!";
  }

  fillEl.style.width = Math.min(percent, 100) + "%";
  inputEl.value = total;
}

function setupBudget() {
  const btn = document.getElementById("saveBudgetBtn");
  const inputEl = document.getElementById("budgetInput");

  const existing = loadBudget();
  if (existing && existing.amount && existing.month === currentMonthKey()) {
    inputEl.value = existing.amount;
  }

  btn.addEventListener("click", () => {
    const value = parseFloat(inputEl.value || "0");
    if (!value || value <= 0) {
      alert("กรุณากรอกงบประมาณให้ถูกต้อง");
      return;
    }
    const budget = { amount: value, month: currentMonthKey() };
    saveBudget(budget);
    updateBudgetUI();
  });

  updateBudgetUI();
}

// Charts

function buildCategoryDataForCurrentMonth() {
  const key = currentMonthKey();
  const map = {};
  transactions.forEach((tx) => {
    if (tx.type !== "expense") return;
    const d = new Date(tx.date);
    if (currentMonthKey(d) !== key) return;
    map[tx.category] = (map[tx.category] || 0) + tx.amount;
  });
  return map;
}

function buildMonthlyExpenseTotals(lastMonths = 6) {
  const map = {};
  transactions.forEach((tx) => {
    if (tx.type !== "expense") return;
    const d = new Date(tx.date);
    const key = currentMonthKey(d);
    map[key] = (map[key] || 0) + tx.amount;
  });

  const now = new Date();
  const keys = [];
  for (let i = lastMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(currentMonthKey(d));
  }

  const labels = [];
  const data = [];
  keys.forEach((k) => {
    const [y, m] = k.split("-");
    labels.push(parseInt(m, 10) + "/" + y.slice(-2));
    data.push(map[k] || 0);
  });

  return { labels, data };
}

function updateCharts() {
  if (typeof Chart === "undefined") return;

  const pieEl = document.getElementById("pieCategoryChart");
  const barEl = document.getElementById("barMonthChart");
  const chartMonthLabel = document.getElementById("chartMonthLabel");

  if (!pieEl || !barEl) return;

  const catMap = buildCategoryDataForCurrentMonth();
  const labels = Object.keys(catMap);
  const values = Object.values(catMap);

  const thisMonth = new Date();
  chartMonthLabel.textContent =
    "เดือนนี้ (" +
    thisMonth.toLocaleDateString("th-TH", { month: "short", year: "numeric" }) +
    ")";

  if (pieChart) pieChart.destroy();
  pieChart = new Chart(pieEl, {
    type: "pie",
    data: {
      labels,
      datasets: [
        {
          data: values,
        },
      ],
    },
    options: {
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            boxWidth: 14,
          },
        },
      },
    },
  });

  const monthly = buildMonthlyExpenseTotals(6);
  if (barChart) barChart.destroy();
  barChart = new Chart(barEl, {
    type: "bar",
    data: {
      labels: monthly.labels,
      datasets: [
        {
          data: monthly.data,
        },
      ],
    },
    options: {
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: {
          ticks: { font: { size: 10 } },
        },
        y: {
          ticks: { font: { size: 10 } },
        },
      },
    },
  });
}

// Time display (Thai time, close to Thai Navy time)

function updateThaiTime() {
  const chip = document.getElementById("thaiTimeChip");
  const text = document.getElementById("thaiTimeText");
  const now = new Date();

  const optionsTime = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Bangkok",
  };

  const optionsDate = {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  };

  const timeStr = now.toLocaleTimeString("th-TH", optionsTime);
  const dateStr = now.toLocaleDateString("th-TH", optionsDate);

  if (chip) chip.textContent = timeStr;
  if (text) text.textContent = dateStr + " • " + timeStr;
}

function setupForm() {
  const form = document.getElementById("transactionForm");
  const dateInput = document.getElementById("dateInput");
  const typeInput = document.getElementById("typeInput");
  const categoryInput = document.getElementById("categoryInput");
  const amountInput = document.getElementById("amountInput");
  const walletInput = document.getElementById("walletInput");
  const descriptionInput = document.getElementById("descriptionInput");

  const today = new Date().toISOString().slice(0, 10);
  dateInput.value = today;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const date = dateInput.value || today;
    const type = typeInput.value;
    const category = categoryInput.value;
    const amount = parseFloat(amountInput.value || "0");
    const wallet = walletInput.value;
    const description = descriptionInput.value.trim();

    if (!amount || amount <= 0) {
      alert("กรุณากรอกจำนวนเงินให้ถูกต้อง");
      return;
    }

    const newTx = {
      id: generateId(),
      date,
      type,
      category,
      amount,
      wallet,
      description,
    };

    transactions.push(newTx);
    saveTransactions();

    fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTx),
    }).catch((err) => {
      console.error("ส่งข้อมูลไป Google Sheet ไม่สำเร็จ:", err);
    });

    renderSummary();
    renderTransactions();

    amountInput.value = "";
    descriptionInput.value = "";
  });
}

function setupPeriodChange() {
  const select = document.getElementById("periodSelect");
  select.addEventListener("change", () => {
    renderSummary();
    renderTransactions();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadTransactions();
  setupForm();
  setupPeriodChange();
  setupBudget();
  renderSummary();
  renderTransactions();
  updateThaiTime();
  setInterval(updateThaiTime, 1000);
});
