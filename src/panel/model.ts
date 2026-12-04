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
  return [...new Set(keys)].map((k) => k.replace(/\//g, "_"));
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
