const API_BASE = "https://mitra-meet-chat-connect-1.onrender.com";
let dashboardData = null;
let pendingAction = null;
let reportPage = 1;
const REPORT_PAGE_SIZE = 8;

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getToken() {
  return localStorage.getItem("mitra_admin_token");
}

function logout() {
  localStorage.removeItem("mitra_admin_token");
  window.location.href = "login.html";
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  if (getToken()) {
    window.location.replace("dashboard.html");
  }

  const passwordInput = document.getElementById("adminPass");
  const passwordToggle = document.getElementById("passwordToggle");
  passwordToggle?.addEventListener("click", () => {
    const reveal = passwordInput.type === "password";
    passwordInput.type = reveal ? "text" : "password";
    passwordToggle.textContent = reveal ? "Hide" : "Show";
    passwordToggle.setAttribute("aria-label", reveal ? "Hide secret key" : "Show secret key");
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = passwordInput.value;
    const button = document.getElementById("loginButton");
    const error = document.getElementById("loginError");
    button.disabled = true;
    button.querySelector("span").textContent = "Signing in...";
    error.textContent = "";

    try {
      const response = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (data.success) {
        localStorage.setItem("mitra_admin_token", data.token);
        window.location.href = "dashboard.html";
      } else {
        error.textContent = data.message || "Invalid secret key";
      }
    } catch {
      error.textContent = "Unable to reach the Chat Mitra server";
    } finally {
      button.disabled = false;
      button.querySelector("span").textContent = "Sign in";
    }
  });
}

function renderReports(reports) {
  const body = document.getElementById("reportsTable");
  if (!body) return;

  const query = (document.getElementById("reportSearch")?.value || "").toLowerCase();
  const status = document.getElementById("reportStatus")?.value || "all";
  const filtered = reports.filter((report) => {
    const user = String(report.reportedUser || report.targetId || "").toLowerCase();
    const reason = String(report.reason || report.message || "").toLowerCase();
    const reportStatus = String(report.status || "pending").toLowerCase();
    return (!query || user.includes(query) || reason.includes(query))
      && (status === "all" || reportStatus === status);
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / REPORT_PAGE_SIZE));
  reportPage = Math.min(reportPage, pageCount);
  const pageItems = filtered.slice((reportPage - 1) * REPORT_PAGE_SIZE, reportPage * REPORT_PAGE_SIZE);

  if (!filtered.length) {
    body.innerHTML = '<tr class="empty-row"><td colspan="5">No reports match your filters</td></tr>';
  } else {
    body.innerHTML = pageItems.map((report) => {
      const userId = report.reportedUser || report.targetId || "Unknown";
      const reason = report.reason || report.message || "-";
      const reportStatus = report.status || "pending";
      const isResolved = String(reportStatus).toLowerCase() === "resolved";
      return `
        <tr>
          <td><strong>${escapeHTML(userId)}</strong></td>
          <td class="reason-cell" title="${escapeHTML(reason)}">${escapeHTML(reason)}</td>
          <td><span class="status ${escapeHTML(reportStatus)}">${escapeHTML(reportStatus)}</span></td>
          <td>${escapeHTML(formatDate(report.createdAt || report.created_at || report.timestamp))}</td>
          <td class="align-right">
            ${isResolved ? '<span class="status resolved">Handled</span>' : `
              <button class="action-button restrict-button" data-restrict-user="${escapeHTML(userId)}"
                data-reason="${escapeHTML(reason)}" data-report-id="${escapeHTML(report._id || "")}">Restrict</button>
            `}
          </td>
        </tr>`;
    }).join("");
  }

  document.getElementById("reportCount").textContent = `${filtered.length} report${filtered.length === 1 ? "" : "s"}`;
  document.getElementById("reportPage").textContent = `Page ${reportPage} of ${pageCount}`;
  document.getElementById("reportPrevious").disabled = reportPage <= 1;
  document.getElementById("reportNext").disabled = reportPage >= pageCount;
}

