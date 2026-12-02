'use client';

import {
  ApiError,
  MUST_KEEP_TRAITS,
  type AvatarTrait,
  type CharacterTraits,
  type MustKeepTrait,
  type PublicPreview,
} from '@storynido/shared';
import { Check, Loader2, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SignInPanel } from '@/components/auth/sign-in-panel';
import { Button } from '@/components/ui/button';
import { GenerationProgress } from '@/components/ui/generation-progress';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

import { AVATAR_TRAITS, TraitPicker, type TraitDraft } from './trait-picker';

/** Qué rasgos del dibujo cambia cada cosa que "no se parece". */
const ASPECT_TRAITS: Partial<Record<MustKeepTrait, readonly AvatarTrait[]>> = {
  hair: ['hairColor', 'hairLength', 'hairType'],
  skinTone: ['skinTone'],
  eyeColor: ['eyeColor'],
};

type Character = NonNullable<NonNullable<PublicPreview['preview']>['character']>;

/**
 * "¿Es él / es ella?": el adulto ve la lámina del personaje y la aprueba, o corrige los rasgos
 * y marca los que no pueden cambiar. Recién con la aprobación se ilustra el libro.
 */
export function CharacterReview({
  bookId,
  childName,
  character,
  regenerationsLeft,
  onUpdated,
  onError,
}: {
  bookId: string;
  childName: string;
  character: Character;
  regenerationsLeft: number;
  onUpdated: (preview: PublicPreview) => void;
  onError: (key: string | null) => void;
}) {
  const t = useTranslations('Wizard.preview');
  const tCharacter = useTranslations('Wizard.character');
  const [editing, setEditing] = useState(false);
  const [traits, setTraits] = useState<TraitDraft>(character.traits);
  const [distinctive, setDistinctive] = useState(character.traits.distinctive ?? '');
  // Corrección guiada: primero qué no se parece; solo eso se muestra y queda fijo después.
  const [aspects, setAspects] = useState<MustKeepTrait[]>([]);
  // «Ajustar el parecido»: lo que no entra en los rasgos (la edad, por ejemplo), en pocas palabras.
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'save' | null>(null);
  const [needsAccount, setNeedsAccount] = useState(false);

  async function approve() {
    setBusy('approve');
    onError(null);
    try {
      onUpdated(await api('approveCharacter', { params: { bookId } }));
    } catch (error) {
      if (error instanceof ApiError && error.code === 'account_required') setNeedsAccount(true);
      else onError(error instanceof ApiError ? error.code : 'generic');
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if ((aspects.length === 0 && !note.trim()) || AVATAR_TRAITS.some((trait) => !traits[trait])) {
      return;
    }
    setBusy('save');
    onError(null);
    try {
      const body = {
        traits: { ...(traits as CharacterTraits), distinctive: distinctive.trim() || null },
        // Lo que se corrigió queda fijo en todas las páginas.
        mustKeep: [...new Set([...character.mustKeep, ...aspects])],
        note: note.trim() || null,
      };
      onUpdated(await api('updateCharacter', { params: { bookId }, body }));
      setEditing(false);
      setNote('');
    } catch (error) {
      onError(error instanceof ApiError ? error.code : 'generic');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="character-review"
      className="grid gap-6 rounded-2xl border bg-card p-5 shadow-[var(--shadow-card)] sm:p-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-muted">
        {/* URL firmada de corta duración: se muestra tal cual. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={character.imageUrl}
          alt={t('characterAlt', { name: childName })}
          className="size-full object-cover"
        />
        {busy === 'save' && (
          <div
            role="status"
            className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-background/80 p-6"
          >
            <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
            <GenerationProgress compact kinds="character_fix" className="w-56" />
          </div>
        )}
      </div>

      <div className="grid content-start gap-5">
        <div>
          <h2
            id="character-review"
            className="scroll-mt-28 text-[clamp(1.6rem,3vw,2.2rem)] font-medium"
          >
            {t('characterTitle', { name: childName })}
          </h2>
          <p className="mt-2 text-muted-foreground">{t('characterText')}</p>
        </div>

        {!editing ? (
          <>
            <ul className="flex flex-wrap gap-2 text-sm font-bold">
              {AVATAR_TRAITS.map((trait) => (
                <li
                  key={trait}
                  className="rounded-[0.625rem] border bg-card px-3 py-1 text-foreground"
                >
                  {tCharacter(`options.${trait}.${character.traits[trait]}`)}
                </li>
              ))}
              {character.traits.glasses && (
                <li className="rounded-[0.625rem] border bg-card px-3 py-1 text-foreground">
                  {tCharacter('glasses')}
                </li>
              )}
              {character.traits.distinctive && (
                <li className="rounded-[0.625rem] border bg-card px-3 py-1 text-foreground">
                  {character.traits.distinctive}
                </li>
              )}
            </ul>

            {needsAccount ? (
              <div className="rounded-xl bg-secondary p-5">
                <p className="font-bold">{t('accountTitle')}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t('accountText')}</p>
                <div className="mt-4">
                  <SignInPanel />
                </div>
              </div>
            ) : (
              <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
                <Button size="lg" disabled={busy !== null} onClick={() => void approve()}>
                  {busy === 'approve' ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {t('approve')}
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={busy !== null || regenerationsLeft === 0}
                  onClick={() => {
                    setEditing(true);
                  }}
                >
                  <Pencil aria-hidden="true" />
                  {t('correct')}
                </Button>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {t('approveNote')}
              {/* Sin contador: solo se avisa en el último ajuste incluido o cuando ya no quedan. */}
              {regenerationsLeft === 1 && ` ${t('lastAdjustment')}`}
              {regenerationsLeft === 0 && ` ${t('noAdjustmentsLeft')}`}
            </p>
          </>
        ) : (
          <div className="grid gap-6">
            <fieldset>
              <legend className="font-bold">{t('whatsOff')}</legend>
              <p className="mt-1 mb-3 text-sm text-muted-foreground">{t('whatsOffHint')}</p>
              <div className="flex flex-wrap gap-2">
                {MUST_KEEP_TRAITS.map((trait) => {
                  const checked = aspects.includes(trait);
                  return (
                    <label
                      key={trait}
                      className={cn(
                        'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 bg-card px-4 text-sm font-bold has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                        checked ? 'border-navy bg-card' : 'border-border',
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--primary)]"
                        checked={checked}
                        onChange={(event) => {
                          setAspects((current) =>
                            event.target.checked
                              ? [...current, trait]
                              : current.filter((item) => item !== trait),
                          );
                        }}
                      />
                      {t(`aspects.${trait}`)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {aspects.some((aspect) => ASPECT_TRAITS[aspect]) || aspects.includes('glasses') ? (
              <TraitPicker
                idPrefix="character"
                value={traits}
                onChange={setTraits}
                only={aspects.flatMap((aspect) => ASPECT_TRAITS[aspect] ?? [])}
                showGlasses={aspects.includes('glasses')}
              />
            ) : null}
            {aspects.includes('distinctive') && (
              <div className="grid gap-2">
                <label htmlFor="character-distinctive" className="font-bold">
                  {t('distinctive')}
                </label>
                <input
                  id="character-distinctive"
                  value={distinctive}
                  maxLength={60}
                  placeholder={t('distinctivePlaceholder')}
                  onChange={(event) => {
                    setDistinctive(event.target.value);
                  }}
                  className="h-11 rounded-lg border bg-card px-3"
                />
              </div>
            )}
            <div className="grid gap-2">
              <label htmlFor="character-note" className="font-bold">
                {t('adjustNote')}
              </label>
              <input
                id="character-note"
                value={note}
                maxLength={120}
                placeholder={t('adjustNotePlaceholder')}
                onChange={(event) => {
                  setNote(event.target.value);
                }}
                className="h-11 rounded-lg border bg-card px-3"
              />
            </div>
            {regenerationsLeft === 1 && (
              <p className="text-sm font-semibold">{t('lastAdjustment')}</p>
            )}
            <div className="grid gap-2 sm:flex sm:items-center">
              <Button
                disabled={busy !== null || (aspects.length === 0 && !note.trim())}
                onClick={() => void save()}
              >
                {busy === 'save' && <Loader2 className="animate-spin" aria-hidden="true" />}
                {t('saveTraits')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setAspects([]);
                  setNote('');
                }}
              >
                {t('cancel')}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {aspects.length > 0 && `${t('lockedNote')} `}
              {t('correctNote')}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
