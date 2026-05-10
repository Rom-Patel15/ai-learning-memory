import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { getDocumentById, toPublicFileUrl } from "@/services/api";

function parseBoxes(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText({ text, query }) {
  const source = String(text || "");
  const trimmed = query.trim();
  if (!trimmed) return source;

  const pattern = new RegExp(`(${escapeRegExp(trimmed)})`, "ig");
  const parts = source.split(pattern);

  return parts.map((part, index) => {
    if (part.toLowerCase() === trimmed.toLowerCase()) {
      return (
        <mark key={`${part}-${index}`} className="rounded bg-[#00B7C2]/30 px-0.5 text-slate-100">
          {part}
        </mark>
      );
    }
    return <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>;
  });
}

export default function DocumentViewerPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [query, setQuery] = useState("");
  const [imgSize, setImgSize] = useState({ width: 1, height: 1 });

  useEffect(() => {
    if (!id) return;
    getDocumentById(Number(id)).then(setDoc).catch(() => setDoc(null));
  }, [id]);

  const imageUrl = useMemo(() => toPublicFileUrl(doc?.file_path || null), [doc]);
  const boxes = useMemo(() => parseBoxes(doc?.ocr_data || null), [doc?.ocr_data]);
  const isImage = (doc?.file_type || "").includes("image");
  const isPdf = (doc?.file_type || "").includes("pdf");
  const normalizedQuery = query.trim().toLowerCase();
  const textMatchCount = useMemo(() => {
    if (!normalizedQuery) return 0;
    const source = String(doc?.content || "");
    const matches = source.match(new RegExp(escapeRegExp(normalizedQuery), "gi"));
    return matches ? matches.length : 0;
  }, [doc?.content, normalizedQuery]);

  if (!doc) {
    return <main className="px-6 py-10 text-slate-300">Loading document...</main>;
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-8 lg:grid-cols-2 md:px-8">
      <section className="rounded-xl border border-white/10 bg-black p-4 shadow-[0_16px_36px_-20px_rgba(0,0,0,.8)]">
        <h2 className="mb-2 text-base font-semibold text-slate-100">Document Preview</h2>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search OCR text"
          className="mb-3 h-10 w-full rounded-xl border border-[#00B7C2]/45 bg-[#0f0f0f] px-3 text-sm text-slate-200 outline-none ring-[#00B7C2]/35 transition duration-200 placeholder:text-slate-500 focus:border-[#00B7C2]/80 focus:ring-2"
        />
        <p className="mb-3 text-xs text-slate-400">
          {isImage
            ? "Type a word to highlight matching OCR boxes on the image."
            : "For PDFs, matches are highlighted in Extracted Content."}
        </p>

        <div className="h-[64vh] overflow-auto rounded-xl border border-white/10 bg-[#0f0f0f] p-2">
          {isImage && imageUrl ? (
            <div className="relative">
              <img
                src={imageUrl}
                alt={doc.filename}
                className="h-auto w-full rounded"
                onLoad={(e) => {
                  setImgSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight });
                }}
              />

              <div className="pointer-events-none absolute inset-0">
                {boxes.map((box, index) => {
                  const text = String(box.text || "");
                  const isMatch = normalizedQuery ? text.toLowerCase().includes(normalizedQuery) : true;
                  if (!isMatch && normalizedQuery) return null;

                  return (
                    <div
                      key={`${text}-${index}`}
                      className="group pointer-events-auto absolute overflow-hidden rounded-[4px] border border-[#00B7C2]/90 bg-[#00B7C2]/26 text-[9px] font-semibold text-cyan-100 opacity-80 transition duration-200 hover:scale-[1.03] hover:bg-[#00B7C2]/36 hover:opacity-100"
                      style={{
                        left: `${(box.x / imgSize.width) * 100}%`,
                        top: `${(box.y / imgSize.height) * 100}%`,
                        width: `${(box.w / imgSize.width) * 100}%`,
                        height: `${(box.h / imgSize.height) * 100}%`,
                        animation: "fadeIn 0.25s ease-out",
                      }}
                      title={text}
                    >
                      <span className="block truncate px-1 leading-4">{text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {isPdf && imageUrl ? <iframe title={doc.filename} src={imageUrl} className="h-full w-full rounded-lg border border-white/10" /> : null}
          {!isImage && !isPdf ? <p className="p-4 text-sm text-slate-400">Text-only document.</p> : null}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-black p-4 shadow-[0_16px_36px_-20px_rgba(0,0,0,.8)]">
        <h3 className="text-base font-semibold text-slate-100">Extracted Content</h3>
        <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">{doc.file_type}</p>
        <p className="mt-2 text-xs text-slate-400">
          {normalizedQuery ? `${textMatchCount} match${textMatchCount === 1 ? "" : "es"} found` : "Search to highlight text matches"}
        </p>
        <div className="mt-3 h-[64vh] overflow-auto rounded-xl border border-white/10 bg-[#0f0f0f] p-4">
          <pre className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
            <HighlightedText text={doc.content || "No extracted content"} query={query} />
          </pre>
        </div>
      </section>
    </main>
  );
}
