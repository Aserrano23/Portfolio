/** Todas las lecturas y escrituras del panel contra Firebase. */
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import {
  DEFAULT_SETTINGS,
  expectedCommissions,
  leadKeys,
  participantsOf,
  QUOTE_STATUSES,
  safeUrl,
  STATUSES,
  statusLabel,
  type Commission,
  type Expense,
  type CommissionSettings,
  type Payment,
  type Quote,
  type QuoteAdmin,
  type QuoteStatus,
  type Activity,
  type Invite,
  type Lead,
  type LeadInput,
  type Member,
  type Role,
  type StatusId,
} from "./model";

// ---------- sesión ----------

export type Session =
  | { state: "loading" }
  | { state: "out" }
  | { state: "unverified"; email: string }
  | { state: "no-invite"; email: string }
  | { state: "inactive" }
  | { state: "error"; message: string }
  | { state: "ok"; me: Member };

async function resolveSession(user: User): Promise<Session> {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const me = { uid: user.uid, ...(snap.data() as Omit<Member, "uid">) };
    return me.active ? { state: "ok", me } : { state: "inactive" };
  }

  // Sin perfil todavía: primer acceso. Hace falta email verificado e invitación.
  const email = (user.email ?? "").toLowerCase();
  await user.reload();
  if (!user.emailVerified) return { state: "unverified", email };
  await user.getIdToken(true); // el token debe llevar ya email_verified para las reglas

  const invRef = doc(db, "invites", email);
  const inv = await getDoc(invRef);
  if (!inv.exists() || inv.data().uid) return { state: "no-invite", email };

  const profile = {
    name: (user.displayName || inv.data().name || email.split("@")[0]).slice(0, 80),
    role: inv.data().role as Role,
    active: true,
  };
  const batch = writeBatch(db);
  batch.set(ref, { ...profile, createdAt: serverTimestamp() });
  batch.update(invRef, { uid: user.uid, usedAt: serverTimestamp() });
  await batch.commit();
  return { state: "ok", me: { uid: user.uid, ...profile } };
}

let notify: (s: Session) => void = () => {};

export async function refreshSession() {
  const user = auth.currentUser;
  if (!user) return notify({ state: "out" });
  try {
    notify(await resolveSession(user));
  } catch (e) {
    console.error(e);
    notify({ state: "error", message: "No se ha podido cargar tu sesión. Revisa la conexión y vuelve a intentarlo." });
  }
}

export function watchSession(cb: (s: Session) => void) {
  notify = cb;
  return onAuthStateChanged(auth, () => void refreshSession());
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password);

export async function signUp(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
  await sendEmailVerification(cred.user);
  await refreshSession();
}

export const resendVerification = () => sendEmailVerification(auth.currentUser!);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());
export const signOut = () => fbSignOut(auth);

/** Mensaje legible para los errores habituales de Firebase Auth. */
export function authError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (/invalid-credential|wrong-password|user-not-found/.test(code)) return "Email o contraseña incorrectos.";
  if (code.includes("email-already-in-use")) return "Ya existe una cuenta con ese email. Entra con tu contraseña.";
  if (code.includes("weak-password")) return "La contraseña debe tener al menos 6 caracteres.";
  if (code.includes("invalid-email")) return "El email no es válido.";
  if (code.includes("too-many-requests")) return "Demasiados intentos. Espera unos minutos.";
  if (code.includes("network")) return "Sin conexión con el servidor.";
  return "No se ha podido completar la operación.";
}

// ---------- conversión ----------

const date = (v: unknown): Date | null => (v instanceof Timestamp ? v.toDate() : null);
const ts = (d: Date | null) => (d ? Timestamp.fromDate(d) : null);

