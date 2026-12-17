import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { CatalogService, validatePodcastRssXml } from './catalog.service';
import { AvatarStorageService } from '../social/avatar-storage.service';

describe('CatalogService creator studio', () => {
  it('returns an honest empty overview when an organization has no podcasts', async () => {
    const prisma = { podcast: { findMany: vi.fn().mockResolvedValue([]) } };
    const service = new CatalogService(prisma as never);
    await expect(service.studioOverview('org-empty')).resolves.toMatchObject({
      podcasts: 0,
      episodes: 0,
      listeningSeconds30d: 0,
      playbackEvents30d: 0,
      distinctListeners30d: 0,
      topEpisodes: [],
      metricsBasis: 'persisted_listening_history_sessions_30m_window'
    });
  });

  it('does not allow publishing an episode without an audio URL', async () => {
    const tx = {
      episode: { findFirst: vi.fn().mockResolvedValue({ id: 'ep1', podcastId: 'pod1', status: 'DRAFT', audioUrl: null }), update: vi.fn() },
      podcast: { update: vi.fn() }
    };
    const prisma = { $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx)) };
    const service = new CatalogService(prisma as never);
    await expect(service.updateEpisode('org1', 'ep1', { status: 'PUBLISHED' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.episode.update).not.toHaveBeenCalled();
  });

  it('rejects malformed RSS XML and accepts a closed RSS 2.0 document', () => {
    expect(validatePodcastRssXml('<?xml version="1.0"?><rss><channel>').valid).toBe(false);
    const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>' +
      '<title>Test &amp; Test</title><link>https://example.com/podcast</link><description>Special &lt; characters</description>' +
      '<item><title>Episode]]&gt; &amp; one</title><guid isPermaLink="false">stable-guid</guid>' +
      '<pubDate>Thu, 17 Dec 2026 04:00:00 GMT</pubDate><enclosure url="https://example.com/audio.mp3" type="audio/mpeg" length="1234"/></item>' +
      '</channel></rss>';
    expect(validatePodcastRssXml(xml)).toMatchObject({valid:true,itemCount:1,errors:[]});
  });

  it('returns HTTP 416 for ranges outside the object and never buffers the full object', async () => {
    process.env.S3_ENDPOINT='http://localhost:9000';
    process.env.S3_PUBLIC_ENDPOINT='http://localhost:9000';
    process.env.S3_BUCKET='audio-local';
    process.env.S3_ACCESS_KEY='test';
    process.env.S3_SECRET_KEY='test-secret';
    const fetchMock = vi.fn(async (_url:string|URL|Request, init?:RequestInit) => {
      if (init?.method === 'HEAD') return new Response(null,{status:200,headers:{'content-type':'audio/mpeg','content-length':'100'}});
      throw new Error('GET should not be called for an unsatisfiable range');
    });
    vi.stubGlobal('fetch',fetchMock);
    const storage = new AvatarStorageService({} as never);
    await expect(storage.readObject('podcasts/test/audio.mp3','bytes=200-300')).resolves.toMatchObject({
      status:416,
      contentRange:'bytes */100'
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
