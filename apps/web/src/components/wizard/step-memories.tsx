'use client';

import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  MEMORY_KEYS,
  MEMORY_MAX_LENGTH,
  isMischiefStory,
  storyTonesFor,
  type Memories,
  type StoryTone,
} from '@storynido/shared';

import { Button } from '@/components/ui/button';
import { getFirebaseDb } from '@/lib/firebase/client';
import { updateBook } from '@/lib/firebase/drafts';
import { useStepDraft } from '@/lib/use-step-draft';
import { cn } from '@/lib/utils';

import type { StepNav, WizardData } from './types';
import { WizardShell } from './wizard-shell';

const EMPTY: Memories = { moment: null, companion: null, nickname: null, favorite: null };

/** Recuerdos guiados: detalles reales y opcionales que la historia convierte en escenas. */
export function StepMemories({ nav, data }: { nav: StepNav; data: WizardData }) {
  const t = useTranslations('Wizard.memories');
  const [values, setValues] = useState<Memories>(data.book.memories ?? EMPTY);
  const clearDraft = useStepDraft(data.book.id, 'memories', values, setValues);
  // Tono del cuento (DECISIONS 401): solo los que acepta la historia elegida en esta línea.
  const story = data.stories.find((item) => item.slug === data.book.storyId) ?? null;
  const tones = storyTonesFor(story, nav.line);
  // «El día que…» (DECISIONS 402): la travesura es la trama, así que el «momento» es obligatorio.
  const mischief = isMischiefStory(story);
  const missingMischief = mischief && !values.moment?.trim();
  const [tone, setTone] = useState<StoryTone>(
    tones.includes(data.book.storyTone) ? data.book.storyTone : 'story',
  );

  async function save(memories: Memories) {
    const ok = await nav.save(async () => {
      await updateBook(await getFirebaseDb(), await nav.ensureBook(), {
        memories,
        ...(tones.length > 0 ? { storyTone: tone } : {}),
      });
    });
    if (ok) {
      clearDraft();
      await nav.goNext();
    }
  }

  function next() {
    const cleaned = Object.fromEntries(
      MEMORY_KEYS.map((key) => [key, values[key]?.trim() ? values[key].trim() : null]),
    ) as Memories;
    void save(cleaned);
  }

  return (
    <WizardShell
      {...nav}
      title={t('title')}
      subtitle={mischief ? t('mischiefSubtitle') : t('subtitle')}
      onNext={next}
      nextDisabled={missingMischief}
    >
      <div className="grid gap-6">
        {tones.length > 0 && (
          <fieldset className="grid gap-2">
            <legend className="font-bold">{t('tone')}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {tones.map((option) => {
                const on = tone === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setTone(option);
                    }}
                    className={cn(
                      'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                      on
                        ? 'border-navy bg-navy text-white'
                        : 'border-border bg-card hover:border-navy/40',
                    )}
                  >
                    {t(`tones.${option}`)}
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">{t('toneHint')}</p>
          </fieldset>
        )}
        <p className="flex items-start gap-2 rounded-xl bg-mint p-4 text-sm">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          {t('privacy')}
        </p>
        {MEMORY_KEYS.map((key) => {
          const id = `memory-${key}`;
          const value = values[key] ?? '';
          return (
            <div key={key} className="grid gap-2">
              <label htmlFor={id} className="font-bold">
                {mischief && key === 'moment' ? t('mischiefMoment') : t(key)}
              </label>
              <textarea
                id={id}
                rows={key === 'moment' ? 3 : 2}
                maxLength={MEMORY_MAX_LENGTH}
                required={mischief && key === 'moment'}
                placeholder={
                  mischief && key === 'moment' ? t('mischiefPlaceholder') : t(`${key}Placeholder`)
                }
                value={value}
                aria-describedby={`${id}-count`}
                onChange={(event) => {
                  setValues((current) => ({ ...current, [key]: event.target.value }));
                }}
                className="w-full rounded-lg border bg-card p-3"
              />
              <span id={`${id}-count`} className="text-right text-xs text-muted-foreground">
                {value.length}/{MEMORY_MAX_LENGTH}
              </span>
            </div>
          );
        })}
        {mischief ? (
          <p className="text-sm text-muted-foreground">{t('mischiefHint')}</p>
        ) : (
          <Button
            variant="ghost"
            className="justify-self-start"
            onClick={() => {
              void save(data.book.memories ?? EMPTY);
            }}
          >
            {t('skip')}
          </Button>
        )}
      </div>
    </WizardShell>
  );
}
