/** Tipos y reglas de negocio del panel. Los permisos de aquí son solo para la
 *  interfaz: quien manda de verdad es firestore.rules, que repite las mismas reglas. */

export type Role = "admin" | "closer" | "setter" | "cold_caller";

export const ROLES: Record<Role, string> = {
  admin: "Admin",
  closer: "Closer",
  setter: "Setter",
  cold_caller: "Cold caller",
};

export type StatusId =
  | "nuevo"
  | "contactado"
  | "cualificado"
  | "llamada_agendada"
  | "llamada_hecha"
  | "presupuesto_enviado"
  | "negociacion"
  | "ganado"
  | "perdido";

export const STATUSES: { id: StatusId; label: string }[] = [
  { id: "nuevo", label: "Nuevo" },
  { id: "contactado", label: "Contactado" },
  { id: "cualificado", label: "Cualificado" },
  { id: "llamada_agendada", label: "Llamada agendada" },
  { id: "llamada_hecha", label: "Llamada hecha" },
  { id: "presupuesto_enviado", label: "Presupuesto enviado" },
  { id: "negociacion", label: "Negociación" },
  { id: "ganado", label: "Ganado" },
  { id: "perdido", label: "Perdido" },
];

export const statusLabel = (id: string) => STATUSES.find((s) => s.id === id)?.label ?? id;
export const isClosed = (s: StatusId) => s === "ganado" || s === "perdido";

const UP_TO_QUALIFIED: StatusId[] = ["nuevo", "contactado", "cualificado", "perdido"];

export function allowedStatuses(role: Role): StatusId[] {
  if (role === "cold_caller") return UP_TO_QUALIFIED;
  if (role === "setter") return [...UP_TO_QUALIFIED, "llamada_agendada"];
  return STATUSES.map((s) => s.id);
}

export type Member = { uid: string; name: string; role: Role; active: boolean };

export type Lead = {
  id: string;
  company: string;
  contactName: string;
  phone: string;
  email: string;
  website: string;
  sector: string;
  source: string;
  need: string;
  estValue: number | null;
  status: StatusId;
  createdBy: string;
  coldCallerId: string | null;
  setterId: string | null;
  closerId: string | null;
  participants: string[];
  nextActionAt: Date | null;
  nextActionNote: string;
  callAt: Date | null;
  calls: number;
  noShows: number;
  lostReason: string;
  createdAt: Date | null;
  lastActivityAt: Date | null;
};

export type LeadInput = Pick<
  Lead,
  "company" | "contactName" | "phone" | "email" | "website" | "sector" | "source" | "need" | "estValue"
>;

export const ACTIVITY_TYPES = [
  { id: "llamada", label: "Llamada" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "reunion", label: "Reunión" },
  { id: "nota", label: "Nota" },
] as const;

export const CALL_RESULTS = [
  { id: "contesta", label: "Contesta" },
  { id: "no_contesta", label: "No contesta" },
  { id: "buzon", label: "Buzón de voz" },
  { id: "interesado", label: "Interesado" },
  { id: "no_interesado", label: "No interesado" },
  { id: "volver_a_llamar", label: "Pide que le vuelvan a llamar" },
  { id: "no_show", label: "No se presenta (no-show)" },
] as const;

export const SOURCES = ["Llamada en frío", "LinkedIn", "Instagram", "Email en frío", "Referido", "Web", "Otro"];

export type Activity = {
  id: string;
  type: string;
  result: string | null;
  note: string;
  byUid: string;
  byName: string;
  at: Date | null;
};

export type Invite = { email: string; role: Role; name: string; uid: string | null };

/** Participantes = los cuatro papeles del lead, sin repetir ni vacíos. */
export function participantsOf(l: Pick<Lead, "createdBy" | "coldCallerId" | "setterId" | "closerId">): string[] {
  return [...new Set([l.createdBy, l.coldCallerId, l.setterId, l.closerId].filter(Boolean) as string[])];
}

// ---------- claves de duplicados ----------

const FREE_MAIL = new Set([
  "gmail.com", "hotmail.com", "hotmail.es", "outlook.com", "outlook.es", "yahoo.com", "yahoo.es",
  "icloud.com", "live.com", "msn.com", "me.com", "proton.me", "protonmail.com", "telefonica.net",
]);

