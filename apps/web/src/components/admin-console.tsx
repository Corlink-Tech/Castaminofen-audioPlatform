'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, BadgeCheck, ShieldAlert, Users } from 'lucide-react';
import { authenticatedRequest } from '@/lib/auth-api';
import { useAuthStore } from '@/lib/auth-store';
import { ProfileEditor } from '@/components/profile-editor';
import { Pagination } from '@castaminofen/ui';
import { useTranslations } from 'next-intl';

type Locale = 'fa' | 'en';
type Section = 'overview' | 'users' | 'podcasts' | 'episodes' | 'reports' | 'audit' | 'account' | 'navigation';
type NavigationSettings = { guestMobile: string[]; memberMobile: string[]; memberDesktop: string[] };
type ComponentSettings = { globalPlayer: boolean; notifications: boolean; footer: boolean; globalSearch: boolean };
type DiscoveryHeroSettings = { enabled: boolean; slideCount: number; intervalMs: number; selectedPodcastSlug: string };
const DEFAULT_DISCOVERY_HERO: DiscoveryHeroSettings = { enabled: true, slideCount: 5, intervalMs: 6000, selectedPodcastSlug: '' };
const DEFAULT_NAVIGATION: NavigationSettings = { guestMobile: ['home','explore','search','library'], memberMobile: ['home','search','community','studio','profile'], memberDesktop: ['home','explore','community','groups','messages','library','dashboard','studio','profile'] };
const DEFAULT_COMPONENTS: ComponentSettings = { globalPlayer: true, notifications: true, footer: true, globalSearch: true };
const COMPONENT_ITEMS: [keyof ComponentSettings,string,string][] = [['globalPlayer','پلیر سراسری','Global player'],['notifications','اعلان‌ها','Notifications'],['footer','پاورقی','Footer'],['globalSearch','جست‌وجوی سراسری','Global search']];
const NAV_ITEMS: [string,string,string][] = [['home','خانه','Home'],['explore','کاوش','Explore'],['library','کتابخانه','Library'],['profile','پروفایل','Profile'],['community','جامعه','Community'],['groups','گروه‌ها','Groups'],['messages','پیام‌ها','Messages'],['dashboard','داشبورد','Dashboard'],['studio','استودیو','Studio'],['search','جستجو','Search']];
type AdminIdentity = { id: string; email: string; profile: { displayName: string; handle: string | null } | null; roles: string[] };
type Overview = { counts: { users: number; activeUsers: number; podcasts: number; publishedPodcasts: number; episodes: number; publishedEpisodes: number; pendingReports: number; organizations: number }; recentUsers: { id: string; email: string; status: string; createdAt: string; profile?: { displayName: string } | null }[] };
type UserRow = { id: string; email: string; status: string; createdAt: string; profile?: { displayName: string; handle: string | null } | null };
type PodcastRow = { id: string; title: string; slug: string; status: string; isFeatured: boolean; _count: { episodes: number } };
type EpisodeRow = { id: string; title: string; status: string; podcast: { id: string; title: string } };
type ReportRow = { id: string; targetType: string; targetId: string; reason: string; details: string | null; status: string; createdAt: string; reporter: { email: string; profile?: { displayName: string } | null }; conversationContext?: { participants: {id:string;displayName:string}[]; messages: {id:string;senderId:string;body:string;createdAt:string}[] } };

