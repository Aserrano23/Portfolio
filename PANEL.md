# Panel comercial — asdev.es/panel

Panel privado para el equipo comercial (closers, setters, cold callers) y para ti como admin.
Fase 1: acceso por invitación, roles, leads, historial de actividad, pipeline y vista de equipo.
Fase 2: presupuestos y comisiones.
Fase 3: finanzas (resultado, gastos, previsión y rendimiento por comercial).

## Probarlo en local (sin proyecto de Firebase)

```bash
npm run emulators     # emuladores de Auth y Firestore (necesita Java y firebase-tools)
npm run dev:panel     # http://localhost:4321/panel contra el emulador
npm run test:rules    # 85 comprobaciones de permisos contra el emulador
```

Los datos del emulador se borran al pararlo. Para entrar como admin en local:

1. Crea la invitación de admin (solo funciona en el emulador):
   ```bash
   curl -X PATCH "http://127.0.0.1:8085/v1/projects/demo-asdev/databases/(default)/documents/invites/tu@email.test" -H "Authorization: Bearer owner" -H "Content-Type: application/json" -d '{"fields":{"role":{"stringValue":"admin"}}}'
   ```
2. En `/panel` pulsa «Tengo una invitación» y regístrate con ese email.
3. El enlace de verificación sale en la terminal de `npm run emulators`. Ábrelo y pulsa «Ya lo he confirmado».

## Producción

Proyecto de Firebase propio: **`asdev-panel`** (Firestore en `eur3`, acceso por email y contraseña).
No se usa el del blog: `firestore.rules` sustituiría sus reglas y se mezclarían datos de leads con otro producto.

Ya hecho: proyecto, app web, base de datos, reglas e índices desplegados, variables en `.env`.

Falta por tu parte:

1. En Netlify, añade las cuatro variables `PUBLIC_PANEL_FIREBASE_*` con los mismos valores que en `.env`.
   Son públicas por diseño: la seguridad está en las reglas.
2. En la consola de Firebase → Authentication → Settings → Authorized domains, añade `asdev.es`.
3. Crea tu invitación de admin en la consola de Firestore: colección `invites`, id del documento =
   tu email en minúsculas, campo `role` (string) = `admin`. Después regístrate en `/panel` con ese email.
4. Al resto del equipo lo invitas desde la pestaña «Equipo». El panel no envía emails: avísales tú.

Para volver a desplegar reglas e índices (con firebase-tools actualizado):
`npx firebase-tools@latest deploy --only firestore --project asdev-panel`

## Qué puede hacer cada rol

| | Cold caller | Setter | Closer | Admin |
|---|---|---|---|---|
| Crear leads y registrar actividad | Sí | Sí | Sí | Sí |
| Ver leads | Aquellos en los que participa | Ídem | Ídem | Todos |
| Estados que puede poner | Hasta «Cualificado», y «Perdido» | Hasta «Llamada agendada», y «Perdido» | Todos | Todos |
| Agendar llamada de venta | No | Sí | Sí | Sí |
| Asignar closer | No | Sí | No | Sí |
| Asignar cold caller y setter, borrar leads | No | No | No | Sí |
| Invitar, cambiar roles, desactivar accesos | No | No | No | Sí |

| Solicitar presupuesto y ver los de sus leads | No | No | Sí | Sí |
| Crear, editar y aceptar presupuestos; ver coste y margen | No | No | No | Sí |
| Ver comisiones | Las suyas | Las suyas | Las suyas | Todas |
| Marcar cobros y pagos de comisiones | No | No | No | Sí |
| Finanzas y gastos | No | No | No | Sí |

Estos permisos se aplican en `firestore.rules` (servidor), no solo en la interfaz.

## Presupuestos y comisiones

1. El closer pulsa «Solicitar presupuesto» en la ficha del lead y explica qué hay que presupuestar.
2. Tú lo preparas en «Presupuestos»: conceptos (sin IVA), enlace al documento y hitos de cobro.
   Al marcarlo «Enviado» el lead pasa a «Presupuesto enviado»; al marcarlo «Aceptado», a «Ganado».
