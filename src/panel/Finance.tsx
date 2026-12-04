import { useEffect, useMemo, useState } from "preact/hooks";
import { deleteExpense, saveExpense, watchAllQuotes, watchCommissions, watchExpenses } from "./api";
import { computeFinance, memberStats } from "./financeCalc";
import {
  EXPENSE_CATEGORIES,
  fmtDate,
  money,
  ROLES,
  toInputDate,
  type Commission,
  type Expense,
  type Lead,
  type Member,
  type Quote,
} from "./model";
import { Stat } from "./Quotes";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const emptyExpense = (): Expense => ({ id: "", date: new Date(), concept: "", category: EXPENSE_CATEGORIES[0], amount: 0, monthly: false, endDate: null });

export function FinanceView({ me, members, leads }: { me: Member; members: Member[]; leads: Lead[] }) {
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [commissions, setCommissions] = useState<Commission[] | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [error, setError] = useState("");
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());

  useEffect(() => watchAllQuotes(setQuotes), []);
  useEffect(() => watchCommissions(me, setCommissions, () => setError("No se han podido cargar las comisiones.")), [me.uid]);
  useEffect(() => watchExpenses(setExpenses, () => setError("No se han podido cargar los gastos.")), []);

  const data = quotes && commissions && expenses ? { quotes, commissions, expenses, leads } : null;
  const fin = useMemo(() => (data ? computeFinance(year, now, data) : null), [quotes, commissions, expenses, leads, year]);
  const stats = useMemo(() => (data ? memberStats(members, data) : []), [quotes, commissions, expenses, leads, members]);

  if (error) return <p class="p-msg p-msg--error" role="alert">{error}</p>;
  if (!fin || !expenses) return <p class="p-muted">Cargando finanzas…</p>;

  const firstYear = Math.min(
    now.getFullYear(),
    ...expenses.map((e) => e.date.getFullYear()),
    ...(quotes ?? []).flatMap((q) => q.payments.filter((p) => p.paidAt).map((p) => p.paidAt!.getFullYear())),
  );
  const years = Array.from({ length: now.getFullYear() - firstYear + 1 }, (_, i) => now.getFullYear() - i);

  return (
    <div class="p-team">
      <section>
        <div class="p-block__head">
          <h2>Resultado de {year}{year === now.getFullYear() ? " hasta hoy" : ""}</h2>
          {years.length > 1 && (
            <select class="p-auto" value={year} onChange={(e) => setYear(Number(e.currentTarget.value))} aria-label="Año">
              {years.map((y) => <option value={y}>{y}</option>)}
            </select>
          )}
        </div>
        <div class="p-stats">
          <Stat label="Cobrado a clientes" value={money(fin.year.collected)} />
          <Stat label="Gastos" value={money(fin.year.expenses)} />
          <Stat label="Comisiones pagadas" value={money(fin.year.commissions)} />
          <Stat label="Resultado" value={money(fin.year.result)} />
        </div>
        <p class="p-muted p-small">Importes sin IVA. Resultado = cobrado − gastos − comisiones pagadas.</p>
        {fin.months.length > 0 && (
          <div class="tablewrap">
            <table>
              <thead><tr><th>Mes</th><th>Cobrado</th><th>Gastos</th><th>Comisiones pagadas</th><th>Resultado</th></tr></thead>
              <tbody>
                {fin.months.map((m) => (
                  <tr key={m.month}>
                    <td>{MONTHS[m.month]}</td>
                    <td>{money(m.collected)}</td>
                    <td>{money(m.expenses)}</td>
                    <td>{money(m.commissions)}</td>
                    <td><strong class={m.result < 0 ? "p-bad" : ""}>{money(m.result)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2>Lo que viene</h2>
        <div class="p-stats">
          <Stat label="Firmado, pendiente de cobro" value={money(fin.receivable)} />
          <Stat label="Comisiones que ya debes" value={money(fin.commissionsDue)} />
          <Stat label="Comisiones al cobrar lo pendiente" value={money(fin.commissionsExpected)} />
          <Stat label={`Pipeline ponderado (${fin.pipeline.count} leads)`} value={money(fin.pipeline.weighted)} />
        </div>
        <p class="p-muted p-small">
          El pipeline suma {money(fin.pipeline.gross)} en leads abiertos (presupuesto enviado o, si no hay, valor estimado),
          ponderado por la probabilidad de cada fase: del 5 % en «Nuevo» al 70 % en «Negociación».
        </p>
        {fin.upcoming.length > 0 && (
          <div class="tablewrap">
            <table>
              <thead><tr><th>Próximos cobros</th><th>Hito</th><th>Importe</th><th>Previsto</th><th>Comisiones asociadas</th></tr></thead>
              <tbody>
                {fin.upcoming.map((u) => (
                  <tr key={`${u.quote.id}-${u.label}`}>
                    <td>{u.quote.company}<small class="p-sub">{u.quote.title}</small></td>
                    <td>{u.label}</td>
                    <td>{money(u.amount)}</td>
                    <td class={u.dueAt && u.dueAt < now ? "p-bad" : ""}>{u.dueAt ? fmtDate(u.dueAt) : "Sin fecha"}{u.dueAt && u.dueAt < now ? " · vencido" : ""}</td>
                    <td>{money(u.commissions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Expenses expenses={expenses} byCategory={fin.byCategory} year={year} />

      <section>
        <h2>Rendimiento por comercial</h2>
        {stats.length === 0 ? <p class="p-muted">Aún no hay comerciales en el equipo.</p> : (
          <div class="tablewrap">
            <table>
              <thead>
                <tr><th>Nombre</th><th>Leads</th><th>Ganados</th><th>Perdidos</th><th>Tasa de cierre</th><th>Vendido</th><th>Cobrado</th><th>Comisión generada</th><th>Comisión pagada</th></tr>
              </thead>
              <tbody>
                {stats.map((s) => (
                  <tr key={s.member.uid} class={s.member.active ? "" : "is-off"}>
                    <td>{s.member.name}<small class="p-sub">{ROLES[s.member.role]}</small></td>
                    <td>{s.leads}</td>
                    <td>{s.won}</td>
                    <td>{s.lost}</td>
                    <td>{s.closeRate === null ? "—" : `${Math.round(s.closeRate * 100)} %`}</td>
                    <td>{money(s.sold)}</td>
                    <td>{money(s.collected)}</td>
                    <td>{money(s.commission)}</td>
                    <td>{money(s.commissionPaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p class="p-muted p-small">
          «Vendido» y «Cobrado» cuentan los presupuestos aceptados de los leads en los que participa, sea cual sea su papel:
          una misma venta puede aparecer en varias personas.
        </p>
      </section>
    </div>
  );
}

function Expenses({ expenses, byCategory, year }: { expenses: Expense[]; byCategory: { category: string; amount: number }[]; year: number }) {
  const [f, setF] = useState<Expense>(emptyExpense);
  const [error, setError] = useState("");

  const guard = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError("No se ha podido guardar el gasto.");
    }
  };
  const submit = (e: Event) => {
    e.preventDefault();
    if (f.amount <= 0) return setError("Indica un importe mayor que cero.");
    void guard(async () => {
      await saveExpense(f);
      setF(emptyExpense());
    });
  };
  const sorted = [...expenses].sort((a, b) => b.date.getTime() - a.date.getTime());
  const asDate = (v: string) => (v ? new Date(`${v}T12:00`) : null);

  return (
    <section>
      <h2>Gastos</h2>
      {byCategory.length > 0 && (
        <p class="p-muted">
          En {year}: {byCategory.map((c) => `${c.category} ${money(c.amount)}`).join(" · ")}
        </p>
      )}
      <form class="p-form p-form--expense" onSubmit={submit}>
        <label>Fecha<input type="date" required value={toInputDate(f.date)} onInput={(e) => setF({ ...f, date: asDate(e.currentTarget.value) ?? f.date })} /></label>
        <label>Concepto<input required maxLength={140} value={f.concept} onInput={(e) => setF({ ...f, concept: e.currentTarget.value })} placeholder="Radar Closer, dominio…" /></label>
        <label>Categoría
          <select value={f.category} onChange={(e) => setF({ ...f, category: e.currentTarget.value })}>
            {EXPENSE_CATEGORIES.map((c) => <option>{c}</option>)}
          </select>
        </label>
        <label>Importe sin IVA (€)<input type="number" min="0" step="0.01" required value={f.amount || ""} onInput={(e) => setF({ ...f, amount: Number(e.currentTarget.value) })} /></label>
        <label class="p-check"><input type="checkbox" checked={f.monthly} onChange={(e) => setF({ ...f, monthly: e.currentTarget.checked })} /> Se repite cada mes</label>
        {f.monthly && (
          <label>Hasta (opcional)<input type="date" value={toInputDate(f.endDate)} onInput={(e) => setF({ ...f, endDate: asDate(e.currentTarget.value) })} /></label>
        )}
        <div class="btn-row">
          <button class="btn btn--primary">{f.id ? "Guardar cambios" : "Añadir gasto"}</button>
          {f.id && <button type="button" class="btn btn--ghost" onClick={() => setF(emptyExpense())}>Cancelar</button>}
        </div>
      </form>
      {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}

      {sorted.length > 0 && (
        <div class="tablewrap">
          <table>
            <thead><tr><th>Concepto</th><th>Categoría</th><th>Fecha</th><th>Importe</th><th></th></tr></thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id}>
                  <td>{e.concept}</td>
                  <td>{e.category}</td>
                  <td>{e.monthly ? `Mensual desde ${fmtDate(e.date)}${e.endDate ? ` hasta ${fmtDate(e.endDate)}` : ""}` : fmtDate(e.date)}</td>
                  <td>{money(e.amount)}{e.monthly ? " / mes" : ""}</td>
                  <td class="p-links">
                    <button class="p-link" onClick={() => setF(e)}>Editar</button>
                    <button class="p-link p-link--danger" onClick={() => { if (confirm(`¿Borrar el gasto «${e.concept}»?`)) void guard(() => deleteExpense(e.id)); }}>Borrar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
