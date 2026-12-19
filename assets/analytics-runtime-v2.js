(() => {
  'use strict';
  const origin = window.origin;
  const sites = {
    'https://childhoodinthewood.com': ['G-G3CZ3HF32M','citw_ga4_v2'],
    'https://www.stratospherique.com': ['G-GJMCCQWSE3','site-analytics-choice-v2'],
    'https://stratospherique.com': ['G-GJMCCQWSE3','site-analytics-choice-v2']
  };
  if (parent === window || !Object.hasOwn(sites, origin)) return;
  const [id,key] = sites[origin], child = id === 'G-G3CZ3HF32M';
  const allowed = child
    ? 'point_zero_section point_zero_signup_click point_zero_pdf_click folio_open folio_start folio_exercise_shown folio_reminder_download_click tarot_open tarot_section tarot_draw_shown life_path_click astrology_click book_click retreat_click retreat_contact_click'
    : 'article_open article_read_engaged article_link_click synthesis_link_click portfolio_link_click radar_open_click radar_period_change radar_axis_change radar_synthesis_change radar_more_signals agency_click contact_click source_click';
  let tag, page;
  const consent = () => {
    try {
      const c=JSON.parse(localStorage.getItem(key));
      const elapsed=Date.now()-c.at;
      return child ? c.value==='yes' && elapsed>=0 && elapsed<180*864e5 : c.choice==='granted' && c.until>Date.now();
    } catch {return false;}
  };
  const pathOK = p => typeof p === 'string' && (child
    ? ['/', '/point-zero/telechargement/'].includes(p)
    : /^\/(?:[a-z0-9-]+\.html|(?:articles|portfolio)\/[a-z0-9-]+\.html|syntheses\/(?:\d{4}-\d{2}-\d{2}\/[a-z0-9-]+\.html)?)?$/.test(p));
  const editorial = p => pathOK(p) && /^\/(articles|portfolio|syntheses)\//.test(p);
  addEventListener('message',e=>{
    if(e.source!==parent || e.origin!==origin || !consent())return;
    if(e.data?.type==='site-measure-init' && !tag && pathOK(e.data.path)){
      const path=e.data.path;
      const location=origin+path;
      const title=child ? (path==='/' ? 'Childhood in the Wood' : 'Le Point Zéro · Accès au PDF') : path;
      let ref='';
      try {
        const u=new URL(e.data.ref);
        if(u.protocol==='https:' && (u.origin===origin || /(^|\.)(instagram\.com|linkedin\.com|facebook\.com|threads\.(net|com)|tiktok\.com|bing\.com|duckduckgo\.com|google\.(com|fr|be|ch|ca|de|co\.uk))$/.test(u.hostname)))ref=u.origin+'/';
      } catch {}
      page={page_location:location,page_title:title,page_referrer:ref,send_to:id};
      const queue=window.dataLayer=window.dataLayer||[];
      tag=function(){queue.push(arguments);};
      tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      tag('js',new Date());
      tag('config',id,{...page,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:15552000,cookie_update:false});
      tag('event','page_view',page);
      const js=document.createElement('script');
      js.async=true;js.referrerPolicy='no-referrer';
      js.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);
      document.head.append(js);
    }
    if(tag && e.data?.type==='site-measure-event' && allowed.split(' ').includes(e.data.name)){
      const params={...page};
      if(!child && editorial(e.data.target))params.link_url=origin+e.data.target;
      tag('event',e.data.name,params);
    }
  });
})();
