import {
  COLLECTIONS,
  GLOBAL_DOC_ID,
  aiConfigSchema,
  utcDay,
  type AiConfig,
  type AiUsage,
  type AiUsageRecord,
} from '@storynido/shared';
import type { FastifyBaseLogger } from 'fastify';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

import { AppError } from '../errors';

/** Valores seguros si aiConfig todavía no existe (p. ej. un ambiente recién creado). */
export const AI_CONFIG_DEFAULTS: Omit<AiConfig, 'updatedAt' | 'updatedBy'> = {
  textProvider: 'mock',
  textModel: 'mock-text',
  imageProvider: 'mock',
  imageModel: 'mock-image',
  maxRegenerationsPerBook: 3,
  maxPreviewsPerUserPerDay: 5,
  maxPreviewsPerUserPerWeek: 15,
  maxPreviewsPerBook: 2,
  illustrationsRequireAccount: true,
  reviewPreviews: false,
  judgeGate: 'auto',
  dailyBudgetUsd: 5,
  freeCharacterDailyBudgetUsd: 3,
  freeCharacterPerIpPerDay: 2,
  budgetAlertPercent: 80,
};

export type AiLimits = typeof AI_CONFIG_DEFAULTS;

export interface UsageContext {
  kind: AiUsageRecord['kind'];
  ownerUid: string | null;
  bookId: string | null;
  /** Personaje gratis sin cuenta: también suma a su tope propio (DECISIONS 379). */
  free?: boolean;
}

export const budgetExceeded = () =>
  new AppError(
    503,
    'ai_budget_exhausted',
    // El cliente nunca ve un "límite": la muestra va a la fila (preview_queued) y, donde no hay
    // fila (ajustes puntuales), un aviso de mucha demanda.
    'Hay mucha demanda en este momento. Intenta de nuevo en un rato; tu borrador queda guardado.',
  );

export const isBudgetExceeded = (error: unknown): boolean =>
  error instanceof AppError && error.code === 'ai_budget_exhausted';

/**
 * Presupuesto diario de IA: cada llamada se registra en aiUsage con su costo estimado y se
 * acumula en aiBudget/{día}. Antes de cada llamada se verifica el tope (corte automático) y,
 * al pasar el porcentaje de alerta, se escribe un log de error que dispara la alerta de Monitoring.
 */
export class AiBudget {
  constructor(
    private readonly db: Firestore,
    private readonly log: FastifyBaseLogger,
  ) {}

  async limits(): Promise<AiLimits> {
    const snapshot = await this.db.collection(COLLECTIONS.aiConfig).doc(GLOBAL_DOC_ID).get();
    // Campo por campo: un valor inválido no invalida el resto (ni el Timestamp de updatedAt).
    const data = snapshot.data() ?? {};
    const shape = aiConfigSchema.shape;
    const limits: Record<string, unknown> = { ...AI_CONFIG_DEFAULTS };
    for (const key of Object.keys(AI_CONFIG_DEFAULTS) as (keyof AiLimits)[]) {
      const parsed = shape[key].safeParse(data[key]);
      if (parsed.success) limits[key] = parsed.data;
    }
    return limits as AiLimits;
  }

  private dayRef(day = utcDay()) {
    return this.db.collection(COLLECTIONS.aiBudget).doc(day);
  }

  async spentTodayUsdMicros(): Promise<number> {
    const value: unknown = (await this.dayRef().get()).get('spentUsdMicros');
    return typeof value === 'number' ? value : 0;
  }

  /**
   * ¿Queda presupuesto hoy? Si no, deja el log que dispara la alerta de Monitoring (salvo que
   * `alert` sea false: el trabajo de la fila pregunta seguido y no debe repetir la alerta).
   */
  async available(limits: AiLimits, alert = true): Promise<boolean> {
    if ((await this.spentTodayUsdMicros()) < limits.dailyBudgetUsd * 1_000_000) return true;
    if (alert) this.log.error({ alert: 'ai_budget_exhausted' }, 'AI daily budget exhausted');
    return false;
  }

  /** ¿Queda tope hoy para el personaje gratis sin cuenta? (DECISIONS 379) */
  async freeAvailable(limits: AiLimits): Promise<boolean> {
    if (limits.freeCharacterDailyBudgetUsd <= 0) return false;
    const value: unknown = (await this.dayRef().get()).get('freeSpentUsdMicros');
    const spent = typeof value === 'number' ? value : 0;
    if (spent < limits.freeCharacterDailyBudgetUsd * 1_000_000) return true;
    this.log.warn({ alert: 'free_character_budget_exhausted' }, 'free character budget exhausted');
    return false;
  }

  /** Corta si el gasto del día ya llegó al tope. */
  async ensureAvailable(limits: AiLimits): Promise<void> {
    if (!(await this.available(limits))) throw budgetExceeded();
  }

  async record(usage: AiUsage, context: UsageContext, limits: AiLimits): Promise<void> {
    const now = new Date();
    const day = utcDay(now);
    const record: AiUsageRecord = {
      day,
      kind: context.kind,
      provider: usage.provider,
      model: usage.model,
      costUsdMicros: usage.costUsdMicros,
      ownerUid: context.ownerUid,
      bookId: context.bookId,
      orderId: null,
      at: now,
      ...(context.free ? { free: true } : {}),
    };
    const batch = this.db.batch();
    batch.create(this.db.collection(COLLECTIONS.aiUsage).doc(), record);
    batch.set(
      this.dayRef(day),
      {
        spentUsdMicros: FieldValue.increment(usage.costUsdMicros),
        calls: FieldValue.increment(1),
        ...(context.free ? { freeSpentUsdMicros: FieldValue.increment(usage.costUsdMicros) } : {}),
        updatedAt: now,
      },
      { merge: true },
    );
    if (context.bookId) {
      batch.update(this.db.collection(COLLECTIONS.books).doc(context.bookId), {
        aiCostUsdMicros: FieldValue.increment(usage.costUsdMicros),
      });
    }
    await batch.commit();
    // Métrica de costo de IA (y alerta de picos) en Cloud Monitoring.
    this.log.info(
      {
        event: 'ai_usage',
        kind: context.kind,
        provider: usage.provider,
        model: usage.model,
        costUsdMicros: usage.costUsdMicros,
      },
      'ai usage',
    );
    if (usage.costUsdMicros > 0) await this.maybeAlert(day, limits);
  }

  /** Avisa una sola vez por día al pasar el porcentaje de alerta. */
  private async maybeAlert(day: string, limits: AiLimits): Promise<void> {
    const threshold = (limits.dailyBudgetUsd * 1_000_000 * limits.budgetAlertPercent) / 100;
    const ref = this.dayRef(day);
    const crossed = await this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      const spent = Number(snapshot.get('spentUsdMicros') ?? 0);
      if (spent < threshold || snapshot.get('alertSent') === true) return null;
      tx.update(ref, { alertSent: true });
      return spent;
    });
    if (crossed !== null) {
      this.log.error(
        {
          alert: 'ai_budget_threshold',
          event: 'ai_budget_alert',
          spentUsd: crossed / 1_000_000,
          dailyBudgetUsd: limits.dailyBudgetUsd,
        },
        `AI spend passed ${String(limits.budgetAlertPercent)}% of the daily budget`,
      );
    }
  }
}
