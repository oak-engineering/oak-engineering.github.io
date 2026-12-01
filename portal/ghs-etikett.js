/* GHS-Etikett für Arbeitsplatz- und Umfüllgebinde – EINE Quelle für Cockpit V2 (as-gefahrstoffe.js) und Website-Demo
   (gefahrstoffkataster-beispiel.html). Nik 01.12.2026: für jeden Stoff, Größe einstellbar.
   Größen nach CLP Anhang I Nr. 1.2.1 (Mindestmaß je Gebindeinhalt), Piktogramm ≥ 1/15 der Etikettfläche, mind. 1 cm².
   Aufruf: OAK_GHS_ETIKETT({ name, hersteller, artnr, signalwort, h: [[code, wortlaut], …], piktos: [[url, alt], …] }) */
"use strict";
window.OAK_GHS_ETIKETT = function(d){
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pk = (d.piktos || []).map(x => `<img src="${esc(x[0])}" alt="${esc(x[1])}">`).join("");
  const hs = (d.h || []).map(x => `<li><b>${esc(x[0])}</b> ${esc(x[1])}</li>`).join("");
  const farbe = d.signalwort === "Gefahr" ? "#C0392B" : "#E08E0B";
  const w = window.open("", "_blank"); if(!w) return false;
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GHS-Etikett ${esc(d.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;600;700&display=swap" rel="stylesheet">
<style id="seite">@page{size:74mm 105mm;margin:0}</style>
<style>*{box-sizing:border-box}body{margin:0;font-family:Jost,Arial,sans-serif;background:#eef1ee;color:#111}
.leiste{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;padding:12px}
.pill{border:1px solid #2D6A4F;background:#fff;color:#1B4332;border-radius:99px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.pill.an{background:#2D6A4F;color:#fff}.eig{display:none;gap:4px;align-items:center;font-size:13px}.eig.an{display:flex}.eig input{width:64px;padding:5px;border:1px solid #bbb;border-radius:6px;font:inherit}
.hinw{text-align:center;font-size:12px;color:#556;margin:0 12px 8px}
.knopf{display:block;margin:12px auto 20px;padding:10px 22px;border:0;border-radius:99px;background:#2D6A4F;color:#fff;font:inherit;cursor:pointer}
.rahmen{display:flex;justify-content:center;padding:0 12px;overflow:auto}
.et{background:#fff;outline:1px dashed #9ab;overflow:hidden;display:flex;flex-direction:column;padding:3mm;gap:1.5mm;flex:0 0 auto}
.et h1{margin:0;line-height:1.1;font-weight:700}.her{color:#444}
.mitte{display:flex;flex-wrap:wrap;gap:2mm;align-items:flex-start;min-width:0}.pk{display:flex;flex-wrap:wrap;gap:1.5mm;flex:0 0 auto}.pk img{display:block}
.sw{display:inline-block;font-weight:700;color:#fff;background:${farbe};border-radius:1.5mm;padding:.4em .8em;align-self:flex-start}
ul{margin:0;padding:0;list-style:none;line-height:1.25}li{margin:0 0 .25em}
.um{margin-top:auto;border-top:.3mm solid #333;padding-top:1mm;display:flex;justify-content:space-between;color:#333}
.fn{color:#666}
@media print{body{background:#fff}.leiste,.hinw,.knopf,.eig{display:none!important}.rahmen{padding:0}.et{outline:0}}</style></head><body>
<div class="leiste" id="leiste"></div><div class="eig" id="eig" style="justify-content:center;margin-bottom:8px">Breite <input id="bw" type="number" min="30" max="297" value="74"> × Höhe <input id="bh" type="number" min="20" max="420" value="105"> mm</div>
<p class="hinw" id="hinw"></p>
<div class="rahmen"><div class="et" id="et">
<h1 id="t">${esc(d.name)}</h1><div class="her">${esc([d.hersteller, d.artnr ? "Art.-Nr. " + d.artnr : ""].filter(Boolean).join(" · "))}</div>
<div class="mitte"><div class="pk" id="pk">${pk}</div>${d.signalwort ? `<span class="sw">${esc(d.signalwort)}</span>` : ""}</div>
<ul id="hs">${hs || "<li>Keine H-Sätze hinterlegt – Angaben aus SDB Abschnitt 2 ergänzen.</li>"}</ul>
<div class="um"><span>Umgefüllt am: ____________</span><span>von: ________</span></div>
<div class="fn">Betriebliche Kennzeichnung (GefStoffV, TRGS 201). Maßgeblich: Sicherheitsdatenblatt Abschnitt 2.</div>
</div></div>
<button class="knopf" onclick="print()">Etikett drucken</button>
<script>
const GR=[["A8 · bis 3 l",52,74,"Gebinde bis 3 l: mindestens 52 × 74 mm (wenn möglich)"],["A7 · 3–50 l",74,105,"Gebinde über 3 l bis 50 l: mindestens 74 × 105 mm"],["A6 · 50–500 l",105,148,"Gebinde über 50 l bis 500 l: mindestens 105 × 148 mm"],["A5 · über 500 l",148,210,"Gebinde über 500 l: mindestens 148 × 210 mm"],["Avery 99 × 68",99.1,67.7,"Etikettenbogen 2 × 4 (z. B. Avery L7165), Querformat"],["Eigene Größe",0,0,"Größe frei wählen. CLP-Mindestmaße beachten."]];
let wahl=1;const L=document.getElementById("leiste"),et=document.getElementById("et");
GR.forEach((g,i)=>{const b=document.createElement("button");b.className="pill";b.textContent=g[0];b.onclick=()=>{wahl=i;bau()};L.appendChild(b)});
document.getElementById("bw").oninput=bau;document.getElementById("bh").oninput=bau;
function bau(){
  const g=GR[wahl],eig=g[1]===0;[...L.children].forEach((b,i)=>b.classList.toggle("an",i===wahl));
  document.getElementById("eig").classList.toggle("an",eig);document.getElementById("hinw").textContent=g[3];
  const W=eig?Math.max(30,+document.getElementById("bw").value||74):g[1],H=eig?Math.max(20,+document.getElementById("bh").value||105):g[2];
  document.getElementById("seite").textContent="@page{size:"+W+"mm "+H+"mm;margin:0}";
  et.style.width=W+"mm";et.style.height=H+"mm";
  const imgs=[...document.querySelectorAll("#pk img")],n=Math.max(1,imgs.length),kurz=Math.min(W,H);
  /* Piktogramm: Raute mind. 1/15 der Fläche (CLP Anh. I 1.2.1), mind. 1 cm²; Bildkante = Raute/0,7 */
  let pkS=Math.max(10,Math.sqrt(W*H/15)/0.7*0.75);pkS=Math.min(pkS,kurz*0.4,(W-8)/Math.min(n,4)-1.5);
  let f=kurz/13;
  const setz=()=>{imgs.forEach(i=>{i.style.width=pkS+"mm";i.style.height=pkS+"mm"});
    et.style.fontSize=(f*0.62)+"mm";document.getElementById("t").style.fontSize=(f*1.2)+"mm";
    et.querySelector(".fn").style.fontSize=Math.max(1.4,f*0.4)+"mm";et.querySelector(".um").style.fontSize=Math.max(1.6,f*0.5)+"mm"};
  setz();let k=0;
  const mi=document.getElementById("pk").parentNode,breit=()=>mi.scrollWidth>mi.clientWidth+1,hoch=()=>et.scrollHeight>et.clientHeight+1;
  while((breit()||hoch())&&k<150){ if(breit()&&pkS>10){pkS=Math.max(10,pkS*0.93)}else if(f*0.62>2.1||pkS<=10.5){f*=0.95}else{pkS=Math.max(10,pkS*0.93)} setz();k++ }
}
bau();if(document.fonts)document.fonts.ready.then(bau);addEventListener("load",bau);
<\/script></body></html>`);
  w.document.close(); return true;
};