function toLead(id: string, d: DocumentData): Lead {
  return {
    id,
    company: d.company ?? "",
    contactName: d.contactName ?? "",
    phone: d.phone ?? "",
    email: d.email ?? "",
    website: d.website ?? "",
    sector: d.sector ?? "",
    source: d.source ?? "",
    need: d.need ?? "",
    estValue: typeof d.estValue === "number" ? d.estValue : null,
    status: d.status,
    createdBy: d.createdBy,
    coldCallerId: d.coldCallerId ?? null,
    setterId: d.setterId ?? null,
    closerId: d.closerId ?? null,
    participants: d.participants ?? [],
    nextActionAt: date(d.nextActionAt),
    nextActionNote: d.nextActionNote ?? "",
    callAt: date(d.callAt),
    calls: d.calls ?? 0,
    noShows: d.noShows ?? 0,
    lostReason: d.lostReason ?? "",
    createdAt: date(d.createdAt),
    lastActivityAt: date(d.lastActivityAt),
  };
}

const EST = { serverTimestamps: "estimate" } as const;

// ---------- lecturas en vivo ----------

export function watchMembers(cb: (m: Member[]) => void) {
  return onSnapshot(collection(db, "users"), (snap) =>
    cb(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<Member, "uid">) }))),
  );
}

/** Admin: todos los leads. El resto: solo aquellos en los que participa. */
export function watchLeads(me: Member, cb: (l: Lead[]) => void, onError: (e: Error) => void) {
  const col = collection(db, "leads");
  const q = me.role === "admin" ? col : query(col, where("participants", "array-contains", me.uid));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => toLead(d.id, d.data(EST)))), onError);
}

export function watchActivities(leadId: string, cb: (a: Activity[]) => void) {
  const q = query(collection(db, "leads", leadId, "activities"), orderBy("at", "desc"));
  return onSnapshot(q, (snap) =>
    cb(
      snap.docs.map((d) => {
        const a = d.data(EST);
        return { id: d.id, type: a.type, result: a.result ?? null, note: a.note ?? "", byUid: a.byUid, byName: a.byName ?? "", at: date(a.at) };
      }),
    ),
  );
}

// ---------- leads ----------

export class DuplicateLead extends Error {
  constructor(public leadId: string) {
    super("duplicate");
  }
}

function activityDoc(me: Member, type: string, note: string, result: string | null = null) {
  return { type, result, note, byUid: me.uid, byName: me.name, at: serverTimestamp() };
}

const cleanInput = (i: LeadInput): LeadInput => ({
  company: i.company.trim(),
  contactName: i.contactName.trim(),
  phone: i.phone.trim(),
  email: i.email.trim().toLowerCase(),
  website: i.website.trim(),
  sector: i.sector.trim(),
  source: i.source,
  need: i.need.trim(),
  estValue: i.estValue,
});

/** Crea el lead y reserva sus claves en una transacción: si alguna ya existe, es un duplicado. */
export async function createLead(me: Member, input: LeadInput): Promise<string> {
  const data = cleanInput(input);
  const keys = leadKeys(data);
  const ref = doc(collection(db, "leads"));
  const roles = {
    createdBy: me.uid,
    coldCallerId: me.role === "cold_caller" ? me.uid : null,
    setterId: me.role === "setter" ? me.uid : null,
    closerId: me.role === "closer" ? me.uid : null,
  };

  await runTransaction(db, async (tx) => {
    for (const k of keys) {
      const hit = await tx.get(doc(db, "leadKeys", k));
      if (hit.exists()) throw new DuplicateLead(hit.data().leadId);
    }
    tx.set(ref, {
      ...data,
      ...roles,
      participants: participantsOf(roles),
      keys,
      status: "nuevo",
      nextActionAt: null,
      nextActionNote: "",
      callAt: null,
      calls: 0,
      noShows: 0,
      lostReason: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
    });
    for (const k of keys) tx.set(doc(db, "leadKeys", k), { leadId: ref.id, createdAt: serverTimestamp() });
    tx.set(doc(collection(ref, "activities")), activityDoc(me, "estado", "Lead creado"));
  });
  return ref.id;
}

