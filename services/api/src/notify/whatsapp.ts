import type { ApiEnv } from '../config';

const GRAPH_URL = 'https://graph.facebook.com/v23.0';

export interface ContactAlert {
  name: string;
  topic: string;
  message: string;
  phone: string | null;
  page: string | null;
}

/** Manda el aviso; devuelve si WhatsApp lo aceptó. Nunca tira: el formulario no depende de esto. */
export type ContactAlertSender = (alert: ContactAlert) => Promise<boolean>;

type Fetch = typeof fetch;

/**
 * WhatsApp no acepta saltos de línea, tabs ni más de 4 espacios seguidos dentro de un parámetro
 * de plantilla, y corta los largos: se aplana y se acorta.
 */
export function templateParam(value: string, max: number): string {
  const flat = value.replace(/\s+/g, ' ').trim();
  if (!flat) return '-';
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/**
 * Aviso al WhatsApp del equipo con la API oficial de Meta (Cloud API), con una plantilla de
 * utilidad aprobada: «Nuevo mensaje en StoryNido de {{1}} ({{2}}): {{3}} · Responder: {{4}}».
 * Sin las tres variables (token, ID del número que envía y número que recibe), no hace nada.
 */
export function whatsappAlertFromEnv(
  env: Pick<
    ApiEnv,
    | 'WHATSAPP_TOKEN'
    | 'WHATSAPP_PHONE_NUMBER_ID'
    | 'WHATSAPP_ALERT_TO'
    | 'WHATSAPP_ALERT_TEMPLATE'
    | 'WHATSAPP_ALERT_LANGUAGE'
  >,
  log: { warn: (obj: object, msg: string) => void },
  fetchImpl: Fetch = fetch,
): ContactAlertSender | null {
  const token = env.WHATSAPP_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const to = env.WHATSAPP_ALERT_TO?.replace(/\D/g, '');
  if (!token || !phoneNumberId || !to) return null;

  return async (alert) => {
    const params = [
      templateParam(alert.name, 60),
      templateParam(alert.topic, 30),
      templateParam(alert.message, 500),
      templateParam(alert.phone ?? 'por mail', 40),
    ];
    try {
      const res = await fetchImpl(`${GRAPH_URL}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: env.WHATSAPP_ALERT_TEMPLATE,
            language: { code: env.WHATSAPP_ALERT_LANGUAGE },
            components: [
              { type: 'body', parameters: params.map((text) => ({ type: 'text', text })) },
            ],
          },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        // Sin el número de destino en el log: solo el error de Meta.
        log.warn(
          { status: res.status, body: (await res.text()).slice(0, 500) },
          'Aviso por WhatsApp rechazado',
        );
        return false;
      }
      return true;
    } catch (error) {
      log.warn({ err: error }, 'Aviso por WhatsApp sin respuesta');
      return false;
    }
  };
}
