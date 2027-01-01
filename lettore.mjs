import {scegli,areaUtile,hints,CONFIG_UHD} from './scelta.mjs';
// Adattato dal lettore Natale 2026, solo codice; nessun servizio esterno.
const get=id=>document.getElementById(id);
const [stage,film,cover,art,bar,pause,audio,full,status]=
  ['stage','film','cover','copertina','controls','pause','audio','full','status'].map(get);
const invito=get('invito-testo');
function invitoAvvio(caricamento=false){invito.textContent=caricamento?'Caricamento del filmato...':'Clicca qui per avviare il filmato';cover.setAttribute('aria-busy',String(caricamento));}
const file=Object.freeze({balanced:stage.dataset.balanced,uhd:stage.dataset.uhd});
const conn=navigator.connection;
let changed=false,decode=null,source=null,started=false,hide=0,busy=false,forceBalanced=false,attempt=0;
const stageFullscreen=Boolean(document.fullscreenEnabled&&stage.requestFullscreen);
const nativeFullscreen=typeof film.webkitEnterFullscreen==='function';
full.hidden=!(stageFullscreen||nativeFullscreen);
function capaceSchermo() {
  const r=stage.getBoundingClientRect();
  return areaUtile(r.width,r.height,window.devicePixelRatio,window.matchMedia('(pointer: fine) and (hover: hover)').matches);
}
const onChange=()=>{changed=true;};
conn?.addEventListener?.('change',onChange);
let decodeStarted=false;
function verificaDecodifica(){
  if(decodeStarted||source!==null||!capaceSchermo())return;
  decodeStarted=true;
  try {
    const mc=navigator.mediaCapabilities;
    if(typeof mc?.decodingInfo==='function')mc.decodingInfo(CONFIG_UHD)
      .then(v=>{if(source===null)decode=v;})
      .catch(()=>{});
  } catch {}
}
verificaDecodifica();
window.addEventListener('resize',verificaDecodifica);
function report(m){status.textContent=m;status.hidden=!m;}
function reveal() {
  stage.classList.add('show');
  clearTimeout(hide);
  hide=setTimeout(()=>{
    if(!film.paused&&!document.activeElement?.matches(':focus-visible'))stage.classList.remove('show');
  },2400);
}
function sync() {
  pause.textContent=film.paused?'▶':'Ⅱ';
  pause.setAttribute('aria-label',film.paused?'Riprendi':'Pausa');
  audio.textContent=film.muted?'♪̸':'♪';
  audio.setAttribute('aria-label',film.muted?'Attiva audio':'Disattiva audio');
  audio.setAttribute('aria-pressed',String(film.muted));
  full.setAttribute('aria-label',document.fullscreenElement?'Esci da schermo intero':'Schermo intero');
}
function pick() {
  if(forceBalanced)return 'balanced';
  try {
    const url=new URL(art.currentSrc||art.src,location.href);
    const entries=url.origin===location.origin ? performance.getEntriesByName(url.href,'resource') : [];
    return scegli({area:capaceSchermo(), decode, entry:entries.at(-1),coverURL:url.href,
      now:performance.now(),hints:{...hints(conn),changed,
        economy:hints(conn).economy||window.matchMedia('(prefers-reduced-data: reduce)').matches}});
  } catch {return 'balanced';}
}
window.addEventListener('pageshow',e=>{if(e.persisted&&!source)changed=true;});
function resetFailed(){
  const wasUHD=source==='uhd';
  if(wasUHD)forceBalanced=true;
  attempt++;busy=false;started=false;source=null;
  film.pause();film.removeAttribute('src');film.preload='none';film.load();film.hidden=true;
  cover.hidden=false;bar.hidden=true;invitoAvvio();
  report(wasUHD?'Riproduzione ad alta risoluzione non disponibile. Tocca nuovamente la copertina per riprovare.':'Riproduzione non riuscita. Tocca nuovamente la copertina per riprovare.');
}
cover.addEventListener('click',()=>{
  if (busy||started) return;
  busy=true;invitoAvvio(true);report('');
  const n=++attempt;
  source=pick();
  conn?.removeEventListener?.('change',onChange);
  window.removeEventListener('resize',verificaDecodifica);
  film.src=file[source];film.preload='auto';
  film.hidden=false;film.muted=false;film.defaultMuted=false;film.volume=1;
  // play() chiamato immediatamente nel gesto: niente await, nessuna richiesta diagnostica aggiuntiva.
  const fail=()=>{if(n===attempt)resetFailed();};
  try { Promise.resolve(film.play()).then(()=>{
    if(n!==attempt)return;
    busy=false;started=true;invitoAvvio();cover.hidden=true;bar.hidden=false;sync();reveal();
  },fail); } catch {fail();}
});
pause.addEventListener('click',()=>{
  if(film.paused) {try {Promise.resolve(film.play()).catch(()=>report('Ripresa non riuscita.'));}catch{report('Ripresa non riuscita.');}}
  else film.pause();
  sync();reveal();
});
audio.addEventListener('click',()=>{film.muted=!film.muted;sync();reveal();});
full.addEventListener('click',()=>{
  try{
    if(stageFullscreen){
      const p=document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen();
      Promise.resolve(p).catch(()=>report('Schermo intero non disponibile.'));
    } else if(nativeFullscreen)film.webkitEnterFullscreen();
  }catch{report('Schermo intero non disponibile.');}
});
for(const k of ['play','pause','playing','volumechange'])film.addEventListener(k,sync);
for(const k of ['pointermove','pointerdown','focusin','focusout'])stage.addEventListener(k,()=>{if(started)reveal();});
document.addEventListener('fullscreenchange',sync);
film.addEventListener('error',()=>{
  if(source===null)return;
  // Niente cambi di qualità durante la riproduzione. Solo dopo un errore fatale, nuovo gesto.
  resetFailed();
});
sync();cover.disabled=false;
