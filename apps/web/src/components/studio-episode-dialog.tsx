'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog } from '@castaminofen/ui';
import { formatClock } from '@/lib/player-queue';
import { fallbackSlug, isHttpUrl, probeAudio, slugify, SLUG_RE } from '@/lib/studio-utils';

export type StudioEpisode = {
  id: string;
  podcastId: string;
  title: string;
  slug: string;
  description?: string | null;
  audioUrl: string | null;
  imageUrl?: string | null;
};
export type EpisodeCreate = { podcastId: string; title: string; slug: string; description?: string; audioUrl?: string; imageUrl?: string; isExplicit: boolean };
export type EpisodePatch = { title?: string; description?: string; audioUrl?: string; imageUrl?: string };

type Props = {
  open: boolean;
  mode: 'create' | 'edit';
  podcasts: { id: string; title: string }[];
  defaultPodcastId: string;
  episode?: StudioEpisode | null;
  busy: boolean;
  error: string;
  onClose: () => void;
  onCreate: (value: EpisodeCreate) => void | Promise<void>;
  onPatch: (id: string, value: EpisodePatch) => void | Promise<void>;
};

export function StudioEpisodeDialog(props: Props) {
  const t = useTranslations('creatorStudio');
  return (
    <Dialog
      open={props.open}
      title={props.mode === 'create' ? t('newEpisode') : t('editEpisode')}
      description={t('episodeDialogDescription')}
      onClose={() => { if (!props.busy) props.onClose(); }}
    >
      {props.open ? <EpisodeForm {...props} /> : null}
    </Dialog>
  );
}

function EpisodeForm({ mode, podcasts, defaultPodcastId, episode, busy, error, onClose, onCreate, onPatch }: Props) {
  const t = useTranslations('creatorStudio');
  const editing = mode === 'edit' && episode;
  const [podcastId, setPodcastId] = useState(episode?.podcastId ?? defaultPodcastId);
  const [title, setTitle] = useState(episode?.title ?? '');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState(episode?.description ?? '');
  const [audioUrl, setAudioUrl] = useState(episode?.audioUrl ?? '');
  const [imageUrl, setImageUrl] = useState(episode?.imageUrl ?? '');
  const [explicit, setExplicit] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [probe, setProbe] = useState<{ state: 'idle' | 'checking' | 'ok' | 'fail'; duration?: number }>({ state: 'idle' });

  async function checkAudio() {
    const url = audioUrl.trim();
    if (!isHttpUrl(url)) { setProbe({ state: 'fail' }); return; }
    setProbe({ state: 'checking' });
    const duration = await probeAudio(url);
    setProbe(duration === null ? { state: 'fail' } : { state: 'ok', duration });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFieldError('');
    const cleanTitle = title.trim();
    const cleanAudio = audioUrl.trim();
    const cleanImage = imageUrl.trim();
    if (!cleanTitle) return;
    if ((cleanAudio && !isHttpUrl(cleanAudio)) || (cleanImage && !isHttpUrl(cleanImage))) { setFieldError(t('urlInvalid')); return; }
    if (editing) {
      const patch: EpisodePatch = {};
      if (cleanTitle !== episode.title) patch.title = cleanTitle;
      if (description !== (episode.description ?? '')) patch.description = description;
      // The API cannot clear a URL, so an emptied field is treated as "unchanged".
      if (cleanAudio && cleanAudio !== (episode.audioUrl ?? '')) patch.audioUrl = cleanAudio;
      if (cleanImage && cleanImage !== (episode.imageUrl ?? '')) patch.imageUrl = cleanImage;
      if (!Object.keys(patch).length) { setFieldError(t('noChanges')); return; }
      await onPatch(episode.id, patch);
      return;
    }
    const finalSlug = slug.trim() || slugify(cleanTitle) || fallbackSlug('episode');
    if (!SLUG_RE.test(finalSlug)) { setFieldError(t('slugInvalid')); return; }
    await onCreate({
      podcastId,
      title: cleanTitle,
      slug: finalSlug,
      isExplicit: explicit,
      ...(description.trim() ? { description } : {}),
      ...(cleanAudio ? { audioUrl: cleanAudio } : {}),
      ...(cleanImage ? { imageUrl: cleanImage } : {})
    });
  }

  const shownError = fieldError || error;
  return (
    <form className="studio-form studio-dialog-form" onSubmit={(event) => void submit(event)} aria-busy={busy}>
      {!editing ? (
        <label>{t('podcast')}
          <select required value={podcastId} onChange={(e) => setPodcastId(e.target.value)}>
            {podcasts.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>
      ) : null}
      <label>{t('episodeTitle')}
        <input
          autoFocus required maxLength={300} value={title}
          onChange={(e) => { setTitle(e.target.value); if (!slugTouched && !editing) setSlug(slugify(e.target.value)); }}
        />
      </label>
      {!editing ? (
        <label>{t('slug')}
          <input
            dir="ltr" maxLength={320} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} aria-describedby="studio-slug-hint"
            onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }}
          />
          <small id="studio-slug-hint" className="studio-field-hint">{t('slugHint')}</small>
        </label>
      ) : null}
      <label>{t('fieldDescription')}
        <textarea rows={5} maxLength={20000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>{t('audioURLOptional')}
        <input dir="ltr" type="url" inputMode="url" placeholder="https://…" value={audioUrl} onChange={(e) => { setAudioUrl(e.target.value); setProbe({ state: 'idle' }); }} />
      </label>
      <div className="studio-check-row">
        <button type="button" className="ui-button ui-button--secondary ui-button--md" disabled={!audioUrl.trim() || probe.state === 'checking'} onClick={() => void checkAudio()}>
          {probe.state === 'checking' ? t('checking') : t('checkAudio')}
        </button>
        <span role="status" className={`studio-field-hint${probe.state === 'fail' ? ' is-error' : ''}`}>
          {probe.state === 'ok' ? t('audioOk', { duration: probe.duration ? formatClock(probe.duration) : '—' }) : null}
          {probe.state === 'fail' ? t('audioFail') : null}
        </span>
      </div>
      <label>{t('fieldArtworkUrl')}
        <input dir="ltr" type="url" inputMode="url" placeholder="https://…" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
      </label>
      {!editing ? (
        <label className="studio-check">
          <input type="checkbox" checked={explicit} onChange={(e) => setExplicit(e.target.checked)} /> {t('fieldExplicit')}
        </label>
      ) : null}
      {shownError ? <p className="listener-error" role="alert">{shownError}</p> : null}
      <div className="profile-editor-actions">
        <button type="button" className="ui-button ui-button--secondary ui-button--md" disabled={busy} onClick={onClose}>{t('cancel')}</button>
        <button type="submit" className="ui-button ui-button--primary ui-button--md" disabled={busy || !title.trim() || (!editing && !podcastId)}>{busy ? '…' : (editing ? t('save') : t('saveDraft'))}</button>
      </div>
    </form>
  );
}
