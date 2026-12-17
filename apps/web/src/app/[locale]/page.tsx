import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, AudioLines, Headphones, Sparkles } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { catalogGet, type CatalogCategory, type CatalogEpisode, type CatalogPlaylist, type CatalogPodcast } from '@/lib/catalog';
import { PodcastCard } from '@/components/podcast-card';
import { EpisodeCard } from '@/components/episode-card';
import { HomePersonal } from '@/components/home-personal';
import { formatCount } from '@/lib/format';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const tx = await getTranslations('pageHome');
  const { locale } = await params;
  const t = await getTranslations();
  
  const loc = locale === 'fa' ? 'fa' : 'en';
  const [featured, allPodcasts, latest, trending, categories, publicPlaylists] = await Promise.all([
    catalogGet<CatalogPodcast[]>('/catalog/podcasts/featured?limit=8', []),
    catalogGet<{ items: CatalogPodcast[] }>('/catalog/podcasts?limit=12', { items: [] }),
    catalogGet<{ items: CatalogEpisode[] }>('/catalog/episodes/latest?limit=8', { items: [] }),
    catalogGet<{ items: CatalogEpisode[] }>('/catalog/episodes/trending?limit=8', { items: [] }),
    catalogGet<CatalogCategory[]>('/catalog/categories', []),
    catalogGet<CatalogPlaylist[]>('/catalog/playlists', [])
  ]);
  const homePodcasts = featured.length ? featured : (allPodcasts.items ?? []);
  const featuredLead = homePodcasts[0];
  const featuredRest = homePodcasts.slice(1, 5);
  const creators = Array.from(new Map((allPodcasts.items ?? []).filter((p) => p.author).map((p) => [p.author!, p])).values()).slice(0, 8);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" />{t('home.eyebrow')}</div>
          <h1>{t('home.title').split('\n').map((line, i) => <span key={i}>{line}</span>)}</h1>
          <p className="hero-description">{t('home.description')}</p>
          <div className="hero-actions">
            <Link className="button-primary" href={`/${locale}/explore`}>{t('home.explore')} <ArrowUpRight size={17} className="icon-flip" /></Link>
            <Link className="button-quiet" href={`/${locale}/dashboard`}>{tx('listenerDashboard')}</Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-mascot">
            <Image src="/brand/mobile-logo.png" alt="" width={640} height={640} priority />
          </div>
          <div className="art-spark spark-one"><Sparkles size={16} /></div>
          <div className="art-spark spark-two" />
        </div>
        <div className="hero-index"><span>01</span><span className="index-line" /><span>{tx('discover')}</span></div>
      </section>

      <HomePersonal locale={loc} />

      <section className="section-block">
        <div className="section-heading">
          <div>
            <div className="eyebrow muted">{tx('curatedForYou')}</div>
            <h2>{t('home.featured')}</h2>
            <p>{t('home.featuredDescription')}</p>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">{tx('viewAll')} ↗</Link>
        </div>
        {featuredLead ? (
          <div className="home-featured">
            <PodcastCard podcast={featuredLead} locale={loc} variant="featured" />
            {featuredRest.length ? <div className="media-rail">{featuredRest.map((p) => <PodcastCard key={p.id} podcast={p} locale={loc} />)}</div> : null}
          </div>
        ) : (
          <div className="feature-panel">
            <div className="feature-symbol"><AudioLines size={30} /></div>
            <div className="feature-text">
              <span className="feature-kicker">{tx('theCastaminofenEdit')}</span>
              <h3>{t('home.comingSoon')}</h3>
              <p>{tx('featuredPodcastsWillAppear')}</p>
            </div>
            <div className="feature-decoration">C.</div>
          </div>
        )}
      </section>

      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">{tx('basedOnRealListening')}</div>
            <h2>{tx('trendingEpisodes')}</h2>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">{tx('explore')} ↗</Link>
        </div>
        {trending.items?.length ? (
          <div className="media-rail media-rail--episodes">{trending.items.map((e) => <EpisodeCard key={e.id} episode={e} locale={loc} />)}</div>
        ) : (
          <div className="empty-state"><p>{tx('trendingAppearsOnceVerified')}</p></div>
        )}
      </section>

      <section className="section-block recent-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">{tx('freshFromTheFeed')}</div>
            <h2>{t('home.recent')}</h2>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">{tx('explore')} ↗</Link>
        </div>
        {latest.items?.length ? (
          <div className="media-rail media-rail--episodes">{latest.items.map((e) => <EpisodeCard key={e.id} episode={e} locale={loc} />)}</div>
        ) : (
          <div className="empty-state"><div className="empty-icon"><Headphones size={22} /></div><p>{t('home.empty')}</p></div>
        )}
      </section>

      {categories.length ? (
        <section className="section-block">
          <div className="section-heading compact">
            <div>
              <div className="eyebrow muted">{tx('topics')}</div>
              <h2>{tx('categories')}</h2>
            </div>
          </div>
          <nav className="category-chips" aria-label={tx('categories')}>
            {categories.map((c) => <Link key={c.id} href={`/${locale}/explore?category=${c.slug}`}>{c.name}</Link>)}
          </nav>
        </section>
      ) : null}

      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">{tx('madeByListeners')}</div>
            <h2>{tx('curatedPlaylists')}</h2>
          </div>
        </div>
        {publicPlaylists.length ? (
          <div className="media-rail media-rail--creators">
            {publicPlaylists.map((p) => (
              <Link key={p.id} href={`/${locale}/playlists/${p.slug}`} className="playlist-card">
                <strong>{p.title}</strong>
                <small>{formatCount(p._count.items, locale)} {tx('episodes')} · {p.user.profile?.displayName ?? (tx('listener'))}</small>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state"><p>{tx('noPublicPlaylistsHave')}</p></div>
        )}
      </section>

      {creators.length ? (
        <section className="section-block">
          <div className="section-heading compact">
            <div>
              <div className="eyebrow muted">{tx('voicesToFollow')}</div>
              <h2>{tx('popularCreators')}</h2>
            </div>
          </div>
          <div className="media-rail media-rail--creators">
            {creators.map((p) => (
              <Link key={p.id} href={`/${locale}/explore?q=${encodeURIComponent(p.author ?? '')}`} className="creator-chip">
                <strong>{p.author}</strong>
                <small>{p.title}</small>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
