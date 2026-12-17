'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog } from '@castaminofen/ui';
import { fallbackSlug, isHttpUrl, slugify, SLUG_RE } from '@/lib/studio-utils';

export type StudioPodcast = {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  author?: string | null;
  language?: string | null;
  coverImageUrl?: string | null;
};
export type PodcastCreate = { title: string; slug: string; language: string; description?: string; author?: string; coverImageUrl?: string };
export type PodcastPatch = { title?: string; description?: string; author?: string; language?: string; coverImageUrl?: string };

type Props = {
  open: boolean;
  mode: 'create' | 'edit';
  locale: 'fa' | 'en';
  podcast?: StudioPodcast | null;
  busy: boolean;
  error: string;
  onClose: () => void;
  onCreate: (value: PodcastCreate) => void | Promise<void>;
  onPatch: (id: string, value: PodcastPatch) => void | Promise<void>;
};

export function StudioPodcastDialog(props: Props) {
  const t = useTranslations('creatorStudio');
  return (
    <Dialog
      open={props.open}
      title={props.mode === 'create' ? t('newPodcast') : t('editPodcast')}
      onClose={() => { if (!props.busy) props.onClose(); }}
    >
      {props.open ? <PodcastForm {...props} /> : null}
    </Dialog>
  );
}

function PodcastForm({ mode, locale, podcast, busy, error, onClose, onCreate, onPatch }: Props) {
  const t = useTranslations('creatorStudio');
  const editing = mode === 'edit' && podcast;
  const [title, setTitle] = useState(podcast?.title ?? '');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState(podcast?.description ?? '');
  const [author, setAuthor] = useState(podcast?.author ?? '');
  const [language, setLanguage] = useState(podcast?.language === 'en' || podcast?.language === 'fa' ? podcast.language : locale);
  const [cover, setCover] = useState(podcast?.coverImageUrl ?? '');
  const [fieldError, setFieldError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFieldError('');
    const cleanTitle = title.trim();
    const cleanCover = cover.trim();
    if (!cleanTitle) return;
    if (cleanCover && !isHttpUrl(cleanCover)) { setFieldError(t('urlInvalid')); return; }
    if (editing) {
      const patch: PodcastPatch = {};
      if (cleanTitle !== podcast.title) patch.title = cleanTitle;
      if (description !== (podcast.description ?? '')) patch.description = description;
      if (author.trim() !== (podcast.author ?? '')) patch.author = author.trim();
      if (language !== (podcast.language ?? '')) patch.language = language;
      if (cleanCover && cleanCover !== (podcast.coverImageUrl ?? '')) patch.coverImageUrl = cleanCover;
      if (!Object.keys(patch).length) { setFieldError(t('noChanges')); return; }
      await onPatch(podcast.id, patch);
      return;
    }
    const finalSlug = slug.trim() || slugify(cleanTitle) || fallbackSlug('podcast');
    if (!SLUG_RE.test(finalSlug)) { setFieldError(t('slugInvalid')); return; }
    await onCreate({
      title: cleanTitle,
      slug: finalSlug,
      language,
      ...(description.trim() ? { description } : {}),
      ...(author.trim() ? { author: author.trim() } : {}),
      ...(cleanCover ? { coverImageUrl: cleanCover } : {})
    });
  }

  const shownError = fieldError || error;
  return (
    <form className="studio-form studio-dialog-form" onSubmit={(event) => void submit(event)} aria-busy={busy}>
      <label>{t('podcastTitle')}
        <input
          autoFocus required maxLength={180} value={title}
          onChange={(e) => { setTitle(e.target.value); if (!slugTouched && !editing) setSlug(slugify(e.target.value)); }}
        />
      </label>
      {!editing ? (
        <label>{t('slug')}
          <input dir="ltr" maxLength={200} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} aria-describedby="studio-pslug-hint" onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
          <small id="studio-pslug-hint" className="studio-field-hint">{t('slugHint')}</small>
        </label>
      ) : null}
      <label>{t('fieldDescription')}
        <textarea rows={5} maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>{t('fieldAuthor')}
        <input maxLength={180} value={author} onChange={(e) => setAuthor(e.target.value)} />
      </label>
      <label>{t('fieldLanguage')}
        <select value={language} onChange={(e) => setLanguage(e.target.value as 'fa' | 'en')}>
          <option value="fa">{t('langFa')}</option>
          <option value="en">{t('langEn')}</option>
        </select>
      </label>
      <label>{t('fieldCoverUrl')}
        <input dir="ltr" type="url" inputMode="url" placeholder="https://…" value={cover} onChange={(e) => setCover(e.target.value)} />
      </label>
      {shownError ? <p className="listener-error" role="alert">{shownError}</p> : null}
      <div className="profile-editor-actions">
        <button type="button" className="ui-button ui-button--secondary ui-button--md" disabled={busy} onClick={onClose}>{t('cancel')}</button>
        <button type="submit" className="ui-button ui-button--primary ui-button--md" disabled={busy || !title.trim()}>{busy ? '…' : (editing ? t('save') : t('createPodcast'))}</button>
      </div>
    </form>
  );
}
