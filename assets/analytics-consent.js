(() => {
  'use strict';
  const id = document.currentScript?.dataset.ga4;
  if (!/^G-[A-Z0-9]{6,20}$/.test(id || '')) return;
  const key = 'site-analytics-choice-v2';
  const notice = document.currentScript.dataset.privacyUrl || '#donnees';
  const formal = document.currentScript.dataset.tone === 'formal';
  const path = location.pathname === '/index.html' ? '/' : location.pathname;
  const editorial=/^\/(?:articles|portfolio)\/[a-z0-9-]+\.html$|^\/syntheses\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]+\.html$/;
  const hostOK=['https://www.stratospherique.com','https://stratospherique.com'].includes(location.origin);
  const canMeasure=hostOK && self===top && document.currentScript.dataset.measure!=='off' &&
    (editorial.test(path)||['/','/agence.html','/observatoire.html','/manifeste.html','/mentions-legales.html','/syntheses/'].includes(path));
  if(!canMeasure)return;
  const status = () => {
    try {
      const item = JSON.parse(localStorage.getItem(key) || 'null');
      return item?.until > Date.now() && ['granted','denied'].includes(item.choice) ? item.choice : '';
    } catch { return ''; }
  };
  const save = choice => {
    try { localStorage.setItem(key, JSON.stringify({choice, until: Date.now() + 180 * 86400000})); return true; }
    catch { return false; }
  };
  let frame=null, ready=false, pending=[], opened=false;
  const track=(name,target)=>{
    if(!frame || status()!=='granted')return;
    const event={type:'site-measure-event',name,target};
    if(ready)frame.contentWindow?.postMessage(event,location.origin);
    else if(pending.length<25)pending.push(event);
  };
  window.siteMeasure=track;
  const start=()=>{
    if(frame || status()!=='granted')return;
    frame=document.createElement('iframe');
    frame.style.cssText='position:absolute;width:1px;height:1px;border:0;clip-path:inset(100%);pointer-events:none';
    frame.title='Mesure d’audience';frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');
    frame.referrerPolicy='no-referrer';
    frame.srcdoc='<meta charset="utf-8"><meta name="referrer" content="no-referrer"><script defer src="/assets/analytics-runtime-v2.js"></script>';
    frame.addEventListener('load',()=>{
      if(!frame || status()!=='granted')return;
      let ref='';
      try {ref=new URL(document.referrer).origin+'/';} catch {}
      frame.contentWindow?.postMessage({type:'site-measure-init',path,ref},location.origin);
      ready=true;
      for(const event of pending)frame.contentWindow?.postMessage(event,location.origin);
      pending=[];
    },{once:true});
    document.body.append(frame);
    if(editorial.test(path)){
      track('article_open');
      opened=true;
    }
  };
  const disable = () => {
    window['ga-disable-' + id] = true;
    frame?.remove();frame=null;ready=false;pending=[];opened=false;
    const hosts = [...new Set([location.hostname, '.' + location.hostname, '.' + location.hostname.replace(/^www\./, '')])];
    for (const pair of document.cookie.split(';')) {
      const n = pair.split('=')[0].trim();
      if (!/^_ga(?:_|$)/.test(n)) continue;
      document.cookie = n + '=; Max-Age=0; Path=/';
      for (const h of hosts) document.cookie = n + '=; Max-Age=0; Path=/; Domain=' + h;
    }
  };
  const panel = document.createElement('section');
  panel.className = 'site-analytics-panel';
  panel.setAttribute('aria-label','Mesure d’audience');
  panel.innerHTML = '<strong>Mesure d’audience</strong><p></p><a class="site-analytics-notice">En savoir plus</a><div><button type="button" data-choice="denied">Refuser</button><button type="button" data-choice="granted">Accepter</button></div>';
  panel.querySelector('p').textContent = formal
    ? 'Avec votre accord, Google Analytics mesure les visites, certains clics et la lecture des articles. Vous pouvez modifier votre choix à tout moment.'
    : 'Si tu l’acceptes, Google Analytics mesure les visites, certains clics et la lecture des articles. Tu peux modifier ton choix à tout moment.';
  panel.querySelector('a').href = notice;
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'site-analytics-settings';
  settings.textContent = 'Préférences de mesure d’audience';
  settings.setAttribute('aria-expanded','false');
  settings.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    settings.setAttribute('aria-expanded',String(!panel.hidden));
    if (!panel.hidden) panel.querySelector('button').focus();
  });
  const choose = choice => {
    save(choice);
    panel.hidden = true;
    settings.setAttribute('aria-expanded','false');
    settings.focus();
    if (choice === 'granted') start();
    else disable();
  };
  for (const button of panel.querySelectorAll('button[data-choice]')) {
    button.addEventListener('click', () => choose(button.dataset.choice));
  }
  (document.querySelector('footer .footer-bottom') || document.querySelector('footer') || document.body).append(settings);
  document.body.append(panel);
  const choice = status();
  panel.hidden = !!choice || !canMeasure;
  settings.setAttribute('aria-expanded',String(!panel.hidden));
  if (choice === 'granted') start();
  else disable();
  addEventListener('storage',e=>{if(e.key===key && status()!=='granted')disable();});
  function click(e){
    if(e.type==='auxclick' && e.button!==1)return;
    const a=e.target.closest?.('a[href]');
    if(!a)return;
    const h=a.getAttribute('href');
    if(h.startsWith('mailto:') || h.startsWith('https://calendar.app.google/')){
      track('contact_click');return;
    }
    let u; try{u=new URL(h,location.href);}catch{return;}
    if(u.origin!==location.origin){
      if(u.protocol==='https:')track('source_click');
      return;
    }
    if(u.pathname.startsWith('/articles/') && editorial.test(u.pathname))track('article_link_click',u.pathname);
    else if(u.pathname.startsWith('/portfolio/') && editorial.test(u.pathname))track('portfolio_link_click',u.pathname);
    else if(u.pathname.startsWith('/syntheses/') && (editorial.test(u.pathname) || u.pathname==='/syntheses/'))track('synthesis_link_click',u.pathname);
    else if(u.pathname==='/observatoire.html' || u.hash==='#signal-radar' || (path==='/observatoire.html' && u.hash==='#field'))track('radar_open_click');
    else if(u.pathname==='/agence.html')track(u.hash==='#contact' ? 'contact_click' : 'agency_click');
    else if(u.hash==='#contact')track('contact_click');
  }
  addEventListener('click',click,true);
  addEventListener('auxclick',click,true);
  const radar=document.getElementById('signal-frame');
  const radarEvents=['radar_period_change','radar_axis_change','radar_synthesis_change','radar_more_signals'];
  if(radar)addEventListener('message',e=>{
    if(e.origin===location.origin && e.source===radar.contentWindow &&
       e.data?.type==='stratos-radar' && radarEvents.includes(e.data.name))track(e.data.name);
  });
  const article=editorial.test(path) && document.querySelector('main article');
  if(article){
    let elapsed=0, deepest=0, previous=performance.now(), done=false;
    const reset=()=>{previous=performance.now();};
    addEventListener('pagehide',reset);
    document.addEventListener('visibilitychange',reset);
    const timer=setInterval(()=>{
      const now=performance.now(), delta=Math.min(now-previous,1100);
      previous=now;
      if(!opened || status()!=='granted'){elapsed=0;deepest=0;return;}
      if(document.visibilityState!=='visible')return;
      const r=article.getBoundingClientRect();
      if(r.bottom>0 && r.top<innerHeight && r.height>0){
        elapsed+=delta;
        deepest=Math.max(deepest,Math.min(1,(innerHeight-r.top)/r.height));
      }
      if(!done && elapsed>=30000 && deepest>=.75){
        done=true;clearInterval(timer);track('article_read_engaged');
      }
    },1000);
  }
})();