function renderRestrictions(restrictions) {
  const body = document.getElementById("restrictionsTable");
  if (!body) return;
  const query = (document.getElementById("restrictionSearch")?.value || "").toLowerCase();
  const filtered = restrictions.filter((item) => {
    const user = String(item.userId || "").toLowerCase();
    const reason = String(item.reason || "").toLowerCase();
    return !query || user.includes(query) || reason.includes(query);
  });

  if (!filtered.length) {
    body.innerHTML = '<tr class="empty-row"><td colspan="4">No active restrictions found</td></tr>';
    return;
  }

  body.innerHTML = filtered.map((item) => `
    <tr>
      <td><strong>${escapeHTML(item.userId || "Unknown")}</strong></td>
      <td class="reason-cell">${escapeHTML(item.reason || "-")}</td>
      <td>${escapeHTML(formatDate(item.createdAt || item.created_at || item.timestamp))}</td>
      <td class="align-right">
        <button class="action-button lift-button" data-lift-id="${escapeHTML(item._id)}">Unrestrict</button>
      </td>
    </tr>
  `).join("");
}

function renderActivity(reports, restrictions) {
  const list = document.getElementById("activityList");
  if (!list) return;
  const items = [
    ...reports.map((report) => ({
      title: `Report for ${report.reportedUser || report.targetId || "Unknown user"}`,
      detail: report.reason || report.message || "Community report",
      time: report.createdAt || report.created_at || report.timestamp,
      icon: "⚑",
    })),
    ...restrictions.map((item) => ({
      title: `Restriction active`,
      detail: item.userId || "Unknown user",
      time: item.createdAt || item.created_at || item.timestamp,
      icon: "⊘",
    })),
  ].sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 5);

  list.innerHTML = items.length ? items.map((item) => `
    <div class="activity-item">
      <div class="activity-dot">${item.icon}</div>
      <div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)}</small></div>
      <time>${escapeHTML(formatDate(item.time))}</time>
    </div>
  `).join("") : '<div class="empty-row"><td>No recent activity</td></div>';
}

function exportReports() {
  const reports = dashboardData?.reports || [];
  if (!reports.length) return showToast("No report data to export");
  const rows = [
    ["Reported User", "Reason", "Status", "Received"],
    ...reports.map((report) => [
      report.reportedUser || report.targetId || "Unknown",
      report.reason || report.message || "-",
      report.status || "pending",
      formatDate(report.createdAt || report.created_at || report.timestamp),
    ]),
  ];
  const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `chat-mitra-reports-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Reports exported");
}

async function loadDashboard(manual = false) {
  const token = getToken();
  if (!token) {
    if (document.getElementById("reportsTable")) logout();
    return;
  }

  const refreshButton = document.getElementById("refreshButton");
  if (refreshButton) refreshButton.disabled = true;

  try {
    const response = await fetch(`${API_BASE}/api/admin/overview`, {
      headers: { "x-admin-token": token },
      cache: "no-store",
    });
    if (response.status === 401) return logout();
    if (!response.ok) throw new Error("Dashboard request failed");
    const data = await response.json();
    dashboardData = data;

    document.getElementById("statReports").textContent = data.stats?.totalReports ?? data.reports?.length ?? 0;
    document.getElementById("statRestrictions").textContent = data.stats?.activeRestrictions ?? data.restrictions?.length ?? 0;
    document.getElementById("statBlocks").textContent = data.stats?.totalBlocks ?? 0;
    const reports = data.reports || [];
    const pending = reports.filter((report) => String(report.status || "pending").toLowerCase() === "pending").length;
    document.getElementById("statPending").textContent = pending;
    document.getElementById("lastUpdate").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    document.getElementById("apiStatus").textContent = "Connected";
    document.getElementById("apiStatus").style.color = "var(--success)";
    renderReports(data.reports || []);
    renderRestrictions(data.restrictions || []);
    renderActivity(data.reports || [], data.restrictions || []);
    if (manual) showToast("Dashboard refreshed");
  } catch {
    const apiStatus = document.getElementById("apiStatus");
    if (apiStatus) {
      apiStatus.textContent = "Unavailable";
      apiStatus.style.color = "var(--danger)";
    }
    showToast("Unable to load dashboard data");
  } finally {
    if (refreshButton) refreshButton.disabled = false;
  }
}

function openConfirmation(title, message, action) {
  pendingAction = action;
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalMessage").textContent = message;
  document.getElementById("confirmModal").hidden = false;
  document.getElementById("modalConfirm").focus();
}

function closeConfirmation() {
  pendingAction = null;
  document.getElementById("confirmModal").hidden = true;
}

async function restrictUser(userId, reason, reportId) {
  const token = getToken();
  try {
    const response = await fetch(`${API_BASE}/api/admin/restrict`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-token": token },
      body: JSON.stringify({ userId, reason, reportId }),
    });
    if (!response.ok) throw new Error();
    showToast(`Restriction added for ${userId}`);
    await loadDashboard();
  } catch {
    showToast("Could not add restriction");
  }
}

async function liftRestriction(id) {
  const token = getToken();
  try {
    const response = await fetch(`${API_BASE}/api/admin/restriction/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-admin-token": token },
    });
    if (!response.ok) throw new Error();
    showToast("Restriction lifted");
    await loadDashboard();
  } catch {
    showToast("Could not lift restriction");
  }
}

