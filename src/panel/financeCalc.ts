/** Cálculos financieros del panel. Funciones puras: reciben los datos y devuelven cifras.
 *  Todos los importes son sin IVA. */
import { isClosed, round2, sum, type Commission, type Expense, type Lead, type Member, type Quote, type StatusId } from "./model";

/** Probabilidad de cierre que se aplica a cada fase para estimar el pipeline. */
export const STAGE_PROB: Record<StatusId, number> = {
  nuevo: 0.05,
  contactado: 0.1,
  cualificado: 0.2,
  llamada_agendada: 0.3,
  llamada_hecha: 0.4,
  presupuesto_enviado: 0.5,
  negociacion: 0.7,
  ganado: 1,
  perdido: 0,
};

/** Fechas en las que un gasto se produce dentro de [from, to]. Los mensuales se repiten cada mes. */
export function occurrences(e: Expense, from: Date, to: Date): Date[] {
  if (!e.monthly) return e.date >= from && e.date <= to ? [e.date] : [];
  const end = e.endDate && e.endDate < to ? e.endDate : to;
  const out: Date[] = [];
  for (let k = 0; k < 600; k++) {
    const y = e.date.getFullYear();
    const m = e.date.getMonth() + k;
    // Un gasto del día 31 cae el último día en los meses más cortos.
    const lastDay = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(e.date.getDate(), lastDay), 12);
    if (d > end) break;
    if (d >= from) out.push(d);
  }
  return out;
}

export type MonthRow = { month: number; collected: number; expenses: number; commissions: number; result: number };

export type Upcoming = { quote: Quote; label: string; amount: number; dueAt: Date | null; commissions: number };

export type Finance = {
  months: MonthRow[];
  year: { collected: number; expenses: number; commissions: number; result: number };
  /** Presupuestos aceptados con hitos aún sin cobrar. */
  receivable: number;
  upcoming: Upcoming[];
  /** Comisiones que ya debes (cliente pagó) y las que deberás cuando cobres lo pendiente. */
  commissionsDue: number;
  commissionsExpected: number;
  pipeline: { count: number; gross: number; weighted: number };
  byCategory: { category: string; amount: number }[];
};

type Data = { quotes: Quote[]; commissions: Commission[]; expenses: Expense[]; leads: Lead[] };

export function computeFinance(year: number, now: Date, { quotes, commissions, expenses, leads }: Data): Finance {
  const from = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31, 23, 59, 59);
  // Lo realizado nunca incluye el futuro: el año en curso se corta en hoy.
  const to = yearEnd < now ? yearEnd : now;
  const lastMonth = to < from ? -1 : to.getMonth();
  const inRange = (d: Date | null): d is Date => !!d && d >= from && d <= to;

  const months: MonthRow[] = Array.from({ length: lastMonth + 1 }, (_, month) => ({
    month, collected: 0, expenses: 0, commissions: 0, result: 0,
  }));
  const accepted = quotes.filter((q) => q.status === "aceptado");

  for (const q of accepted)
    for (const p of q.payments) if (inRange(p.paidAt)) months[p.paidAt.getMonth()].collected += p.amount;

  const categories = new Map<string, number>();
  for (const e of expenses)
    for (const d of occurrences(e, from, to)) {
      months[d.getMonth()].expenses += e.amount;
      categories.set(e.category, (categories.get(e.category) ?? 0) + e.amount);
    }

  for (const c of commissions)
    if (c.status === "pagada" && inRange(c.paidAt)) months[c.paidAt.getMonth()].commissions += c.amount;

  for (const m of months) {
    m.collected = round2(m.collected);
    m.expenses = round2(m.expenses);
    m.commissions = round2(m.commissions);
    m.result = round2(m.collected - m.expenses - m.commissions);
  }

  const upcoming: Upcoming[] = accepted
    .flatMap((q) =>
      q.payments
        .filter((p) => !p.paidAt)
        .map((p) => ({
          quote: q,
          label: p.label,
          amount: p.amount,
          dueAt: p.dueAt,
          commissions: sum(commissions.filter((c) => c.quoteId === q.id && c.paymentId === p.id).map((c) => c.amount)),
        })),
    )
    .sort((a, b) => (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity));

  // Pipeline: leads abiertos, valorados por su presupuesto enviado o, si no hay, por el valor estimado.
  let gross = 0;
  let weighted = 0;
  let count = 0;
  for (const l of leads) {
    if (isClosed(l.status)) continue;
    const sent = quotes.filter((q) => q.leadId === l.id && q.status === "enviado").map((q) => q.amount ?? 0);
    const value = sent.length ? Math.max(...sent) : (l.estValue ?? 0);
    if (!value) continue;
    count++;
    gross += value;
    weighted += value * STAGE_PROB[l.status];
  }

  const col = (k: keyof Omit<MonthRow, "month">) => sum(months.map((m) => m[k]));
  return {
    months,
    year: { collected: col("collected"), expenses: col("expenses"), commissions: col("commissions"), result: col("result") },
    receivable: sum(upcoming.map((u) => u.amount)),
    upcoming,
    commissionsDue: sum(commissions.filter((c) => c.status === "devengada").map((c) => c.amount)),
    commissionsExpected: sum(commissions.filter((c) => c.status === "prevista").map((c) => c.amount)),
    pipeline: { count, gross: round2(gross), weighted: round2(weighted) },
    byCategory: [...categories].map(([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
  };
}

export type MemberStats = {
  member: Member;
  leads: number;
  won: number;
  lost: number;
  /** Ganados sobre cerrados (ganados + perdidos). null si aún no ha cerrado ninguno. */
  closeRate: number | null;
  sold: number;
  collected: number;
  commission: number;
  commissionPaid: number;
};

/** Rendimiento de cada comercial sobre los leads en los que participa. */
export function memberStats(members: Member[], { quotes, commissions, leads }: Omit<Data, "expenses">): MemberStats[] {
  return members
    .filter((m) => m.role !== "admin")
    .map((member) => {
      const mine = leads.filter((l) => l.participants.includes(member.uid));
      const ids = new Set(mine.map((l) => l.id));
      const accepted = quotes.filter((q) => q.status === "aceptado" && ids.has(q.leadId));
      const won = mine.filter((l) => l.status === "ganado").length;
      const lost = mine.filter((l) => l.status === "perdido").length;
      const own = commissions.filter((c) => c.uid === member.uid);
      return {
        member,
        leads: mine.length,
        won,
        lost,
        closeRate: won + lost ? won / (won + lost) : null,
        sold: sum(accepted.map((q) => q.amount ?? 0)),
        collected: sum(accepted.flatMap((q) => q.payments.filter((p) => p.paidAt).map((p) => p.amount))),
        commission: sum(own.map((c) => c.amount)),
        commissionPaid: sum(own.filter((c) => c.status === "pagada").map((c) => c.amount)),
      };
    })
    .sort((a, b) => b.sold - a.sold || b.leads - a.leads);
}