/** Edita los datos de contacto y mantiene al día las claves de duplicados. */
export async function editLead(lead: Lead, input: LeadInput) {
  const data = cleanInput(input);
  const before = leadKeys(lead);
  const after = leadKeys(data);
  const added = after.filter((k) => !before.includes(k));
  const removed = before.filter((k) => !after.includes(k));

  await runTransaction(db, async (tx) => {
    for (const k of added) {
      const hit = await tx.get(doc(db, "leadKeys", k));
      if (hit.exists() && hit.data().leadId !== lead.id) throw new DuplicateLead(hit.data().leadId);
    }
    tx.update(doc(db, "leads", lead.id), { ...data, keys: after, updatedAt: serverTimestamp() });
    for (const k of removed) tx.delete(doc(db, "leadKeys", k));
    for (const k of added) tx.set(doc(db, "leadKeys", k), { leadId: lead.id, createdAt: serverTimestamp() });
  });
}

export async function changeStatus(me: Member, lead: Lead, status: StatusId, lostReason = "") {
  if (status === lead.status) return;
  const ref = doc(db, "leads", lead.id);
  const batch = writeBatch(db);
  batch.update(ref, {
    status,
    lostReason: status === "perdido" ? lostReason.trim() : "",
    ...(status === "ganado" ? { wonAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
    lastActivityAt: serverTimestamp(),
  });
  const note = `${statusLabel(lead.status)} → ${statusLabel(status)}` + (lostReason.trim() ? ` · Motivo: ${lostReason.trim()}` : "");
  batch.set(doc(collection(ref, "activities")), activityDoc(me, "estado", note));
  await batch.commit();
}

export async function addActivity(me: Member, lead: Lead, type: string, result: string | null, note: string) {
  const ref = doc(db, "leads", lead.id);
  const batch = writeBatch(db);
  batch.set(doc(collection(ref, "activities")), activityDoc(me, type, note.trim(), type === "llamada" ? result : null));
  batch.update(ref, {
    lastActivityAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(type === "llamada" ? { calls: increment(1) } : {}),
    ...(type === "llamada" && result === "no_show" ? { noShows: increment(1) } : {}),
  });
  await batch.commit();
}

export function setPlan(lead: Lead, plan: { nextActionAt: Date | null; nextActionNote: string; callAt?: Date | null }) {
  return updateDoc(doc(db, "leads", lead.id), {
    nextActionAt: ts(plan.nextActionAt),
    nextActionNote: plan.nextActionNote.trim(),
    ...(plan.callAt !== undefined ? { callAt: ts(plan.callAt) } : {}),
    updatedAt: serverTimestamp(),
  });
}

type Slot = "coldCallerId" | "setterId" | "closerId";

export async function assign(me: Member, lead: Lead, slot: Slot, uid: string | null, label: string) {
  const next = { ...lead, [slot]: uid };
  const ref = doc(db, "leads", lead.id);
  const batch = writeBatch(db);
  batch.update(ref, { [slot]: uid, participants: participantsOf(next), updatedAt: serverTimestamp() });
  batch.set(doc(collection(ref, "activities")), activityDoc(me, "asignacion", label));
  await batch.commit();
}

/** Solo admin. Borra el lead con su historial, presupuestos, comisiones sin pagar y claves de duplicados. */
export async function deleteLead(lead: Lead) {
  const ref = doc(db, "leads", lead.id);
  const [acts, quotes, coms] = await Promise.all([
    getDocs(collection(ref, "activities")),
    getDocs(collection(ref, "quotes")),
    getDocs(query(collection(db, "commissions"), where("leadId", "==", lead.id))),
  ]);
  if (coms.docs.some((c) => c.data().status === "pagada"))
    throw new Error("Este lead tiene comisiones ya pagadas y no se puede borrar.");
  const batch = writeBatch(db);
  acts.forEach((a) => batch.delete(a.ref));
  quotes.forEach((q) => { batch.delete(q.ref); batch.delete(doc(db, "quoteAdmin", q.id)); });
  coms.forEach((c) => batch.delete(c.ref));
  leadKeys(lead).forEach((k) => batch.delete(doc(db, "leadKeys", k)));
  batch.delete(ref);
  await batch.commit();
}

// ---------- equipo (admin) ----------

export function watchInvites(cb: (i: Invite[]) => void) {
  return onSnapshot(collection(db, "invites"), (snap) =>
    cb(snap.docs.map((d) => ({ email: d.id, role: d.data().role, name: d.data().name ?? "", uid: d.data().uid ?? null }))),
  );
}

export async function createInvite(email: string, name: string, role: Role) {
  const id = email.trim().toLowerCase();
  const ref = doc(db, "invites", id);
  if ((await getDoc(ref)).exists()) throw new Error("Ya hay una invitación para ese email.");
  await setDoc(ref, { role, name: name.trim(), uid: null, usedAt: null, createdAt: serverTimestamp() });
}

export const deleteInvite = (email: string) => deleteDoc(doc(db, "invites", email));
export const setMemberRole = (uid: string, role: Role) => updateDoc(doc(db, "users", uid), { role });
export const setMemberActive = (uid: string, active: boolean) => updateDoc(doc(db, "users", uid), { active });

/** Llamadas registradas por cada miembro en los últimos `days` días. */
export async function callsByMember(days = 30): Promise<Record<string, number>> {
  const since = Timestamp.fromDate(new Date(Date.now() - days * 86_400_000));
  const snap = await getDocs(query(collectionGroup(db, "activities"), where("at", ">=", since)));
  const out: Record<string, number> = {};
  snap.forEach((d) => {
    const a = d.data();
    if (a.type === "llamada") out[a.byUid] = (out[a.byUid] ?? 0) + 1;
  });
  return out;
}

// ============================================================
// Fase 2 — presupuestos y comisiones
// ============================================================

function toQuote(id: string, leadId: string, d: DocumentData): Quote {
  return {
    id,
    leadId,
    company: d.company ?? "",
    status: d.status,
    brief: d.brief ?? "",
    requestedBy: d.requestedBy ?? null,
    requestedByName: d.requestedByName ?? "",
    title: d.title ?? "",
    items: Array.isArray(d.items) ? d.items : [],
    amount: typeof d.amount === "number" ? d.amount : null,
    link: d.link ?? "",
    validUntil: date(d.validUntil),
    payments: (Array.isArray(d.payments) ? d.payments : []).map((p: DocumentData) => ({
      id: p.id,
      label: p.label ?? "",
      amount: p.amount ?? 0,
      dueAt: date(p.dueAt),
      paidAt: date(p.paidAt),
    })),
    createdAt: date(d.createdAt),
  };
}

const byNewest = (a: Quote, b: Quote) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);

/** Presupuestos de un lead (admin y closer del lead). */
export function watchLeadQuotes(leadId: string, cb: (q: Quote[]) => void, onError: () => void) {
  return onSnapshot(
    collection(db, "leads", leadId, "quotes"),
    (snap) => cb(snap.docs.map((d) => toQuote(d.id, leadId, d.data(EST))).sort(byNewest)),
    onError,
  );
}

/** Todos los presupuestos (solo admin). */
export function watchAllQuotes(cb: (q: Quote[]) => void) {
  return onSnapshot(collectionGroup(db, "quotes"), (snap) =>
    cb(snap.docs.map((d) => toQuote(d.id, d.ref.parent.parent!.id, d.data(EST))).sort(byNewest)),
  );
}

/** El closer pide presupuesto: queda como solicitud para que el admin lo prepare. */
export async function requestQuote(me: Member, lead: Lead, brief: string) {
  const leadRef = doc(db, "leads", lead.id);
  const batch = writeBatch(db);
  batch.set(doc(collection(leadRef, "quotes")), {
    leadId: lead.id,
    company: lead.company,
    status: "solicitado",
    brief: brief.trim(),
    requestedBy: me.uid,
    requestedByName: me.name,
    title: "",
    items: [],
    amount: null,
    link: "",
    validUntil: null,
    payments: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(collection(leadRef, "activities")), activityDoc(me, "nota", "Presupuesto solicitado"));
  batch.update(leadRef, { lastActivityAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function getQuoteAdmin(quoteId: string): Promise<QuoteAdmin | null> {
  const snap = await getDoc(doc(db, "quoteAdmin", quoteId));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { cost: typeof d.cost === "number" ? d.cost : null, notes: d.notes ?? "", split: d.split ?? [] };
}

const payOut = (p: Payment) => ({ id: p.id, label: p.label.trim(), amount: p.amount, dueAt: ts(p.dueAt), paidAt: ts(p.paidAt) });
const rank = (id: string) => STATUSES.findIndex((s) => s.id === id);

/**
 * Guarda un presupuesto (solo admin) y deja todo coherente en una sola operación:
 * datos internos, estado del lead, historial y comisiones.
 * `quote.id` vacío = presupuesto nuevo.
 */
export async function saveQuote(me: Member, lead: Lead, quote: Quote, admin: QuoteAdmin, before: QuoteStatus | null) {
  const leadRef = doc(db, "leads", lead.id);
  const ref = quote.id ? doc(leadRef, "quotes", quote.id) : doc(collection(leadRef, "quotes"));
  const saved: Quote = { ...quote, id: ref.id, leadId: lead.id, company: lead.company };
  const batch = writeBatch(db);

  batch.set(
    ref,
    {
      leadId: lead.id,
      company: lead.company,
      status: saved.status,
      brief: saved.brief,
      requestedBy: saved.requestedBy,
      requestedByName: saved.requestedByName,
      title: saved.title.trim(),
      items: saved.items.map((i) => ({ concept: i.concept.trim(), amount: i.amount })),
      amount: saved.amount,
      link: safeUrl(saved.link),
      validUntil: ts(saved.validUntil),
      payments: saved.payments.map(payOut),
      updatedAt: serverTimestamp(),
      ...(quote.id ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
  batch.set(doc(db, "quoteAdmin", ref.id), { leadId: lead.id, cost: admin.cost, notes: admin.notes.trim(), split: admin.split });

  // El lead acompaña al presupuesto: enviado -> «Presupuesto enviado», aceptado -> «Ganado».
  if (saved.status !== before) {
    let next: StatusId | null = null;
    if (saved.status === "aceptado" && lead.status !== "ganado") next = "ganado";
    if (saved.status === "enviado" && rank(lead.status) < rank("presupuesto_enviado")) next = "presupuesto_enviado";
    const note = `Presupuesto «${saved.title.trim() || "sin título"}»: ${QUOTE_STATUSES[saved.status].toLowerCase()}`;
    batch.set(doc(collection(leadRef, "activities")), activityDoc(me, "estado", next ? `${note} · ${statusLabel(lead.status)} → ${statusLabel(next)}` : note));
    batch.update(leadRef, {
      ...(next ? { status: next, lostReason: "" } : {}),
      ...(next === "ganado" ? { wonAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
    });
  }

  // Comisiones: se recalculan a partir de los hitos de cobro y del reparto.
  // Las ya pagadas no se tocan nunca.
  const existing = quote.id ? await getDocs(query(collection(db, "commissions"), where("quoteId", "==", quote.id))) : null;
  const paid = new Set<string>();
  existing?.forEach((d) => { if (d.data().status === "pagada") paid.add(d.id); });
  const wanted = expectedCommissions(saved, admin.split);
  const wantedIds = new Set(wanted.map((c) => c.id));
  existing?.forEach((d) => { if (!wantedIds.has(d.id) && !paid.has(d.id)) batch.delete(d.ref); });
  for (const c of wanted) {
    if (paid.has(c.id)) continue;
    const { id, dueAt, accruedAt, ...rest } = c;
    batch.set(doc(db, "commissions", id), { ...rest, dueAt: ts(dueAt), accruedAt: ts(accruedAt), paidAt: null, updatedAt: serverTimestamp() });
  }

  await batch.commit();
  return ref.id;
}

export async function deleteQuote(quote: Quote) {
  const existing = await getDocs(query(collection(db, "commissions"), where("quoteId", "==", quote.id)));
  if (existing.docs.some((d) => d.data().status === "pagada"))
    throw new Error("Este presupuesto tiene comisiones ya pagadas y no se puede borrar.");
  const batch = writeBatch(db);
  existing.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "quoteAdmin", quote.id));
  batch.delete(doc(db, "leads", quote.leadId, "quotes", quote.id));
  await batch.commit();
}

function toCommission(id: string, d: DocumentData): Commission {
  return {
    id,
    uid: d.uid,
    leadId: d.leadId,
    quoteId: d.quoteId,
    paymentId: d.paymentId,
    slot: d.slot,
    company: d.company ?? "",
    quoteTitle: d.quoteTitle ?? "",
    paymentLabel: d.paymentLabel ?? "",
    pct: d.pct ?? 0,
    base: d.base ?? 0,
    amount: d.amount ?? 0,
    status: d.status,
    dueAt: date(d.dueAt),
    accruedAt: date(d.accruedAt),
    paidAt: date(d.paidAt),
  };
}

/** Admin: todas las comisiones. El resto: solo las suyas. */
export function watchCommissions(me: Member, cb: (c: Commission[]) => void, onError: () => void) {
  const col = collection(db, "commissions");
  const q = me.role === "admin" ? col : query(col, where("uid", "==", me.uid));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => toCommission(d.id, d.data(EST)))), onError);
}

/** Marca como pagadas al comercial las comisiones indicadas (deben estar devengadas). */
export async function payCommissions(list: Commission[]) {
  const batch = writeBatch(db);
  list
    .filter((c) => c.status === "devengada")
    .forEach((c) => batch.update(doc(db, "commissions", c.id), { status: "pagada", paidAt: serverTimestamp() }));
  await batch.commit();
}

export const unpayCommission = (c: Commission) =>
  updateDoc(doc(db, "commissions", c.id), { status: "devengada", paidAt: null });

export function watchSettings(cb: (s: CommissionSettings) => void) {
  return onSnapshot(doc(db, "settings", "commissions"), (snap) => {
    const d = snap.data();
    cb({ byRole: { ...DEFAULT_SETTINGS.byRole, ...(d?.byRole ?? {}) }, byUser: d?.byUser ?? {} });
  });
}

export const saveSettings = (s: CommissionSettings) => setDoc(doc(db, "settings", "commissions"), s);

// ============================================================
// Fase 3 — gastos (solo admin)
// ============================================================

export function watchExpenses(cb: (e: Expense[]) => void, onError: () => void) {
  return onSnapshot(
    collection(db, "expenses"),
    (snap) =>
      cb(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            date: date(x.date) ?? new Date(),
            concept: x.concept ?? "",
            category: x.category ?? "Otros",
            amount: x.amount ?? 0,
            monthly: x.monthly === true,
            endDate: date(x.endDate),
          };
        }),
      ),
    onError,
  );
}

/** Crea o actualiza un gasto. `id` vacío = nuevo. */
export function saveExpense(e: Expense) {
  const ref = e.id ? doc(db, "expenses", e.id) : doc(collection(db, "expenses"));
  return setDoc(ref, {
    date: Timestamp.fromDate(e.date),
    concept: e.concept.trim(),
    category: e.category,
    amount: e.amount,
    monthly: e.monthly,
    endDate: e.monthly ? ts(e.endDate) : null,
    updatedAt: serverTimestamp(),
  });
}

export const deleteExpense = (id: string) => deleteDoc(doc(db, "expenses", id));
