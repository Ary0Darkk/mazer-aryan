/**
 * PulseOps Customers Directory Controller
 */
(function () {
  "use strict";

  const PAGE_SIZE = 6;

  const state = {
    data: null,
    search: "",
    region: "all",
    plan: "all",
    status: "all",
    sort: "mrr-desc",
    page: 1,
  };

  function notify(text, bg = "#4f46e5") {
    if (typeof Toastify === "function") {
      Toastify({
        text,
        duration: 2600,
        gravity: "top",
        position: "right",
        backgroundColor: bg,
        close: true,
      }).showToast();
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getStatusClass(status) {
    return `status-${String(status || "active")
      .toLowerCase()
      .replace(/\s+/g, "-")}`;
  }

  function getFilteredAndSorted() {
    const q = state.search.trim().toLowerCase();
    const list = state.data.customers.filter((c) => {
      const mRegion = state.region === "all" || c.region === state.region;
      const mPlan = state.plan === "all" || c.plan === state.plan;
      const mStatus = state.status === "all" || c.status === state.status;
      const mQuery =
        !q ||
        c.company.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      return mRegion && mPlan && mStatus && mQuery;
    });

    list.sort((a, b) => {
      switch (state.sort) {
        case "mrr-asc":
          return a.mrr - b.mrr;
        case "usage-desc":
          return b.usagePct - a.usagePct;
        case "company-asc":
          return a.company.localeCompare(b.company);
        case "mrr-desc":
        default:
          return b.mrr - a.mrr;
      }
    });

    return list;
  }

  function renderSummary(filtered) {
    const ds = window.PulseDataService;
    const totalMrr = filtered.reduce((sum, c) => sum + Number(c.mrr || 0), 0);
    const totalSeats = filtered.reduce((sum, c) => sum + Number(c.seats || 0), 0);
    const riskCount = filtered.filter((c) => c.status === "At Risk").length;

    document.getElementById("dirSummaryMrr").textContent = ds.formatCurrency(totalMrr);
    document.getElementById("dirSummaryCount").textContent = String(filtered.length);
    document.getElementById("dirSummarySeats").textContent = ds.formatNumber(totalSeats);
    document.getElementById("dirSummaryRisk").textContent = String(riskCount);
  }

  function renderPagination(totalItems) {
    const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const start = totalItems === 0 ? 0 : (state.page - 1) * PAGE_SIZE + 1;
    const end = Math.min(totalItems, state.page * PAGE_SIZE);
    document.getElementById(
      "dirPaginationInfo"
    ).textContent = `Showing ${start}-${end} of ${totalItems} accounts`;

    const ul = document.getElementById("dirPaginationList");
    if (!ul) return;

    let html = "";
    for (let i = 1; i <= totalPages; i += 1) {
      html += `<li class="page-item ${i === state.page ? "active" : ""}">
        <button class="page-link" type="button" data-page="${i}">${i}</button>
      </li>`;
    }
    ul.innerHTML = html;
    ul.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.page = Number(btn.getAttribute("data-page"));
        renderTable();
      });
    });
  }

  function renderTable() {
    if (!state.data) return;
    const filtered = getFilteredAndSorted();
    renderSummary(filtered);
    renderPagination(filtered.length);

    const tbody = document.getElementById("directoryTableBody");
    if (!tbody) return;

    const startIdx = (state.page - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    if (!pageRows.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" class="text-center text-muted py-4">No matching accounts found.</td></tr>';
      return;
    }

    tbody.innerHTML = pageRows
      .map(
        (c) => `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            <div class="avatar avatar-md"><img src="${escapeHtml(
              c.avatar
            )}" alt="${escapeHtml(c.contact)}"></div>
            <div>
              <div class="fw-bold">${escapeHtml(c.company)}</div>
              <div class="font-mono small text-muted">${escapeHtml(c.id)}</div>
            </div>
          </div>
        </td>
        <td>
          <div class="small fw-semibold">${escapeHtml(c.contact)}</div>
          <div class="small text-muted">${escapeHtml(c.email)}</div>
        </td>
        <td class="small">${escapeHtml(c.region)}</td>
        <td><span class="badge bg-light-primary text-primary">${escapeHtml(
          c.plan
        )}</span></td>
        <td class="text-end fw-bold tabular-nums">${window.PulseDataService.formatCurrency(
          c.mrr
        )}</td>
        <td style="min-width: 110px;">
          <div class="d-flex justify-content-between small mb-1">
            <span>${c.seats}</span>
            <span class="tabular-nums">${c.usagePct}%</span>
          </div>
          <div class="progress progress-sm">
            <div class="progress-bar ${
              c.usagePct < 50 ? "bg-warning" : "bg-primary"
            }" style="width: ${c.usagePct}%"></div>
          </div>
        </td>
        <td>
          <select class="form-select form-select-sm status-inline-select" data-status-id="${escapeHtml(
            c.id
          )}" style="min-width: 115px;">
            ${["Active", "Trial", "At Risk", "Churned"]
              .map(
                (st) =>
                  `<option value="${st}" ${
                    c.status === st ? "selected" : ""
                  }>${st}</option>`
              )
              .join("")}
          </select>
        </td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-danger" data-delete-id="${escapeHtml(
            c.id
          )}" title="Remove account">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>`
      )
      .join("");

    tbody.querySelectorAll("[data-status-id]").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const id = sel.getAttribute("data-status-id");
        const updated = await window.PulseDataService.updateCustomerStatus(
          id,
          e.target.value
        );
        if (updated) {
          renderSummary(getFilteredAndSorted());
          notify(`${updated.company} marked as ${updated.status}`, "#0d9488");
        }
      });
    });

    tbody.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        await window.PulseDataService.deleteCustomer(id);
        renderTable();
        notify(`Removed account ${id}`, "#ef4444");
      });
    });
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("q")) {
      state.search = params.get("q");
      const searchEl = document.getElementById("dirSearchInput");
      if (searchEl) searchEl.value = state.search;
    }

    state.data = await window.PulseDataService.loadData();
    renderTable();

    document
      .getElementById("dirSearchInput")
      ?.addEventListener("input", (e) => {
        state.search = e.target.value;
        state.page = 1;
        renderTable();
      });

    window.addEventListener("pulse:search", (e) => {
      state.search = e.detail || "";
      state.page = 1;
      const el = document.getElementById("dirSearchInput");
      if (el) el.value = state.search;
      renderTable();
    });

    document
      .getElementById("dirRegionFilter")
      ?.addEventListener("change", (e) => {
        state.region = e.target.value;
        state.page = 1;
        renderTable();
      });

    document
      .getElementById("dirPlanFilter")
      ?.addEventListener("change", (e) => {
        state.plan = e.target.value;
        state.page = 1;
        renderTable();
      });

    document
      .getElementById("dirStatusFilter")
      ?.addEventListener("change", (e) => {
        state.status = e.target.value;
        state.page = 1;
        renderTable();
      });

    document
      .getElementById("dirSortSelect")
      ?.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderTable();
      });

    document.getElementById("exportCsvBtn")?.addEventListener("click", () => {
      const rows = getFilteredAndSorted();
      const csv = window.PulseDataService.exportCustomersCsv(rows);
      window.PulseDataService.downloadFile(
        csv,
        `pulseops-customers-${new Date().toISOString().slice(0, 10)}.csv`,
        "text/csv;charset=utf-8"
      );
      notify(`Exported ${rows.length} accounts to CSV`);
    });

    document
      .getElementById("resetDirectoryBtn")
      ?.addEventListener("click", async () => {
        state.data = await window.PulseDataService.resetDemoData();
        state.page = 1;
        renderTable();
        notify("Demo data reset to original data.json", "#0d9488");
      });

    document
      .getElementById("dirNewAccountForm")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const created = await window.PulseDataService.addCustomer({
          company: document.getElementById("dirCompany").value,
          contact: document.getElementById("dirContact").value,
          email: document.getElementById("dirEmail").value,
          region: document.getElementById("dirRegion").value,
          plan: document.getElementById("dirPlan").value,
          mrr: document.getElementById("dirMrr").value,
          seats: document.getElementById("dirSeats").value,
          status: document.getElementById("dirStatus").value,
          notes: document.getElementById("dirNotes").value,
        });
        e.target.reset();
        const modalEl = document.getElementById("dirNewAccountModal");
        window.bootstrap?.Modal.getInstance(modalEl)?.hide();
        state.page = 1;
        renderTable();
        notify(`Created ${created.company} (${created.id})`, "#10b981");
      });

    window.addEventListener("pulse:data-reset", (e) => {
      state.data = e.detail;
      state.page = 1;
      renderTable();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();