3. En el mismo formulario fijas el reparto: un porcentaje por cada papel del lead (cold caller, setter,
   closer). Se propone el de «Porcentajes por defecto» (vista Comisiones) y lo puedes cambiar.
4. Al aceptar se crea una comisión **prevista** por cada hito de cobro y persona.
5. Cuando rellenas «Cobrado el» en un hito, sus comisiones pasan a **devengadas**.
6. En «Comisiones» las marcas como **pagadas** cuando se las abonas al comercial. Una comisión pagada
   ya no se recalcula ni se borra aunque cambies el presupuesto.

La base de la comisión es el importe del hito sin IVA. El admin no genera comisión aunque figure de closer.
Los porcentajes de partida (closer 10 %, setter 5 %, cold caller 3 %) son un ejemplo: cámbialos.
El documento del presupuesto es un enlace (Drive, PDF…): el panel no almacena ficheros.

## Finanzas (solo admin)

Todo sin IVA y calculado en el momento a partir de presupuestos, comisiones y gastos.

- **Resultado del año** = cobrado a clientes − gastos − comisiones pagadas, con desglose por mes.
  El año en curso se corta en hoy: nunca incluye cobros ni gastos futuros.
- **Lo que viene**: lo firmado pendiente de cobro (con sus fechas previstas y si están vencidas), las
  comisiones que ya debes y las que deberás al cobrar lo pendiente.
- **Pipeline ponderado**: leads abiertos valorados por su presupuesto enviado o, si no tienen, por el
  «valor estimado» del lead, multiplicado por la probabilidad de su fase (5 % Nuevo, 10 % Contactado,
  20 % Cualificado, 30 % Llamada agendada, 40 % Llamada hecha, 50 % Presupuesto enviado, 70 % Negociación).
  Las probabilidades están en `STAGE_PROB` (`src/panel/financeCalc.ts`) y son un punto de partida.
- **Gastos**: puntuales o mensuales (se repiten cada mes desde su fecha hasta la de fin, si la tiene).
- **Rendimiento por comercial**: leads, ganados, tasa de cierre, vendido, cobrado y comisiones.

## Cómo está hecho

- `src/pages/panel.astro` — página con `noindex`, fuera del sitemap.
- `src/panel/` — app en Preact: `api.ts` (datos), `model.ts` (tipos y reglas de negocio), vistas.
- `firestore.rules` — permisos. `tests/panel-rules.mjs` los comprueba.
- Duplicados: cada lead reserva claves (`leadKeys`) por email, teléfono y dominio. Un comercial puede
  saber que una clave existe, pero no ver el lead de otro.

## Datos de Firestore

- `users/{uid}`: `name`, `role`, `active`.
- `invites/{email}`: `role`, `name`, `uid` (cuando se usa).
- `leads/{id}`: datos de contacto, `status`, `createdBy`, `coldCallerId`, `setterId`, `closerId`,
  `participants`, `nextActionAt`, `callAt`, `estValue`, contadores.
- `leads/{id}/activities/{id}`: llamadas, notas, cambios de estado y asignaciones.
- `leads/{id}/quotes/{id}`: presupuesto con conceptos, importe, enlace y hitos de cobro.
- `quoteAdmin/{quoteId}`: coste, notas internas y reparto de comisión (solo admin).
- `commissions/{id}`: una por hito de cobro y persona, con estado prevista/devengada/pagada.
- `settings/commissions`: porcentajes por defecto por rol y por persona (solo admin).
- `expenses/{id}`: gastos del negocio, puntuales o mensuales (solo admin).

## Pendiente

- Generar el PDF del presupuesto desde el panel (hoy se enlaza un documento externo).
- Liberar automáticamente los leads sin actividad (hoy solo se avisa a partir de 14 días).
- Envío automático del email de invitación.
- Acuerdo de tratamiento de datos con cada comercial antes de darle acceso.
