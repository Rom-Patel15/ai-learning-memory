import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import { ArrowRight, FileImage, FileText, ImagePlus, Loader2, Mic, MicOff, Search, UploadCloud } from "lucide-react";
import { addTextEntry, searchByImage, searchDocuments, uploadDocument } from "@/services/api";
import { WovenLightHero } from "@/components/ui/woven-light-hero";

function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="fixed right-4 top-20 z-[70] rounded-lg border border-white/20 bg-black px-4 py-2 text-sm text-white shadow-lg">
      {message}
    </div>
  );
}

function ResultCard({ result }) {
  const Icon = result.file_type.includes("pdf") ? FileText : FileImage;
  return (
    <Link to={`/viewer/${result.id}`}>
      <article className="w-full rounded-xl border border-white/10 bg-[#121212] p-3 transition duration-200 hover:scale-[1.01] hover:shadow-md sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Icon className="h-4 w-4 text-slate-200" />
            <p className="truncate text-sm font-semibold text-slate-100">{result.filename}</p>
          </div>
          <span className="rounded-md border border-white/20 bg-black px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200">
            {result.match_type}
          </span>
        </div>
        <p className="text-xs text-slate-400">Confidence {(result.confidence * 100).toFixed(0)}%</p>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-300" dangerouslySetInnerHTML={{ __html: result.snippet_preview || "No preview" }} />
        <p className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-slate-200">
          Open document <ArrowRight className="h-4 w-4" />
        </p>
      </article>
    </Link>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [textValue, setTextValue] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [imageSearching, setImageSearching] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const searchRef = useRef(null);
  const hiddenUploadRef = useRef(null);
  const hiddenSearchImageRef = useRef(null);
  const speechRef = useRef(null);

  const resultTitle = useMemo(() => {
    if (!results.length) return "Results";
    return `${results.length} Result${results.length > 1 ? "s" : ""}`;
  }, [results.length]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 1300);
  };

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    setSpeechSupported(true);
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (!transcript) return;
      setQuery((prev) => `${prev} ${transcript}`.trim());
    };

    speechRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // no-op
      }
    };
  }, []);

  const scrollToSearch = () => {
    searchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const runSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    try {
      const data = await searchDocuments(query.trim());
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setError("Search failed. Please ensure backend is running.");
    } finally {
      setSearching(false);
    }
  };

  const runImageLookup = async (file) => {
    if (!file) return;
    setImageSearching(true);
    setError("");
    try {
      const data = await searchByImage(file);
      setResults(Array.isArray(data) ? data : []);
      showToast("Image search completed");
    } catch {
      setError("Image search failed. Please ensure backend is running.");
    } finally {
      setImageSearching(false);
    }
  };

  const toggleVoice = () => {
    if (!speechSupported || !speechRef.current) return;
    try {
      if (isListening) {
        speechRef.current.stop();
      } else {
        speechRef.current.start();
      }
    } catch {
      setIsListening(false);
    }
  };

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    setError("");
    try {
      await uploadDocument(file, setProgress);
      showToast("Uploaded successfully");
      setTimeout(() => navigate("/documents"), 700);
    } catch {
      setError("Upload failed. Supported formats: image and PDF.");
    } finally {
      setUploading(false);
    }
  };

  const handleAddText = async () => {
    if (!textValue.trim()) return;
    setUploading(true);
    setError("");
    try {
      await addTextEntry(textValue.trim());
      setTextValue("");
      showToast("Uploaded successfully");
      setTimeout(() => navigate("/documents"), 700);
    } catch {
      setError("Failed to add text.");
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => handleUpload(files?.[0]),
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
      "application/pdf": [".pdf"],
    },
    multiple: false,
  });

  return (
    <div className="pb-16">
      <Toast message={toast} />
      <WovenLightHero onExplore={scrollToSearch} />

      <main ref={searchRef} className="mx-auto w-full max-w-6xl px-3 pt-8 sm:px-4 md:px-8">
        <div className="grid w-full grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <section className="w-full rounded-xl border border-white/15 bg-black p-4 shadow-sm sm:p-5 md:p-6">
            <h2 className="text-lg font-semibold text-white">Upload Documents</h2>
            <p className="mt-1 text-sm text-slate-400">Drop a file, upload manually, or add raw text.</p>

            <div
              {...getRootProps()}
              className={`mt-4 rounded-xl border border-dashed p-5 text-center transition duration-200 ${
                isDragActive ? "border-white bg-white/5" : "border-white/20 bg-[#101010]"
              }`}
            >
              <input {...getInputProps()} />
              <UploadCloud className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-slate-200">{isDragActive ? "Drop file here" : "Drag & drop image/PDF"}</p>
              <p className="mt-1 text-xs text-slate-400">or click this area to browse</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => hiddenUploadRef.current?.click()}
                className="rounded-xl border border-white/20 bg-[#121212] px-3 py-2 text-sm font-medium text-slate-200 transition duration-200 hover:bg-[#1a1a1a]"
              >
                Upload Image
              </button>
              <button
                onClick={() => hiddenUploadRef.current?.click()}
                className="rounded-xl border border-white/20 bg-[#121212] px-3 py-2 text-sm font-medium text-slate-200 transition duration-200 hover:bg-[#1a1a1a]"
              >
                Upload PDF
              </button>
              <input ref={hiddenUploadRef} type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
            </div>

            <textarea
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              rows={4}
              placeholder="Paste text and click Add Text"
              className="mt-4 w-full rounded-xl border border-white/20 bg-[#101010] p-3 text-sm text-slate-200 outline-none transition duration-200 placeholder:text-slate-500 focus:border-white/40"
            />

            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                onClick={handleAddText}
                disabled={!textValue.trim() || uploading}
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-black transition duration-200 hover:bg-slate-200 disabled:opacity-50"
              >
                {uploading ? "Processing..." : "Add Text"}
              </button>
              {uploading ? <p className="text-xs text-slate-400">Upload progress: {progress}%</p> : null}
            </div>
          </section>

          <section className="w-full rounded-xl border border-white/15 bg-black p-4 shadow-sm sm:p-5 md:p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative w-full">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runSearch()}
                  className="h-11 w-full rounded-xl border border-white/20 bg-[#101010] px-4 pr-24 text-sm text-slate-200 outline-none transition duration-200 placeholder:text-slate-500 focus:border-white/40"
                />

                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleVoice}
                    disabled={!speechSupported}
                    title={isListening ? "Stop voice typing" : "Start voice typing"}
                    className="grid h-8 w-8 place-content-center rounded-lg border border-white/20 bg-black text-slate-200 transition duration-200 hover:bg-[#151515] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => hiddenSearchImageRef.current?.click()}
                    disabled={searching || imageSearching}
                    title="Search by image"
                    className="grid h-8 w-8 place-content-center rounded-lg border border-white/20 bg-black text-slate-200 transition duration-200 hover:bg-[#151515] disabled:opacity-50"
                  >
                    {imageSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <input
                ref={hiddenSearchImageRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => runImageLookup(e.target.files?.[0])}
              />

              <button
                onClick={runSearch}
                disabled={searching || imageSearching}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black transition duration-200 hover:bg-slate-200 disabled:opacity-60 sm:w-auto"
              >
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Search
              </button>
            </div>

            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-slate-100">{resultTitle}</h3>
              <Link to="/documents" className="text-sm font-medium text-slate-200 hover:text-white">
                Open Documents
              </Link>
            </div>

            {error ? <p className="mb-3 rounded-md border border-red-400/25 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p> : null}

            <div className="max-h-[46vh] space-y-3 overflow-y-auto pr-1 sm:max-h-[380px] sm:space-y-4">
              {results.length ? (
                results.map((result) => <ResultCard key={result.id} result={result} />)
              ) : (
                <div className="rounded-lg border border-dashed border-white/20 bg-[#101010] px-4 py-7 text-center text-sm text-slate-400 sm:py-10">
                  Search text, use voice typing, or upload a query image.
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
