import { useEffect, useState } from "preact/hooks";
import { addActivity, assign, deleteLead, setPlan, watchActivities } from "./api";
import {
  ACTIVITY_TYPES,
  allowedStatuses,
  CALL_RESULTS,
  fmtDateTime,
  ROLES,
  STATUSES,
  toInputDate,
  toInputDateTime,
  type Activity,
  type Lead,
  type Member,
  type StatusId,
} from "./model";
import { LeadForm } from "./LeadForm";
import { QuoteSection } from "./Quotes";
import { Modal } from "./ui";

type Props = {
  me: Member;
  members: Member[];
  lead: Lead;
  onClose: () => void;
  onMove: (lead: Lead, status: StatusId) => void;
};

const SLOTS = [
  { key: "coldCallerId", label: "Cold caller", roles: ["cold_caller"] },
  { key: "setterId", label: "Setter", roles: ["setter"] },
  { key: "closerId", label: "Closer", roles: ["closer", "admin"] },
] as const;

const TYPE_LABEL: Record<string, string> = {
  ...Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.id, t.label])),
  estado: "Estado",
  asignacion: "Asignación",
};
const RESULT_LABEL: Record<string, string> = Object.fromEntries(CALL_RESULTS.map((r) => [r.id, r.label]));

export function LeadDrawer({ me, members, lead, onClose, onMove }: Props) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => watchActivities(lead.id, setActivities), [lead.id]);

  const isAdmin = me.role === "admin";
  const can = allowedStatuses(me.role);
  const nameOf = (uid: string | null) => members.find((m) => m.uid === uid)?.name ?? "Sin asignar";
  const canAssign = (slot: string) => isAdmin || (me.role === "setter" && slot === "closerId");

  const guard = async (fn: () => Promise<unknown>, fail: string) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      console.error(e);
      // Los errores propios (sin código de Firebase) ya traen un mensaje para el usuario.
      setError(e instanceof Error && !("code" in e) ? e.message : fail);
    }
  };

  const wa = lead.phone.replace(/\D/g, "");

  return (
    <Modal title={lead.company} onClose={onClose} drawer>
      <div class="p-drawer">
        {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}

        <section class="p-block">
          <label class="p-inline">Estado
            <select value={lead.status} onChange={(e) => onMove(lead, e.currentTarget.value as StatusId)}>
              {STATUSES.map((s) => (
                <option value={s.id} disabled={!can.includes(s.id) && s.id !== lead.status}>{s.label}</option>
              ))}
            </select>
          </label>
          {lead.status === "perdido" && lead.lostReason && <p class="p-muted">Motivo: {lead.lostReason}</p>}
          {lead.noShows > 0 && <p class="p-muted">No-shows: {lead.noShows}</p>}
        </section>

        <section class="p-block">
          <div class="p-block__head">
            <h3>Contacto</h3>
            <button class="p-link" onClick={() => setEditing(true)}>Editar</button>
          </div>
          <dl class="p-dl">
            {lead.contactName && (<><dt>Persona</dt><dd>{lead.contactName}</dd></>)}
            {lead.phone && (
              <><dt>Teléfono</dt><dd><a href={`tel:${lead.phone}`}>{lead.phone}</a>{wa.length >= 9 && <> · <a href={`https://wa.me/${wa.length === 9 ? "34" + wa : wa}`} target="_blank" rel="noopener">WhatsApp</a></>}</dd></>
            )}
            {lead.email && (<><dt>Email</dt><dd><a href={`mailto:${lead.email}`}>{lead.email}</a></dd></>)}
            {lead.website && (<><dt>Web</dt><dd>{lead.website}</dd></>)}
            {lead.sector && (<><dt>Sector</dt><dd>{lead.sector}</dd></>)}
            <dt>Origen</dt><dd>{lead.source}</dd>
            {lead.estValue !== null && (<><dt>Valor estimado</dt><dd>{lead.estValue.toLocaleString("es-ES")} €</dd></>)}
          </dl>
          {lead.need && <p class="p-need">{lead.need}</p>}
        </section>

        <section class="p-block">
          <h3>Equipo en este lead</h3>
          <div class="p-slots">
            {SLOTS.map((s) => (
              <label key={s.key}>{s.label}
                {canAssign(s.key) ? (
                  <select value={lead[s.key] ?? ""}
                    onChange={(e) => {
                      const uid = e.currentTarget.value || null;
                      void guard(() => assign(me, lead, s.key, uid, `${s.label}: ${uid ? nameOf(uid) : "sin asignar"}`), "No se ha podido asignar.");
                    }}>
                    <option value="">Sin asignar</option>
                    {members
                      .filter((m) => (m.active && (s.roles as readonly string[]).includes(m.role)) || m.uid === lead[s.key])
                      .map((m) => <option value={m.uid}>{m.name}{m.role === "admin" ? ` (${ROLES.admin})` : ""}</option>)}
                  </select>
                ) : (
                  <span class="p-static">{nameOf(lead[s.key])}</span>
                )}
              </label>
            ))}
          </div>
        </section>

        {(isAdmin || lead.closerId === me.uid) && <QuoteSection me={me} lead={lead} members={members} />}

        <PlanForm key={lead.id} me={me} lead={lead} guard={guard} />
        <ActivityForm me={me} lead={lead} guard={guard} />

        <section class="p-block">
          <h3>Historial</h3>
          <ol class="p-timeline">
            {activities.map((a) => (
              <li key={a.id} class={`p-act p-act--${a.type}`}>
                <p>
                  <strong>{TYPE_LABEL[a.type] ?? a.type}</strong>
                  {a.result && <span class="p-tag">{RESULT_LABEL[a.result] ?? a.result}</span>}
                </p>
                {a.note && <p>{a.note}</p>}
                <small>{a.byName} · {fmtDateTime(a.at)}</small>
              </li>
            ))}
          </ol>
        </section>

        {isAdmin && (
          <button class="p-link p-link--danger"
            onClick={() => {
              if (confirm(`¿Borrar «${lead.company}» y todo su historial? No se puede deshacer.`))
                void guard(async () => { await deleteLead(lead); onClose(); }, "No se ha podido borrar.");
            }}>
            Borrar lead
          </button>
        )}
      </div>
      {editing && <LeadForm me={me} lead={lead} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
    </Modal>
  );
}

