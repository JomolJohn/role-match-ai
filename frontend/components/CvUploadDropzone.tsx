"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import type { CvUploadResponse } from "@/types/api";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  FileCheckIcon,
  UploadCloudIcon,
} from "./Icons";

const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];
const MAX_BYTES = 10 * 1024 * 1024;

interface Props {
  buttonLabel?: string;
  compact?: boolean;
  onSuccess: (response: CvUploadResponse) => void;
}

export default function CvUploadDropzone({
  buttonLabel = "Upload & Auto-Build Profile",
  compact = false,
  onSuccess,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateAndSelect(file: File | null) {
    setError(null);
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const validExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setError("Unsupported file type. Please choose a PDF, DOCX, TXT, or MD CV.");
      return;
    }
    if (file.size === 0) {
      setError("The selected file appears to be empty.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File exceeds the 10 MB limit.");
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) {
      setError("Please select your CV file first.");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const res = await api.uploadCv(selectedFile);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
      onSuccess(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to parse and upload CV"
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-700">
          <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0] ?? null;
          validateAndSelect(dropped);
        }}
        onClick={() => inputRef.current?.click()}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed transition-all ${
          compact ? "p-5" : "p-8 sm:p-10"
        } text-center ${
          dragging
            ? "border-indigo-500 bg-indigo-50/70"
            : selectedFile
            ? "border-emerald-400 bg-emerald-50/40"
            : "border-slate-200 hover:border-indigo-400 hover:bg-slate-50/70"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
          onChange={(e) => validateAndSelect(e.target.files?.[0] ?? null)}
          className="hidden"
        />

        {selectedFile ? (
          <div className="space-y-2">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileCheckIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 break-all">
                {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {(selectedFile.size / 1024).toFixed(1)} KB · Click to choose a
                different file
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UploadCloudIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Drop your CV here, or{" "}
                <span className="text-indigo-600 underline underline-offset-2">
                  browse files
                </span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports PDF, DOCX, TXT, or Markdown up to 10 MB
              </p>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleUpload}
        disabled={!selectedFile || uploading}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm shadow-indigo-600/20 disabled:opacity-50 transition"
      >
        {uploading ? (
          <>
            <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
            Parsing CV & creating profile...
          </>
        ) : (
          <>
            {buttonLabel}
            <ArrowRightIcon className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
}
