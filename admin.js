const API_BASE = "https://mitra-meet-chat-connect-1.onrender.com";
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("adminPass").value;
    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem("mitra_admin_token", data.token);
        window.location.href = "dashboard.html";
      } else {
        document.getElementById("loginError").textContent = data.message || "Invalid password";
      }
    } catch {
      document.getElementById("loginError").textContent = "Server unreachable on port 3000";
    }
  });
}

async function loadDashboard() {
  const token = localStorage.getItem("mitra_admin_token");
  if (!token) return (window.location.href = "login.html");

  const res = await fetch(`${API_BASE}/api/admin/overview`, {
    headers: { "x-admin-token": token },
  });

  if (res.status === 401) return logout();
  const data = await res.json();

  document.getElementById("statReports").textContent = data.stats.totalReports;
  document.getElementById("statRestrictions").textContent = data.stats.activeRestrictions;
  document.getElementById("statBlocks").textContent = data.stats.totalBlocks;

  const reportsBody = document.getElementById("reportsTable");
  reportsBody.innerHTML = data.reports.map((r) => `
    <tr>
      <td>${r.reportedUser || r.targetId || "Unknown"}</td>
      <td>${r.reason || r.message || "-"}</td>
      <td>${r.status || "pending"}</td>
      <td>
        <button class="btn-danger" onclick="restrictUser('${r.reportedUser || r.targetId}', '${r.reason || "Violation"}', '${r._id}')">
          Restrict
        </button>
      </td>
    </tr>
  `).join("");

  const restBody = document.getElementById("restrictionsTable");
  restBody.innerHTML = data.restrictions.map((item) => `
    <tr>
      <td>${item.userId || "Unknown"}</td>
      <td>${item.reason || "-"}</td>
      <td>
        <button class="btn-success" onclick="liftRestriction('${item._id}')">Unrestrict</button>
      </td>
    </tr>
  `).join("");
}

async function restrictUser(userId, reason, reportId) {
  const token = localStorage.getItem("mitra_admin_token");
  await fetch(`${API_BASE}/api/admin/restrict`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-token": token },
    body: JSON.stringify({ userId, reason, reportId }),
  });
  loadDashboard();
}

async function liftRestriction(id) {
  const token = localStorage.getItem("mitra_admin_token");
  await fetch(`${API_BASE}/api/admin/restriction/${id}`, {
    method: "DELETE",
    headers: { "x-admin-token": token },
  });
  loadDashboard();
}

function logout() {
  localStorage.removeItem("mitra_admin_token");
  window.location.href = "login.html";
}

if (document.getElementById("reportsTable")) {
  loadDashboard();
}