import {mkdtemp,mkdir,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {strict as a} from "node:assert";
import {publishArchives as run} from "./archive-syntheses.mjs";
const r=await mkdtemp(join(tmpdir(),"strato-archive-"));
const p=x=>join(r,x), feed=f=>writeFile(p("data/feeds.json"),JSON.stringify(f));
const get=x=>readFile(p(x),"utf8");
const note=(generatedAt,s="Un flux d'images utilise des modèles embarqués dans le navigateur.")=>({generatedAt,titre:"Titre du modèle non repris",faits:[s,"<script>alert(1)</script>","Voir https://fake.example pour plus d'informations.", "Guerre et recrutement : phrase écartée."]});
try{
await mkdir(p("data"));await feed({generatedAt:"2026-12-17T11:39:23Z",syntheses:{capab:note("2026-12-16T23:10:00Z"),monde:note("2026-12-17T02:11:00Z"),unknown:note("2026-12-17T02:12:00Z"),usages:note("2026-02-31T02:12:00Z")}});
a.equal((await run(r)).added,2);const article=await get("syntheses/2026-12-17/technologie.html"), before=await get("syntheses/index.json");
a.match(article,/modèles embarqués/);a.doesNotMatch(article,/<script|fake.example|Guerre et recrutement|Titre du modèle/);
a.equal((await run(r)).added,0);a.equal(await get("syntheses/index.json"),before);
await feed({syntheses:{}});a.equal((await run(r)).added,0);a.equal(await get("syntheses/index.json"),before);
await feed({syntheses:{capital:note(undefined),radar:note("invalid")}});a.equal((await run(r)).added,0);
await feed({generatedAt:"2026-12-18T04:00:00Z",syntheses:{capab:note("2026-12-18T04:00:00Z","Autre donnée vérifiable mise en avant dans cette nouvelle note."),capital:note(undefined)}});
a.equal((await run(r)).total,4);a.equal(await get("syntheses/2026-12-17/technologie.html"),article);
await writeFile(p("data/feeds.json"),"invalid");await a.rejects(run(r));a.equal(JSON.parse(await get("syntheses/index.json")).entries.length,4);
console.log("Passed: Paris date, multiple and unknown axes, duplicate, no synthesis, missing/invalid date, hostile fields, fallback date, archive retention.");
}finally{await rm(r,{recursive:true,force:true});}
