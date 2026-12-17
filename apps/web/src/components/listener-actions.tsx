'use client';
import {useEffect,useRef,useState} from 'react';
import {Bookmark, LoaderCircle, Pause, Play, UserPlus, UserMinus} from 'lucide-react';
import {authenticatedRequest} from '@/lib/auth-api';
import {useAuthStore} from '@/lib/auth-store';
import {formatClock} from '@/lib/player-queue';
import {usePlayerStore, type PlayerTrack} from '@/lib/player-store';
import { useTranslations } from 'next-intl';

export function PodcastSubscriptionButton({podcastId,compact=false}:{podcastId:string;locale:'en'|'fa';compact?:boolean}){
  const t = useTranslations('listenerActions');
 const [active,setActive]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const user=useAuthStore(s=>s.user);
 useEffect(()=>{if(!user){setActive(false);return;}let live=true;authenticatedRequest<{subscribed:boolean}>(`/listener/podcasts/${podcastId}/subscription`).then(x=>{if(live)setActive(x.subscribed);}).catch(()=>{});return()=>{live=false;};},[user?.id,podcastId]);
 async function toggle(){if(!user)return;setBusy(true);setError('');try{await authenticatedRequest(`/listener/podcasts/${podcastId}/subscribe`,{method:active?'DELETE':'POST'});setActive(!active);}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 const label=!user?(t('signInToFollow')):busy?'…':active?(t('unfollow')):(t('followPodcast'));
 return <><button type="button" className={compact?'card-action':'listener-action'} disabled={!user||busy} aria-pressed={active} aria-label={label} title={label} onClick={(event)=>{event.preventDefault();event.stopPropagation();void toggle();}}>{compact?(active?<UserMinus size={16}/>:<UserPlus size={16}/>):label}</button>{error?<span className="listener-error" role="status">{error}</span>:null}</>;
}
export function EpisodeFavoriteButton({episodeId,compact=false}:{episodeId:string;locale:'en'|'fa';compact?:boolean}){
  const t = useTranslations('listenerActions');
 const [active,setActive]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const user=useAuthStore(s=>s.user);
 useEffect(()=>{if(!user){setActive(false);return;}let live=true;authenticatedRequest<{favorited:boolean}>(`/listener/episodes/${episodeId}/favorite`).then(x=>{if(live)setActive(x.favorited);}).catch(()=>{});return()=>{live=false;};},[user?.id,episodeId]);
 async function toggle(){if(!user)return;setBusy(true);setError('');try{await authenticatedRequest(`/listener/episodes/${episodeId}/favorite`,{method:active?'DELETE':'POST'});setActive(!active);}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}}
 const label=!user?(t('signInToSave')):busy?'…':active?(t('removeFavorite')):(t('addToFavorites'));
 return <><button type="button" className={compact?'card-action':'listener-secondary-action'} disabled={!user||busy} aria-pressed={active} aria-label={label} title={label} onClick={(event)=>{event.preventDefault();event.stopPropagation();void toggle();}}>{compact?<Bookmark size={16} fill={active?'currentColor':'none'}/>:label}</button>{error?<span className="listener-error" role="status">{error}</span>:null}</>;
}
export function TrackedAudioPlayer({
 episodeId, audioUrl, durationSeconds, title, podcastTitle, podcastSlug, artworkUrl, author, creatorName, startAtSeconds
}:{
 episodeId:string; audioUrl:string; durationSeconds:number|null|undefined; locale:'en'|'fa'; startAtSeconds?:number | undefined;
 title:string; podcastTitle:string; podcastSlug:string; artworkUrl?:string|null|undefined; author?:string|null|undefined; creatorName?:string|null|undefined;
}){
  const t = useTranslations('listenerActions');
 
 const track=usePlayerStore(s=>s.track);
 const status=usePlayerStore(s=>s.status);
 const currentTime=usePlayerStore(s=>s.currentTime);
 const duration=usePlayerStore(s=>s.duration);
 const error=usePlayerStore(s=>s.error);
 const active=track?.id===episodeId;
 const playing=active&&(status==='playing'||status==='buffering');
 const busy=active&&(status==='loading'||status==='buffering');
 const payload:PlayerTrack={id:episodeId,title,podcastTitle,podcastSlug,author,creatorName,artworkUrl,audioUrl,durationSeconds};
 const deepLinkKey=useRef<string|null>(null);
 useEffect(()=>{const key=`${episodeId}:${startAtSeconds??''}`;if(deepLinkKey.current===key)return;deepLinkKey.current=key;if(startAtSeconds===undefined||!Number.isFinite(startAtSeconds)||startAtSeconds<0)return;if(active){usePlayerStore.getState().seek(startAtSeconds);return;}const startPayload:PlayerTrack={id:episodeId,title,podcastTitle,podcastSlug,author,creatorName,artworkUrl,audioUrl,durationSeconds};void usePlayerStore.getState().loadTrack(startPayload,{autoplay:false,startAtSeconds});},[episodeId,startAtSeconds,active,title,podcastTitle,podcastSlug,author,creatorName,artworkUrl,audioUrl,durationSeconds]);
 function start(){void usePlayerStore.getState().loadTrack(payload,{autoplay:true});}
 function toggle(){if(!active){start();return;}void usePlayerStore.getState().toggle();}
 return <section className="episode-nowplaying">
  <div className="episode-nowplaying-head">
   <div>
    <span className="listener-eyebrow">{t('nowPlaying')}</span>
    <p>{active?(t('thisEpisodeIsLoaded')):(t('playsInTheGlobal') )}</p>
   </div>
   <button type="button" className="player-play" aria-label={playing?(t('pause')):(t('play'))} onClick={toggle}>
    {busy?<LoaderCircle size={20} className="player-spin"/>:playing?<Pause size={20} fill="currentColor"/>:<Play size={20} className="icon-flip" fill="currentColor"/>}
   </button>
  </div>
  <div className="player-progress">
   <span className="player-time">{formatClock(active?currentTime:0)}</span>
   <div className="player-progress-track" role="slider" tabIndex={0} aria-label={t('playbackProgress')}
     aria-valuemin={0} aria-valuemax={Math.floor((active?duration:durationSeconds)||0)} aria-valuenow={Math.floor(active?currentTime:0)} aria-valuetext={formatClock(active?currentTime:0)}
     onClick={(event)=>{const rect=event.currentTarget.getBoundingClientRect();const rtl=document.documentElement.dir==='rtl';const x=rtl?rect.right-event.clientX:event.clientX-rect.left;const total=(active?duration:durationSeconds)||0;const target=Math.max(0,Math.min(total,(x/Math.max(1,rect.width))*total));if(!active){void usePlayerStore.getState().loadTrack(payload,{autoplay:true,startAtSeconds:target});return;}usePlayerStore.getState().seek(target);}}
     onKeyDown={(event)=>{const step=event.shiftKey?30:5;const total=(active?duration:durationSeconds)||0;let target:number|null=null;if(event.key==='ArrowRight'||event.key==='ArrowUp')target=(active?currentTime:0)+step;if(event.key==='ArrowLeft'||event.key==='ArrowDown')target=(active?currentTime:0)-step;if(target===null)return;event.preventDefault();target=Math.max(0,Math.min(total,target));if(!active){void usePlayerStore.getState().loadTrack(payload,{autoplay:true,startAtSeconds:target});return;}usePlayerStore.getState().seek(target);}}>
    <i className="player-progress-fill" style={{width:`${active&&duration>0?Math.min(100,(currentTime/duration)*100):0}%`}}/>
   </div>
   <span className="player-time">{formatClock(active?duration:(durationSeconds??0))}</span>
  </div>
  {active&&error?<p className="player-error" role="alert">{error}</p>:null}
  <small className="listener-muted">{t('streamedFromTheOriginal')}</small>
 </section>;
}
