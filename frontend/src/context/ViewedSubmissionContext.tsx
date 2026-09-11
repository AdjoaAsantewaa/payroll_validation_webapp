import { createContext, useContext, useState, type ReactNode } from "react";

/** Tracks which submission (if any) is currently open in a
 * SubmissionDetailModal, so FloatingAssistant -- mounted once, globally,
 * outside any <Route> -- can tell the assistant which submission is on
 * screen even though opening the modal never changes the URL. Without
 * this, a question asked while looking at a superseded version's modal
 * (e.g. "Version 5 · superseded" on /submitter/status, whose own URL never
 * changes) would silently fall back to the department's current
 * submission instead, since that's the only thing the page's route param
 * or build_context()'s own default can see. */
interface ViewedSubmissionContextValue {
  viewedSubmissionId: number | null;
  setViewedSubmissionId: (id: number | null) => void;
}

const ViewedSubmissionContext = createContext<ViewedSubmissionContextValue | undefined>(undefined);

export function ViewedSubmissionProvider({ children }: { children: ReactNode }) {
  const [viewedSubmissionId, setViewedSubmissionId] = useState<number | null>(null);
  return (
    <ViewedSubmissionContext.Provider value={{ viewedSubmissionId, setViewedSubmissionId }}>
      {children}
    </ViewedSubmissionContext.Provider>
  );
}

export function useViewedSubmission() {
  const ctx = useContext(ViewedSubmissionContext);
  if (!ctx) throw new Error("useViewedSubmission must be used within ViewedSubmissionProvider");
  return ctx;
}
