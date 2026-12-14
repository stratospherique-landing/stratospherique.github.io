(() => {
  'use strict';
  const id = document.currentScript?.dataset.ga4;
  if (!/^G-[A-Z0-9]{6,20}$/.test(id || '')) return;
  const key = 'site-analytics-choice-v1';
  const notice = document.currentScript.dataset.privacyUrl || '#donnees';
  const formal = document.currentScript.dataset.tone === 'formal';
  const canMeasure = document.currentScript.dataset.measure !== 'off'
    && !location.search && !location.hash;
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
  let loaded = false;
  const start = () => {
    if (loaded || !canMeasure) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    const gtag = function () { window.dataLayer.push(arguments); };
    gtag('consent', 'default', {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('consent', 'update', {analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js', new Date());
    const publicPage = location.origin + location.pathname;
    let referrer = '';
    try {
      const ref = new URL(document.referrer);
      const host = ref.hostname;
      const accepted = /(?:^|\.)(?:google\.(?:com|fr|be|ch|co\.uk|de|ca)|bing\.com|duckduckgo\.com|instagram\.com|linkedin\.com|facebook\.com|threads\.(?:net|com)|tiktok\.com)$/.test(host);
      if (ref.protocol === 'https:' && (accepted || ref.origin === location.origin)) referrer = ref.origin + '/';
    } catch { /* No valid referrer. */ }
    gtag('config', id, {send_page_view:false,cookie_expires:15552000,cookie_update:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:publicPage,page_referrer:referrer,page_title:location.pathname});
    gtag('event','page_view',{send_to:id,page_location:publicPage,page_referrer:referrer,page_title:location.pathname});
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.append(script);
  };
  const disable = () => {
    window['ga-disable-' + id] = true;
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
    ? 'Avec votre accord, Google Analytics mesure les visites sur le site. Vous pouvez modifier votre choix à tout moment.'
    : 'Si tu l’acceptes, Google Analytics mesure les visites sur le site. Tu peux modifier ton choix à tout moment.';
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
    else {
      disable();
      if (loaded) location.reload();
    }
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
})();
