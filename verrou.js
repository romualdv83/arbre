// Ouvre l'arbre chiffré. Rien de la famille n'est lisible ici : tout est dans app.bin et d/.
(()=>{
const page=(location.pathname.split('/').pop()||'index.html').replace('.html','');
const te=new TextEncoder(),td=new TextDecoder();
const b64=u=>btoa(String.fromCharCode(...u)),un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const norme=m=>m.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase(); // majuscule automatique et espaces en trop : sans effet
const base=()=>new Promise((o,n)=>{const r=indexedDB.open(location.pathname.includes('/famille/')?'arbre-famille':'arbre',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>o(r.result);r.onerror=()=>n(r.error)});
const tx=async(mode,f)=>{const d=await base();return new Promise((o,n)=>{const r=f(d.transaction('k',mode).objectStore('k'));r.onsuccess=()=>o(r.result);r.onerror=()=>n(r.error)})};
const lire=()=>tx('readonly',s=>s.get('cle')).catch(()=>null);
const garder=k=>tx('readwrite',s=>s.put(k,'cle')).catch(()=>{});
const vraiFetch=window.fetch.bind(window);
async function enveloppe(m,sel,iter){const p=await crypto.subtle.importKey('raw',te.encode(norme(m)),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sel,iterations:iter},p,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function brute(m){const r=await vraiFetch('cle.json');if(!r.ok)throw Error('reseau');const c=await r.json();
 const e=await enveloppe(m,un(c.sel),c.iter);return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(c.iv)},e,un(c.cle)))}
const cleContenu=b=>crypto.subtle.importKey('raw',b,'AES-GCM',false,['decrypt']);
async function ouvrir(k,u){const r=await vraiFetch(u);if(!r.ok)throw Error('reseau');const b=new Uint8Array(await r.arrayBuffer());
 return td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},k,b.slice(12)))}
async function lancer(k){const a=JSON.parse(await ouvrir(k,'app.bin'));
 window.fetch=async(u,o)=>{const f=a.fichiers[u];if(!f)return vraiFetch(u,o);return new Response(await ouvrir(k,f),{headers:{'Content-Type':'application/json'}})};
 document.open();document.write(a.pages[page]||a.pages.index);document.close()}
function ecran(h){document.body.innerHTML='<form id="v"><h1>L’arbre</h1>'+h+'<p id="msg" role="alert"></p></form>';return document.getElementById('v')}
const champ=(id,t,ac)=>`<label for="${id}">${t}</label><input id="${id}" type="password" autocomplete="${ac}" autocapitalize="off" autocorrect="off" spellcheck="false" required>`;
const voir='<label class="c"><input type="checkbox" id="oeil"> Afficher ce que je tape</label>';
const oeil=()=>document.getElementById('oeil').onchange=e=>document.querySelectorAll('input:not(#oeil)').forEach(i=>i.type=e.target.checked?'text':'password');
const dire=t=>document.getElementById('msg').textContent=t;
const souci=e=>dire(e.name==='OperationError'?'Mot de passe incorrect.':'Pas de connexion. Réessaie quand tu as du réseau.');
function demander(){const f=ecran(champ('m','Mot de passe de la famille','current-password')+voir+'<button>Ouvrir</button>');oeil();
 f.onsubmit=async e=>{e.preventDefault();dire('Ouverture…');try{const k=await cleContenu(await brute(f.m.value));await garder(k);await lancer(k)}catch(x){souci(x)}}}
function changer(){const f=ecran(champ('m','Mot de passe actuel','current-password')+champ('n','Nouveau mot de passe (au moins 5 mots)','new-password')+champ('n2','Encore une fois','new-password')+voir+'<button>Préparer</button>');oeil();
 f.onsubmit=async e=>{e.preventDefault();const n=norme(f.n.value);
  if(n!==norme(f.n2.value))return dire('Les deux nouveaux mots de passe sont différents.');
  if(n.length<20||n.split(' ').length<5)return dire('Trop court : choisis au moins 5 mots sans rapport entre eux.');
  dire('Un instant…');try{const b=await brute(f.m.value),sel=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iter=600000;
   const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await enveloppe(n,sel,iter),b));
   const code=JSON.stringify({iter,sel:b64(sel),iv:b64(iv),cle:b64(c)});
   const g=ecran('<p>Envoie ce code à Claude. Il ne contient pas ton mot de passe. L’ancien reste valable tant que le code n’est pas installé.</p><textarea id="code" readonly rows="7"></textarea><button>Copier le code</button>');
   g.code.value=code;g.onsubmit=e=>{e.preventDefault();g.code.select();navigator.clipboard.writeText(code).then(()=>dire('Copié.'),()=>dire('Copie le texte à la main.'))}}catch(x){souci(x)}}}
(async()=>{if(page==='motdepasse')return changer();
 const k=await lire();if(!k)return demander();
 try{await lancer(k)}catch(e){demander();if(e.name!=='OperationError')souci(e)}})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
