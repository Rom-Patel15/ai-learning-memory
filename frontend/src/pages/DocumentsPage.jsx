import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, FileImage, FileText, ScanText, Trash2 } from "lucide-react";
import { deleteDocument, listDocuments } from "@/services/api";

function DocIcon({ type }) {
  if (type.includes("pdf")) return <ScanText className="h-4 w-4 text-slate-200" />;
  if (type.includes("image")) return <FileImage className="h-4 w-4 text-slate-200" />;
  return <FileText className="h-4 w-4 text-slate-200" />;
}

function ConfirmModal({ open, onCancel, onConfirm, busy }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/60 p-4" onClick={onCancel}>
      <div className="w-full max-w-sm rounded-xl border border-white/15 bg-black p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-white">Delete document?</h3>
        <p className="mt-2 text-sm text-slate-400">This action cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg border border-white/20 px-3 py-2 text-sm text-slate-200 hover:bg-white/10">
            Cancel
          </button>
          <button onClick={onConfirm} disabled={busy} className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-black hover:bg-slate-200 disabled:opacity-60">
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState("");
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    listDocuments().then(setDocs).catch(() => setDocs([]));
  }, []);

  const filteredDocs = docs.filter((doc) =>
    doc.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.content?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displayedDocs = searchQuery.trim() ? filteredDocs : docs;

  const selectedDoc = useMemo(() => docs.find((d) => d.id === deleteId) || null, [docs, deleteId]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await deleteDocument(deleteId);
      setDocs((prev) => prev.filter((d) => d.id !== deleteId));
      setToast("Document deleted");
      setTimeout(() => setToast(""), 1400);
      setDeleteId(null);
    } catch {
      setToast("Delete failed");
      setTimeout(() => setToast(""), 1400);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
      {toast ? <div className="fixed right-4 top-20 z-[70] rounded-lg border border-white/20 bg-black px-4 py-2 text-sm text-white">{toast}</div> : null}
      <ConfirmModal open={!!deleteId} onCancel={() => setDeleteId(null)} onConfirm={handleDelete} busy={deleting} />

      <section className="mt-2 flex h-[78vh] flex-col rounded-2xl bg-[#070707] p-3 shadow-[0_18px_44px_-26px_rgba(0,0,0,.9)] sm:h-[80vh] sm:p-4">
        <input
          type="text"
          placeholder="Search documents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black px-4 py-3 text-sm text-slate-200 outline-none transition duration-200 placeholder:text-slate-500 focus:border-[#00B7C2]/60 focus:ring-2 focus:ring-[#00B7C2]/20"
        />

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto rounded-xl bg-[#0d0d0d] p-2 sm:p-3">
          <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
            {displayedDocs.map((doc) => (
              <article key={doc.id} className="relative h-[210px] overflow-hidden rounded-xl border border-white/10 bg-[#121212] p-3 shadow-sm transition duration-200 hover:scale-[1.01] hover:shadow-md sm:h-[220px] sm:p-4">
                <button
                  onClick={() => setDeleteId(doc.id)}
                  className="absolute right-3 top-3 rounded-md p-1 text-slate-400 transition duration-200 hover:bg-red-500/20 hover:text-red-300"
                  aria-label="Delete document"
                >
                  <Trash2 className="h-4 w-4" />
                </button>

                <Link to={`/viewer/${doc.id}`} className="flex h-full flex-col">
                  <div className="mb-2 flex items-center gap-2">
                    <DocIcon type={doc.file_type} />
                    <p className="line-clamp-1 pr-8 text-sm font-semibold text-slate-100">{doc.filename}</p>
                  </div>
                  <span className="inline-flex rounded-md border border-white/15 bg-black px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                    {doc.file_type}
                  </span>
                  <p className="mt-3 line-clamp-3 text-xs leading-5 text-slate-300 sm:text-sm sm:leading-6">
                    {doc.content || "No extracted content"}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <p className="flex min-w-0 items-center gap-2 text-[11px] text-slate-500 sm:text-xs">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{new Date(doc.created_at).toLocaleString()}</span>
                    </p>
                    <span className="rounded-md border border-[#00B7C2]/30 bg-[#00B7C2]/10 px-2 py-0.5 text-[10px] font-medium text-[#7CE8EF]">
                      Open
                    </span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
          {!docs.length ? (
            <p className="mt-3 rounded-xl border border-dashed border-white/20 bg-black p-8 text-center text-sm text-slate-400">No documents found yet.</p>
          ) : searchQuery.trim() && filteredDocs.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-white/20 bg-black p-8 text-center text-sm text-slate-400">No documents match your search.</p>
          ) : null}
        </div>
      </section>

      {selectedDoc ? <span className="sr-only">Deleting {selectedDoc.filename}</span> : null}
    </main>
  );
}
