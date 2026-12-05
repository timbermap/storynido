import { z } from 'zod';

/** Códigos de control de calidad registrados por libro (sin datos del niño). */
export const QA_CODES = [
  'name_mismatch',
  'length_out_of_range',
  /** Una página pasó el tope de palabras de la edad y se reescribió con el modelo. */
  'length_rewritten',
  'pose_rewritten',
  /** El texto contaba un abrazo que el dibujo no muestra: se reescribió la página (sin contacto). */
  'contact_text_rewritten',
  'voice_rewritten',
  'outfit_gap_filled',
  'text_review_rejected',
  'length_trimmed',
  'moderation_text',
  'moderation_image',
  // La muestra mostró una imagen que no pasó el control solo por calidad (letras, zona del título):
  // detail.images (índices separados por coma, 0 = portada). El pedido la dibuja de nuevo (DECISIONS 382).
  'preview_quality_fallback',
  'image_not_returned',
  'character_approved',
  'character_corrected',
  // Pipeline del libro (fase 09): cada uno con página, intento, costo de la reparación y estado final.
  'page_missing',
  'page_repair',
  'page_human_review',
  // La revisión no quedó conforme con la página después de las reparaciones, pero no era de
  // seguridad: se entrega con el mejor dibujo (DECISIONS 384). detail.reason dice qué marcó.
  'page_accepted_with_issues',
  'page_needs_reference',
  // El filtro de seguridad no dejó revisar la página: se redibuja más pudorosa y simple.
  'page_review_blocked',
  'snapshot_mismatch',
  'layout_blocked',
  // Revisión del libro entero: una página se apartaba de las demás (objeto, lugar, ropa, personaje).
  'book_consistency',
  // Controles del oficio del texto (diálogo, repeticiones, moralejas): se pidió una reescritura.
  'story_craft',
  // Contrato del pedido (DECISIONS 333): una cláusula no se cumplió (detail.clause, stage, repaired).
  'contract_violation',
  // Un admin reportó a mano un fallo del libro contra el pedido (detail.clause).
  'contract_report',
  // Google no confirma la dirección o el pin está lejos: se frena antes de la imprenta.
  'address_review',
  // Revisión manual (fase 15): un admin aprobó las ilustraciones tal como estaban.
  'human_approved',
  // Freno de la mesa (DECISIONS 353): la mesa no lo compraría y el libro no se entregó solo.
  'judge_gate_blocked',
  // Alguien (o el tope de 24 h) dejó entregar un libro frenado por la mesa.
  'judge_gate_released',
  // El adulto editó el texto de una página de la muestra (métrica story_edit_rate).
  'text_edited',
  // "¿Qué mejorarías?" después de la muestra (AUDITORIA-PRODUCTO §1.12): un código por motivo.
  'feedback_likeness',
  'feedback_details',
  'feedback_illustration',
  'feedback_story',
  'feedback_other',
] as const;

/** Motivos de "¿Qué mejorarías?" (sin texto libre: podría traer datos del niño). */
export const PREVIEW_FEEDBACK_REASONS = [
  'likeness',
  'details',
  'illustration',
  'story',
  'other',
] as const;

export type PreviewFeedbackReason = (typeof PREVIEW_FEEDBACK_REASONS)[number];

export type QaCode = (typeof QA_CODES)[number];

/** Estado final de un problema de QA de una página. */
export const QA_FINAL_STATUSES = ['repaired', 'human_review', 'accepted'] as const;

export const qaEventSchema = z.object({
  code: z.enum(QA_CODES),
  at: z.date(),
  /** Detalle técnico sin datos personales (por ejemplo, cantidad de páginas afectadas). */
  detail: z.record(z.string(), z.union([z.number(), z.boolean(), z.string().max(80)])).nullable(),
});

export type QaEvent = z.infer<typeof qaEventSchema>;

const strip = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j] ?? 0;
      row[j] = Math.min(
        (row[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[b.length] ?? 0;
}

/**
 * Corrige solo las diferencias de tildes del nombre (el modelo escribe «Angélica» cuando la
 * persona escribió «Angelica»): el nombre queda tal cual lo escribió quien creó el cuento. No toca
 * otras variantes (una letra distinta u otro personaje), que siguen siendo un problema.
 */
export function repairNameAccents(text: string, names: readonly string[]): string {
  let result = text;
  for (const name of names.filter((item) => item.trim().length > 0)) {
    const first = name.trim().split(/\s+/)[0] ?? name;
    if (first.length < 3) continue;
    result = result.replace(/[\p{L}\p{M}'’-]+/gu, (word) =>
      word !== first && word.toLowerCase() !== first.toLowerCase() && strip(word) === strip(first)
        ? first
        : word,
    );
  }
  return result;
}

export interface NameIssue {
  name: string;
  problem: 'missing' | 'misspelled';
  /** Forma encontrada (por ejemplo "Mia" en lugar de "Mía"). */
  found?: string;
}

/**
 * Nombres que tienen que aparecer tal cual (con tildes y mayúsculas): el del protagonista y,
 * si hay, el apodo. Detecta ausencias y variantes mal escritas: diferencias de tildes ("Mia" por
 * "Mía") o una letra cambiada con el mismo largo ("Martona"). Una palabra más larga o más corta
 * ("Martín" frente a "Martina") puede ser otro personaje y no se marca.
 */
export function nameIssues(texts: readonly string[], names: readonly string[]): NameIssue[] {
  const words: string[] = texts.join(' ').match(/[\p{L}\p{M}'’-]+/gu) ?? [];
  const issues: NameIssue[] = [];
  for (const name of names.filter((item) => item.trim().length > 0)) {
    const parts = name.trim().split(/\s+/);
    const first = parts[0] ?? name;
    if (!words.includes(first)) {
      issues.push({ name, problem: 'missing' });
      continue;
    }
    const wrong = words.find(
      (word) =>
        word !== first &&
        word.toLowerCase() !== first.toLowerCase() &&
        first.length >= 3 &&
        (strip(word) === strip(first) ||
          (first.length >= 5 &&
            word.length === first.length &&
            distance(strip(word), strip(first)) === 1 &&
            word[0]?.toUpperCase() === word[0])),
    );
    if (wrong) issues.push({ name, problem: 'misspelled', found: wrong });
  }
  return issues;
}
