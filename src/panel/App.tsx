import { useEffect, useState } from "preact/hooks";
import { configured } from "./firebase";
import {
  authError,
  refreshSession,
  resendVerification,
  resetPassword,
  signIn,
  signOut,
  signUp,
  watchLeads,
  watchMembers,
  watchSession,
  type Session,
} from "./api";
import { ROLES, type Lead, type Member } from "./model";
import { Leads } from "./Leads";
import { Team } from "./Team";
import { QuotesView } from "./Quotes";
import { Commissions } from "./Commissions";
import { FinanceView } from "./Finance";

export default function App() {
  const [session, setSession] = useState<Session>({ state: "loading" });
  useEffect(() => (configured ? watchSession(setSession) : undefined), []);

  if (!configured)
    return (
      <Gate title="Panel sin configurar">
        <p>Faltan las variables <code>PUBLIC_PANEL_FIREBASE_*</code> en el entorno. Consulta <code>PANEL.md</code>.</p>
      </Gate>
    );

  switch (session.state) {
    case "loading":
      return <Gate title="Cargando…" />;
    case "out":
      return <AuthForm />;
    case "unverified":
      return <Verify email={session.email} />;
    case "no-invite":
      return (
        <Gate title="Sin invitación">
          <p>
            No hay ninguna invitación pendiente para <strong>{session.email}</strong>. Pide a AsDev que te invite con
            este email exacto.
          </p>
          <button class="btn btn--ghost" onClick={signOut}>Salir</button>
        </Gate>
      );
    case "inactive":
      return (
        <Gate title="Acceso desactivado">
          <p>Tu acceso al panel está desactivado. Si crees que es un error, contacta con AsDev.</p>
          <button class="btn btn--ghost" onClick={signOut}>Salir</button>
        </Gate>
      );
    case "error":
      return (
        <Gate title="Algo ha fallado">
          <p>{session.message}</p>
          <button class="btn btn--primary" onClick={refreshSession}>Reintentar</button>
        </Gate>
      );
    case "ok":
      return <Shell me={session.me} />;
  }
}

function Gate({ title, children }: { title: string; children?: preact.ComponentChildren }) {
  return (
    <div class="p-gate">
      <div class="p-gate__box">
        <p class="p-logo">AsDev <span>panel comercial</span></p>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "login") await signIn(email, password);
      else if (mode === "signup") await signUp(name, email, password);
      else {
        await resetPassword(email);
        setMsg({ kind: "ok", text: "Si el email tiene cuenta, recibirás un enlace para cambiar la contraseña." });
      }
    } catch (err) {
      setMsg({ kind: "error", text: authError(err) });
    }
    setBusy(false);
  };

  const titles = { login: "Entrar", signup: "Crear mi acceso", reset: "Recuperar contraseña" };
  const go = (m: typeof mode) => () => { setMode(m); setMsg(null); };

  return (
    <Gate title={titles[mode]}>
      {mode === "signup" && <p class="p-muted">Usa el mismo email al que te han invitado.</p>}
      <form class="p-form" onSubmit={submit}>
        {mode === "signup" && (
          <label>Nombre<input required maxLength={80} value={name} onInput={(e) => setName(e.currentTarget.value)} autocomplete="name" /></label>
        )}
        <label>Email<input type="email" required value={email} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" /></label>
        {mode !== "reset" && (
          <label>Contraseña
            <input type="password" required minLength={6} value={password} onInput={(e) => setPassword(e.currentTarget.value)}
              autocomplete={mode === "login" ? "current-password" : "new-password"} />
          </label>
        )}
        {msg && <p class={`p-msg p-msg--${msg.kind}`} role="alert">{msg.text}</p>}
        <button class="btn btn--primary" disabled={busy}>{busy ? "Un momento…" : titles[mode]}</button>
      </form>
      <div class="p-gate__links">
        {mode !== "login" && <button class="p-link" onClick={go("login")}>Ya tengo acceso</button>}
        {mode !== "signup" && <button class="p-link" onClick={go("signup")}>Tengo una invitación</button>}
        {mode === "login" && <button class="p-link" onClick={go("reset")}>He olvidado la contraseña</button>}
      </div>
    </Gate>
  );
}

function Verify({ email }: { email: string }) {
  const [msg, setMsg] = useState("");
  const resend = async () => {
    try {
      await resendVerification();
      setMsg("Email reenviado.");
    } catch (e) {
      setMsg(authError(e));
    }
  };
  return (
    <Gate title="Confirma tu email">
      <p>Te hemos enviado un enlace a <strong>{email}</strong>. Ábrelo y vuelve aquí.</p>
      {msg && <p class="p-msg p-msg--ok">{msg}</p>}
      <div class="btn-row">
        <button class="btn btn--primary" onClick={refreshSession}>Ya lo he confirmado</button>
        <button class="btn btn--ghost" onClick={resend}>Reenviar</button>
      </div>
      <div class="p-gate__links"><button class="p-link" onClick={signOut}>Salir</button></div>
    </Gate>
  );
}

function Shell({ me }: { me: Member }) {
  const [view, setView] = useState<"leads" | "quotes" | "commissions" | "finance" | "team">("leads");
  const [members, setMembers] = useState<Member[]>([]);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => watchMembers(setMembers), []);
  useEffect(
    () => watchLeads(me, setLeads, (e) => { console.error(e); setError("No se han podido cargar los leads."); }),
    [me.uid, me.role],
  );

  return (
    <div class="p-app">
      <header class="p-top">
        <p class="p-logo">AsDev <span>panel comercial</span></p>
        <nav class="p-nav" aria-label="Secciones">
          <button aria-current={view === "leads" ? "page" : undefined} onClick={() => setView("leads")}>Leads</button>
          {me.role === "admin" && (
            <button aria-current={view === "quotes" ? "page" : undefined} onClick={() => setView("quotes")}>Presupuestos</button>
          )}
          <button aria-current={view === "commissions" ? "page" : undefined} onClick={() => setView("commissions")}>Comisiones</button>
          {me.role === "admin" && (
            <button aria-current={view === "finance" ? "page" : undefined} onClick={() => setView("finance")}>Finanzas</button>
          )}
          {me.role === "admin" && (
            <button aria-current={view === "team" ? "page" : undefined} onClick={() => setView("team")}>Equipo</button>
          )}
        </nav>
        <div class="p-user">
          <span>{me.name} <small>{ROLES[me.role]}</small></span>
          <button class="p-link" onClick={signOut}>Salir</button>
        </div>
      </header>
      <main class="p-main">
        {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}
        {leads === null && !error ? (
          <p class="p-muted">Cargando leads…</p>
        ) : view === "commissions" ? (
          <Commissions me={me} members={members} />
        ) : view === "quotes" && me.role === "admin" ? (
          <QuotesView me={me} members={members} leads={leads ?? []} />
        ) : view === "finance" && me.role === "admin" ? (
          <FinanceView me={me} members={members} leads={leads ?? []} />
        ) : view === "team" && me.role === "admin" ? (
          <Team me={me} members={members} leads={leads ?? []} />
        ) : (
          <Leads me={me} members={members} leads={leads ?? []} />
        )}
      </main>
    </div>
  );
}
