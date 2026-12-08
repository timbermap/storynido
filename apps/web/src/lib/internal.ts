import { isAdminRole, type Role } from '@storynido/shared';

/**
 * Tráfico propio (DECISIONS 391): el navegador de Sebas, del equipo y de los hilos de Claude que
 * navegan desde ese Chrome no cuenta en el panel de visitas ni en el embudo semanal.
 *
 * - Se marca solo al entrar con una cuenta del panel (admin o superadmin), o una vez a mano con
 *   `?interno=1` (el admin tiene el enlace). `?interno=0` lo desmarca.
 * - Con la marca, las vistas van a un contador aparte y cada sesión (también la anónima del
 *   personaje gratis) se anota en la API como interna para sacarla del embudo.
 */
export const INTERNAL_KEY = 'sn_internal';
const REPORTED_KEY = 'sn_internal_uids';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function isInternalBrowser(): boolean {
  return storage()?.getItem(INTERNAL_KEY) === '1';
}

export function setInternalBrowser(internal: boolean): void {
  const store = storage();
  if (!store) return;
  if (internal) store.setItem(INTERNAL_KEY, '1');
  else {
    store.removeItem(INTERNAL_KEY);
    store.removeItem(REPORTED_KEY);
  }
}

/** Lee `?interno=1` / `?interno=0` de la dirección. Devuelve si cambió algo. */
export function applyInternalParam(search: string): boolean {
  const value = new URLSearchParams(search).get('interno');
  if (value !== '1' && value !== '0') return false;
  setInternalBrowser(value === '1');
  return true;
}

function reportedUids(): string[] {
  try {
    const raw = storage()?.getItem(REPORTED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((uid): uid is string => typeof uid === 'string')
      : [];
  } catch {
    return [];
  }
}

/**
 * Qué sesión hay que anotar como interna: la de una cuenta del panel (y marca el navegador), o
 * cualquiera en un navegador ya marcado. Una sola vez por sesión en este navegador.
 */
export function internalUidToReport(uid: string, role: Role): string | null {
  if (isAdminRole(role)) setInternalBrowser(true);
  if (!isInternalBrowser()) return null;
  return reportedUids().includes(uid) ? null : uid;
}

export function rememberReported(uid: string): void {
  const uids = [...reportedUids(), uid].slice(-20);
  storage()?.setItem(REPORTED_KEY, JSON.stringify(uids));
}