if (document.getElementById("reportsTable")) {
  const hour = new Date().getHours();
  document.getElementById("dayPeriod").textContent = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  document.getElementById("todayDate").textContent = new Date().toLocaleDateString([], {
    weekday: "long", month: "long", day: "numeric",
  });

  document.getElementById("reportSearch")?.addEventListener("input", () => {
    reportPage = 1;
    renderReports(dashboardData?.reports || []);
  });
  document.getElementById("reportStatus")?.addEventListener("change", () => {
    reportPage = 1;
    renderReports(dashboardData?.reports || []);
  });
  document.getElementById("restrictionSearch")?.addEventListener("input", () => renderRestrictions(dashboardData?.restrictions || []));
  document.getElementById("exportButton")?.addEventListener("click", exportReports);
  document.getElementById("reportPrevious")?.addEventListener("click", () => {
    reportPage = Math.max(1, reportPage - 1);
    renderReports(dashboardData?.reports || []);
  });
  document.getElementById("reportNext")?.addEventListener("click", () => {
    reportPage += 1;
    renderReports(dashboardData?.reports || []);
  });

  const themeToggle = document.getElementById("themeToggle");
  if (localStorage.getItem("mitra_admin_theme") === "dark") document.body.classList.add("dark-theme");
  themeToggle?.addEventListener("click", () => {
    const dark = document.body.classList.toggle("dark-theme");
    localStorage.setItem("mitra_admin_theme", dark ? "dark" : "light");
  });

  document.addEventListener("click", (event) => {
    const restrictButton = event.target.closest("[data-restrict-user]");
    const liftButton = event.target.closest("[data-lift-id]");
    if (restrictButton) {
      openConfirmation(
        "Restrict this user?",
        `This will apply a restriction to ${restrictButton.dataset.restrictUser} for: ${restrictButton.dataset.reason}`,
        () => restrictUser(restrictButton.dataset.restrictUser, restrictButton.dataset.reason, restrictButton.dataset.reportId)
      );
    }
    if (liftButton) {
      openConfirmation("Lift restriction?", "This user will regain normal access to the platform.", () => liftRestriction(liftButton.dataset.liftId));
    }
  });

  document.getElementById("modalCancel")?.addEventListener("click", closeConfirmation);
  document.getElementById("modalConfirm")?.addEventListener("click", () => {
    const action = pendingAction;
    closeConfirmation();
    action?.();
  });
  document.getElementById("confirmModal")?.addEventListener("click", (event) => {
    if (event.target.id === "confirmModal") closeConfirmation();
  });

  document.querySelectorAll("[data-scroll]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      document.getElementById(button.dataset.scroll)?.scrollIntoView({ behavior: "smooth" });
    });
  });

  loadDashboard();
  window.setInterval(() => loadDashboard(), 60000);
}
