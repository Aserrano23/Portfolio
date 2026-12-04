import { useMemo, useState } from "preact/hooks";
import { changeStatus } from "./api";
import {
  allowedStatuses,
  daysSince,
  fmtDate,
  fmtDateTime,
  isClosed,
  isDue,
  isOverdue,
  STATUSES,
  statusLabel,
  type Lead,
  type Member,
  type StatusId,
} from "./model";
import { LeadDrawer } from "./LeadDrawer";
import { LeadForm } from "./LeadForm";
import { Modal } from "./ui";

type Props = { me: Member; members: Member[]; leads: Lead[] };

export function Leads({ me, members, leads }: Props) {
  const [mode, setMode] = useState<"pipeline" | "list">("pipeline");
  const [search, setSearch] = useState("");
  const [who, setWho] = useState("");
  const [onlyDue, setOnlyDue] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [losing, setLosing] = useState<Lead | null>(null);
  const [error, setError] = useState("");

  const nameOf = (uid: string | null) => members.find((m) => m.uid === uid)?.name ?? (uid ? "—" : "");
  const can = allowedStatuses(me.role);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((l) => !who || l.participants.includes(who))
      .filter((l) => !onlyDue || isDue(l))
      .filter((l) => !q || [l.company, l.contactName, l.email, l.phone, l.sector].some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => (b.lastActivityAt?.getTime() ?? 0) - (a.lastActivityAt?.getTime() ?? 0));
  }, [leads, search, who, onlyDue]);

  const dueCount = leads.filter(isDue).length;
  const open = leads.find((l) => l.id === openId) ?? null;

  const move = async (lead: Lead, status: StatusId) => {
    if (status === lead.status) return;
    if (!can.includes(status)) return setError(`Tu rol no puede pasar un lead a «${statusLabel(status)}».`);
    if (!can.includes(lead.status)) return setError(`Tu rol no puede mover un lead que está en «${statusLabel(lead.status)}».`);
    if (status === "perdido") return setLosing(lead);
    setError("");
    try {
      await changeStatus(me, lead, status);
    } catch (e) {
      console.error(e);
      setError("No se ha podido cambiar el estado.");
    }
  };

  return (
    <>
      <div class="p-toolbar">
        <input type="search" placeholder="Buscar empresa, contacto, teléfono…" value={search}
          onInput={(e) => setSearch(e.currentTarget.value)} aria-label="Buscar leads" />
        {me.role === "admin" && (
          <select value={who} onChange={(e) => setWho(e.currentTarget.value)} aria-label="Filtrar por comercial">
            <option value="">Todo el equipo</option>
            {members.map((m) => <option value={m.uid}>{m.name}</option>)}
          </select>
        )}
        <button class={`p-chip ${onlyDue ? "is-on" : ""}`} aria-pressed={onlyDue} onClick={() => setOnlyDue(!onlyDue)}>
          Acciones para hoy <b>{dueCount}</b>
        </button>
        <div class="p-seg" role="group" aria-label="Vista">
          <button aria-pressed={mode === "pipeline"} onClick={() => setMode("pipeline")}>Pipeline</button>
          <button aria-pressed={mode === "list"} onClick={() => setMode("list")}>Lista</button>
        </div>
        <button class="btn btn--primary p-toolbar__new" onClick={() => setCreating(true)}>Nuevo lead</button>
      </div>

      {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}

      {leads.length === 0 ? (
        <div class="p-empty">
          <h2>Aún no hay leads</h2>
          <p>Registra el primero y aparecerá aquí con su estado y su historial.</p>
          <button class="btn btn--primary" onClick={() => setCreating(true)}>Nuevo lead</button>
        </div>
      ) : mode === "pipeline" ? (
        <div class="p-board">
          {STATUSES.map((s) => {
            const items = visible.filter((l) => l.status === s.id);
            return (
              <section class={`p-col p-col--${s.id}`} key={s.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const lead = leads.find((l) => l.id === e.dataTransfer?.getData("text/plain"));
                  if (lead) void move(lead, s.id);
                }}>
                <h2>{s.label} <span>{items.length}</span></h2>
                {items.map((l) => (
                  <button class="p-card" key={l.id} draggable onClick={() => setOpenId(l.id)}
                    onDragStart={(e) => e.dataTransfer?.setData("text/plain", l.id)}>
                    <strong>{l.company}</strong>
                    {l.contactName && <span>{l.contactName}</span>}
                    <NextAction lead={l} />
                    {me.role === "admin" && <small>{l.participants.map(nameOf).filter(Boolean).join(" · ")}</small>}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div class="tablewrap">
          <table>
            <thead>
              <tr><th>Empresa</th><th>Contacto</th><th>Estado</th><th>Próxima acción</th><th>Closer</th><th>Última actividad</th></tr>
            </thead>
            <tbody>
              {visible.map((l) => (
                <tr key={l.id} class="p-row" onClick={() => setOpenId(l.id)}>
                  <td><button class="p-link p-link--strong" onClick={() => setOpenId(l.id)}>{l.company}</button></td>
                  <td>{l.contactName}</td>
                  <td><span class={`p-tag p-tag--${l.status}`}>{statusLabel(l.status)}</span></td>
                  <td><NextAction lead={l} /></td>
                  <td>{nameOf(l.closerId)}</td>
                  <td>{fmtDate(l.lastActivityAt)}</td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={6}>Ningún lead coincide con el filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {creating && <LeadForm me={me} onClose={() => setCreating(false)} onSaved={(id) => { setCreating(false); if (id) setOpenId(id); }} />}
      {open && <LeadDrawer me={me} members={members} lead={open} onClose={() => setOpenId(null)} onMove={move} />}
      {losing && <LostDialog me={me} lead={losing} onClose={() => setLosing(null)} />}
    </>
  );
}

function NextAction({ lead }: { lead: Lead }) {
  if (isClosed(lead.status)) return null;
  if (lead.callAt && lead.status === "llamada_agendada")
    return <span class="p-next">Llamada: {fmtDateTime(lead.callAt)}</span>;
  if (lead.nextActionAt)
    return (
      <span class={`p-next ${isOverdue(lead) ? "is-late" : isDue(lead) ? "is-today" : ""}`}>
        {isOverdue(lead) ? "Atrasada: " : ""}{fmtDate(lead.nextActionAt)}{lead.nextActionNote ? ` · ${lead.nextActionNote}` : ""}
      </span>
    );
  const idle = daysSince(lead.lastActivityAt);
  return idle !== null && idle >= 14 ? <span class="p-next is-late">{idle} días sin actividad</span> : <span class="p-next p-next--none">Sin próxima acción</span>;
}

function LostDialog({ me, lead, onClose }: { me: Member; lead: Lead; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: Event) => {
    e.preventDefault();
    try {
      await changeStatus(me, lead, "perdido", reason);
      onClose();
    } catch {
      setError("No se ha podido guardar.");
    }
  };
  return (
    <Modal title={`Marcar «${lead.company}» como perdido`} onClose={onClose}>
      <form class="p-form" onSubmit={submit}>
        <label>Motivo
          <textarea required rows={3} value={reason} onInput={(e) => setReason(e.currentTarget.value)}
            placeholder="Precio, ya tiene proveedor, no responde…" />
        </label>
        {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}
        <div class="btn-row">
          <button class="btn btn--primary">Marcar como perdido</button>
          <button type="button" class="btn btn--ghost" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </Modal>
  );
}
