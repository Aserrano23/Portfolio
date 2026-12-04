import { useEffect, useState } from "preact/hooks";
import { payCommissions, saveSettings, unpayCommission, watchCommissions, watchSettings } from "./api";
import {
  COMMISSION_STATUSES,
  DEFAULT_SETTINGS,
  fmtDate,
  money,
  ROLES,
  SLOT_LABEL,
  sum,
  type Commission,
  type CommissionSettings,
  type CommissionStatus,
  type Member,
} from "./model";
import { Stat } from "./Quotes";

const total = (list: Commission[], st: CommissionStatus) => sum(list.filter((c) => c.status === st).map((c) => c.amount));
const when = (c: Commission) => (c.status === "pagada" ? c.paidAt : c.status === "devengada" ? c.accruedAt : c.dueAt);

export function Commissions({ me, members }: { me: Member; members: Member[] }) {
  const [all, setAll] = useState<Commission[] | null>(null);
  const [who, setWho] = useState("");
  const [error, setError] = useState("");
  const isAdmin = me.role === "admin";

  useEffect(() => watchCommissions(me, setAll, () => setError("No se han podido cargar las comisiones.")), [me.uid, me.role]);

  const guard = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError("No se ha podido guardar el cambio.");
    }
  };

  if (error && !all) return <p class="p-msg p-msg--error" role="alert">{error}</p>;
  if (!all) return <p class="p-muted">Cargando comisiones…</p>;

  const nameOf = (uid: string) => members.find((m) => m.uid === uid)?.name ?? "—";
  const shown = all
    .filter((c) => !who || c.uid === who)
    .sort((a, b) => (when(b)?.getTime() ?? 0) - (when(a)?.getTime() ?? 0));
  const people = [...new Set(all.map((c) => c.uid))];

  return (
    <div class="p-team">
      {error && <p class="p-msg p-msg--error" role="alert">{error}</p>}
      <div class="p-stats">
        <Stat label="Prevista (cliente aún no ha pagado)" value={money(total(shown, "prevista"))} />
        <Stat label={isAdmin ? "Devengada, por pagar" : "Devengada, pendiente de cobro"} value={money(total(shown, "devengada"))} />
        <Stat label={isAdmin ? "Pagada" : "Cobrada"} value={money(total(shown, "pagada"))} />
      </div>

      {isAdmin && people.length > 0 && (
        <section>
          <h2>Por persona</h2>
          <div class="tablewrap">
            <table>
              <thead><tr><th>Nombre</th><th>Prevista</th><th>Devengada</th><th>Pagada</th><th></th></tr></thead>
              <tbody>
                {people.map((uid) => {
                  const mine = all.filter((c) => c.uid === uid);
                  const due = mine.filter((c) => c.status === "devengada");
                  return (
                    <tr key={uid}>
                      <td>{nameOf(uid)}</td>
                      <td>{money(total(mine, "prevista"))}</td>
                      <td>{money(total(mine, "devengada"))}</td>
                      <td>{money(total(mine, "pagada"))}</td>
                      <td>
                        {due.length > 0 && (
                          <button class="p-link"
                            onClick={() => {
                              if (confirm(`¿Marcar como pagados ${money(sum(due.map((c) => c.amount)))} a ${nameOf(uid)}?`)) void guard(() => payCommissions(due));
                            }}>
                            Marcar pagado lo devengado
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
      )}

      <section>
        <div class="p-block__head">
          <h2>{isAdmin ? "Detalle" : "Mis comisiones"}</h2>
          {isAdmin && people.length > 1 && (
            <select class="p-auto" value={who} onChange={(e) => setWho(e.currentTarget.value)} aria-label="Filtrar por persona">
              <option value="">Todo el equipo</option>
              {people.map((uid) => <option value={uid}>{nameOf(uid)}</option>)}
            </select>
          )}
        </div>
        {shown.length === 0 ? (
          <div class="p-empty">
            <h2>Aún no hay comisiones</h2>
            <p>Aparecen cuando se acepta un presupuesto de un lead {isAdmin ? "con comerciales asignados" : "en el que participas"}.</p>
          </div>
        ) : (
          <div class="tablewrap">
            <table>
              <thead>
                <tr>{isAdmin && <th>Persona</th>}<th>Cliente</th><th>Hito</th><th>Papel</th><th>Base</th><th>%</th><th>Comisión</th><th>Estado</th><th>Fecha</th>{isAdmin && <th></th>}</tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    {isAdmin && <td>{nameOf(c.uid)}</td>}
                    <td>{c.company}<small class="p-sub">{c.quoteTitle}</small></td>
                    <td>{c.paymentLabel}</td>
                    <td>{SLOT_LABEL[c.slot]}</td>
                    <td>{money(c.base)}</td>
                    <td>{c.pct} %</td>
                    <td><strong>{money(c.amount)}</strong></td>
                    <td><span class={`p-tag p-tag--c-${c.status}`}>{COMMISSION_STATUSES[c.status]}</span></td>
                    <td>{fmtDate(when(c))}</td>
                    {isAdmin && (
                      <td>
                        {c.status === "devengada" && <button class="p-link" onClick={() => void guard(() => payCommissions([c]))}>Marcar pagada</button>}
                        {c.status === "pagada" && <button class="p-link" onClick={() => void guard(() => unpayCommission(c))}>Deshacer pago</button>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isAdmin && (
          <p class="p-muted p-small">
            Una comisión pasa a «Devengada» cuando el cliente paga ese hito, y a «Pagada» cuando AsDev te la abona.
          </p>
        )}
      </section>

      {isAdmin && <Defaults members={members} guard={guard} />}
    </div>
  );
}

function Defaults({ members, guard }: { members: Member[]; guard: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [s, setS] = useState<CommissionSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  useEffect(() => watchSettings(setS), []);

  const team = members.filter((m) => m.role !== "admin" && m.active);
  const setUser = (uid: string, v: string) => {
    const byUser = { ...s.byUser };
    if (v === "") delete byUser[uid];
    else byUser[uid] = Number(v);
    setS({ ...s, byUser });
  };
  const submit = (e: Event) => {
    e.preventDefault();
    void guard(async () => {
      await saveSettings(s);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  return (
    <section>
      <h2>Porcentajes por defecto</h2>
      <p class="p-muted">
        Es lo que se propone al preparar un presupuesto; en cada uno puedes cambiarlo. No afecta a los ya guardados.
      </p>
      <form class="p-form" onSubmit={submit}>
        <div class="p-form p-form--row3">
          {(["closer", "setter", "cold_caller"] as const).map((r) => (
            <label key={r}>{ROLES[r]} %
              <input type="number" min="0" max="100" step="0.5" required value={s.byRole[r]}
                onInput={(e) => setS({ ...s, byRole: { ...s.byRole, [r]: Number(e.currentTarget.value) } })} />
            </label>
          ))}
        </div>
        {team.length > 0 && (
          <div class="p-form p-form--row3">
            {team.map((m) => (
              <label key={m.uid}>{m.name} <small class="p-muted">({ROLES[m.role]})</small>
                <input type="number" min="0" max="100" step="0.5" value={s.byUser[m.uid] ?? ""} placeholder={`Por rol: ${s.byRole[m.role as "closer"]} %`}
                  onInput={(e) => setUser(m.uid, e.currentTarget.value)} />
              </label>
            ))}
          </div>
        )}
        <div class="btn-row">
          <button class="btn btn--ghost">Guardar porcentajes</button>
          {saved && <span class="p-msg p-msg--ok" role="status">Guardado</span>}
        </div>
      </form>
    </section>
  );
}
