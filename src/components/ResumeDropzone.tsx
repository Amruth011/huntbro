import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { UploadCloud, FileText, X, CheckCircle2, AlertCircle, RefreshCw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const ALLOWED_EXT = ["pdf", "doc", "docx", "txt", "md", "rtf"];
const MAX_BYTES = 20 * 1024 * 1024;

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateResumeFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) {
    return `Unsupported file type ".${ext}". Use ${ALLOWED_EXT.map((e) => "." + e).join(", ")}.`;
  }
  if (file.size > MAX_BYTES) {
    return `File is ${formatBytes(file.size)} — the limit is 20MB.`;
  }
  if (file.size === 0) return "That file appears to be empty.";
  return null;
}

type Props = {
  file: File | null;
  onFile: (file: File | null) => void;
  /** Set once the file has actually been uploaded & attached. */
  uploaded?: boolean;
  disabled?: boolean;
  hint?: string;
  /** Called when the user removes an already-uploaded resume. Falls back to onFile(null). */
  onRemoveUploaded?: () => void;
};

export function ResumeDropzone({ file, onFile, uploaded, disabled, hint, onRemoveUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = (f: File | null | undefined) => {
    if (!f) return;
    const err = validateResumeFile(f);
    if (err) {
      setError(err);
      onFile(null);
      return;
    }
    setError(null);
    onFile(f);
  };

  const clear = () => {
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
    if (onRemoveUploaded) onRemoveUploaded();
    else onFile(null);
  };

  if (uploaded && file) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Resume uploaded & attached</p>
          <p className="truncate text-xs text-muted-foreground">
            {file.name} · {formatBytes(file.size)} — also saved to your Resumes.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Replace
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={clear}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove
            </Button>
          </div>
          {error && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5" /> {error}
            </p>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.txt,.md,.rtf"
          onChange={(e) => accept(e.target.files?.[0])}
        />
      </div>
    );
  }


  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Upload resume by dropping a file or browsing"
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); }
        }}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled) return;
          accept(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-4 text-center transition-colors",
          dragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/40",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        {file ? (
          <div className="flex w-full items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{formatBytes(file.size)} — ready to upload</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove selected file"
              onClick={(e) => { e.stopPropagation(); onFile(null); setError(null); if (inputRef.current) inputRef.current.value = ""; }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <>
            <UploadCloud className={cn("h-5 w-5", dragging ? "text-primary" : "text-muted-foreground")} />
            <p className="text-sm">
              <span className="font-medium text-primary">Click to browse</span> or drag & drop a resume
            </p>
            <p className="text-xs text-muted-foreground">PDF, DOC, DOCX, TXT, MD, RTF — up to 20MB</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.txt,.md,.rtf"
          onChange={(e) => accept(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
