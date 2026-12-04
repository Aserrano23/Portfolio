import { useEffect, useState } from "preact/hooks";
import { deleteQuote, getQuoteAdmin, requestQuote, saveQuote, watchAllQuotes, watchLeadQuotes, watchSettings } from "./api";
import {
  DEFAULT_SETTINGS,
  defaultSplit,
  fmtDate,
  money,
  QUOTE_STATUSES,
  round2,
  safeUrl,
  SLOT_LABEL,
  sum,
  toInputDate,
  type CommissionSettings,
  type Lead,
  type Member,
  type Payment,
  type Quote,
  type QuoteItem,
  type QuoteStatus,
  type SplitRow,
} from "./model";
import { Modal } from "./ui";

const newId = () => crypto.randomUUID().slice(0, 8);
const num = (v: string) => (v === "" ? 0 : round2(Number(v)));
const fromInput = (v: string) => (v ? new Date(`${v}T12:00`) : null);
const paidOf = (q: Quote) => sum(q.payments.filter((p) => p.paidAt).map((p) => p.amount));

function emptyQuote(lead: Lead): Quote {
  return {
    id: "", leadId: lead.id, company: lead.company, status: "borrador", brief: "", requestedBy: null,
    requestedByName: "", title: "", items: [{ concept: "", amount: 0 }], amount: 0, link: "", validUntil: null,
    payments: [], createdAt: null,
  };
}