export function AdminConsole({ locale }: { locale: Locale }) {
  const t = useTranslations('adminConsole');
  const fa = locale === 'fa';
  const ready = useAuthStore((state) => state.initialized);
  const user = useAuthStore((state) => state.user);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [identityLoading, setIdentityLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [section, setSection] = useState<Section>('overview');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastRow[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [audit, setAudit] = useState<Record<string, unknown>[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [pageInfo, setPageInfo] = useState({ page: 1, pageSize: 25, total: 0 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [navigationSettings, setNavigationSettings] = useState<NavigationSettings>(DEFAULT_NAVIGATION);
  const [componentSettings, setComponentSettings] = useState<ComponentSettings>(DEFAULT_COMPONENTS);
  const [discoveryHeroSettings, setDiscoveryHeroSettings] = useState<DiscoveryHeroSettings>(DEFAULT_DISCOVERY_HERO);
  const [navigationSaving, setNavigationSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!user) { setIdentity(null); setIdentityLoading(false); return; }
    let active = true;
    setIdentityLoading(true);
    setForbidden(false);
    authenticatedRequest<AdminIdentity>('/admin/me')
      .then((result) => {
        if (!active) return;
        setIdentity(result);
        const elevated = result.roles.some((role) => role === 'SUPER_ADMIN' || role === 'PLATFORM_ADMIN');
        setSection(elevated ? 'overview' : 'reports');
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const status = (cause as { status?: number } | null)?.status;
        if (status === 403) setForbidden(true);
        else setError(cause instanceof Error ? cause.message : 'Unable to verify administrator access');
      })
      .finally(() => { if (active) setIdentityLoading(false); });
    return () => { active = false; };
  }, [ready, user?.id]);

  const load = useCallback(async () => {
    setError('');
    try {
      if (section === 'overview') setOverview(await authenticatedRequest<Overview>('/admin/overview'));
      if (section === 'users') {
        const result = await authenticatedRequest<{ items: UserRow[]; page: number; pageSize: number; total: number }>(`/admin/users?page=${page}&q=${encodeURIComponent(query)}`);
        setUsers(result.items); setPageInfo({ page: result.page, pageSize: result.pageSize, total: result.total });
      }
      if (section === 'podcasts') {
        const result = await authenticatedRequest<{ items: PodcastRow[]; page: number; pageSize: number; total: number }>(`/admin/podcasts?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ''}`);
        setPodcasts(result.items); setPageInfo({ page: result.page, pageSize: result.pageSize, total: result.total });
      }
      if (section === 'episodes') {
        const result = await authenticatedRequest<{ items: EpisodeRow[]; page: number; pageSize: number; total: number }>(`/admin/episodes?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ''}`);
        setEpisodes(result.items); setPageInfo({ page: result.page, pageSize: result.pageSize, total: result.total });
      }
      if (section === 'reports') {
        const result = await authenticatedRequest<{ items: ReportRow[]; page: number; pageSize: number; total: number }>(`/admin/reports?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ''}`);
        setReports(result.items); setPageInfo({ page: result.page, pageSize: result.pageSize, total: result.total });
      }
      if (section === 'audit') {
        const result = await authenticatedRequest<{ items: Record<string, unknown>[]; page: number; pageSize: number; total: number }>(`/admin/audit-logs?page=${page}`);
        setAudit(result.items); setPageInfo({ page: result.page, pageSize: result.pageSize, total: result.total });
      }
      if (section === 'navigation') {
        const settings = await authenticatedRequest<{ key: string; value: unknown }[]>('/admin/settings');
        const saved = settings.find((item) => item.key === 'ui.navigation')?.value;
        const savedComponents = settings.find((item) => item.key === 'ui.components')?.value;
        const savedHero = settings.find((item) => item.key === 'ui.discoveryHero')?.value;
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
          const value = saved as Partial<NavigationSettings>;
          setNavigationSettings({ guestMobile: Array.isArray(value.guestMobile) ? value.guestMobile : DEFAULT_NAVIGATION.guestMobile, memberMobile: Array.isArray(value.memberMobile) ? value.memberMobile : DEFAULT_NAVIGATION.memberMobile, memberDesktop: Array.isArray(value.memberDesktop) ? value.memberDesktop : DEFAULT_NAVIGATION.memberDesktop });
        } else setNavigationSettings(DEFAULT_NAVIGATION);
        if (savedComponents && typeof savedComponents === 'object' && !Array.isArray(savedComponents)) setComponentSettings({ ...DEFAULT_COMPONENTS, ...(savedComponents as Partial<ComponentSettings>) });
        else setComponentSettings(DEFAULT_COMPONENTS);
        if (savedHero && typeof savedHero === 'object' && !Array.isArray(savedHero)) setDiscoveryHeroSettings({ ...DEFAULT_DISCOVERY_HERO, ...(savedHero as Partial<DiscoveryHeroSettings>) });
        else setDiscoveryHeroSettings(DEFAULT_DISCOVERY_HERO);
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : (t('unableToLoadAdministration')));
    }
  }, [section, query, page, statusFilter, fa]);

  useEffect(() => { if (identity) void load(); }, [identity?.id, identity?.roles.join(','), load]);

  async function action(key: string, operation: () => Promise<unknown>) {
    setBusy(key);
    setError('');
    try { await operation(); await load(); }
    catch (cause: unknown) { setError(cause instanceof Error ? cause.message : (t('theActionFailed'))); }
    finally { setBusy(''); }
  }

  function toggleNavigationItem(group: keyof NavigationSettings, id: string) {
    setNavigationSettings((current) => {
      const list = current[group];
      return { ...current, [group]: list.includes(id) ? list.filter((item) => item !== id) : [...list, id] };
    });
  }

  async function saveNavigationSettings() {
    setNavigationSaving(true);
    setError('');
    setNotice('');
    try {
      await authenticatedRequest('/admin/settings', { method: 'PATCH', body: JSON.stringify({ key: 'ui.navigation', value: navigationSettings }) });
      await authenticatedRequest('/admin/settings', { method: 'PATCH', body: JSON.stringify({ key: 'ui.components', value: componentSettings }) });
      await authenticatedRequest('/admin/settings', { method: 'PATCH', body: JSON.stringify({ key: 'ui.discoveryHero', value: discoveryHeroSettings }) });
      setNotice(t('navigationSettingsSavedRefresh'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (t('couldNotSaveNavigation')));
    } finally { setNavigationSaving(false); }
  }

  const elevated = identity?.roles.some((role) => role === 'SUPER_ADMIN' || role === 'PLATFORM_ADMIN') ?? false;
  const navigation = useMemo(() => {
    const all: [Section, string][] = [
      ['overview', 'nav_overview'], ['users', 'nav_users'], ['podcasts', 'nav_podcasts'], ['episodes', 'nav_episodes'], ['reports', 'nav_reports'], ['audit', 'nav_audit'], ['navigation', 'nav_navigation'], ['account', 'nav_account']
    ];
    return all.filter(([key]) => (elevated || !['overview', 'users', 'audit', 'navigation'].includes(key)) && (key !== 'navigation' || identity?.roles.includes('SUPER_ADMIN')));
  }, [elevated, identity?.roles]);

  if (!ready || identityLoading) return <main className="admin-page"><div className="admin-loading"><span/>{t('verifyingSecureAdministratorAcce')}</div></main>;
  if (!user) return <main className="admin-page"><h1>{t('adminConsole')}</h1><p>{t('signInToContinue')}</p><Link className="listener-action" href={`/${locale}/login`}>{t('signIn')}</Link></main>;
  if (forbidden) return <main className="admin-page" dir={fa ? 'rtl' : 'ltr'}><section className="admin-access-denied"><span><ShieldAlert size={28}/></span><h1>{t('administratorAccessRequired')}</h1><p>{t('thisAccountDoesNot')}</p><Link className="listener-action" href={`/${locale}/dashboard`}>{t('returnToDashboard')}</Link></section></main>;

  return <main className="admin-page" dir={fa ? 'rtl' : 'ltr'}>
    <header className="admin-header"><div><span className="admin-kicker">CASTAMINOFEN / CONTROL CENTER</span><h1>{t('platformControlCenter')}</h1><p>{t('overseeMembersContentCommunity')}</p><div className="admin-identity-line"><BadgeCheck size={15}/><strong>{identity?.profile?.displayName || identity?.email}</strong><span>{identity?.roles.join(' · ')}</span></div></div><Link href={`/${locale}/dashboard`}>{t('backToDashboard')} <ArrowUpRight size={14}/></Link></header>
    <nav className="admin-nav" aria-label={t('administrationSections')}>{navigation.map(([key, labelKey]) => <button type="button" key={key} className={section === key ? 'active' : ''} aria-current={section === key ? 'page' : undefined} onClick={() => { setSection(key); setPage(1); setStatusFilter(''); }}>{t(labelKey)}</button>)}</nav>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {notice && <p className="admin-success" role="status">{notice}</p>}

    {section === 'overview' && <>
      {overview && <div className="admin-stats">{([[overview.counts.users, t('users')], [overview.counts.activeUsers, t('activeUsers')], [overview.counts.podcasts, t('podcasts')], [overview.counts.publishedEpisodes, t('publishedEpisodes')], [overview.counts.pendingReports, t('openReports')], [overview.counts.organizations, t('creatorTeams')]] as [number, string][]).map(([number, label]) => <article key={label}><strong>{number.toLocaleString(fa ? 'fa-IR' : 'en-US')}</strong><span>{label}</span></article>)}</div>}
      <section className="admin-panel"><div className="admin-panel-title"><div><span className="admin-kicker">PLATFORM ACTIVITY</span><h2>{t('recentlyJoinedUsers')}</h2></div><Users size={19}/></div>{overview?.recentUsers.length ? overview.recentUsers.map((item) => <div className="admin-row" key={item.id}><span><b>{item.profile?.displayName || item.email}</b><small>{item.email}</small></span><span className={`admin-status ${item.status.toLowerCase()}`}>{item.status}</span></div>) : <p className="admin-empty">{t('noRecentRegistrationsYet')}</p>}</section>
    </>}

    {section === 'users' && <section className="admin-panel"><h2>{t('userManagement')}</h2><input className="admin-search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} onKeyDown={(event) => { if (event.key === 'Enter' && page > 1) setPage(1); }} placeholder={t('searchByEmailOr')}/><div className="admin-list">{users.map((item) => <div className="admin-row" key={item.id}><span><b>{item.profile?.displayName || item.email}</b><small>{item.email} · {item.status}</small></span><button type="button" disabled={!!busy || item.id === user.id} onClick={() => void action(item.id, () => authenticatedRequest('/admin/users/' + item.id + '/status', { method: 'PATCH', body: JSON.stringify({ status: item.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE', reason: 'Admin console action' }) }))}>{item.status === 'ACTIVE' ? (t('suspend')) : (t('reactivate'))}</button></div>)}</div>{!users.length && <p className="admin-empty">{t('noUsersMatchThis')}</p>}<Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPage={setPage} labelPrev={t('previous')} labelNext={t('next')} /></section>}

    {section === 'podcasts' && <section className="admin-panel"><h2>{t('podcastModeration')}</h2><label className="admin-filter-label">{t('status')}<select className="admin-search" value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }}><option value="">{t('allStatuses')}</option><option value="DRAFT">DRAFT</option><option value="PUBLISHED">PUBLISHED</option><option value="ARCHIVED">ARCHIVED</option></select></label>{podcasts.map((item) => <div className="admin-row" key={item.id}><span><b>{item.title}</b><small>{item.status} · {item._count.episodes} {t('episodes')}{item.isFeatured ? ' · Featured' : ''}</small></span><span className="admin-actions"><button type="button" disabled={!!busy} onClick={() => void action(item.id + 'pub', () => authenticatedRequest('/admin/podcasts/' + item.id + '/status', { method: 'PATCH', body: JSON.stringify({ status: item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }) }))}>{item.status === 'PUBLISHED' ? (t('unpublish')) : (t('publish'))}</button><button type="button" disabled={!!busy} onClick={() => void action(item.id + 'feat', () => authenticatedRequest('/admin/podcasts/' + item.id + '/featured', { method: 'PATCH', body: JSON.stringify({ featured: !item.isFeatured }) }))}>{item.isFeatured ? (t('unfeature')) : (t('feature'))}</button></span></div>)}<Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPage={setPage} labelPrev={t('previous')} labelNext={t('next')} /></section>}

    {section === 'episodes' && <section className="admin-panel"><h2>{t('episodeModeration')}</h2><label className="admin-filter-label">{t('status')}<select className="admin-search" value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }}><option value="">{t('allStatuses')}</option><option value="DRAFT">DRAFT</option><option value="PUBLISHED">PUBLISHED</option><option value="PROCESSING">PROCESSING</option><option value="FAILED">FAILED</option></select></label>{episodes.map((item) => <div className="admin-row" key={item.id}><span><b>{item.title}</b><small>{item.podcast.title} · {item.status}</small></span><button type="button" disabled={!!busy} onClick={() => void action(item.id, () => authenticatedRequest('/admin/episodes/' + item.id + '/status', { method: 'PATCH', body: JSON.stringify({ status: item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }) }))}>{item.status === 'PUBLISHED' ? (t('unpublish')) : (t('publish'))}</button></div>)}<Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPage={setPage} labelPrev={t('previous')} labelNext={t('next')} /></section>}

    {section === 'reports' && <section className="admin-panel"><label className="admin-filter-label">{t('reportStatus')}<select className="admin-search" value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }}><option value="">{t('allStatuses')}</option><option value="PENDING">PENDING</option><option value="REVIEWING">REVIEWING</option><option value="RESOLVED">RESOLVED</option><option value="DISMISSED">DISMISSED</option></select></label><div className="admin-panel-title"><div><span className="admin-kicker">TRUST & SAFETY</span><h2>{t('moderationQueue')}</h2></div><ShieldAlert size={19}/></div>{reports.map((item) => <div className="admin-report" key={item.id}><div><b>{item.targetType} · {item.reason}</b><small>{item.reporter.profile?.displayName || item.reporter.email} · {new Date(item.createdAt).toLocaleString(fa ? 'fa-IR' : 'en-US')}</small>{item.details && <p>{item.details}</p>}{item.conversationContext ? <details className="admin-conversation-context"><summary>{t('reviewReportedConversation')}</summary><small>{item.conversationContext.participants.map(p=>p.displayName).join(' · ')}</small>{item.conversationContext.messages.map(message=><p key={message.id}><b>{item.conversationContext?.participants.find(p=>p.id===message.senderId)?.displayName??(t('user'))}:</b> {message.body}<small> · {new Date(message.createdAt).toLocaleString(fa?'fa-IR':'en-US')}</small></p>)}</details> : null}<small>{t('target')}: {item.targetId}</small></div><div className="admin-actions">{(item.targetType==='POST'||item.targetType==='POST_COMMENT')&&<button type="button" disabled={!!busy} onClick={()=>void action('moderate:'+item.id,()=>authenticatedRequest(`/admin/social/${item.targetType==='POST'?'posts':'comments'}/${item.targetId}`,{method:'PATCH',body:JSON.stringify({action:'HIDE',reason:'Removed after moderation review'})}))}>{t('hideContent')}</button>}<select aria-label="Report status" value={item.status} disabled={!!busy} onChange={(event) => void action(item.id, () => authenticatedRequest('/admin/reports/' + item.id, { method: 'PATCH', body: JSON.stringify({ status: event.target.value, resolutionNote: 'Reviewed in admin console' }) }))}><option value="PENDING">PENDING</option><option value="REVIEWING">REVIEWING</option><option value="RESOLVED">RESOLVED</option><option value="DISMISSED">DISMISSED</option></select></div></div>)}<Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPage={setPage} labelPrev={t('previous')} labelNext={t('next')} /></section>}

    {section === 'audit' && <section className="admin-panel"><div className="admin-panel-title"><div><span className="admin-kicker">ACCOUNTABILITY</span><h2>{t('administratorActivity')}</h2></div><Activity size={19}/></div>{audit.map((item, index) => <div className="admin-row" key={String(item.id || index)}><span><b>{String(item.action || '')}</b><small>{String(item.targetType || '')} · {String(item.targetId || '')}</small></span><small>{String(item.createdAt || '')}</small></div>)}<Pagination page={pageInfo.page} pageSize={pageInfo.pageSize} total={pageInfo.total} onPage={setPage} labelPrev={t('previous')} labelNext={t('next')} /></section>}

    {section === 'navigation' && <section className="admin-panel">
      <div className="admin-panel-title"><div><span className="admin-kicker">EXPERIENCE DESIGN</span><h2>{t('navigationMenuSettings')}</h2></div></div>
      <p className="admin-empty">{t('chooseWhichDestinationsAppear')}</p>
      {([['guestMobile', t('guestMobileMenu')], ['memberMobile', t('signedInMobileMenu')], ['memberDesktop', t('signedInDesktopSidebar')]] as [keyof NavigationSettings,string][]).map(([group,label]) => <div className="admin-navigation-group" key={group}><h3>{label}</h3><div className="admin-navigation-options">{NAV_ITEMS.filter(([id]) => group !== 'guestMobile' || ['home','explore','library','search'].includes(id)).map(([id,faLabel,enLabel]) => <label key={id}><input type="checkbox" checked={navigationSettings[group].includes(id)} onChange={() => toggleNavigationItem(group,id)} /> <span>{fa ? faLabel : enLabel}</span></label>)}</div></div>)}
      <div className="admin-navigation-group"><h3>{t('visibleInterfaceComponents')}</h3><div className="admin-navigation-options">{COMPONENT_ITEMS.map(([key,faLabel,enLabel]) => <label key={key}><input type="checkbox" checked={componentSettings[key]} onChange={() => setComponentSettings((current) => ({ ...current, [key]: !current[key] }))} /> <span>{fa ? faLabel : enLabel}</span></label>)}</div></div>
      <div className="admin-navigation-group"><h3>{t('discoveryPopularPodcastHero')}</h3><div className="admin-navigation-options"><label><input type="checkbox" checked={discoveryHeroSettings.enabled} onChange={() => setDiscoveryHeroSettings(s => ({ ...s, enabled: !s.enabled }))}/><span>{t('enableHeroCarousel')}</span></label></div><div className="discovery-admin-fields"><label>{t('numberOfSlides112')}<input type="number" min={1} max={12} value={discoveryHeroSettings.slideCount} onChange={e=>setDiscoveryHeroSettings(s=>({...s,slideCount:Math.max(1,Math.min(12,Number(e.target.value)||1))}))}/></label><label>{t('slideDurationMilliseconds')}<input type="number" min={3000} max={20000} step={500} value={discoveryHeroSettings.intervalMs} onChange={e=>setDiscoveryHeroSettings(s=>({...s,intervalMs:Math.max(3000,Math.min(20000,Number(e.target.value)||6000))}))}/></label><label>{t('customFeaturedPodcastSlug')}<input type="text" maxLength={120} value={discoveryHeroSettings.selectedPodcastSlug} onChange={e=>setDiscoveryHeroSettings(s=>({...s,selectedPodcastSlug:e.target.value.trim()}))} placeholder="podcast-slug"/></label></div><p className="admin-empty">{t('whenASlugIs')}</p></div>
      <button type="button" className="listener-action" disabled={navigationSaving} onClick={() => void saveNavigationSettings()}>{navigationSaving ? (t('saving')) : (t('saveInterfaceSettings'))}</button>
    </section>}

    {section === 'account' && <section className="admin-panel"><div className="admin-account-heading"><span className="admin-kicker">SECURE ADMIN ACCOUNT</span><h2>{t('administratorProfile')}</h2><p>{t('manageYourDisplayIdentity')}</p></div><div className="admin-account-summary"><strong>{identity?.profile?.displayName || identity?.email}</strong><span>{identity?.email}</span><small>{identity?.roles.join(' · ')}</small></div><ProfileEditor locale={locale}/></section>}
  </main>;
}
