// Prueba las reglas de firestore.rules contra el emulador.
// Uso:  npm run emulators   (en otra terminal)   y luego   npm run test:rules
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth, connectAuthEmulator, createUserWithEmailAndPassword, sendEmailVerification, applyActionCode,
} from "firebase/auth";
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch,
  collection, collectionGroup, query, where, serverTimestamp,
} from "firebase/firestore";

const PROJECT = "demo-asdev";
const AUTH = "http://127.0.0.1:9099";
const FS = "http://127.0.0.1:8085";
const run = Date.now().toString(36);
const phone = `6${String(Date.now()).slice(-8)}`;
let passed = 0;
let failed = 0;

async function ok(name, p) {
  try { await p; passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name} — debería permitirse: ${e.code ?? e.message}`); }
}
async function denied(name, p) {
  try { await p; failed++; console.log(`  ✗ ${name} — debería denegarse`); }
  catch (e) {
    if (e.code === "permission-denied") { passed++; console.log(`  ✓ ${name}`); }
    else { failed++; console.log(`  ✗ ${name} — error inesperado: ${e.code ?? e.message}`); }
  }
}

/** Escritura saltándose las reglas (solo existe en el emulador). */
async function seed(path, fields) {
  const r = await fetch(`${FS}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  if (!r.ok) throw new Error(`seed ${path}: ${r.status}`);
}