/** Bloque de presupuestos dentro de la ficha del lead. Solo para el admin y el closer del lead. */
export function QuoteSection({ me, lead, members }: { me: Member; lead: Lead; members: Member[] }) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [brief, setBrief] = useState("");
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const isAdmin = me.role === "admin";

  useEffect(() => watchLeadQuotes(lead.id, setQuotes, () => setError("No se han podido cargar los presupuestos.")), [lead.id]);

  const request = async (e: Event) => {
    e.preventDefault();
    setError("");
    try {
      await requestQuote(me, lead, brief);
      setBrief("");
      setAsking(false);
    } catch (err) {
      console.error(err);
      setError("No se ha podido enviar la solicitud.");
    }
  };

  return (
    <section class="p-block">
      <div class="p-block__head">
        <h3>Presupuestos</h3>
        {isAdmin
          ? <button class="p-link" onClick={() => setEditing(emptyQuote(lead))}>Nuevo presupuesto</button>
          : !asking && <button class="p-link" onClick={() => setAsking(true)}>Solicitar presupuesto</button>}
      </div>
      {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}

      {asking && (
        <form class="p-form" onSubmit={request}>
          <label>Qué hay que presupuestar
            <textarea required rows={4} maxLength={4000} value={brief} onInput={(e) => setBrief(e.currentTarget.value)}
              placeholder="Qué necesita el cliente, alcance, plazos, presupuesto que maneja…" />
          </label>
          <div class="btn-row">
            <button class="btn btn--primary">Enviar solicitud</button>
            <button type="button" class="btn btn--ghost" onClick={() => setAsking(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {quotes.length === 0 && !asking && <p class="p-muted">Este lead aún no tiene presupuestos.</p>}
      <ul class="p-quotes">
        {quotes.map((q) => (
          <li key={q.id}>
            <p>
              {isAdmin
                ? <button class="p-link p-link--strong" onClick={() => setEditing(q)}>{q.title || "Solicitud sin preparar"}</button>
                : <strong>{q.title || "Solicitud enviada"}</strong>}
              <span class={`p-tag p-tag--q-${q.status}`}>{QUOTE_STATUSES[q.status]}</span>
            </p>
            {q.status === "solicitado"
              ? <p class="p-muted">{q.brief}</p>
              : (
                <p>
                  <strong>{money(q.amount)}</strong> <span class="p-muted">sin IVA</span>
                  {q.validUntil && <span class="p-muted"> · válido hasta {fmtDate(q.validUntil)}</span>}
                  {safeUrl(q.link) && <> · <a href={safeUrl(q.link)} target="_blank" rel="noopener noreferrer">Ver documento</a></>}
                </p>
              )}
            {q.status === "aceptado" && q.payments.length > 0 && (
              <ul class="p-pays">
                {q.payments.map((p) => (
                  <li key={p.id}>
                    {p.label}: {money(p.amount)} —{" "}
                    {p.paidAt ? <span class="p-ok">cobrado el {fmtDate(p.paidAt)}</span> : <span class="p-muted">pendiente{p.dueAt ? `, previsto ${fmtDate(p.dueAt)}` : ""}</span>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {editing && <QuoteEditor me={me} lead={lead} members={members} quote={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

/** Vista de admin con todos los presupuestos. */
export function QuotesView({ me, leads, members }: { me: Member; leads: Lead[]; members: Member[] }) {
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [editing, setEditing] = useState<Quote | null>(null);
  useEffect(() => watchAllQuotes(setQuotes), []);

  if (!quotes) return <p class="p-muted">Cargando presupuestos…</p>;
  const order: QuoteStatus[] = ["solicitado", "borrador", "enviado", "aceptado", "rechazado"];
  const sorted = [...quotes].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const of = (st: QuoteStatus) => quotes.filter((q) => q.status === st);
  const accepted = of("aceptado");
  const editingLead = editing && leads.find((l) => l.id === editing.leadId);

  return (
    <div class="p-team">
      <div class="p-stats">
        <Stat label="Solicitudes por preparar" value={String(of("solicitado").length)} />
        <Stat label="Enviados, sin respuesta" value={money(sum(of("enviado").map((q) => q.amount ?? 0)))} />
        <Stat label="Aceptado" value={money(sum(accepted.map((q) => q.amount ?? 0)))} />
        <Stat label="Cobrado" value={money(sum(accepted.map(paidOf)))} />
      </div>
      {quotes.length === 0 ? (
        <div class="p-empty">
          <h2>Aún no hay presupuestos</h2>
          <p>Se crean desde la ficha de cada lead, o cuando un closer solicita uno.</p>
        </div>
      ) : (
        <div class="tablewrap">
          <table>
            <thead><tr><th>Empresa</th><th>Presupuesto</th><th>Estado</th><th>Importe</th><th>Cobrado</th><th>Solicitado por</th></tr></thead>
            <tbody>
              {sorted.map((q) => (
                <tr key={q.id} class="p-row" onClick={() => setEditing(q)}>
                  <td>{q.company}</td>
                  <td><button class="p-link" onClick={() => setEditing(q)}>{q.title || "Solicitud sin preparar"}</button></td>
                  <td><span class={`p-tag p-tag--q-${q.status}`}>{QUOTE_STATUSES[q.status]}</span></td>
                  <td>{money(q.amount)}</td>
                  <td>{q.status === "aceptado" ? money(paidOf(q)) : ""}</td>
                  <td>{q.requestedByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && editingLead && <QuoteEditor me={me} lead={editingLead} members={members} quote={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return <div class="p-stat"><span>{label}</span><strong>{value}</strong></div>;
}

type EditorProps = { me: Member; lead: Lead; members: Member[]; quote: Quote; onClose: () => void };

function QuoteEditor({ me, lead, members, quote, onClose }: EditorProps) {
  const isNew = !quote.id;
  const [title, setTitle] = useState(quote.title);
  const [items, setItems] = useState<QuoteItem[]>(quote.items.length ? quote.items : [{ concept: "", amount: 0 }]);
  const [link, setLink] = useState(quote.link);
  const [validUntil, setValidUntil] = useState(toInputDate(quote.validUntil));
  const [status, setStatus] = useState<QuoteStatus>(quote.status === "solicitado" ? "borrador" : quote.status);
  const [payments, setPayments] = useState<Payment[]>(quote.payments);
  const [cost, setCost] = useState("");
  const [notes, setNotes] = useState("");
  const [split, setSplit] = useState<SplitRow[] | null>(null);
  const [settings, setSettings] = useState<CommissionSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(isNew);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => watchSettings(setSettings), []);
  useEffect(() => {
    if (isNew) return;
    getQuoteAdmin(quote.id)
      .then((a) => {
        if (a) {
          setCost(a.cost === null ? "" : String(a.cost));
          setNotes(a.notes);
          if (a.split.length) setSplit(a.split);
        }
        setReady(true);
      })
      .catch(() => setError("No se han podido cargar los datos internos."));
  }, [quote.id]);

  // Sin reparto guardado se propone el de por defecto, según quién ocupa cada papel en el lead.
  const rows = split ?? defaultSplit(lead, members, settings);
  const total = sum(items.map((i) => i.amount));
  const planned = sum(payments.map((p) => p.amount));
  const commissionPct = sum(rows.map((r) => r.pct));
  const nameOf = (uid: string) => members.find((m) => m.uid === uid)?.name ?? "—";

  const setItem = (i: number, patch: Partial<QuoteItem>) => setItems(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const setPay = (i: number, patch: Partial<Payment>) => setPayments(payments.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const preset = (parts: [string, number][]) =>
    setPayments(parts.map(([label, share], i) => ({
      id: newId(), label, dueAt: null, paidAt: null,
      // El último hito absorbe el redondeo para que la suma cuadre con el total.
      amount: i === parts.length - 1 ? round2(total - sum(parts.slice(0, -1).map(([, s]) => round2(total * s)))) : round2(total * share),
    })));

  const submit = async (e: Event) => {
    e.preventDefault();
    const clean = items.filter((i) => i.concept.trim() || i.amount);
    if ((status === "enviado" || status === "aceptado") && total <= 0) return setError("Añade al menos un concepto con importe.");
    if (status === "aceptado" && payments.length === 0) return setError("Define al menos un hito de cobro antes de aceptarlo.");
    if (status === "aceptado" && planned !== total) return setError(`Los hitos de cobro suman ${money(planned)} y el presupuesto es de ${money(total)}.`);
    if (payments.some((p) => !p.label.trim())) return setError("Pon un nombre a cada hito de cobro.");
    if (link.trim() && !safeUrl(link)) return setError("El enlace al documento tiene que empezar por https://");
    setBusy(true);
    setError("");
    try {
      await saveQuote(
        me, lead,
        { ...quote, title, items: clean, amount: total, link: safeUrl(link), validUntil: fromInput(validUntil), status, payments },
        { cost: cost === "" ? null : num(cost), notes, split: rows },
        isNew ? null : quote.status,
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError("No se ha podido guardar el presupuesto.");
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm("¿Borrar este presupuesto y sus comisiones previstas?")) return;
    try {
      await deleteQuote(quote);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido borrar.");
    }
  };

  return (
    <Modal title={`${isNew ? "Nuevo presupuesto" : "Presupuesto"} · ${lead.company}`} onClose={onClose}>
      {!ready ? <p class="p-muted">Cargando…</p> : (
        <form class="p-form" onSubmit={submit}>
          {quote.brief && (
            <div class="p-need"><strong>Solicitud de {quote.requestedByName}:</strong> {quote.brief}</div>
          )}
          <div class="p-form p-form--grid">
            <label class="p-wide">Título<input required data-autofocus maxLength={160} value={title} onInput={(e) => setTitle(e.currentTarget.value)} placeholder="Sistema de reservas a medida" /></label>
            <label>Estado
              <select value={status} onChange={(e) => setStatus(e.currentTarget.value as QuoteStatus)}>
                {(["borrador", "enviado", "aceptado", "rechazado"] as QuoteStatus[]).map((s) => <option value={s}>{QUOTE_STATUSES[s]}</option>)}
              </select>
            </label>
            <label>Válido hasta<input type="date" value={validUntil} onInput={(e) => setValidUntil(e.currentTarget.value)} /></label>
            <label class="p-wide">Enlace al documento (PDF, Drive…)
              <input type="url" value={link} onInput={(e) => setLink(e.currentTarget.value)} placeholder="https://…" />
            </label>
          </div>

          <fieldset class="p-fs">
            <legend>Conceptos (sin IVA)</legend>
            {items.map((it, i) => (
              <div class="p-line" key={i}>
                <input aria-label={`Concepto ${i + 1}`} value={it.concept} onInput={(e) => setItem(i, { concept: e.currentTarget.value })} placeholder="Concepto" />
                <input aria-label={`Importe ${i + 1}`} type="number" min="0" step="0.01" value={it.amount || ""} onInput={(e) => setItem(i, { amount: num(e.currentTarget.value) })} placeholder="€" />
                <button type="button" class="p-close" aria-label="Quitar concepto" onClick={() => setItems(items.filter((_, k) => k !== i))}>×</button>
              </div>
            ))}
            <div class="p-line p-line--foot">
              <button type="button" class="p-link" onClick={() => setItems([...items, { concept: "", amount: 0 }])}>Añadir concepto</button>
              <strong>Total: {money(total)}</strong>
            </div>
          </fieldset>

          <fieldset class="p-fs">
            <legend>Hitos de cobro al cliente</legend>
            {payments.map((p, i) => (
              <div class="p-line p-line--pay" key={p.id}>
                <input aria-label={`Hito ${i + 1}`} value={p.label} onInput={(e) => setPay(i, { label: e.currentTarget.value })} placeholder="Señal, entrega…" />
                <input aria-label={`Importe del hito ${i + 1}`} type="number" min="0" step="0.01" value={p.amount || ""} onInput={(e) => setPay(i, { amount: num(e.currentTarget.value) })} placeholder="€" />
                <label>Previsto<input type="date" value={toInputDate(p.dueAt)} onInput={(e) => setPay(i, { dueAt: fromInput(e.currentTarget.value) })} /></label>
                <label>Cobrado el<input type="date" value={toInputDate(p.paidAt)} onInput={(e) => setPay(i, { paidAt: fromInput(e.currentTarget.value) })} /></label>
                <button type="button" class="p-close" aria-label="Quitar hito" onClick={() => setPayments(payments.filter((_, k) => k !== i))}>×</button>
              </div>
            ))}
            <div class="p-line p-line--foot">
              <span class="p-links">
                <button type="button" class="p-link" onClick={() => setPayments([...payments, { id: newId(), label: "", amount: 0, dueAt: null, paidAt: null }])}>Añadir hito</button>
                <button type="button" class="p-link" onClick={() => preset([["Pago único", 1]])}>Pago único</button>
                <button type="button" class="p-link" onClick={() => preset([["Señal 50 %", 0.5], ["Entrega 50 %", 0.5]])}>50 / 50</button>
              </span>
              <strong class={planned !== total && payments.length ? "p-bad" : ""}>Planificado: {money(planned)}</strong>
            </div>
            <p class="p-muted p-small">La comisión de cada hito se devenga cuando rellenas «Cobrado el».</p>
          </fieldset>

          <fieldset class="p-fs p-fs--private">
            <legend>Solo lo ves tú</legend>
            {rows.length === 0
              ? <p class="p-muted p-small">Este lead no tiene comerciales asignados: no generará comisiones.</p>
              : rows.map((r, i) => (
                <div class="p-line p-line--split" key={r.slot}>
                  <span>{SLOT_LABEL[r.slot]}: <strong>{nameOf(r.uid)}</strong></span>
                  <label>Comisión %
                    <input type="number" min="0" max="100" step="0.5" value={r.pct}
                      onInput={(e) => setSplit(rows.map((x, k) => (k === i ? { ...x, pct: num(e.currentTarget.value) } : x)))} />
                  </label>
                  <span class="p-muted">{money(round2((total * r.pct) / 100))}</span>
                </div>
              ))}
            <div class="p-form p-form--grid">
              <label>Coste estimado (€)<input type="number" min="0" step="0.01" value={cost} onInput={(e) => setCost(e.currentTarget.value)} /></label>
              <div class="p-margin">
                <span>Comisiones: {money(round2((total * commissionPct) / 100))}</span>
                <strong>Margen: {money(round2(total - (total * commissionPct) / 100 - num(cost)))}</strong>
              </div>
              <label class="p-wide">Notas internas<textarea rows={2} value={notes} onInput={(e) => setNotes(e.currentTarget.value)} /></label>
            </div>
          </fieldset>

          {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}
          <div class="btn-row">
            <button class="btn btn--primary" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
            <button type="button" class="btn btn--ghost" onClick={onClose}>Cancelar</button>
            {!isNew && <button type="button" class="p-link p-link--danger" onClick={remove}>Borrar</button>}
          </div>
        </form>
      )}
    </Modal>
  );
}
