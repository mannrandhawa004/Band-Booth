import { useEffect, useRef, useState, type ReactNode } from "react";

type Request = { title: string; fields?: { label: string; value: string; type?: string }[] };
export function useAppDialog() {
  const [request, setRequest] = useState<Request | null>(null);
  const [values, setValues] = useState<string[]>([]);
  const resolve = useRef<((value: string[] | null) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (request) dialog.current?.showModal(); }, [request]);
  useEffect(() => () => { resolve.current?.(null); resolve.current = null; }, []);
  function ask(next: Request) {
    return new Promise<string[] | null>(done => {
      resolve.current = done;
      setValues(next.fields?.map(field => field.value) || []);
      setRequest(next);
    });
  }
  function finish(result: string[] | null) {
    dialog.current?.close();
    resolve.current?.(result);
    resolve.current = null;
    setRequest(null);
  }
  const view: ReactNode = request && <dialog ref={dialog} className="app-confirm-dialog" aria-labelledby="app-confirm-title" onCancel={event => { event.preventDefault(); finish(null); }}>
    <form onSubmit={event => { event.preventDefault(); finish(values); }}>
      <h2 id="app-confirm-title">{request.title}</h2>
      {request.fields?.map((field, index) => <label key={field.label}>{field.label}<input autoFocus={index === 0} type={field.type || "text"} min={field.type === "number" ? "0" : undefined} step={field.type === "number" ? "1" : undefined} required={field.type === "number"} value={values[index] || ""} onChange={event => setValues(current => current.map((value, i) => i === index ? event.target.value : value))} /></label>)}
      <div className="app-confirm-actions"><button type="button" onClick={() => finish(null)}>Cancel</button><button type="submit" className="app-confirm-primary">Continue</button></div>
    </form>
  </dialog>;
  return { ask, view };
}

