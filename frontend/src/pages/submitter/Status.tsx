import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "../../components/Shell";
import { SubmissionDetailModal } from "../../components/SubmissionDetailModal";
import { api } from "../../api/client";
import { useViewedSubmission } from "../../context/ViewedSubmissionContext";
import type { ExceptionItem } from "../../types";

interface StatusResponse {
  cycle: { label: string; cutoff_date: string };
  department: string;
  submission: {
    id: number | null;
    version: number | null;
    status: string;
    row_count: number;
    self_fixed_count: number;
    uploaded_at: string | null;
    filename: string | null;
  };
  open_questions: ExceptionItem[];
  previous_versions: {
    submission_id: number;
    version: number;
    rows: number;
    filename: string | null;
    uploaded_at: string | null;
    superseded_at: string | null;
  }[];
  earlier_cycles: { submission_id: number; cycle: string; rows: number; outcome: string }[];
}

export default function Status() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const { viewedSubmissionId: viewingSubmission, setViewedSubmissionId: setViewingSubmission } =
    useViewedSubmission();
  const navigate = useNavigate();

  useEffect(() => {
    api.get<StatusResponse>("/submissions/status").then(setData);
  }, []);

  // FloatingAssistant reads this context to know which submission is open
  // in the modal (see ViewedSubmissionContext) -- clear it on unmount so a
  // historical submission viewed here can never leak into a question asked
  // on a different page after navigating away without closing the modal.
  useEffect(() => {
    return () => setViewingSubmission(null);
  }, [setViewingSubmission]);

  if (!data) {
    return (
      <Shell title="Status" navItems={navItems()}>
        <div className="text-sm text-[#8a8a8a]">Loading…</div>
      </Shell>
    );
  }

  const { submission } = data;
  const hasUpload = !!submission.uploaded_at;

  return (
    <Shell title="Status" navItems={navItems()}>
      <h1 className="mb-1 text-[20px] font-bold tracking-tight">{data.cycle.label}</h1>
      <p className="mb-5 text-[13px] text-[#8a8a8a]">{data.department}</p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="card p-5">
          {!hasUpload ? (
            <div className="py-8 text-center text-[13px] text-[#8a8a8a]">
              No file uploaded for this cycle yet.
              <div className="mt-3">
                <button className="btn btn-dark" onClick={() => navigate("/submitter/upload")}>
                  Upload cycle
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <TimelineStep label="Uploaded" detail={formatTime(submission.uploaded_at)} />
              <TimelineStep
                label="Checked"
                detail={`${submission.row_count} row${submission.row_count === 1 ? "" : "s"}`}
              />
              {submission.self_fixed_count > 0 && (
                <TimelineStep label="You fixed" detail={`${submission.self_fixed_count}`} />
              )}
              <div className="mt-2 flex gap-2">
                <button className="btn btn-outline" onClick={() => navigate("/submitter/upload")}>
                  Go to upload
                </button>
                {submission.id && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => setViewingSubmission(submission.id)}
                  >
                    View current submission
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
            With payroll
          </div>
          {data.open_questions.length === 0 ? (
            <div className="rounded-md border border-dashed border-[#d8d8d8] px-3 py-4 text-center text-[12px] text-[#8a8a8a]">
              Nothing else needed from you.
              <div className="mt-1 text-[11px]">You'll be emailed if that changes.</div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {data.open_questions.map((q) => (
                <div key={q.id} className="rounded-md border border-[#f6dfae] bg-[#fdf7ec] px-3 py-2.5">
                  <div className="mb-1 text-[12.5px] font-semibold">{q.row_label}</div>
                  <div className="mb-2 text-[12px] text-[#555]">{q.issue_text}</div>
                  <button
                    className="btn btn-dark w-full py-1.5 text-[11px]"
                    onClick={() => navigate(`/submitter/answer/${q.id}`)}
                  >
                    Answer
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {data.previous_versions.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-[12px] font-semibold text-[#333]">
            Earlier uploads this cycle
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table-clean">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Rows</th>
                    <th>Uploaded</th>
                    <th>Superseded</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.previous_versions.map((v) => (
                    <tr key={v.submission_id}>
                      <td>v{v.version}</td>
                      <td>{v.rows}</td>
                      <td className="text-[#8a8a8a]">{formatTime(v.uploaded_at)}</td>
                      <td className="text-[#8a8a8a]">{formatTime(v.superseded_at)}</td>
                      <td className="text-right text-[#1d4ed8]">
                        <button
                          className="hover:underline"
                          onClick={() => setViewingSubmission(v.submission_id)}
                        >
                          View submission
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6">
        <div className="mb-2 text-[12px] font-semibold text-[#333]">Earlier cycles</div>
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-clean">
              <thead>
                <tr>
                  <th>Cycle</th>
                  <th>Rows</th>
                  <th>Outcome</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.earlier_cycles.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-[#999]">
                      No earlier cycles yet.
                    </td>
                  </tr>
                )}
                {data.earlier_cycles.map((c) => (
                  <tr key={c.submission_id}>
                    <td>{c.cycle}</td>
                    <td>{c.rows}</td>
                    <td className="text-[#8a8a8a]">{c.outcome}</td>
                    <td className="text-right text-[#1d4ed8]">
                      <button
                        className="hover:underline"
                        onClick={() => setViewingSubmission(c.submission_id)}
                      >
                        View submission
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {viewingSubmission && (
        <SubmissionDetailModal
          submissionId={viewingSubmission}
          onClose={() => setViewingSubmission(null)}
        />
      )}
    </Shell>
  );
}

function TimelineStep({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-[#0c0d0f] px-3 py-2.5 text-white">
      <div className="text-[12.5px] font-semibold">{label}</div>
      <div className="ml-auto text-[11px] text-white/60">{detail}</div>
    </div>
  );
}

function formatTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" });
}

function navItems() {
  return [
    { label: "Status", to: "/submitter/status" },
    { label: "Upload cycle", to: "/submitter/upload" },
  ];
}
