import { useEffect, useState } from "preact/hooks";
import { callsByMember, createInvite, deleteInvite, setMemberActive, setMemberRole, watchInvites } from "./api";
import { isClosed, ROLES, type Invite, type Lead, type Member, type Role } from "./model";

const ROLE_IDS = Object.keys(ROLES) as Role[];

export function Team({ me, members, leads }: { me: Member; members: Member[]; leads: Lead[] }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [calls, setCalls] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("closer");

  useEffect(() => watchInvites(setInvites), []);
  useEffect(() => {
    callsByMember(30).then(setCalls).catch((e) => console.error(e));
  }, []);

  const guard = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error && !("code" in e) ? e.message : "No se ha podido guardar el cambio.");
    }
  };

  const invite = (e: Event) => {
    e.preventDefault();
    void guard(async () => {
      await createInvite(email, name, role);
      setEmail("");
      setName("");
    });
  };

  const emailOf = (uid: string) => invites.find((i) => i.uid === uid)?.email ?? "";
  const pending = invites.filter((i) => !i.uid);
  const sorted = [...members].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  return (
    <div class="p-team">
      {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}

      <section>
        <h2>Equipo</h2>
        <div class="tablewrap">
          <table>
            <thead>
              <tr><th>Nombre</th><th>Rol</th><th>Leads abiertos</th><th>Ganados</th><th>Perdidos</th><th>Llamadas (30 días)</th><th>Acceso</th></tr>
            </thead>
            <tbody>
              {sorted.map((m) => {
                const mine = leads.filter((l) => l.participants.includes(m.uid));
                const self = m.uid === me.uid;
                return (
                  <tr key={m.uid} class={m.active ? "" : "is-off"}>
                    <td>{m.name}<small class="p-sub">{emailOf(m.uid)}</small></td>
                    <td>
                      <select value={m.role} disabled={self} aria-label={`Rol de ${m.name}`}
                        onChange={(e) => void guard(() => setMemberRole(m.uid, e.currentTarget.value as Role))}>
                        {ROLE_IDS.map((r) => <option value={r}>{ROLES[r]}</option>)}
                      </select>
                    </td>
                    <td>{mine.filter((l) => !isClosed(l.status)).length}</td>
                    <td>{mine.filter((l) => l.status === "ganado").length}</td>
                    <td>{mine.filter((l) => l.status === "perdido").length}</td>
                    <td>{calls[m.uid] ?? 0}</td>
                    <td>
                      {self ? "Tú" : (
                        <button class="p-link" onClick={() => void guard(() => setMemberActive(m.uid, !m.active))}>
                          {m.active ? "Desactivar" : "Reactivar"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Invitar a alguien</h2>
        <p class="p-muted">
          El panel no envía el email: avisa tú a la persona de que entre en <strong>asdev.es/panel</strong>, pulse
          «Tengo una invitación» y se registre con este mismo email.
        </p>
        <form class="p-form p-form--row" onSubmit={invite}>
          <label>Email<input type="email" required value={email} onInput={(e) => setEmail(e.currentTarget.value)} /></label>
          <label>Nombre<input value={name} maxLength={80} onInput={(e) => setName(e.currentTarget.value)} /></label>
          <label>Rol
            <select value={role} onChange={(e) => setRole(e.currentTarget.value as Role)}>
              {ROLE_IDS.map((r) => <option value={r}>{ROLES[r]}</option>)}
            </select>
          </label>
          <button class="btn btn--primary">Invitar</button>
        </form>

        {pending.length > 0 && (
          <div class="tablewrap">
            <table>
              <thead><tr><th>Invitación pendiente</th><th>Nombre</th><th>Rol</th><th></th></tr></thead>
              <tbody>
                {pending.map((i) => (
                  <tr key={i.email}>
                    <td>{i.email}</td><td>{i.name}</td><td>{ROLES[i.role]}</td>
                    <td><button class="p-link p-link--danger" onClick={() => void guard(() => deleteInvite(i.email))}>Anular</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
