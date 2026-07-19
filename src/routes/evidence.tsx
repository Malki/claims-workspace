import { createFileRoute, useNavigate, Navigate } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import { useAssessment, type UploadedPhoto } from "@/context/AssessmentContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/evidence")({
  component: EvidencePage,
});

const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png"];

function rid() {
  return Math.random().toString(36).slice(2, 10);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

function EvidencePage() {
  const {
    scenario,
    scenarioId,
    uploaded,
    usingSampleEvidence,
    useSampleEvidence,
    addUploaded,
    removeUploaded,
    logEvent,
  } = useAssessment();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [confirmPhotoReq, setConfirmPhotoReq] = useState(false);
  const [confirmAvailableEvidence, setConfirmAvailableEvidence] = useState(false);
  const [photoRequestSent, setPhotoRequestSent] = useState(false);

  const sc = scenario;
  const hasEvidence = usingSampleEvidence || uploaded.length > 0;

  const onFiles = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      const list = Array.from(files);
      const good: UploadedPhoto[] = [];
      for (const f of list) {
        if (!ACCEPTED.includes(f.type)) {
          setError(`Unsupported file type: ${f.name}. Only JPG and PNG are accepted.`);
          continue;
        }
        if (f.size > MAX_SIZE) {
          setError(`File too large: ${f.name}. Maximum 10 MB per photo.`);
          continue;
        }
        const dataUrl = await readAsDataUrl(f);
        good.push({ id: rid(), name: f.name, dataUrl, size: f.size });
      }
      if (good.length) addUploaded(good);
    },
    [addUploaded],
  );

  function runAssessment() {
    if (!sc) return;
    logEvent(
      "input_validation_completed",
      `Input quality: ${sc.input_quality.status}. ${sc.input_quality.issues.length ? sc.input_quality.issues.join("; ") : "No issues detected."}`,
      { status: sc.input_quality.status },
    );
    setProcessing(true);
    setTimeout(() => {
      logEvent(
        "assessment_generated",
        `AI draft assessment generated with ${sc.findings.length} finding(s).`,
        { route: sc.route, model_version: sc.model_version },
      );
      navigate({ to: "/review" });
    }, 1500);
  }

  function confirmRequestPhotos() {
    if (!sc) return;
    logEvent(
      "additional_photos_requested",
      `Additional photo request sent: ${sc.input_quality.photo_request_message ?? "See details."}`,
      { message: sc.input_quality.photo_request_message },
    );
    setConfirmPhotoReq(false);
    setPhotoRequestSent(true);
  }

  function confirmAvailableEvidenceReview() {
    if (!sc) return;
    logEvent(
      "available_evidence_review_started",
      "Agent continued with the available evidence after the AI abstained.",
      { input_quality: sc.input_quality.status },
    );
    logEvent(
      "input_validation_completed",
      `Input quality: ${sc.input_quality.status}. ${sc.input_quality.issues.join("; ")}`,
      { status: sc.input_quality.status },
    );
    setProcessing(true);
    setConfirmAvailableEvidence(false);
    setTimeout(() => {
      logEvent(
        "assessment_generated",
        "Available-evidence review opened. The AI produced no estimate.",
        { route: sc.route, model_version: sc.model_version },
      );
      navigate({ to: "/review" });
    }, 1500);
  }

  if (!scenarioId || !sc) return <Navigate to="/" />;
  const iq = sc.input_quality;
  const isInsufficient = sc.route === "unable_to_assess";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Evidence</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload photos of the vehicle damage or load bundled sample evidence for the selected
            claim. JPG or PNG, up to 10&nbsp;MB per photo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ to: "/" })}
          className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
        >
          Change claim
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files) onFiles(e.dataTransfer.files);
            }}
            className={cn(
              "rounded-lg border-2 border-dashed bg-white p-6 text-center",
              dragOver ? "border-atlas bg-evergreen/10" : "border-slate-300",
            )}
          >
            <p className="text-sm font-medium text-slate-800">Drop photos here or choose files</p>
            <p className="mt-1 text-xs text-slate-500">JPG or PNG · Max 10 MB per file</p>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Choose files
              </button>
              <button
                type="button"
                onClick={useSampleEvidence}
                className="rounded-md bg-atlas px-3 py-1.5 text-sm font-medium text-white hover:bg-atlas/90"
              >
                Use sample evidence
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png"
              multiple
              hidden
              onChange={(e) => e.target.files && onFiles(e.target.files)}
            />
            {error && (
              <p className="mt-3 text-xs text-red-700" role="alert">
                {error}
              </p>
            )}
          </div>

          {(usingSampleEvidence || uploaded.length > 0) && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-800">Attached photos</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {usingSampleEvidence &&
                  sc.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                    >
                      <img
                        src={ev.sample_src}
                        alt={ev.label}
                        className="h-40 w-full object-cover"
                      />
                      <div className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium text-slate-800">{ev.label}</div>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                            Sample
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                {uploaded.map((u) => (
                  <div
                    key={u.id}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <img src={u.dataUrl} alt={u.name} className="h-40 w-full object-cover" />
                    <div className="flex items-center justify-between p-3">
                      <div className="truncate text-sm text-slate-700">{u.name}</div>
                      <button
                        type="button"
                        onClick={() => removeUploaded(u.id)}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Input quality
            </div>
            {!hasEvidence ? (
              <p className="mt-2 text-sm text-slate-600">
                Attach at least one photo to see input-quality checks.
              </p>
            ) : (
              <>
                <div
                  className={cn(
                    "mt-2 inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium",
                    iq.status === "pass"
                      ? "bg-evergreen/10 text-evergreen ring-1 ring-evergreen/30"
                      : "bg-red-50 text-red-800 ring-1 ring-red-200",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      iq.status === "pass" ? "bg-evergreen" : "bg-red-500",
                    )}
                    aria-hidden
                  />
                  {iq.status === "pass" ? "Passes checks" : "Insufficient"}
                </div>
                {iq.issues.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {iq.issues.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                )}
                {iq.photo_request_message && (
                  <p className="mt-3 rounded-md bg-slate-50 p-2 text-xs text-slate-700">
                    <span className="font-semibold">Suggested request: </span>
                    {iq.photo_request_message}
                  </p>
                )}
                <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="font-semibold text-slate-700">Per-photo checks</div>
                  <ul className="mt-1 space-y-1">
                    {sc.evidence.map((ev) => (
                      <li key={ev.id} className="flex items-start justify-between gap-2">
                        <span className="text-slate-700">{ev.label}</span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[11px] font-medium",
                            ev.quality_status === "pass"
                              ? "bg-evergreen/10 text-evergreen"
                              : "bg-red-50 text-red-800",
                          )}
                        >
                          {ev.quality_status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2">
            {!isInsufficient ? (
              <button
                type="button"
                disabled={!hasEvidence || processing}
                onClick={runAssessment}
                className="w-full rounded-md bg-atlas px-4 py-2 text-sm font-semibold text-white hover:bg-atlas/90 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {processing ? "Analysing evidence…" : "Run AI assessment"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!hasEvidence || processing || photoRequestSent}
                  onClick={() => setConfirmPhotoReq(true)}
                  className="w-full rounded-md bg-atlas px-4 py-2 text-sm font-semibold text-white hover:bg-atlas/90 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {photoRequestSent ? "Photo request sent" : "Request additional photos"}
                </button>
                {photoRequestSent && (
                  <p
                    className="rounded-md bg-evergreen/10 p-2 text-xs text-evergreen ring-1 ring-evergreen/30"
                    role="status"
                  >
                    Photo request sent. The assessment remains paused until new evidence is
                    available.
                  </p>
                )}
                <button
                  type="button"
                  disabled={!hasEvidence || processing}
                  onClick={() => setConfirmAvailableEvidence(true)}
                  className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  {processing ? "Preparing review…" : "Continue with available evidence"}
                </button>
                <p className="text-xs text-slate-500">
                  Continue to review the unconfirmed observation, request more photos, or create a
                  human-authored estimate. The AI will not generate pricing.
                </p>
              </>
            )}
          </div>
        </aside>
      </div>

      {confirmPhotoReq && (
        <ConfirmModal
          title="Request additional photos"
          body={iq.photo_request_message ?? ""}
          confirmLabel="Send request"
          onConfirm={confirmRequestPhotos}
          onCancel={() => setConfirmPhotoReq(false)}
        />
      )}
      {confirmAvailableEvidence && (
        <ConfirmModal
          title="Continue with available evidence?"
          body="The AI cannot produce a reliable estimate from these photos. You can review its unconfirmed observation, request more photos, or create a human-authored estimate. The AI will not generate pricing."
          confirmLabel="Continue to review"
          onConfirm={confirmAvailableEvidenceReview}
          onCancel={() => setConfirmAvailableEvidence(false)}
        />
      )}
    </div>
  );
}

function ConfirmModal({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{body}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-md bg-atlas px-3 py-1.5 text-sm font-medium text-white hover:bg-atlas/90"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
