import { z } from 'zod';

/**
 * Tono del cuento que elige el adulto (DECISIONS 401). `story` = el tono propio de la historia del
 * catálogo: es el valor por defecto y el de todos los libros anteriores.
 * No es la enseñanza (ese es su paso) ni el tipo de cuento («El día que…» es una historia).
 */
export const STORY_TONES = ['story', 'funny', 'tender', 'adventure', 'calm'] as const;

export const storyToneSchema = z.enum(STORY_TONES);

export type StoryTone = z.infer<typeof storyToneSchema>;

/** Historias que piden calma: sin humor ni aventura encima (duelo, tristeza, dormir, regulación). */
const QUIET_TAGS = ['duelo', 'tristeza', 'dormir', 'calma', 'regulación'];

/**
 * Tonos que acepta una historia en una línea. Profesionales no elige tono: sus cuentos tienen que
 * ser claros y literales, y el humor o la ironía confunden a algunos chicos. Lista vacía = el
 * creador no muestra la pregunta y el libro usa el tono de la historia.
 */
export function storyTonesFor(
  story: { tags: readonly string[] } | null | undefined,
  channel: 'families' | 'events' | 'professionals' | null | undefined,
): StoryTone[] {
  if (!story || channel === 'professionals') return [];
  const tags = story.tags.map((tag) => tag.toLowerCase());
  // «El día que…»: ya es divertida; se puede contar más tierna o para dormir, no con más aventura.
  if (tags.includes('travesura')) return ['story', 'tender', 'calm'];
  if (tags.some((tag) => QUIET_TAGS.includes(tag)) || tags.includes('historia social')) {
    return ['story', 'tender', 'calm'];
  }
  // Bebés: humor de juego (esconderse, sonidos) sí; aventura con suspenso no.
  if (tags.includes('bebés')) return ['story', 'funny', 'tender', 'calm'];
  return [...STORY_TONES];
}

/** El tono que entra al prompt: si la historia o la línea no lo aceptan, el de la historia. */
export function effectiveStoryTone(
  tone: StoryTone | null | undefined,
  story: { tags: readonly string[] } | null | undefined,
  channel: 'families' | 'events' | 'professionals' | null | undefined,
): StoryTone {
  const wanted = tone ?? 'story';
  return storyTonesFor(story, channel).includes(wanted) ? wanted : 'story';
}

/**
 * Celebraciones ya elige el tono de la invitación (fun, sweet, adventurous): el cuento lo sigue.
 * `fun` es el texto de siempre, así que deja el tono de la historia y los libros no cambian.
 */
export const STORY_TONE_FOR_INVITATION: Record<'fun' | 'sweet' | 'adventurous', StoryTone> = {
  fun: 'story',
  sweet: 'tender',
  adventurous: 'adventure',
};

/**
 * «El día que…» (DECISIONS 402): historias cuya trama ES la travesura real que cuenta la familia
 * en el campo «momento especial». Se marcan con esta etiqueta en el catálogo.
 */
export const MISCHIEF_TAG = 'travesura';

export function isMischiefStory(story: { tags: readonly string[] } | null | undefined): boolean {
  return Boolean(story?.tags.includes(MISCHIEF_TAG));
}