const apps = [];
async function person(label, { verify = true } = {}) {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT }, `${label}-${run}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, AUTH, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8085);
  const email = `${label}-${run}@example.test`;
  const { user } = await createUserWithEmailAndPassword(auth, email, `pw-${run}-${label}`);
  if (verify) {
    await sendEmailVerification(user);
    const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json();
    await applyActionCode(auth, oobCodes.filter((c) => c.email === email).pop().oobCode);
    await user.reload();
    await user.getIdToken(true);
  }
  return { db, uid: user.uid, email, label };
}

/** Alta tal como la hace el panel: perfil + invitación reclamada en un lote. */
function register(p, role, extra = {}) {
  const b = writeBatch(p.db);
  b.set(doc(p.db, "users", p.uid), { name: p.label, role, active: true, createdAt: serverTimestamp(), ...extra });
  b.update(doc(p.db, "invites", p.email), { uid: p.uid, usedAt: serverTimestamp() });
  return b.commit();
}
const invite = (admin, p, role) =>
  setDoc(doc(admin.db, "invites", p.email), { role, name: p.label, uid: null, usedAt: null, createdAt: serverTimestamp() });

function lead(p, over = {}) {
  const roles = { createdBy: p.uid, coldCallerId: null, setterId: null, closerId: null, ...over };
  const participants = [...new Set([roles.createdBy, roles.coldCallerId, roles.setterId, roles.closerId].filter(Boolean))];
  return { company: "Clínica Prueba", status: "nuevo", participants, phone: `+34 ${phone}`, keys: [`p_${phone}`], calls: 0, ...roles };
}

console.log("\nAcceso e invitaciones");
const admin = await person("admin");
const closer = await person("closer");
const setter = await person("setter");
const caller = await person("caller");
const intruso = await person("intruso");
const sinVerificar = await person("sinverificar", { verify: false });

await seed(`invites/${admin.email}`, { role: { stringValue: "admin" }, name: { stringValue: "Admin" } });
await ok("el primer admin entra con una invitación creada a mano", register(admin, "admin"));
await denied("sin invitación no se puede crear perfil",
  setDoc(doc(intruso.db, "users", intruso.uid), { name: "x", role: "admin", active: true, createdAt: serverTimestamp() }));
await ok("el admin invita a closer", invite(admin, closer, "closer"));
await ok("el admin invita a setter", invite(admin, setter, "setter"));
await ok("el admin invita a cold caller", invite(admin, caller, "cold_caller"));
await ok("el admin invita a un email sin verificar", invite(admin, sinVerificar, "closer"));
await denied("un invitado no puede darse un rol distinto al de su invitación", register(caller, "admin"));
await denied("con el email sin verificar no se puede entrar", register(sinVerificar, "closer"));
await ok("closer se registra", register(closer, "closer"));
await ok("setter se registra", register(setter, "setter"));
await ok("cold caller se registra", register(caller, "cold_caller"));
await denied("nadie cambia su propio rol", updateDoc(doc(caller.db, "users", caller.uid), { role: "admin" }));
await denied("un comercial no ve las invitaciones", getDocs(collection(closer.db, "invites")));
await denied("un comercial no puede invitar", invite(closer, intruso, "closer"));
await denied("un intruso no ve el equipo", getDocs(collection(intruso.db, "users")));
await ok("un comercial ve los nombres del equipo", getDocs(collection(closer.db, "users")));

console.log("\nLeads");
const L = doc(caller.db, "leads", `lead-${run}`);
await denied("un cold caller no puede ponerse de closer", setDoc(L, lead(caller, { closerId: caller.uid })));
await denied("un cold caller no crea leads en estados avanzados",
  setDoc(L, { ...lead(caller, { coldCallerId: caller.uid }), status: "ganado" }));
await denied("no se puede crear un lead a nombre de otro", setDoc(L, lead(closer, { closerId: closer.uid })));
{
  const b = writeBatch(caller.db);
  b.set(L, lead(caller, { coldCallerId: caller.uid }));
  b.set(doc(caller.db, "leadKeys", `p_${phone}`), { leadId: L.id, createdAt: serverTimestamp() });
  b.set(doc(collection(L, "activities")), { type: "estado", note: "Lead creado", byUid: caller.uid, byName: caller.label, result: null, at: serverTimestamp() });
  await ok("el cold caller crea su lead con clave e historial", b.commit());
}
await ok("el cold caller lee su lead", getDoc(L));
await denied("el closer no ve un lead ajeno", getDoc(doc(closer.db, "leads", L.id)));
await denied("un comercial no puede listar todos los leads", getDocs(collection(closer.db, "leads")));
{
  const snap = await getDocs(query(collection(closer.db, "leads"), where("participants", "array-contains", closer.uid)));
  await ok("la consulta «mis leads» funciona y no trae ajenos", snap.size === 0 ? Promise.resolve() : Promise.reject(new Error("trae leads ajenos")));
}
{
  const hit = await getDoc(doc(closer.db, "leadKeys", `p_${phone}`));
  await ok("el closer detecta el duplicado sin ver el lead", hit.exists() ? Promise.resolve() : Promise.reject(new Error("no lo detecta")));
}
await denied("no se pueden listar las claves de duplicados", getDocs(collection(closer.db, "leadKeys")));
await denied("no se puede reservar una clave para un lead ajeno",
  setDoc(doc(closer.db, "leadKeys", `e_x-${run}`), { leadId: L.id, createdAt: serverTimestamp() }));
await ok("el cold caller pasa a contactado", updateDoc(L, { status: "contactado" }));
await denied("no se puede reservar una clave que el lead no declara",
  setDoc(doc(caller.db, "leadKeys", `e_victima-${run}`), { leadId: L.id, createdAt: serverTimestamp() }));
await denied("un lead no puede declarar claves que no salen de sus datos", updateDoc(L, { keys: [`p_${phone}`, "e_victima@empresa.es"] }));
await ok("un lead declara la clave de su propio email", updateDoc(L, { email: `a-${run}@clinica-${run}.es`, keys: [`p_${phone}`, `e_a-${run}@clinica-${run}.es`, `d_clinica-${run}.es`] }));
await denied("un lead no puede declarar más de 4 claves", updateDoc(L, { keys: ["a", "b", "c", "d", "e"] }));
await denied("el cold caller no puede agendar la llamada de venta", updateDoc(L, { status: "llamada_agendada" }));
await denied("el cold caller no puede asignar closer",
  updateDoc(L, { closerId: closer.uid, participants: [caller.uid, closer.uid] }));
await denied("el cold caller no puede colar a alguien en participantes", updateDoc(L, { participants: [caller.uid, intruso.uid] }));
await denied("el setter no toca un lead en el que no participa", updateDoc(doc(setter.db, "leads", L.id), { status: "cualificado" }));
await denied("un comercial no puede borrar leads", deleteDoc(L));

await ok("el admin asigna setter", updateDoc(doc(admin.db, "leads", L.id), { setterId: setter.uid, participants: [caller.uid, setter.uid] }));
const LS = doc(setter.db, "leads", L.id);
await ok("el setter ya ve el lead", getDoc(LS));
await denied("el setter no puede ponerse de closer", updateDoc(LS, { closerId: setter.uid, participants: [caller.uid, setter.uid] }));
await ok("el setter asigna closer y agenda la llamada",
  updateDoc(LS, { closerId: closer.uid, participants: [caller.uid, setter.uid, closer.uid], status: "llamada_agendada", callAt: new Date() }));
await denied("el setter no puede marcar ganado", updateDoc(LS, { status: "ganado" }));
const LC = doc(closer.db, "leads", L.id);
await ok("el closer registra una llamada",
  setDoc(doc(collection(LC, "activities")), { type: "llamada", result: "contesta", note: "", byUid: closer.uid, byName: closer.label, at: serverTimestamp() }));
await denied("no se puede registrar actividad a nombre de otro",
  setDoc(doc(collection(LC, "activities")), { type: "nota", result: null, note: "", byUid: setter.uid, byName: closer.label, at: serverTimestamp() }));
await denied("no se puede firmar una actividad con otro nombre",
  setDoc(doc(collection(LC, "activities")), { type: "nota", result: null, note: "", byUid: closer.uid, byName: "Otro", at: serverTimestamp() }));
await denied("no se puede falsear la fecha de una actividad",
  setDoc(doc(collection(LC, "activities")), { type: "nota", result: null, note: "", byUid: closer.uid, byName: closer.label, at: new Date(2020, 0, 1) }));
await denied("no se puede inflar el contador de llamadas", updateDoc(LC, { calls: 50 }));
await ok("el closer marca ganado", updateDoc(LC, { status: "ganado" }));
await denied("el cold caller no puede sacar un lead de una fase superior", updateDoc(doc(caller.db, "leads", L.id), { status: "perdido" }));
await denied("el setter no puede deshacer un ganado", updateDoc(LS, { status: "contactado" }));
await denied("el closer no puede reasignar el lead", updateDoc(LC, { closerId: null, participants: [caller.uid, setter.uid] }));
await ok("el cold caller ve el historial de su lead", getDocs(collection(L, "activities")));
await denied("un intruso no ve el historial", getDocs(collection(doc(intruso.db, "leads", L.id), "activities")));

console.log("\nPresupuestos y comisiones");
const req = (p, over = {}) => ({
  leadId: L.id, company: "Clínica Prueba", status: "solicitado", brief: "Reservas online", requestedBy: p.uid,
  requestedByName: p.label, title: "", items: [], amount: null, link: "", validUntil: null, payments: [],
  createdAt: serverTimestamp(), ...over,
});
const Q = doc(collection(LC, "quotes"), `q-${run}`);
await ok("el closer solicita presupuesto", setDoc(Q, req(closer)));
await denied("el closer no puede crear un presupuesto con importe",
  setDoc(doc(collection(LC, "quotes")), req(closer, { status: "aceptado", amount: 9000 })));
await denied("una solicitud no puede traer enlace", setDoc(doc(collection(LC, "quotes")), req(closer, { link: "javascript:alert(1)" })));
await denied("una solicitud no puede firmarse con otro nombre", setDoc(doc(collection(LC, "quotes")), req(closer, { requestedByName: "Otro" })));
await denied("ni el admin puede guardar un enlace que no sea http(s)",
  setDoc(doc(collection(doc(admin.db, "leads", L.id), "quotes")), req(admin, { status: "borrador", link: "javascript:alert(1)" })));
await denied("el setter no puede solicitar presupuesto", setDoc(doc(collection(LS, "quotes")), req(setter)));
await ok("el closer ve los presupuestos de su lead", getDocs(collection(LC, "quotes")));
await denied("el setter no ve los presupuestos", getDocs(collection(LS, "quotes")));
await denied("el closer no puede modificar un presupuesto", updateDoc(Q, { status: "aceptado", amount: 1 }));
await denied("el closer no puede listar todos los presupuestos", getDocs(collectionGroup(closer.db, "quotes")));
await ok("el admin prepara y acepta el presupuesto",
  updateDoc(doc(admin.db, "leads", L.id, "quotes", Q.id), { status: "aceptado", title: "Reservas", amount: 4000 }));
await ok("el admin lista todos los presupuestos", getDocs(collectionGroup(admin.db, "quotes")));
await ok("el admin guarda coste y reparto", setDoc(doc(admin.db, "quoteAdmin", Q.id), { cost: 1000, notes: "", split: [] }));
await denied("el closer no ve coste ni reparto", getDoc(doc(closer.db, "quoteAdmin", Q.id)));
await denied("el closer no ve los porcentajes por defecto", getDoc(doc(closer.db, "settings", "commissions")));
const C = `c-${run}`;
const com = (uid, amount) => ({ uid, leadId: L.id, quoteId: Q.id, paymentId: "p1", slot: "closerId", pct: 10, base: 4000, amount, status: "devengada" });
await ok("el admin crea la comisión del closer", setDoc(doc(admin.db, "commissions", C), com(closer.uid, 400)));
await ok("el admin crea la comisión del setter", setDoc(doc(admin.db, "commissions", `${C}-s`), com(setter.uid, 200)));
{
  const snap = await getDocs(query(collection(closer.db, "commissions"), where("uid", "==", closer.uid)));
  await ok("el closer ve solo sus comisiones", snap.size === 1 ? Promise.resolve() : Promise.reject(new Error(`ve ${snap.size}`)));
}
await denied("el closer no ve la comisión del setter", getDoc(doc(closer.db, "commissions", `${C}-s`)));
await denied("un comercial no puede listar todas las comisiones", getDocs(collection(closer.db, "commissions")));
await denied("el closer no puede subirse la comisión", updateDoc(doc(closer.db, "commissions", C), { amount: 4000 }));
await denied("el closer no puede marcarse una comisión como pagada", updateDoc(doc(closer.db, "commissions", C), { status: "pagada" }));
await denied("el closer no puede crearse comisiones", setDoc(doc(closer.db, "commissions", `x-${run}`), com(closer.uid, 999)));
await ok("el admin marca la comisión como pagada", updateDoc(doc(admin.db, "commissions", C), { status: "pagada" }));

await ok("el admin registra un gasto", setDoc(doc(admin.db, "expenses", `e-${run}`), { concept: "Radar Closer", amount: 49, date: new Date() }));
await denied("un comercial no ve los gastos", getDocs(collection(closer.db, "expenses")));
await denied("un comercial no puede registrar gastos", setDoc(doc(closer.db, "expenses", `x-${run}`), { concept: "x", amount: 1, date: new Date() }));

console.log("\nAdmin y bajas");
await ok("el admin lista todos los leads", getDocs(collection(admin.db, "leads")));
await ok("el admin desactiva al cold caller", updateDoc(doc(admin.db, "users", caller.uid), { active: false }));
await denied("un usuario desactivado deja de ver sus leads", getDoc(L));
await denied("un usuario desactivado no puede reactivarse", updateDoc(doc(caller.db, "users", caller.uid), { active: true }));
await ok("el admin borra el lead", deleteDoc(doc(admin.db, "leads", L.id)));

console.log(`\n${passed} correctas, ${failed} fallidas\n`);
await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(failed ? 1 : 0);