type Guard = (fn: () => Promise<unknown>, fail: string) => Promise<void>;

function PlanForm({ me, lead, guard }: { me: Member; lead: Lead; guard: Guard }) {
  const [when, setWhen] = useState(toInputDate(lead.nextActionAt));
  const [note, setNote] = useState(lead.nextActionNote);
  const [callAt, setCallAt] = useState(toInputDateTime(lead.callAt));
  const [saved, setSaved] = useState(false);
  const canSchedule = me.role !== "cold_caller";

  const submit = (e: Event) => {
    e.preventDefault();
    void guard(async () => {
      await setPlan(lead, {
        nextActionAt: when ? new Date(`${when}T09:00`) : null,
        nextActionNote: note,
        ...(canSchedule ? { callAt: callAt ? new Date(callAt) : null } : {}),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }, "No se ha podido guardar el plan.");
  };

  return (
    <section class="p-block">
      <h3>Próximos pasos</h3>
      <form class="p-form p-form--grid" onSubmit={submit}>
        <label>Próxima acción<input type="date" value={when} onInput={(e) => setWhen(e.currentTarget.value)} /></label>
        <label>Qué hay que hacer<input value={note} maxLength={140} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Volver a llamar, enviar info…" /></label>
        {canSchedule && (
          <label class="p-wide">Llamada de venta agendada
            <input type="datetime-local" value={callAt} onInput={(e) => setCallAt(e.currentTarget.value)} />
          </label>
        )}
        <div class="btn-row p-wide">
          <button class="btn btn--ghost">Guardar plan</button>
          {saved && <span class="p-msg p-msg--ok" role="status">Guardado</span>}
        </div>
      </form>
    </section>
  );
}

function ActivityForm({ me, lead, guard }: { me: Member; lead: Lead; guard: Guard }) {
  const [type, setType] = useState<string>("llamada");
  const [result, setResult] = useState<string>("contesta");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    await guard(async () => {
      await addActivity(me, lead, type, result, note);
      setNote("");
    }, "No se ha podido registrar la actividad.");
    setBusy(false);
  };

  return (
    <section class="p-block">
      <h3>Registrar actividad</h3>
      <form class="p-form p-form--grid" onSubmit={submit}>
        <label>Tipo
          <select value={type} onChange={(e) => setType(e.currentTarget.value)}>
            {ACTIVITY_TYPES.map((t) => <option value={t.id}>{t.label}</option>)}
          </select>
        </label>
        {type === "llamada" && (
          <label>Resultado
            <select value={result} onChange={(e) => setResult(e.currentTarget.value)}>
              {CALL_RESULTS.map((r) => <option value={r.id}>{r.label}</option>)}
            </select>
          </label>
        )}
        <label class="p-wide">Notas
          <textarea rows={3} required={type !== "llamada"} value={note} onInput={(e) => setNote(e.currentTarget.value)}
            placeholder="Qué se ha hablado, objeciones, siguiente paso…" />
        </label>
        <div class="btn-row p-wide"><button class="btn btn--primary" disabled={busy}>Registrar</button></div>
      </form>
    </section>
  );
}
