/**
 * PulseOps Topbar Controller
 * Populates profile, live notifications, sync status badge,
 * global Ctrl+K search, and demo reset actions from PulseDataService.
 */
(function () {
  "use strict";

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderProfile(profile) {
    if (!profile) return;
    const avatarEl = document.getElementById("topbarUserAvatar");
    const nameEl = document.getElementById("topbarUserName");
    const roleEl = document.getElementById("topbarUserRole");
    const emailEl = document.getElementById("topbarUserEmail");

    if (avatarEl && profile.avatar) avatarEl.src = profile.avatar;
    if (nameEl) nameEl.textContent = profile.name;
    if (roleEl) roleEl.textContent = profile.role;
    if (emailEl) emailEl.textContent = profile.email;
  }

  function renderNotifications(notifications = []) {
    const badgeEl = document.getElementById("topbarNotifBadge");
    const listEl = document.getElementById("topbarNotifList");
    if (!listEl) return;

    const unreadCount = notifications.filter((n) => n.unread).length;
    if (badgeEl) {
      badgeEl.textContent = String(unreadCount);
      badgeEl.classList.toggle("d-none", unreadCount === 0);
    }

    if (!notifications.length) {
      listEl.innerHTML =
        '<div class="text-muted small px-2 py-3 text-center">No alerts at the moment.</div>';
      return;
    }

    listEl.innerHTML = notifications
      .map(
        (n) => `
      <div class="d-flex align-items-start gap-2 p-2 rounded-3 ${
        n.unread ? "bg-light-primary bg-opacity-10" : ""
      }">
        <div class="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0 bg-${escapeHtml(
          n.type || "primary"
        )} text-white" style="width: 34px; height: 34px;">
          <i class="bi ${escapeHtml(n.icon || "bi-bell")}"></i>
        </div>
        <div class="flex-grow-1 min-w-0">
          <div class="d-flex justify-content-between align-items-center gap-2">
            <span class="fw-semibold small text-truncate">${escapeHtml(n.title)}</span>
            <span class="text-muted flex-shrink-0" style="font-size: 0.7rem;">${escapeHtml(
              n.time
            )}</span>
          </div>
          <p class="text-muted mb-0" style="font-size: 0.78rem;">${escapeHtml(n.subtitle)}</p>
        </div>
      </div>`
      )
      .join("");
  }

  function updateSyncPill() {
    const labelEl = document.getElementById("topbarSyncLabel");
    if (!labelEl || !window.PulseDataService) return;
    const mode = window.PulseDataService.getMode();
    const latency = window.PulseDataService.lastLatencyMs;
    labelEl.textContent =
      mode === "api"
        ? `Mock API \u2022 ${latency || 320}ms`
        : "data.json \u2022 Synced";
  }

  async function initTopbar() {
    if (!window.PulseDataService) return;

    try {
      const data = await window.PulseDataService.loadData();
      renderProfile(data.profile);
      renderNotifications(data.notifications);
      updateSyncPill();
    } catch (err) {
      console.error("Topbar initialization error:", err);
      const labelEl = document.getElementById("topbarSyncLabel");
      if (labelEl) labelEl.textContent = "Data load error";
    }

    window.PulseDataService.subscribe((event, payload) => {
      updateSyncPill();
      if (event === "notifications-updated" || event === "data-reset") {
        const notifications = payload?.notifications || payload;
        if (Array.isArray(notifications)) renderNotifications(notifications);
      }
      if (event === "data-reset" && payload?.profile) {
        renderProfile(payload.profile);
      }
    });

    const markAllBtn = document.getElementById("markAllNotifRead");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", async () => {
        await window.PulseDataService.markAllNotificationsRead();
      });
    }

    const resetBtn = document.getElementById("topbarResetDataBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        const fresh = await window.PulseDataService.resetDemoData();
        renderProfile(fresh.profile);
        renderNotifications(fresh.notifications);
        updateSyncPill();
        window.dispatchEvent(new CustomEvent("pulse:data-reset", { detail: fresh }));
      });
    }

    const searchInput = document.getElementById("globalQuickSearch");
    if (searchInput) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("q")) {
        searchInput.value = params.get("q");
      }

      searchInput.addEventListener("input", (e) => {
        window.dispatchEvent(
          new CustomEvent("pulse:search", { detail: e.target.value })
        );
      });

      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const onFilterablePage =
            document.getElementById("customersTableBody") ||
            document.getElementById("directoryTableBody");
          if (!onFilterablePage && searchInput.value.trim()) {
            window.location.href = `customers.html?q=${encodeURIComponent(
              searchInput.value.trim()
            )}`;
          }
        }
      });

      document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTopbar);
  } else {
    initTopbar();
  }
})();

