import { useEffect, useState } from "react";
import { api } from "./chat";

type Status = "unavailable" | "ready" | "outdated";

export function PlanExplanation({ change, ticket, revision, eligible, pending, generate }: {
  change: string; ticket: string; revision: string; eligible: boolean; pending: boolean; generate: () => void;
}) {
  const [status, setStatus] = useState<Status>("unavailable");
  const [error, setError] = useState("");
  const query = new URLSearchParams({ change, ticket }).toString();

  useEffect(() => {
    const abort = new AbortController();
    api<{ status: Status }>("plan-explanation?" + query, undefined, abort.signal).then(result => {
      if (!abort.signal.aborted) { setStatus(result.status); setError(""); }
    }).catch(cause => { if (!abort.signal.aborted) setError(cause.message); });
    return () => abort.abort();
  }, [query, revision]);

  const file = "/api/plan-explanation?" + query + "&file=1";
  return <>
    {eligible && <button className="ticket-action" type="button" disabled={pending} onClick={generate}>
      {status === "unavailable" ? "Explain plan" : "Regenerate explanation"}
    </button>}
    {status !== "unavailable" && <>
      <a className="ticket-action" href={file} target="_blank" rel="noreferrer">Open explanation</a>
      <a className="ticket-action" href={file + "&download=1"}>Download HTML</a>
    </>}
    {status === "outdated" && <span className="explanation-outdated" role="status">Explanation is outdated</span>}
    {error && <span role="alert">{error}</span>}
  </>;
}
