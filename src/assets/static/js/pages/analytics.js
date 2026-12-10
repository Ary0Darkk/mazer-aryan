/**
 * PulseOps Revenue & Cohort Analytics Controller
 */
(function () {
  "use strict";

  let dataCache = null;
  let channelChart = null;
  let annualChart = null;

  function isDarkMode() {
    return document.documentElement.getAttribute("data-bs-theme") === "dark";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderFunnel(funnel) {
    const container = document.getElementById("funnelContainer");
    if (!container) return;

    const colorMap = {
      primary: "bg-primary",
      info: "bg-info",
      teal: "bg-success",
      success: "bg-success",
    };

    container.innerHTML = funnel
      .map(
        (step) => `
      <div>
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="fw-semibold small">${escapeHtml(step.stage)}</span>
          <span class="tabular-nums small">
            <strong>${window.PulseDataService.formatNumber(step.count)}</strong>
            <span class="text-muted ms-1">(${step.pct}%)</span>
          </span>
        </div>
        <div class="progress progress-sm">
          <div class="progress-bar ${colorMap[step.color] || "bg-primary"}" role="progressbar" style="width: ${Math.max(
          8,
          step.pct
        )}%"></div>
        </div>
      </div>`
      )
      .join("");
  }

  function renderChannelChartsAndTable(channels) {
    const dark = isDarkMode();
    const tbody = document.getElementById("channelTableBody");
    if (tbody) {
      tbody.innerHTML = channels
        .map(
          (ch) => `
        <tr>
          <td class="fw-semibold">${escapeHtml(ch.name)}</td>
          <td class="text-end tabular-nums">${window.PulseDataService.formatNumber(
            ch.leads
          )}</td>
          <td class="text-end tabular-nums"><span class="badge bg-light-primary text-primary">${
            ch.conversion
          }%</span></td>
          <td class="text-end fw-bold tabular-nums">${window.PulseDataService.formatCurrency(
            ch.mrr
          )}</td>
        </tr>`
        )
        .join("");
    }

    const options = {
      series: [
        {
          name: "Attributed MRR",
          data: channels.map((c) => c.mrr),
        },
      ],
      chart: {
        type: "bar",
        height: 260,
        toolbar: { show: false },
        fontFamily: "Plus Jakarta Sans, Nunito, sans-serif",
        background: "transparent",
      },
      theme: { mode: dark ? "dark" : "light" },
      plotOptions: {
        bar: {
          horizontal: true,
          borderRadius: 6,
          barHeight: "55%",
        },
      },
      colors: ["#4f46e5"],
      dataLabels: { enabled: false },
      grid: {
        borderColor: dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
      },
      xaxis: {
        categories: channels.map((c) => c.name),
        labels: {
          formatter: (val) => `$${Math.round(val / 1000)}k`,
        },
      },
      tooltip: {
        y: {
          formatter: (val) => window.PulseDataService.formatCurrency(val),
        },
      },
    };

    const el = document.getElementById("chart-channel-attribution");
    if (!el || typeof ApexCharts === "undefined") return;
    if (channelChart) {
      channelChart.updateOptions(options, true, true);
    } else {
      channelChart = new ApexCharts(el, options);
      channelChart.render();
    }
  }

  function renderCohorts(cohorts) {
    const tbody = document.getElementById("cohortTableBody");
    if (!tbody) return;

    const cellHtml = (val) => {
      if (val === null || val === undefined) {
        return '<span class="text-muted small">&mdash;</span>';
      }
      const alpha = Math.max(0.14, (val - 75) / 30).toFixed(2);
      return `<span class="cohort-cell" style="background: rgba(79, 70, 229, ${alpha});">${val}%</span>`;
    };

    tbody.innerHTML = cohorts
      .map(
        (c) => `
      <tr>
        <td class="fw-bold">${escapeHtml(c.cohort)}</td>
        <td class="text-end tabular-nums">${window.PulseDataService.formatNumber(
          c.size
        )}</td>
        <td>${cellHtml(c.m1)}</td>
        <td>${cellHtml(c.m2)}</td>
        <td>${cellHtml(c.m3)}</td>
        <td>${cellHtml(c.m4)}</td>
        <td>${cellHtml(c.m5)}</td>
        <td>${cellHtml(c.m6)}</td>
      </tr>`
      )
      .join("");
  }

  function renderAnnualTrajectory(tf12m) {
    const dark = isDarkMode();
    const options = {
      series: [
        { name: "Actual Revenue", type: "column", data: tf12m.revenueSeries },
        { name: "Baseline Plan", type: "line", data: tf12m.targetSeries },
      ],
      chart: {
        height: 280,
        type: "line",
        toolbar: { show: false },
        fontFamily: "Plus Jakarta Sans, Nunito, sans-serif",
        background: "transparent",
      },
      theme: { mode: dark ? "dark" : "light" },
      colors: ["#0d9488", "#f59e0b"],
      stroke: { width: [0, 3], curve: "smooth" },
      plotOptions: {
        bar: { borderRadius: 5, columnWidth: "52%" },
      },
      grid: {
        borderColor: dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
      },
      xaxis: { categories: tf12m.categories },
      yaxis: {
        labels: { formatter: (val) => `$${Math.round(val / 1000)}k` },
      },
      tooltip: {
        shared: true,
        y: {
          formatter: (val) => window.PulseDataService.formatCurrency(val),
        },
      },
    };

    const el = document.getElementById("chart-annual-trajectory");
    if (!el || typeof ApexCharts === "undefined") return;
    if (annualChart) {
      annualChart.updateOptions(options, true, true);
    } else {
      annualChart = new ApexCharts(el, options);
      annualChart.render();
    }
  }

  function renderAll() {
    if (!dataCache) return;
    renderFunnel(dataCache.analytics.funnel);
    renderChannelChartsAndTable(dataCache.analytics.channels);
    renderCohorts(dataCache.analytics.cohorts);
    renderAnnualTrajectory(dataCache.timeframes["12m"]);
  }

  async function init() {
    dataCache = await window.PulseDataService.loadData();
    renderAll();

    document
      .getElementById("exportAnalyticsBtn")
      ?.addEventListener("click", () => {
        window.PulseDataService.downloadFile(
          JSON.stringify(dataCache.analytics, null, 2),
          "pulseops-analytics-cohorts.json",
          "application/json"
        );
      });

    const observer = new MutationObserver(() => renderAll());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-bs-theme"],
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();

