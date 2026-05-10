import axios from "axios";

const API_BASE = "http://127.0.0.1:8000";
const client = axios.create({ baseURL: API_BASE });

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
  const { data } = await client.get(`/search?q=${encodeURIComponent(query)}`);
  return data;
}

export async function searchByImage(file) {
  const body = new FormData();
  body.append("file", file);
  const { data } = await client.post("/search-image", body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function listDocuments() {
  const { data } = await client.get("/documents");
  return data;
}

export async function getDocumentById(id) {
  const { data } = await client.get(`/documents/${id}`);
  return data;
}

export async function uploadDocument(file, onProgress) {
  const body = new FormData();
  body.append("file", file);
  const { data } = await client.post("/upload", body, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (!event.total) return;
      const percent = Math.round((event.loaded * 100) / event.total);
      onProgress?.(percent);
    },
  });
  return data;
}

export async function addTextEntry(text) {
  const { data } = await client.post("/add-text", { text });
  return data;
}

export async function deleteDocument(id) {
  const { data } = await client.delete(`/documents/${id}`);
  return data;
}
