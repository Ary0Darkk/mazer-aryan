/**
 * PulseOps Overview Dashboard Controller
 * Binds KPI cards, ApexCharts, regional sparklines, account table,
 * offcanvas inspection drawer, and creation modals to PulseDataService.
 */
(function () {
  "use strict";

  const REGION_MULTIPLIER = {
    all: 1,
    "North America": 0.45,
    Europe: 0.29,
    APAC: 0.18,
    LATAM: 0.08,
  };

  const state = {
    timeframe: "30d",
    region: "all",
    statusFilter: "All",
    search: "",
    selectedCustomerId: null,
    data: null,
    charts: {
      revenue: null,
      planMix: null,
      regions: {},
    },
  };

  function isDarkMode() {
    return document.documentElement.getAttribute("data-bs-theme") === "dark";
  }

  function notify(text, bg = "#4f46e5") {
    if (typeof Toastify === "function") {
      Toastify({
        text,
        duration: 2800,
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
    const key = String(status || "").toLowerCase().replace(/\s+/g, "-");
    return `status-${key || "active"}`;
  }

  function renderKpis() {
    const ds = window.PulseDataService;
    const tf = state.data.timeframes[state.timeframe];
    if (!tf) return;

    const mult = REGION_MULTIPLIER[state.region] ?? 1;
    // Include delta from user-added accounts beyond initial 12
    const extraMrr = Math.max(
      0,
      state.data.customers
        .slice(0, Math.max(0, state.data.customers.length - 12))
        .filter((c) => state.region === "all" || c.region === state.region)
        .reduce((sum, c) => sum + Number(c.mrr || 0), 0)
    );

    const mrrVal = Math.round(tf.kpis.mrr.value * mult) + extraMrr;
    const workspacesVal = Math.max(
      1,
      Math.round(tf.kpis.workspaces.value * mult) +
      Math.max(0, state.data.customers.length - 12)
    );
    const convVal = tf.kpis.conversion.value;
    const slaVal = Math.max(1, Math.round(tf.kpis.slaOpen.value * mult));

    document.getElementById("kpiMrrValue").textContent = ds.formatCurrency(mrrVal);
    document.getElementById("kpiMrrDelta").textContent = `+${tf.kpis.mrr.delta}%`;
    document.getElementById("kpiMrrSub").textContent = tf.kpis.mrr.subtitle;

    document.getElementById("kpiWorkspacesValue").textContent =
      ds.formatNumber(workspacesVal);
    document.getElementById(
      "kpiWorkspacesDelta"
    ).textContent = `+${tf.kpis.workspaces.delta}%`;
    document.getElementById("kpiWorkspacesSub").textContent =
      tf.kpis.workspaces.subtitle;

    document.getElementById("kpiConversionValue").textContent = `${convVal.toFixed(
      1
    )}%`;
    document.getElementById(
      "kpiConversionDelta"
    ).textContent = `+${tf.kpis.conversion.delta}%`;
    document.getElementById("kpiConversionSub").textContent =
      tf.kpis.conversion.subtitle;

    document.getElementById("kpiSlaValue").textContent = ds.formatNumber(slaVal);
    document.getElementById("kpiSlaDelta").textContent = `${tf.kpis.slaOpen.delta}%`;
    document.getElementById("kpiSlaSub").textContent = tf.kpis.slaOpen.subtitle;
  }

  function renderRevenueChart() {
    const tf = state.data.timeframes[state.timeframe];
    const mult = REGION_MULTIPLIER[state.region] ?? 1;
    const dark = isDarkMode();

    const actual = tf.revenueSeries.map((v) => Math.round(v * mult));
    const target = tf.targetSeries.map((v) => Math.round(v * mult));

    const subtitleEl = document.getElementById("revenueChartSubtitle");
    if (subtitleEl) {
      subtitleEl.textContent = `${tf.label} \u2022 ${state.region === "all" ? "All Regions" : state.region
        }`;
    }

    const totalActual = actual.reduce((a, b) => a + b, 0);
    const totalTarget = target.reduce((a, b) => a + b, 0);
    const pctVsTarget = totalTarget
      ? (((totalActual - totalTarget) / totalTarget) * 100).toFixed(1)
      : "0.0";
    const badgeEl = document.getElementById("revenueVelocityBadge");
    if (badgeEl) {
      badgeEl.textContent = `${Number(pctVsTarget) >= 0 ? "+" : ""}${pctVsTarget}% vs Target`;
    }

    const options = {
      series: [
        { name: "Actual Revenue", type: "area", data: actual },
        { name: "Target Plan", type: "line", data: target },
      ],
      chart: {
        height: 320,
        type: "line",
        toolbar: { show: false },
        fontFamily: "Plus Jakarta Sans, Nunito, sans-serif",
        background: "transparent",
      },
      theme: { mode: dark ? "dark" : "light" },
      colors: ["#4f46e5", "#0d9488"],
      stroke: {
        width: [3, 2],
        curve: "smooth",
        dashArray: [0, 5],
      },
      fill: {
        type: ["gradient", "solid"],
        gradient: {
          shadeIntensity: 1,
          opacityFrom: 0.35,
          opacityTo: 0.04,
          stops: [0, 95, 100],
        },
      },
      dataLabels: { enabled: false },
      grid: {
        borderColor: dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
        strokeDashArray: 4,
      },
      xaxis: {
        categories: tf.categories,
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          formatter: (val) => `$${Math.round(val / 1000)}k`,
        },
      },
      tooltip: {
        shared: true,
        y: {
          formatter: (val) => window.PulseDataService.formatCurrency(val),
        },
      },
      legend: { position: "top", horizontalAlign: "right" },
    };

    const el = document.querySelector("#chart-revenue-velocity");
    if (!el || typeof ApexCharts === "undefined") return;

    if (state.charts.revenue) {
      state.charts.revenue.updateOptions(options, true, true);
    } else {
      state.charts.revenue = new ApexCharts(el, options);
      state.charts.revenue.render();
    }
  }

  function renderPlanMixChart() {
    const dark = isDarkMode();
    const counts = { Enterprise: 0, Growth: 0, Starter: 0 };
    state.data.customers
      .filter((c) => state.region === "all" || c.region === state.region)
      .forEach((c) => {
        if (counts[c.plan] !== undefined) counts[c.plan] += 1;
      });

    const labels = Object.keys(counts);
    const series = Object.values(counts);
    const total = series.reduce((a, b) => a + b, 0);

    const options = {
      series: total > 0 ? series : state.data.planDistribution.series,
      labels,
      colors: state.data.planDistribution.colors,
      chart: {
        type: "donut",
        height: 270,
        fontFamily: "Plus Jakarta Sans, Nunito, sans-serif",
        background: "transparent",
      },
      theme: { mode: dark ? "dark" : "light" },
      stroke: { show: false },
      legend: { position: "bottom" },
      plotOptions: {
        pie: {
          donut: {
            size: "68%",
            labels: {
              show: true,
              total: {
                show: true,
                label: "Accounts",
                formatter: () => String(total),
              },
            },
          },
        },
      },
      dataLabels: { enabled: false },
    };

    const el = document.querySelector("#chart-plan-mix");
    if (!el || typeof ApexCharts === "undefined") return;

    if (state.charts.planMix) {
      state.charts.planMix.updateOptions(options, true, true);
    } else {
      state.charts.planMix = new ApexCharts(el, options);
      state.charts.planMix.render();
    }
  }

  function renderRegions() {
    const container = document.getElementById("regionalCardsContainer");
    const clearBtn = document.getElementById("clearRegionBtn");
    if (!container) return;

    if (clearBtn) {
      clearBtn.classList.toggle("d-none", state.region === "all");
    }

    // Destroy old sparklines before replacing DOM
    Object.values(state.charts.regions).forEach((ch) => {
      try {
        ch.destroy();
      } catch (_e) { }
    });
    state.charts.regions = {};

    container.innerHTML = state.data.regions
      .map((r) => {
        const active = state.region === r.name;
        return `
        <div class="p-2 px-3 rounded-3 border ${active ? "border-primary bg-light-primary bg-opacity-25" : ""
          }" style="cursor: pointer;" data-region-card="${escapeHtml(r.name)}">
          <div class="d-flex justify-content-between align-items-center">
            <div class="d-flex align-items-center gap-2">
              <span class="rounded-circle d-inline-block" style="width: 10px; height: 10px; background: ${escapeHtml(
            r.color
          )};"></span>
              <span class="fw-bold">${escapeHtml(r.name)}</span>
            </div>
            <div class="text-end">
              <span class="fw-bold tabular-nums">${window.PulseDataService.formatCurrency(
            r.mrr,
            true
          )}</span>
              <span class="badge bg-light-success text-success ms-1 tabular-nums">+${r.growthPct
          }%</span>
            </div>
          </div>
          <div class="d-flex justify-content-between align-items-center mt-1">
            <small class="text-muted tabular-nums">${window.PulseDataService.formatNumber(
            r.workspaces
          )} workspaces</small>
            <div id="spark-region-${escapeHtml(r.id)}" style="width: 120px; height: 42px;"></div>
          </div>
        </div>`;
      })
      .join("");

    container.querySelectorAll("[data-region-card]").forEach((card) => {
      card.addEventListener("click", () => {
        const picked = card.getAttribute("data-region-card");
        state.region = state.region === picked ? "all" : picked;
        const selectEl = document.getElementById("regionFilterSelect");
        if (selectEl) selectEl.value = state.region;
        refreshView();
      });
    });

    if (typeof ApexCharts === "undefined") return;
    state.data.regions.forEach((r) => {
      const target = document.getElementById(`spark-region-${r.id}`);
      if (!target) return;
      const chart = new ApexCharts(target, {
        series: [{ name: r.name, data: r.sparkline }],
        chart: {
          type: "area",
          height: 42,
          width: 120,
          sparkline: { enabled: true },
        },
        stroke: { curve: "smooth", width: 2 },
        colors: [r.color],
        fill: {
          type: "gradient",
          gradient: { opacityFrom: 0.32, opacityTo: 0.02 },
        },
        tooltip: {
          fixed: { enabled: false },
          x: { show: false },
          marker: { show: false },
        },
      });
      chart.render();
      state.charts.regions[r.id] = chart;
    });
  }

  function getFilteredCustomers() {
    const q = state.search.trim().toLowerCase();
    return state.data.customers.filter((c) => {
      const matchRegion = state.region === "all" || c.region === state.region;
      const matchStatus =
        state.statusFilter === "All" || c.status === state.statusFilter;
      const matchQuery =
        !q ||
        c.company.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q);
      return matchRegion && matchStatus && matchQuery;
    });
  }

  function renderCustomersTable() {
    const tbody = document.getElementById("customersTableBody");
    const countLabel = document.getElementById("accountsCountLabel");
    if (!tbody) return;

    const filtered = getFilteredCustomers();
    const visible = filtered.slice(0, 7);

    if (countLabel) {
      countLabel.textContent = `Showing ${visible.length} of ${filtered.length} matching accounts`;
    }

    if (!visible.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="text-center text-muted py-4">No accounts match your current filters.</td></tr>';
      return;
    }

    tbody.innerHTML = visible
      .map(
        (c) => `
      <tr class="customer-row-clickable" data-customer-id="${escapeHtml(c.id)}">
        <td>
          <div class="d-flex align-items-center gap-2">
            <div class="avatar avatar-md">
              <img src="${escapeHtml(c.avatar)}" alt="${escapeHtml(c.contact)}">
            </div>
            <div>
              <div class="fw-bold">${escapeHtml(c.company)}</div>
              <div class="text-muted small">${escapeHtml(c.contact)} &bull; <span class="font-mono">${escapeHtml(
          c.id
        )}</span></div>
            </div>
          </div>
        </td>
        <td>
          <div class="fw-semibold small">${escapeHtml(c.region)}</div>
          <span class="badge bg-light-primary text-primary">${escapeHtml(c.plan)}</span>
        </td>
        <td class="text-end fw-bold tabular-nums">${window.PulseDataService.formatCurrency(
          c.mrr
        )}</td>
        <td style="min-width: 120px;">
          <div class="d-flex justify-content-between small mb-1">
            <span class="text-muted">${c.seats} seats</span>
            <span class="fw-semibold tabular-nums">${c.usagePct}%</span>
          </div>
          <div class="progress progress-sm">
            <div class="progress-bar ${c.usagePct < 50 ? "bg-warning" : "bg-primary"
          }" style="width: ${c.usagePct}%"></div>
          </div>
        </td>
        <td><span class="status-pill ${getStatusClass(c.status)}">${escapeHtml(
            c.status
          )}</span></td>
      </tr>`
      )
      .join("");

    tbody.querySelectorAll("[data-customer-id]").forEach((row) => {
      row.addEventListener("click", () => {
        openCustomerDrawer(row.getAttribute("data-customer-id"));
      });
    });
  }

  function renderFeedback() {
    const tbody = document.getElementById("feedbackTableBody");
    if (!tbody) return;

    tbody.innerHTML = state.data.feedback
      .map((f) => {
        const stars =
          '<i class="bi bi-star-fill text-warning"></i>'.repeat(f.rating) +
          '<i class="bi bi-star text-muted"></i>'.repeat(5 - f.rating);
        return `
        <tr>
          <td>
            <div class="d-flex align-items-center gap-2">
              <div class="avatar avatar-md"><img src="${escapeHtml(
          f.avatar
        )}" alt="${escapeHtml(f.author)}"></div>
              <div>
                <div class="fw-bold small">${escapeHtml(f.author)}</div>
                <div class="text-muted" style="font-size: 0.75rem;">${escapeHtml(
          f.company
        )}</div>
              </div>
            </div>
          </td>
          <td class="text-nowrap">${stars}</td>
          <td class="small">${escapeHtml(f.comment)}</td>
          <td class="text-end text-muted small text-nowrap">${escapeHtml(
          f.timestamp
        )}</td>
        </tr>`;
      })
      .join("");
  }

  function renderTeamMessages() {
    const container = document.getElementById("teamMessagesContainer");
    if (!container) return;

    container.innerHTML = state.data.teamMessages
      .map(
        (m) => `
      <div class="d-flex align-items-start gap-3 pb-2 border-bottom border-opacity-10">
        <div class="avatar avatar-md flex-shrink-0">
          <img src="${escapeHtml(m.avatar)}" alt="${escapeHtml(m.name)}">
        </div>
        <div class="flex-grow-1 min-w-0">
          <div class="d-flex justify-content-between align-items-center gap-2">
            <h6 class="mb-0 small fw-bold text-truncate">${escapeHtml(m.name)}</h6>
            <span class="text-muted flex-shrink-0" style="font-size: 0.72rem;">${escapeHtml(
          m.time
        )}</span>
          </div>
          <div class="text-muted mb-1" style="font-size: 0.72rem;">${escapeHtml(
          m.handle
        )}</div>
          <p class="mb-0 small">${escapeHtml(m.message)}</p>
        </div>
      </div>`
      )
      .join("");
  }

  function openCustomerDrawer(customerId) {
    const customer = state.data.customers.find((c) => c.id === customerId);
    if (!customer) return;
    state.selectedCustomerId = customerId;

    document.getElementById("accountDetailTitle").textContent = customer.company;
    document.getElementById("accountDetailId").textContent = `${customer.id} \u2022 Joined ${customer.joinedDate}`;
    document.getElementById("drawerAvatar").src = customer.avatar;
    document.getElementById("drawerCompany").textContent = customer.contact;
    document.getElementById("drawerContactEmail").textContent = customer.email;

    const pill = document.getElementById("drawerStatusPill");
    pill.className = `status-pill mt-1 ${getStatusClass(customer.status)}`;
    pill.textContent = customer.status;

    document.getElementById("drawerMrr").textContent =
      window.PulseDataService.formatCurrency(customer.mrr);
    document.getElementById("drawerSeats").textContent = String(customer.seats);
    document.getElementById("drawerRegion").textContent = customer.region;
    document.getElementById("drawerPlan").textContent = customer.plan;
    document.getElementById("drawerUsagePct").textContent = `${customer.usagePct}%`;
    document.getElementById("drawerUsageBar").style.width = `${customer.usagePct}%`;

    document.getElementById("drawerStatusSelect").value = customer.status;
    document.getElementById("drawerNotesInput").value = customer.notes || "";

    const drawerEl = document.getElementById("accountDetailOffcanvas");
    if (window.bootstrap?.Offcanvas) {
      window.bootstrap.Offcanvas.getOrCreateInstance(drawerEl).show();
    }
  }

  function refreshView() {
    if (!state.data) return;
    renderKpis();
    renderRevenueChart();
    renderPlanMixChart();
    renderRegions();
    renderCustomersTable();
    renderFeedback();
    renderTeamMessages();
  }

  async function loadDashboard(forceRefresh = false) {
    const errAlert = document.getElementById("dashboardErrorAlert");
    if (errAlert) errAlert.classList.add("d-none");

    try {
      state.data = await window.PulseDataService.loadData({ forceRefresh });
      refreshView();
    } catch (err) {
      console.error("Dashboard load error:", err);
      if (errAlert) {
        errAlert.classList.remove("d-none");
        errAlert.classList.add("d-flex");
        document.getElementById("dashboardErrorText").textContent = err.message;
      }
    }
  }

  function bindEvents() {
    // Timeframe segmented buttons
    document.querySelectorAll("#timeframeSwitcher [data-timeframe]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document
          .querySelectorAll("#timeframeSwitcher [data-timeframe]")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.timeframe = btn.getAttribute("data-timeframe");
        refreshView();
      });
    });

    // Region select
    const regionSelect = document.getElementById("regionFilterSelect");
    if (regionSelect) {
      regionSelect.addEventListener("change", (e) => {
        state.region = e.target.value;
        refreshView();
      });
    }

    const clearRegionBtn = document.getElementById("clearRegionBtn");
    if (clearRegionBtn) {
      clearRegionBtn.addEventListener("click", () => {
        state.region = "all";
        if (regionSelect) regionSelect.value = "all";
        refreshView();
      });
    }

    // Status pills
    document.querySelectorAll("#statusFilterGroup [data-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document
          .querySelectorAll("#statusFilterGroup [data-status]")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.statusFilter = btn.getAttribute("data-status");
        renderCustomersTable();
      });
    });

    // Table search + global topbar search sync
    const tableSearch = document.getElementById("dashboardTableSearch");
    if (tableSearch) {
      tableSearch.addEventListener("input", (e) => {
        state.search = e.target.value;
        renderCustomersTable();
      });
    }

    window.addEventListener("pulse:search", (e) => {
      state.search = e.detail || "";
      if (tableSearch) tableSearch.value = state.search;
      renderCustomersTable();
    });

    // Mode toggle (JSON vs Mock API)
    const modeJsonBtn = document.getElementById("modeJsonBtn");
    const modeApiBtn = document.getElementById("modeApiBtn");
    const syncModeButtons = () => {
      const mode = window.PulseDataService.getMode();
      if (modeJsonBtn) modeJsonBtn.classList.toggle("active", mode === "json");
      if (modeApiBtn) modeApiBtn.classList.toggle("active", mode === "api");
    };
    syncModeButtons();

    if (modeJsonBtn) {
      modeJsonBtn.addEventListener("click", async () => {
        window.PulseDataService.setMode("json");
        syncModeButtons();
        await loadDashboard(true);
        notify("Switched to static data.json source", "#0d9488");
      });
    }
    if (modeApiBtn) {
      modeApiBtn.addEventListener("click", async () => {
        window.PulseDataService.setMode("api");
        syncModeButtons();
        await loadDashboard(true);
        notify("Switched to Mock REST API mode (320ms latency)", "#4f46e5");
      });
    }

    // Refresh & Export JSON
    document
      .getElementById("refreshDashboardBtn")
      ?.addEventListener("click", async () => {
        await loadDashboard(true);
        notify("Telemetry refreshed from data source", "#0d9488");
      });

    document.getElementById("retryLoadBtn")?.addEventListener("click", () => {
      loadDashboard(true);
    });

    document.getElementById("exportJsonBtn")?.addEventListener("click", () => {
      if (!state.data) return;
      window.PulseDataService.downloadFile(
        JSON.stringify(state.data, null, 2),
        `pulseops-telemetry-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json"
      );
      notify("Exported current telemetry snapshot (.json)");
    });

    // Offcanvas update form
    document
      .getElementById("drawerUpdateForm")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.selectedCustomerId) return;
        const nextStatus = document.getElementById("drawerStatusSelect").value;
        const nextNotes = document.getElementById("drawerNotesInput").value;
        const updated = await window.PulseDataService.updateCustomerStatus(
          state.selectedCustomerId,
          nextStatus,
          nextNotes
        );
        if (updated) {
          refreshView();
          const pill = document.getElementById("drawerStatusPill");
          pill.className = `status-pill mt-1 ${getStatusClass(updated.status)}`;
          pill.textContent = updated.status;
          notify(`Updated ${updated.company} (${updated.status})`, "#10b981");
        }
      });

    // Add new account modal form
    document
      .getElementById("newAccountForm")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const created = await window.PulseDataService.addCustomer({
          company: document.getElementById("newCompany").value,
          contact: document.getElementById("newContact").value,
          email: document.getElementById("newEmail").value,
          region: document.getElementById("newRegion").value,
          plan: document.getElementById("newPlan").value,
          mrr: document.getElementById("newMrr").value,
          seats: document.getElementById("newSeats").value,
          status: document.getElementById("newStatus").value,
          notes: document.getElementById("newNotes").value,
        });
        e.target.reset();
        const modalEl = document.getElementById("newAccountModal");
        window.bootstrap?.Modal.getInstance(modalEl)?.hide();
        refreshView();
        notify(`Added ${created.company} (${created.id})`, "#10b981");
      });

    // Post team message form
    document
      .getElementById("teamMessageForm")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = document.getElementById("teamMessageInput");
        if (!input.value.trim()) return;
        await window.PulseDataService.addTeamMessage({ message: input.value });
        input.value = "";
        const modalEl = document.getElementById("teamMessageModal");
        window.bootstrap?.Modal.getInstance(modalEl)?.hide();
        renderTeamMessages();
        notify("Posted update to Ops Team Feed");
      });

    // Listen to reset events from topbar
    window.addEventListener("pulse:data-reset", (e) => {
      state.data = e.detail;
      refreshView();
      notify("Demo data restored to default data.json", "#0d9488");
    });

    // Re-theme ApexCharts automatically when dark mode is toggled
    const observer = new MutationObserver(() => {
      if (state.data) {
        renderRevenueChart();
        renderPlanMixChart();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-bs-theme"],
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    loadDashboard();
  });
})();
