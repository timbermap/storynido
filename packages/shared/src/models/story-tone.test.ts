import { describe, expect, it } from 'vitest';

import {
  isMischiefStory,
  STORY_TONE_FOR_INVITATION,
  STORY_TONES,
  effectiveStoryTone,
  storyTonesFor,
} from './story-tone';

const adventure = { tags: ['espacio', 'aventura'] };
const grief = { tags: ['tristeza', 'emociones', 'duelo'] };
const baby = { tags: ['dormir', 'rutina', 'bebés'] };
const babyMilestone = { tags: ['pañal', 'hitos', 'bebés'] };

describe('tono del cuento (DECISIONS 401)', () => {
  it('Familias elige entre todos los tonos en una historia de aventura', () => {
    expect(storyTonesFor(adventure, 'families')).toEqual([...STORY_TONES]);
  });

  it('Profesionales no elige tono y sin historia no hay pregunta', () => {
    expect(storyTonesFor(adventure, 'professionals')).toEqual([]);
    expect(storyTonesFor(null, 'families')).toEqual([]);
  });

  it('las historias de duelo, tristeza o para dormir solo aceptan tonos tranquilos', () => {
    expect(storyTonesFor(grief, 'families')).toEqual(['story', 'tender', 'calm']);
    expect(storyTonesFor(baby, 'families')).toEqual(['story', 'tender', 'calm']);
  });

  it('bebés: humor de juego sí, aventura no', () => {
    expect(storyTonesFor(babyMilestone, 'families')).toEqual(['story', 'funny', 'tender', 'calm']);
  });

  it('un tono que la historia no acepta vuelve al de la historia', () => {
    expect(effectiveStoryTone('funny', grief, 'families')).toBe('story');
    expect(effectiveStoryTone('funny', adventure, 'professionals')).toBe('story');
    expect(effectiveStoryTone('funny', adventure, 'families')).toBe('funny');
    expect(effectiveStoryTone(undefined, adventure, 'families')).toBe('story');
  });

  it('Celebraciones sigue el tono de la invitación; «divertido» deja el texto de siempre', () => {
    expect(STORY_TONE_FOR_INVITATION.fun).toBe('story');
    expect(STORY_TONE_FOR_INVITATION.sweet).toBe('tender');
    expect(STORY_TONE_FOR_INVITATION.adventurous).toBe('adventure');
  });

  it('«El día que…» se reconoce por la etiqueta y no suma aventura (DECISIONS 402)', () => {
    const mischief = { tags: ['travesura', 'humor', 'familia'] };
    expect(isMischiefStory(mischief)).toBe(true);
    expect(isMischiefStory(adventure)).toBe(false);
    expect(isMischiefStory(null)).toBe(false);
    expect(storyTonesFor(mischief, 'families')).toEqual(['story', 'tender', 'calm']);
  });
});
