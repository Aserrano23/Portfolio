import { useState } from "preact/hooks";
import { createLead, DuplicateLead, editLead } from "./api";
import { SOURCES, type Lead, type LeadInput, type Member } from "./model";
import { Modal } from "./ui";

type Props = { me: Member; lead?: Lead; onClose: () => void; onSaved: (id: string | null) => void };

export function LeadForm({ me, lead, onClose, onSaved }: Props) {
  const [f, setF] = useState<LeadInput>({
    company: lead?.company ?? "",
    contactName: lead?.contactName ?? "",
    phone: lead?.phone ?? "",
    email: lead?.email ?? "",
    website: lead?.website ?? "",
    sector: lead?.sector ?? "",
    source: lead?.source ?? SOURCES[0],
    need: lead?.need ?? "",
    estValue: lead?.estValue ?? null,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof LeadInput) => (e: Event) =>
    setF({ ...f, [k]: (e.currentTarget as HTMLInputElement).value });

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!f.phone.trim() && !f.email.trim()) return setError("Indica al menos un teléfono o un email.");
    setBusy(true);
    setError("");
    try {
      if (lead) {
        await editLead(lead, f);
        onSaved(null);
      } else {
        onSaved(await createLead(me, f));
      }
    } catch (err) {
      if (err instanceof DuplicateLead)
        setError(
          "Este lead ya está registrado en el panel (coincide el email, el teléfono o la web)." +
            (me.role === "admin" ? "" : " Si crees que es un error, coméntalo con AsDev."),
        );
      else {
        console.error(err);
        setError("No se ha podido guardar el lead.");
      }
      setBusy(false);
    }
  };

  return (
    <Modal title={lead ? "Editar lead" : "Nuevo lead"} onClose={onClose}>
      <form class="p-form p-form--grid" onSubmit={submit}>
        <label class="p-wide">Empresa<input required data-autofocus maxLength={160} value={f.company} onInput={set("company")} /></label>
        <label>Persona de contacto<input value={f.contactName} onInput={set("contactName")} /></label>
        <label>Sector<input value={f.sector} onInput={set("sector")} placeholder="Clínica, gimnasio…" /></label>
        <label>Teléfono<input type="tel" value={f.phone} onInput={set("phone")} /></label>
        <label>Email<input type="email" value={f.email} onInput={set("email")} /></label>
        <label>Web<input value={f.website} onInput={set("website")} placeholder="empresa.es" /></label>
        <label>Origen
          <select value={f.source} onChange={set("source")}>{SOURCES.map((s) => <option>{s}</option>)}</select>
        </label>
        <label class="p-wide">Qué necesita
          <textarea rows={3} value={f.need} onInput={set("need")} placeholder="Problema actual, qué quiere resolver, urgencia…" />
        </label>
        <label>Valor estimado (€)
          <input type="number" min="0" step="50" value={f.estValue ?? ""}
            onInput={(e) => setF({ ...f, estValue: e.currentTarget.value === "" ? null : Number(e.currentTarget.value) })} />
        </label>
        {error && <p class="p-msg p-msg--error p-wide" role="alert">{error}</p>}
        <div class="btn-row p-wide">
          <button class="btn btn--primary" disabled={busy}>{busy ? "Guardando…" : lead ? "Guardar cambios" : "Crear lead"}</button>
          <button type="button" class="btn btn--ghost" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </Modal>
  );
}
