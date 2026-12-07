'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

import { Card, Notice, PageHeader } from '@/components/ui/page-header';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

const RANGES = [4, 8, 12] as const;
const nf = new Intl.NumberFormat('es');
const pct = (part: number, whole: number) =>
  whole > 0
    ? `${((part / whole) * 100).toLocaleString('es', { maximumFractionDigits: 1 })} %`
    : '—';
const shortDay = (day: string) =>
  new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );

const STEPS = [
  { key: 'visits', label: 'Visitas', hint: 'Entradas de personas al sitio' },
  { key: 'freeCharacters', label: 'Personaje gratis', hint: 'Personas que hicieron uno' },
  { key: 'signups', label: 'Cuenta nueva', hint: 'Entraron con su cuenta por primera vez' },
  { key: 'previews', label: 'Vista previa', hint: 'Personas que hicieron una muestra de libro' },
  { key: 'purchases', label: 'Compra', hint: 'Pedidos cobrados (sin simulados)' },
] as const;

const noSubscribe = () => () => undefined;
/** Sitio público de este admin: producción, salvo en el admin de staging o local. */
function siteForThisAdmin(): string {
  const host = window.location.hostname;
  const staging = host.includes('staging') || host === 'localhost' || host === '127.0.0.1';
  return staging ? 'https://staging.storynido.com' : 'https://storynido.com';
}

/**
 * Embudo semanal limpio (DECISIONS 391): visitas → personaje gratis → cuenta → vista previa →
 * compra, sin tráfico propio, cuentas del panel, robots ni pedidos simulados.
 */
export default function FunnelPage() {
  const [weeks, setWeeks] = useState<(typeof RANGES)[number]>(8);
  const load = useCallback(() => api('adminWeeklyFunnel', { query: { weeks } }), [weeks]);
  const { data, error } = useApi(load);
  const site = useSyncExternalStore(noSubscribe, siteForThisAdmin, () => 'https://storynido.com');
  const closed = data?.weeks.find((week) => !week.partial);

  return (
    <>
      <PageHeader
        title="Embudo semanal"
        text="Personas reales por semana (lunes a domingo, hora UTC): sin tu navegador ni el de los hilos de Claude, sin cuentas del panel, sin robots y sin pedidos simulados."
        actions={
          <div className="flex gap-1" role="group" aria-label="Período">
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={weeks === range}
                onClick={() => {
                  setWeeks(range);
                }}
                className="h-8 rounded-md border px-3 text-sm aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold"
              >
                {range} semanas
              </button>
            ))}
          </div>
        }
      />
      {error && <Notice tone="error">{error}</Notice>}
      {data && (
        <div className="grid gap-4">
          {closed && (
            <Card>
              <h2 className="font-semibold">
                Última semana cerrada ({shortDay(closed.start)} – {shortDay(closed.end)})
              </h2>
              <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                {STEPS.map((step, index) => {
                  const value = closed[step.key];
                  const before = STEPS[index - 1];
                  const previous = before ? closed[before.key] : null;
                  return (
                    <li key={step.key} className="rounded-md border p-3">
                      <p className="text-xs text-muted-foreground">{step.label}</p>
                      <p className="text-2xl font-semibold tabular-nums">{nf.format(value)}</p>
                      <p className="text-xs text-muted-foreground">
                        {previous === null
                          ? step.hint
                          : `${pct(value, previous)} del paso anterior`}
                      </p>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-2 text-xs text-muted-foreground">
                {nf.format(closed.sharedVisits)} visitas llegaron por un personaje o una invitación
                compartidos. Afuera: {nf.format(closed.excluded.robots)} vistas de robots,{' '}
                {nf.format(closed.excluded.internalViews)} vistas propias y{' '}
                {nf.format(closed.excluded.internalPeople)} sesiones propias en los pasos.
              </p>
            </Card>
          )}

          <Card>
            <h2 className="font-semibold">Semana por semana</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-1 pr-3 font-medium">Semana</th>
                    {STEPS.map((step) => (
                      <th key={step.key} className="py-1 pr-3 text-right font-medium">
                        {step.label}
                      </th>
                    ))}
                    <th className="py-1 pr-3 text-right font-medium">Por compartidos</th>
                    <th className="py-1 text-right font-medium">Afuera (robots / propias)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.weeks.map((week) => (
                    <tr key={week.start} className="border-t tabular-nums">
                      <td className="py-1.5 pr-3 whitespace-nowrap">
                        {shortDay(week.start)} – {shortDay(week.end)}
                        {week.partial && (
                          <span className="ml-1 text-xs text-muted-foreground">(en curso)</span>
                        )}
                      </td>
                      {STEPS.map((step) => (
                        <td key={step.key} className="py-1.5 pr-3 text-right">
                          {nf.format(week[step.key])}
                        </td>
                      ))}
                      <td className="py-1.5 pr-3 text-right">{nf.format(week.sharedVisits)}</td>
                      <td className="py-1.5 text-right text-muted-foreground">
                        {nf.format(week.excluded.robots)} / {nf.format(week.excluded.internalViews)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Cada paso cuenta personas distintas en esa semana; quien hizo el personaje sin cuenta
              y después entró es la misma persona. El personaje gratis no es obligatorio: alguien
              puede crear la cuenta sin pasar por él. Lo propio se separa desde el 8 dic 2026.
            </p>
          </Card>

          <Card>
            <h2 className="font-semibold">Lo compartido que trajo gente</h2>
            <p className="text-xs text-muted-foreground">
              Entradas por los enlaces del personaje gratis y de la invitación gratis, en todo el
              período. «imagen» es la dirección corta impresa en la imagen (storynido.com/gratis,
              /invitacion); «canal» dice si el enlace salió de WhatsApp Web, del menú del celular o
              de «Copiar enlace».
            </p>
            {data.shared.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Todavía nadie entró por uno.</p>
            ) : (
              <ul className="mt-2 grid gap-1 text-sm">
                {data.shared.map((row) => (
                  <li key={row.key} className="flex justify-between gap-3 tabular-nums">
                    <span>{row.key}</span>
                    <span>{nf.format(row.entries)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold">Tu navegador no cuenta</h2>
            <p className="text-sm text-muted-foreground">
              Al entrar al sitio con una cuenta del panel, ese navegador queda marcado como propio
              solo. En un navegador o celular donde no entrás con esa cuenta, abrí una vez{' '}
              <a
                className="font-semibold text-primary underline underline-offset-4"
                href={`${site}/?interno=1`}
                target="_blank"
                rel="noreferrer"
              >
                {site.replace('https://', '')}/?interno=1
              </a>
              . Con <code>?interno=0</code> se desmarca.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