function domainOf(website: string): string {
  const w = website.trim().toLowerCase();
  if (!w) return "";
  try {
    return new URL(w.includes("://") ? w : `https://${w}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Claves normalizadas por las que se detecta un lead repetido. */
export function leadKeys(l: Pick<Lead, "email" | "phone" | "website">): string[] {
  const keys: string[] = [];
  const email = l.email.trim().toLowerCase();
  if (email.includes("@")) {
    keys.push(`e_${email}`);
    const d = email.split("@")[1];
    if (d && !FREE_MAIL.has(d)) keys.push(`d_${d}`);
  }
  let phone = l.phone.replace(/\D/g, "").replace(/^00/, "");
  if (phone.length > 9 && phone.startsWith("34")) phone = phone.slice(2);
  if (phone.length >= 7) keys.push(`p_${phone}`);
  const dom = domainOf(l.website);
  if (dom) keys.push(`d_${dom}`);
  // Máximo 4 por lead: es el tope que aceptan las reglas.
  return [...new Set(keys)].map((k) => k.replace(/\//g, "_")).slice(0, 4);
}

// ---------- fechas ----------

export const fmtDate = (d: Date | null) =>
  d ? d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "";
export const fmtDateTime = (d: Date | null) =>
  d ? d.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

const pad = (n: number) => String(n).padStart(2, "0");
export const toInputDate = (d: Date | null) =>
  d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "";
export const toInputDateTime = (d: Date | null) =>
  d ? `${toInputDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` : "";

export function endOfToday(): Date {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}
export const isDue = (l: Lead) => !isClosed(l.status) && !!l.nextActionAt && l.nextActionAt <= endOfToday();
export const isOverdue = (l: Lead) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return !isClosed(l.status) && !!l.nextActionAt && l.nextActionAt < start;
};
export function daysSince(d: Date | null): number | null {
  return d ? Math.floor((Date.now() - d.getTime()) / 86_400_000) : null;
}

// ============================================================
// Fase 2 — presupuestos y comisiones
// ============================================================

export type QuoteStatus = "solicitado" | "borrador" | "enviado" | "aceptado" | "rechazado";

export const QUOTE_STATUSES: Record<QuoteStatus, string> = {
  solicitado: "Solicitado",
  borrador: "Borrador",
  enviado: "Enviado",
  aceptado: "Aceptado",
  rechazado: "Rechazado",
};

export type QuoteItem = { concept: string; amount: number };
/** Hito de cobro al cliente. La comisión se devenga cuando se marca cobrado. */
export type Payment = { id: string; label: string; amount: number; dueAt: Date | null; paidAt: Date | null };

export type Quote = {
  id: string;
  leadId: string;
  company: string;
  status: QuoteStatus;
  brief: string;
  requestedBy: string | null;
  requestedByName: string;
  title: string;
  items: QuoteItem[];
  /** Total sin IVA. null mientras solo es una solicitud. */
  amount: number | null;
  link: string;
  validUntil: Date | null;
  payments: Payment[];
  createdAt: Date | null;
};

export type Slot = "coldCallerId" | "setterId" | "closerId";
export const SLOT_LABEL: Record<Slot, string> = { coldCallerId: "Cold caller", setterId: "Setter", closerId: "Closer" };
const SLOT_ROLE: Record<Slot, Exclude<Role, "admin">> = { coldCallerId: "cold_caller", setterId: "setter", closerId: "closer" };

/** Reparto de comisión de un presupuesto: quién cobra qué porcentaje y por qué papel. */
export type SplitRow = { slot: Slot; uid: string; pct: number };

/** Datos del presupuesto que solo ve el admin. */
export type QuoteAdmin = { cost: number | null; notes: string; split: SplitRow[] };

export type CommissionSettings = {
  byRole: Record<Exclude<Role, "admin">, number>;
  byUser: Record<string, number>;
};
// Valores de partida; se cambian desde la vista de Comisiones.
export const DEFAULT_SETTINGS: CommissionSettings = { byRole: { closer: 10, setter: 5, cold_caller: 3 }, byUser: {} };

export type CommissionStatus = "prevista" | "devengada" | "pagada";
export const COMMISSION_STATUSES: Record<CommissionStatus, string> = {
  prevista: "Prevista",
  devengada: "Devengada",
  pagada: "Pagada",
};

export type Commission = {
  id: string;
  uid: string;
  leadId: string;
  quoteId: string;
  paymentId: string;
  slot: Slot;
  company: string;
  quoteTitle: string;
  paymentLabel: string;
  pct: number;
  base: number;
  amount: number;
  status: CommissionStatus;
  dueAt: Date | null;
  accruedAt: Date | null;
  paidAt: Date | null;
};

/** Devuelve la URL solo si es http(s). Evita que un enlace guardado pueda ser `javascript:`. */
export function safeUrl(v: string): string {
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
export const sum = (ns: number[]) => round2(ns.reduce((a, b) => a + b, 0));

/** Reparto por defecto para un lead: un renglón por papel ocupado. El admin no cobra comisión. */
export function defaultSplit(lead: Lead, members: Member[], s: CommissionSettings): SplitRow[] {
  return (Object.keys(SLOT_LABEL) as Slot[])
    .filter((slot) => lead[slot])
    .map((slot) => {
      const uid = lead[slot] as string;
      const isAdmin = members.find((m) => m.uid === uid)?.role === "admin";
      return { slot, uid, pct: isAdmin ? 0 : (s.byUser[uid] ?? s.byRole[SLOT_ROLE[slot]]) };
    });
}

/** Comisiones que deben existir para un presupuesto aceptado: una por hito de cobro y persona. */
export function expectedCommissions(quote: Quote, split: SplitRow[]) {
  if (quote.status !== "aceptado") return [];
  return quote.payments.flatMap((p) =>
    split
      .filter((r) => r.pct > 0)
      .map((r) => ({
        id: `${quote.id}_${p.id}_${r.slot}`,
        uid: r.uid,
        leadId: quote.leadId,
        quoteId: quote.id,
        paymentId: p.id,
        slot: r.slot,
        company: quote.company,
        quoteTitle: quote.title,
        paymentLabel: p.label,
        pct: r.pct,
        base: p.amount,
        amount: round2((p.amount * r.pct) / 100),
        status: (p.paidAt ? "devengada" : "prevista") as CommissionStatus,
        dueAt: p.dueAt,
        accruedAt: p.paidAt,
      })),
  );
}

// ============================================================
// Fase 3 — finanzas
// ============================================================

export const EXPENSE_CATEGORIES = [
  "Captación y plataformas",
  "Publicidad",
  "Herramientas y software",
  "Subcontratación",
  "Gestoría e impuestos",
  "Otros",
];

export type Expense = {
  id: string;
  date: Date;
  concept: string;
  category: string;
  amount: number;
  /** Se repite cada mes desde `date` hasta `endDate` (o indefinidamente). */
  monthly: boolean;
  endDate: Date | null;
};
