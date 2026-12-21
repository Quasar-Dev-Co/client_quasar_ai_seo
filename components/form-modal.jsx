"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Icon } from "@/components/icons";

/**
 * A pop-up form built from a list of fields: { k, label, type, options, required, placeholder, half }.
 * type: text (default), textarea, date, number, email, password, file, select ([value, label] options), checks (several of the options).
 * onSubmit gets the values and returns an error text, or nothing when it is done.
 */
export function FormModal({ t, title, sub, fields, initial = {}, submitLabel, onSubmit, close }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const set = (k, value) => setV(old => ({ ...old, [k]: value }));

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem); else close();
  };

  const input = f => {
    const props = { id: "f-" + f.k, required: f.required, placeholder: f.placeholder, value: v[f.k] ?? "", onChange: e => set(f.k, e.target.value) };
    if (f.type === "textarea") return <textarea {...props} />;
    if (f.type === "select") return <select {...props}>{f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>;
    if (f.type === "file") return <input id={props.id} type="file" accept="application/pdf" onChange={e => set(f.k, e.target.files[0])} />;
    if (f.type === "checks") {
      const on = v[f.k] ?? [];
      return (
        <div className="checks" id={props.id}>
          {f.options.map(([value, label]) => (
            <label key={value}><input type="checkbox" checked={on.includes(value)} onChange={e => set(f.k, e.target.checked ? [...on, value] : on.filter(x => x !== value))} /> {label}</label>
          ))}
        </div>
      );
    }
    return <input type={f.type || "text"} autoComplete={f.autoComplete ?? "off"} min={f.type === "number" ? 0 : undefined} {...props} />;
  };

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay">
          <Dialog.Content className="modal" aria-describedby={undefined}>
            <div className="modal-h">
              <div><Dialog.Title asChild><h2>{title}</h2></Dialog.Title>{sub && <p>{sub}</p>}</div>
              <Dialog.Close className="x" aria-label={t("btn.close")}><Icon name="x" /></Dialog.Close>
            </div>
            <form onSubmit={submit}>
              <div className="modal-b form-fields">
                {fields.filter(Boolean).map(f => <div key={f.k} className={"field" + (f.half ? " half" : "")}><label htmlFor={"f-" + f.k}>{f.label}</label>{input(f)}</div>)}
                <div className="form-err" role="alert">{error}</div>
              </div>
              <div className="modal-f">
                <button type="button" className="btn" onClick={close}>{t("btn.cancel")}</button>
                <button className="btn primary" type="submit" disabled={busy}>{busy ? t("auth.busy") : submitLabel || t("btn.save")}</button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
