import { describe, expect, it, vi } from 'vitest';

import { templateParam, whatsappAlertFromEnv } from './whatsapp';

const env = {
  WHATSAPP_TOKEN: 'tok',
  WHATSAPP_PHONE_NUMBER_ID: '123',
  WHATSAPP_ALERT_TO: '+598 99 123 456',
  WHATSAPP_ALERT_TEMPLATE: 'aviso_contacto',
  WHATSAPP_ALERT_LANGUAGE: 'es',
};
const log = { warn: vi.fn() };
const alert = {
  name: 'Laura',
  topic: 'professionals',
  message: 'Hola,\n\nsoy maestra    de 2º grado',
  phone: null,
  page: '/es',
};

describe('aviso por WhatsApp', () => {
  it('sin token, número o destino no hace nada', () => {
    expect(whatsappAlertFromEnv({ ...env, WHATSAPP_TOKEN: undefined }, log)).toBeNull();
    expect(whatsappAlertFromEnv({ ...env, WHATSAPP_ALERT_TO: '' }, log)).toBeNull();
  });

  it('manda la plantilla con los parámetros aplanados y el destino solo en dígitos', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    const send = whatsappAlertFromEnv(env, log, fetchImpl);
    await expect(send?.(alert)).resolves.toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/123/messages');
    const body = JSON.parse(init.body as string) as {
      to: string;
      template: { name: string; components: { parameters: { text: string }[] }[] };
    };
    expect(body.to).toBe('59899123456');
    expect(body.template.name).toBe('aviso_contacto');
    expect(body.template.components[0]?.parameters.map((p) => p.text)).toEqual([
      'Laura',
      'professionals',
      'Hola, soy maestra de 2º grado',
      'por mail',
    ]);
  });

  it('si Meta rechaza, devuelve false sin tirar', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('bad', { status: 400 }));
    const send = whatsappAlertFromEnv(env, log, fetchImpl);
    await expect(send?.(alert)).resolves.toBe(false);
    expect(log.warn).toHaveBeenCalled();
  });

  it('acorta los parámetros largos', () => {
    expect(templateParam('a'.repeat(20), 10)).toBe(`${'a'.repeat(9)}…`);
    expect(templateParam('   ', 10)).toBe('-');
  });
});
