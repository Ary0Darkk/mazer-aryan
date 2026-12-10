/**
 * PulseOps DataService
 * Fetches dashboard telemetry from ./assets/static/data/data.json,
 * supports simulated REST API latency mode, localStorage mutations (CRUD),
 * CSV/JSON export, and state reset.
 */
(function (global) {
  "use strict";

  const DATA_URL = "assets/static/data/data.json";
  const STORAGE_KEY = "pulseops_state_v1";
  const MODE_KEY = "pulseops_data_mode";

  class DataService {
    constructor() {
      this.cache = null;
      this.listeners = new Set();
      this.mode = localStorage.getItem(MODE_KEY) || "json"; // "json" | "api"
      this.lastLatencyMs = 0;
    }

    getMode() {
      return this.mode;
    }

    setMode(mode) {
      this.mode = mode === "api" ? "api" : "json";
      localStorage.setItem(MODE_KEY, this.mode);
      this.emit("mode-change", { mode: this.mode });
    }

    subscribe(callback) {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    }

    emit(event, detail) {
      this.listeners.forEach((cb) => {
        try {
          cb(event, detail);
        } catch (err) {
          console.error("PulseDataService listener error:", err);
        }
      });
    }

    async loadData({ forceRefresh = false } = {}) {
      const start = performance.now();

      if (this.mode === "api") {
        // Simulate realistic REST API round-trip latency
        await new Promise((resolve) => setTimeout(resolve, 320));
      }

      if (!forceRefresh && this.cache) {
        this.lastLatencyMs = Math.round(performance.now() - start);
        return this.cache;
      }

      if (!forceRefresh) {
        const persisted = this.readPersistedState();
        if (persisted) {
          this.cache = persisted;
          this.lastLatencyMs = Math.round(performance.now() - start);
          return this.cache;
        }
      }

      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to fetch ${DATA_URL} (HTTP ${response.status})`);
      }

      const payload = await response.json();
      payload.meta = payload.meta || {};
      payload.meta.lastSynced = new Date().toISOString();

      this.cache = payload;
      this.writePersistedState(payload);
      this.lastLatencyMs = Math.round(performance.now() - start);
      return this.cache;
    }

    readPersistedState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_err) {
        return null;
      }
    }

    writePersistedState(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        console.warn("Unable to persist state to localStorage:", err);
      }
    }

    async resetDemoData() {
      localStorage.removeItem(STORAGE_KEY);
      this.cache = null;
      const fresh = await this.loadData({ forceRefresh: true });
      this.emit("data-reset", fresh);
      return fresh;
    }

    async addCustomer(customerInput) {
      const data = await this.loadData();
      const nextNum =
        1043 +
        data.customers.reduce((max, item) => {
          const num = parseInt(String(item.id).replace(/\D/g, ""), 10) || 0;
          return Math.max(max, num - 1042);
        }, 0);

      const avatars = [
        "assets/static/images/faces/1.jpg",
        "assets/static/images/faces/2.jpg",
        "assets/static/images/faces/3.jpg",
        "assets/static/images/faces/4.jpg",
        "assets/static/images/faces/5.jpg",
        "assets/static/images/faces/6.jpg",
        "assets/static/images/faces/7.jpg",
        "assets/static/images/faces/8.jpg",
      ];

      const newCustomer = {
        id: `ACC-${nextNum}`,
        company: customerInput.company.trim(),
        contact: customerInput.contact.trim(),
        email: customerInput.email.trim(),
        avatar: avatars[data.customers.length % avatars.length],
        region: customerInput.region,
        plan: customerInput.plan,
        mrr: Number(customerInput.mrr) || 0,
        seats: Number(customerInput.seats) || 1,
        usagePct: Number(customerInput.usagePct) || 65,
        status: customerInput.status || "Active",
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActive: "Just now",
        notes: customerInput.notes?.trim() || "Created via PulseOps Console.",
      };

      data.customers.unshift(newCustomer);
      data.meta.lastSynced = new Date().toISOString();
      this.writePersistedState(data);
      this.emit("customers-updated", data);
      return newCustomer;
    }

    async updateCustomerStatus(customerId, nextStatus, nextNotes) {
      const data = await this.loadData();
      const target = data.customers.find((c) => c.id === customerId);
      if (!target) return null;
      if (nextStatus) target.status = nextStatus;
      if (typeof nextNotes === "string") target.notes = nextNotes;
      target.lastActive = "Updated just now";
      data.meta.lastSynced = new Date().toISOString();
      this.writePersistedState(data);
      this.emit("customers-updated", data);
      return target;
    }

    async deleteCustomer(customerId) {
      const data = await this.loadData();
      const idx = data.customers.findIndex((c) => c.id === customerId);
      if (idx === -1) return false;
      data.customers.splice(idx, 1);
      data.meta.lastSynced = new Date().toISOString();
      this.writePersistedState(data);
      this.emit("customers-updated", data);
      return true;
    }

    async addTeamMessage({ name, handle, message }) {
      const data = await this.loadData();
      const entry = {
        id: `msg-${Date.now()}`,
        name: name || data.profile.name,
        handle: handle || `${data.profile.handle} • Ops`,
        avatar: data.profile.avatar,
        message: message.trim(),
        time: "Just now",
      };
      data.teamMessages.unshift(entry);
      if (data.teamMessages.length > 6) {
        data.teamMessages = data.teamMessages.slice(0, 6);
      }
      data.meta.lastSynced = new Date().toISOString();
      this.writePersistedState(data);
      this.emit("messages-updated", data);
      return entry;
    }

    async markAllNotificationsRead() {
      const data = await this.loadData();
      data.notifications = data.notifications.map((n) => ({ ...n, unread: false }));
      this.writePersistedState(data);
      this.emit("notifications-updated", data);
      return data.notifications;
    }

    formatCurrency(value, compact = false) {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: compact ? "compact" : "standard",
        maximumFractionDigits: compact ? 1 : 0,
      }).format(value);
    }

    formatNumber(value) {
      return new Intl.NumberFormat("en-US").format(value);
    }

    exportCustomersCsv(customers) {
      const headers = [
        "ID",
        "Company",
        "Contact",
        "Email",
        "Region",
        "Plan",
        "MRR_USD",
        "Seats",
        "UsagePct",
        "Status",
        "JoinedDate",
      ];
      const escapeCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = customers.map((c) =>
        [
          c.id,
          c.company,
          c.contact,
          c.email,
          c.region,
          c.plan,
          c.mrr,
          c.seats,
          c.usagePct,
          c.status,
          c.joinedDate,
        ]
          .map(escapeCsv)
          .join(",")
      );
      return [headers.join(","), ...rows].join("\n");
    }

    downloadFile(content, filename, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  }

  global.PulseDataService = new DataService();
})(window);

