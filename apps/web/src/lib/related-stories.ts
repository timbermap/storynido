import type { PublicStory } from '@storynido/shared';

/** Hasta 4 cuentos de Familias parecidos: comparten etiquetas y la edad se cruza. */
export function relatedStories(story: PublicStory, catalog: PublicStory[], limit = 4) {
  const tags = new Set(story.tags);
  return catalog
    .filter((item) => item.slug !== story.slug)
    .map((item) => {
      const shared = item.tags.filter((tag) => tags.has(tag)).length;
      const overlap = item.ageMin <= story.ageMax && item.ageMax >= story.ageMin;
      return { item, score: shared * 2 + (overlap ? 1 : 0) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.item.slug.localeCompare(b.item.slug))
    .slice(0, limit)
    .map(({ item }) => item);
}
