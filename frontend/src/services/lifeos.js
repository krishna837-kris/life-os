import api from "./api";

export function getLocalIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function fetchApiHealth() {
  const res = await api.get("/health");
  return res.data;
}

export async function fetchDbHealth() {
  const res = await api.get("/health/db");
  return res.data;
}

export async function fetchDashboard(targetDate = getLocalIsoDate()) {
  const res = await api.get("/api/v1/dashboard", {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function fetchSettings() {
  const res = await api.get("/api/v1/settings");
  return res.data;
}

export async function updateSettings(payload) {
  const res = await api.patch("/api/v1/settings", payload);
  return res.data;
}

export async function upsertTodayCheckin(payload, targetDate = getLocalIsoDate()) {
  const res = await api.put("/api/v1/daily/today", payload, {
    params: { target_date: targetDate },
  });
  return res.data;
}

export async function listInboxItems({ category = null, archived = false, search = "" } = {}) {
  const params = { archived };
  if (category && category !== "all") {
    params.category = category;
  }
  if (search.trim()) {
    params.search = search.trim();
  }
  const res = await api.get("/api/v1/inbox", { params });
  return res.data;
}

export async function createInboxItem(payload) {
  const res = await api.post("/api/v1/inbox", payload);
  return res.data;
}

export async function updateInboxItem(itemId, payload) {
  const res = await api.patch(`/api/v1/inbox/${itemId}`, payload);
  return res.data;
}

export async function deleteInboxItem(itemId) {
  await api.delete(`/api/v1/inbox/${itemId}`);
}
