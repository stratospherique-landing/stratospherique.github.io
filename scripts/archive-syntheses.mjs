import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const origin="https://www.stratospherique.com";
const axes={global:["Le panorama","panorama"],capab:["Technologie","technologie"],capital:["Capital et marché","capital-et-marche"],france:["France et Europe","france-et-europe"],usages:["Usages et adoption","usages-et-adoption"],monde:["Géopolitique","geopolitique"],radar:["Radar et postures","radar-et-postures"]};
const dateFormat=new Intl.DateTimeFormat("fr-FR",{dateStyle:"long",timeZone:"Europe/Paris"});
const localDay=new Intl.DateTimeFormat("sv-SE",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Europe/Paris"});
const knownKeys=new Set(Object.keys(axes));
const clean=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slugOk=s=>/^[a-z-]+$/.test(s);
const forbidden=/\b(?:attaqu\p{L}*|arme\p{L}*|exploit\p{L}*|intrusion\p{L}*|pirat\p{L}*|malware|ransomware|payload|recrut\p{L}*|guerre|combatt\p{L}*|militair\p{L}*|biolog\p{L}*|virus|toxine\p{L}*|pathog\p{L}*|fissil\p{L}*|missile\p{L}*|bomb\p{L}*|explos\p{L}*|drogu\p{L}*)\b/iu;

function timestamp(value) {
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))return null;
  const t=new Date(value);
  if(!Number.isFinite(t.getTime())||t.getUTCFullYear()<2020||t.getTime()>Date.now()+86400000)return null;
  const [y,m,d]=value.slice(0,10).split("-").map(Number);
  const local=new Date(Date.UTC(y,m-1,d));
  if(local.getUTCFullYear()!==y||local.getUTCMonth()!==m-1||local.getUTCDate()!==d)return null;
  return t.toISOString();
}
function excerpts(note) {
  if(!Array.isArray(note.faits))return [];
  const checked=note.faits.filter(p=>typeof p==="string"&&p.length>=30&&p.length<=310&&!(forbidden.test(p)||/[<>\[\]{}\r\n\x00-\x1f]/.test(p)||/https?:|www\.|__|\*\*/i.test(p)));
  return [...new Set(checked)].slice(0,5);
}
function safeCorpus(feed,axis,date) {
  const end=Date.parse(date),begin=end-7*86400000;
  return [...new Set((Array.isArray(feed.items)?feed.items:[]).filter(x=>x&&(axis==="global"||x.category===axis)&&((t)=>t>begin&&t<=end)(typeof x.ts==="number"?x.ts:Date.parse(x.ts))).map(x=>x.source).filter(x=>typeof x==="string"&&/^[\p{L}\p{N} .&’'()-]{1,60}$/u.test(x)))].sort((a,b)=>a.localeCompare(b,"fr")).slice(0,8);
}
function normalize(feed){
  if(!feed||typeof feed!=="object"||!feed.syntheses||typeof feed.syntheses!=="object")return [];
  const gathered=timestamp(feed.generatedAt);
  return Object.entries(feed.syntheses).flatMap(([axis,item])=>{
    if(!knownKeys.has(axis)||!item||typeof item!=="object"||typeof item.titre!=="string"||!item.titre.trim())return [];
    const generatedAt=timestamp(item.generatedAt??feed.generatedAt);
    if(!generatedAt)return [];
    const date=localDay.format(new Date(generatedAt)),label=axes[axis][0],slug=axes[axis][1];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!slugOk(slug))return [];
    return [{axis,date,slug,title:label+" : la synthèse du "+dateFormat.format(new Date(generatedAt)),generatedAt,feedGeneratedAt:gathered,highlights:excerpts(item),corpus:safeCorpus(feed,axis,gathered??generatedAt)}];
  }).sort((a,b)=>a.slug.localeCompare(b.slug,"fr"));
}
const style=`*{box-sizing:border-box}body{margin:0;color:#0e0e0c;background:#fff;font:1.13rem/1.65 system-ui,sans-serif}.top{position:sticky;top:0;background:#fff;border-bottom:1px solid #e7e7e4;padding:.8rem 0}.wrap{width:min(68ch,calc(100% - 2rem));margin:auto}nav{display:flex;flex-wrap:wrap;gap:.45rem 1.15rem;font-size:.95rem}a{color:#2d00e3;text-underline-offset:.2em}a:focus-visible{outline:2px solid currentColor;outline-offset:3px}.head{padding:3rem 0 2rem;border-bottom:1px solid #e7e7e4}h1{font-size:clamp(2.4rem,7vw,4.4rem);line-height:1.03;letter-spacing:-.05em;margin:.55rem 0 .85rem}h2{font-size:1.55rem;line-height:1.15;margin:1.65rem 0 .6rem}.kicker{color:#2d00e3;font:700 .88rem/1.3 system-ui,sans-serif;letter-spacing:.085em;text-transform:uppercase}.note{border-left:4px solid #2d00e3;background:#f5f2ff;padding:.8rem 1rem;margin:1.1rem 0}.list{padding-left:1.35rem}.list li{margin:.65rem 0}.foot{margin-top:2rem;padding:1.4rem 0;border-top:1px solid #e7e7e4;font-size:.95rem}`;
const link=(url,caption)=>'<a href="'+clean(url)+'" target="_blank" rel="noopener noreferrer">'+clean(caption)+'</a>';
const layout=(title,path,desc,body)=>`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${clean(title)} · Stratosphérique</title><link rel="canonical" href="${clean(origin+path)}"><meta name="description" content="${clean(desc)}"><meta property="og:title" content="${clean(title)}"><meta property="og:description" content="${clean(desc)}"><meta property="og:url" content="${clean(origin+path)}"><meta property="og:type" content="${path.endsWith('.html')?'article':'website'}"><style>${style}</style><link rel="stylesheet" href="/assets/analytics-consent.css?v=2"><script defer src="/assets/analytics-consent.js?v=3" data-ga4="G-GJMCCQWSE3" data-tone="formal" data-privacy-url="/mentions-legales.html#donnees"></script></head>
<body><header class="top"><nav aria-label="Navigation principale" class="wrap">${link("/","Stratosphérique")} ${link("/syntheses/","Archives des synthèses")} ${link("/observatoire.html","L’Observatoire")}</nav></header><main class="wrap">${body}</main></body></html>\n`;
const articlePath=e=>'/syntheses/'+e.date+'/'+e.slug+'.html';
function article(e) {
  const date=dateFormat.format(new Date(e.generatedAt));
  const read=e.highlights.length?'<h2>Ce que la synthèse a retenu</h2><ul class="list">'+e.highlights.map(t=>'<li>'+clean(t)+'</li>').join("")+'</ul>':'<p>Aucun extrait n’a été repris dans cette édition.</p>';
  const corpus=e.corpus.length?'<p>Parmi les médias suivis pour cet axe : '+e.corpus.map(clean).join(", ")+'.</p>':"";
  return layout(e.title,articlePath(e),"Synthèse automatique de l’Observatoire de Stratosphérique, datée et archivée.",`<article><header class="head"><p class="kicker">Synthèse automatique</p><h1>${clean(e.title)}</h1><p>Observatoire de Stratosphérique · <time datetime="${clean(e.generatedAt)}">${clean(date)}</time></p></header><p class="note">Note produite automatiquement à partir de la veille. Les éléments ci-dessous sont attribués à cette synthèse : ils ne constituent pas une vérification indépendante ni un article signé par Nathalie Beugé.</p>${read}<h2>Corpus de l’axe</h2><p>Les médias ci-dessous font partie de la veille ; ils ne sont pas chacun la source d’une affirmation particulière.</p>${corpus}<p>${link("/observatoire.html#field","Voir le Radar et les articles du corpus")}</p></article><footer class="foot">${link("/syntheses/","Consulter les autres synthèses")}</footer>`);
}
function archiveIndex(entries){
 const rows=entries.map(e=>'<li>'+link(articlePath(e),e.title)+'</li>').join("");
 return layout("Archives des synthèses automatiques","/syntheses/","Les synthèses automatiques, classées par date et par axe, de l’Observatoire de Stratosphérique.",'<header class="head"><p class="kicker">Observatoire IA</p><h1>Archives des synthèses</h1><p>Les notes produites par la veille, à distinguer des articles signés de la une.</p></header><ul class="list">'+rows+'</ul><footer class="foot">'+link("/observatoire.html","Ouvrir l’Observatoire")+'</footer>');
}
function validEntry(e){
 return e&&knownKeys.has(e.axis)&&typeof e.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&e.slug===axes[e.axis][1]&&typeof e.title==="string"&&timestamp(e.generatedAt)&&localDay.format(new Date(e.generatedAt))===e.date;
}
export async function publishArchives(root) {
 const base=resolve(root), from=join(base,"data","feeds.json"), dest=join(base,"syntheses"), manifest=join(dest,"index.json");
 const feed=JSON.parse(await readFile(from,"utf8"));
 const incoming=normalize(feed);
 let old=[];try{old=JSON.parse(await readFile(manifest,"utf8")).entries;if(!Array.isArray(old)||old.some(e=>!validEntry(e)))throw Error("Archive invalide : aucun fichier modifié.");}catch(e){if(e.code!=="ENOENT")throw e;}
 const key=e=>e.date+"/"+e.slug,newRows=incoming.filter(e=>!old.some(o=>key(o)===key(e)));
 if(!newRows.length)return {added:0,total:old.length,paths:[]};
 const paths=[];
 for(const e of newRows){const p=join(base,articlePath(e));await mkdir(dirname(p),{recursive:true});try{await writeFile(p,article(e),{flag:"wx"});}catch(err){if(err.code!=="EEXIST")throw err;const existing=await readFile(p,"utf8");if(existing!==article(e))throw Error("Article existant différent : aucun écrasement.");}paths.push(articlePath(e).slice(1));}
 const rows=[...old,...newRows.map(({highlights,corpus,...meta})=>meta)].sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug,"fr"));
 await writeFile(join(dest,"index.html"),archiveIndex(rows));
 await writeFile(manifest,JSON.stringify({entries:rows},null,2)+"\n");
 return {added:newRows.length,total:rows.length,paths:[...paths,"syntheses/index.html","syntheses/index.json"]};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 publishArchives(process.argv[2]||".").then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
