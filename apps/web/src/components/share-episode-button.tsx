'use client';

import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function ShareEpisodeButton({ title }: { title: string; locale: 'fa' | 'en' }) {
  const t = useTranslations('shareEpisodeButton');
  const [copied, setCopied] = useState(false);
  
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, text: t('listenToOn', { title }), url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
      else window.prompt(t('copyEpisodeLink'), url);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
      catch { window.prompt(t('copyEpisodeLink'), url); }
    }
  }
  return <button type="button" className="listener-action" onClick={() => void share()}><span>{copied ? <Check size={16} /> : <Share2 size={16} />}</span>{copied ? (t('linkCopied')) : (t('share'))}</button>;
}
