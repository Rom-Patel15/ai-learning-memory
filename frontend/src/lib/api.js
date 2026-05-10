const API_BASE = "http://127.0.0.1:8000";

export function toPublicFileUrl(filePath) {
  if (!filePath) return null;
  const normalized = String(filePath).replace(/\\/g, "/");
  const marker = "/uploads/";
  const idx = normalized.lastIndexOf(marker);
  if (idx !== -1) return `${API_BASE}${normalized.slice(idx)}`;
  const fileName = normalized.split("/").pop();
  return fileName ? `${API_BASE}/uploads/${encodeURIComponent(fileName)}` : null;
}

export async function searchDocuments(query) {
  const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Search failed");
  return res.json();
}

export async function listDocuments() {
  const res = await fetch(`${API_BASE}/documents`);
  if (!res.ok) throw new Error("Could not fetch documents");
  return res.json();
}

export async function getDocumentById(id) {
  const res = await fetch(`${API_BASE}/documents/${id}`);
  if (!res.ok) throw new Error("Could not fetch document");
  return res.json();
}

export async function uploadFile(file) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${API_BASE}/upload`, { method: "POST", body });
  if (!res.ok) throw new Error("Upload failed");
}

export async function addText(text) {
  const res = await fetch(`${API_BASE}/add-text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("Adding text failed");
}
