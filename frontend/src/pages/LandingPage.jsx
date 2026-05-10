import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileImage, FilePlus2, Loader2, Search, Sparkles, UploadCloud } from "lucide-react";
import { WovenLightHero } from "@/components/ui/woven-light-hero";
import { addText, searchDocuments, uploadFile } from "@/lib/api";

function ResultCard({ item }) {
  const fileLabel = item.file_type.includes("pdf") ? "PDF" : item.file_type.includes("image") ? "Image" : "Text";
  return (
    <Link to={`/viewer/${item.id}`} className="group block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="line-clamp-1 font-semibold text-slate-900">[{fileLabel}] {item.filename}</p>
        <span className="rounded-full bg-gradient-to-r from-orange-100 to-cyan-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
          {item.match_type}
        </span>
      </div>
      <p className="mb-2 text-xs text-slate-500">Confidence {(item.confidence * 100).toFixed(0)}%</p>
      <p className="line-clamp-3 text-sm leading-6 text-slate-700" dangerouslySetInnerHTML={{ __html: item.snippet_preview || "No preview" }} />
      <div className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-cyan-700 group-hover:text-cyan-800">
        Open viewer <ArrowRight className="h-4 w-4" />
      </div>
    </Link>
  );
}

export default function LandingPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const actionRef = useRef(null);

  const resultTitle = useMemo(() => {
    if (!results.length) return "Search Results";
    return `${results.length} Result${results.length > 1 ? "s" : ""}`;
  }, [results.length]);

  const scrollToActions = () => {
    actionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    try {
      const data = await searchDocuments(query.trim());
      setResults(data || []);
    } catch {
      setError("Search failed. Make sure backend is running on 127.0.0.1:8000");
    } finally {
      setSearching(false);
    }
  };

  const onUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      await uploadFile(file);
      if (query.trim()) {
        const data = await searchDocuments(query.trim());
        setResults(data || []);
      }
    } catch {
      setError("Upload failed. Allowed: JPG, PNG, PDF.");
    } finally {
      setUploading(false);
    }
  };

  const onAddText = async () => {
    if (!textValue.trim()) return;
    setUploading(true);
    setError("");
    try {
      await addText(textValue.trim());
      setTextValue("");
    } catch {
      setError("Could not add text.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-[#f8fbfd] text-slate-900">
      <WovenLightHero onExplore={scrollToActions} />

      <section ref={actionRef} className="relative overflow-hidden px-4 py-16 md:px-8">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-60 w-60 -translate-x-1/2 rounded-full bg-orange-300/30 blur-3xl" />
        <div className="pointer-events-none absolute right-10 top-20 h-56 w-56 rounded-full bg-cyan-300/30 blur-3xl" />

        <div className="mx-auto max-w-7xl space-y-8">
          <div className="text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
              <Sparkles className="h-3.5 w-3.5 text-orange-500" /> Ready for Production
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight md:text-5xl">Search, Upload, and Review in one flow</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">Your OCR-backed memory engine with polished UX, smooth interactions, and clear result cards.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Search className="mb-3 h-5 w-5 text-cyan-600" />
              <p className="font-semibold">Smart Search</p>
              <p className="mt-1 text-sm text-slate-600">Keyword + semantic + OCR-aware ranking.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <UploadCloud className="mb-3 h-5 w-5 text-orange-600" />
              <p className="font-semibold">Fast Upload</p>
              <p className="mt-1 text-sm text-slate-600">Drop images/PDF or add raw text instantly.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <FileImage className="mb-3 h-5 w-5 text-cyan-700" />
              <p className="font-semibold">OCR Viewer</p>
              <p className="mt-1 text-sm text-slate-600">Visual overlays make extracted words traceable.</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg md:p-6">
              <h3 className="mb-4 text-xl font-bold">Search a Document</h3>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onSearch()}
                  placeholder='Search anything... (e.g. "rom patel", "invoice", "cables")'
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none ring-cyan-500 transition focus:ring"
                />
                <button onClick={onSearch} disabled={searching} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 font-semibold text-white transition hover:bg-black disabled:opacity-70">
                  {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Search
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg md:p-6">
              <h3 className="mb-4 text-xl font-bold">Upload a Document</h3>
              <label
                className="mb-3 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-600 hover:bg-slate-100"
                onDrop={(e) => {
                  e.preventDefault();
                  onUpload(e.dataTransfer.files?.[0]);
                }}
                onDragOver={(e) => e.preventDefault()}
              >
                Drag & Drop image/pdf here
                <input
                  ref={inputRef}
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf"
                  onChange={(e) => onUpload(e.target.files?.[0])}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => inputRef.current?.click()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
                  <FileImage className="h-4 w-4" /> Image/PDF
                </button>
                <button onClick={onAddText} disabled={!textValue.trim() || uploading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60">
                  <FilePlus2 className="h-4 w-4" /> Add Text
                </button>
              </div>
              <textarea
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                rows={4}
                placeholder="Paste text and click Add Text"
                className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none ring-orange-400 transition focus:ring"
              />
            </div>
          </div>

          {error ? <p className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-700">{error}</p> : null}

          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-2xl font-bold">{resultTitle}</h3>
              <Link to="/documents" className="text-sm font-semibold text-cyan-700 hover:text-cyan-800">Browse all documents</Link>
            </div>
            {!results.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">Search something to see beautiful result cards here.</div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {results.map((item) => (
                  <ResultCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
