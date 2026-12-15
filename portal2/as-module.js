/* OAK EHS-Cockpit – Module (Nik 15.12.2026): je Thema genau eine Verfahrensanweisung mit Anlagen. Die Teile stehen dort,
   wo sie hingehören: VA unter Organisation → Verfahrensanweisungen, BA/Formulare/Aushänge unter Unterlagen, Prüfungen unter
   Prüfungen, Unterweisung unter Unterweisungen. Die Seite „Module“ zeigt nur, welche Module es gibt und welche freigeschaltet sind.
   Daten: as_modul_master (Vorlage OAK) · as_modul_betrieb (Fassung des Betriebs: Betriebsdaten, Textänderungen, Ergänzungen)
   · as_modul_version (freigegebene Revisionen, RPC as_modul_freigeben, nur Geschäftsführung).
   Dokument = Modul-HTML der Vorlage im iframe; Bearbeiten/Versionen/Vergleich macht tools/vorlagen/modul_editor.js darin,
   dieses Skript ist sein Gastgeber (window.asModulHost). Globale Namen: asMd/AS_MD. */
"use strict";

AS_ICON.module = '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>';
const AS_MD = { betrieb: [], master: [], versionen: {}, html: {}, speichernTimer: null, geladen: false };
const AS_MD_ART = { BA: ["ba-sammel", "Betriebsanweisung"], FO: ["formulare", "Formular"], PP: ["formulare", "Prüfplakette"], AH: ["vorfall-aushang", "Aushang"], UW: ["unterweisungen", "Unterweisung"] };

async function asMdLaden(){
  const k = encodeURIComponent(AS.kunde);
  AS_MD.betrieb = await apiGet(`/rest/v1/as_modul_betrieb?kunde_slug=eq.${k}&select=*`).catch(() => []);
  AS_MD.master = await apiGet(`/rest/v1/as_modul_master?select=modul,fassung,va_nr,titel,aenderungen,erstellt_am,anlagen:inhalt->anlagen,anlagen_titel:inhalt->anlagen_titel,pruefart:inhalt->>pruefart&order=modul,fassung.desc`).catch(() => []);
  const v = await apiGet(`/rest/v1/as_modul_version?kunde_slug=eq.${k}&select=*&order=rev`).catch(() => []);
  AS_MD.versionen = {}; v.forEach(x => (AS_MD.versionen[x.modul] = AS_MD.versionen[x.modul] || []).push(x));
  AS_MD.geladen = true;
}
function asMdNeuester(modul){ return AS_MD.master.filter(m => m.modul === modul).sort((a, b) => b.fassung - a.fassung)[0]; }
function asMdInfo(modul, fassung){ return AS_MD.master.find(m => m.modul === modul && m.fassung === fassung) || asMdNeuester(modul) || {}; }
function asMdStandText(b){ const v = AS_MD.versionen[b.modul] || [], m = asMdNeuester(b.modul) || {};
  return (v.length ? "Rev. " + v[v.length - 1].rev + " freigegeben am " + asDat(v[v.length - 1].freigegeben_am) : "noch nicht freigegeben")
    + (m.fassung > b.master_fassung ? " · neue Vorlage verfügbar" : ""); }

/* ---------------- Übersicht: welche Module gibt es, welche sind freigeschaltet ---------------- */
AS_SEITEN.module = { titel: "Module", icon: "▤", sort: 9.1, async render(main){
  main.innerHTML = `<h1 class="seite">Module</h1><p class="unter">wird geladen …</p>`;
  await asMdLaden();
  const alle = [...new Set(AS_MD.master.map(m => m.modul))];
  const wo = b => { const m = asMdNeuester(b.modul) || {}, anl = m.anlagen || [];
    return [`<a href="#organisation/va" data-va="${esc(b.modul)}">${esc(m.va_nr)} unter Organisation</a>`,
      anl.some(a => /^(BA|FO|PP|AH)-/.test(a)) ? `<a href="#unterlagen">Anlagen unter Unterlagen</a>` : "",
      m.pruefart ? `<a href="#pruefungen/arten">Prüfungen</a>` : "", anl.includes("UW") ? `<a href="#unterweisungen">Unterweisung</a>` : ""].filter(Boolean).join(" · "); };
  main.innerHTML = `<h1 class="seite">Module</h1>
    <p class="unter">Je Thema eine Verfahrensanweisung mit allen Anlagen. Die Teile stehen dort, wo sie hingehören.</p>
    <div class="karte"><h2>Module</h2><div class="zeilen">${alle.map(x => { const m = asMdNeuester(x), b = AS_MD.betrieb.find(y => y.modul === x);
      return `<div class="z"><div><b>${esc(m.va_nr)} ${esc(m.titel)}</b><small>${b ? asMdStandText(b) + " · " + wo(b) : "Anlagen: " + esc((m.anlagen || []).join(", "))}</small></div>
        <span>${b ? asChip("freigeschaltet", "gruen") : asDarf("oak") ? `<button class="btn klein" data-frei="${esc(x)}">Freischalten</button>` : asChip("nicht gebucht", "grau")}</span></div>`; }).join("")
      || '<p class="hinweis">Noch keine Module.</p>'}</div></div>`;
  main.querySelectorAll("[data-va]").forEach(a => a.onclick = () => { AS.mdAkt = a.dataset.va; });
  main.querySelectorAll("[data-frei]").forEach(btn => btn.onclick = async () => { const m = asMdNeuester(btn.dataset.frei);
    await apiSend("POST", "/rest/v1/as_modul_betrieb", { kunde_slug: AS.kunde, modul: m.modul, master_fassung: m.fassung, geaendert_von: AS.ich }, "return=minimal");
    asMeldung("Modul freigeschaltet"); asZeige(); });
}};

/* ---------------- Organisation → Verfahrensanweisungen ---------------- */
async function asMdOrgVa(box){
  box.innerHTML = `<p class="hinweis">wird geladen …</p>`;
  await Promise.all([asBetriebLaden(), asMdLaden()]);
  const b = AS.mdAkt && AS_MD.betrieb.find(x => x.modul === AS.mdAkt);
  if(b) return asMdDokument(box, b, 1);
  box.innerHTML = `<div class="karte"><h2>Verfahrensanweisungen</h2><div class="zeilen">${AS_MD.betrieb.map(x => { const m = asMdInfo(x.modul, x.master_fassung);
      return `<div class="z" data-md="${esc(x.modul)}"><div><b>${esc(m.va_nr)} ${esc(m.titel)}</b><small>${asMdStandText(x)}</small></div>
        <span>${(asMdNeuester(x.modul) || {}).fassung > x.master_fassung ? asChip("neue Vorlage", "gelb") : x.rev ? asChip("freigegeben", "gruen") : asChip("in Arbeit", "gelb")}</span></div>`; }).join("")
    || `<p class="hinweis">Noch keine Verfahrensanweisung. Module freischalten: Seite „Module“.</p>`}</div></div>`;
  box.querySelectorAll("[data-md]").forEach(z => z.onclick = () => { AS.mdAkt = z.dataset.md; asZeige(); });
}

/* ---------------- Unterlagen: Anlagen der Module als Einträge (öffnen = Moduldokument an dieser Anlage) ---------------- */
async function asMdUnterlagen(){
  if(!AS_MD.geladen) await asMdLaden();
  const out = [];
  AS_MD.betrieb.forEach(b => { const m = asMdInfo(b.modul, b.master_fassung);
    (m.anlagen || []).forEach((a, i) => { const art = AS_MD_ART[a === "UW" ? "UW" : a.slice(0, 2)]; if(!art || a === "UW") return;
      out.push({ kategorie: art[0], titel: a + " " + ((m.anlagen_titel || {})[a] || art[1]), stand: null, updated_at: b.geaendert_am, _md: b.modul, _anker: i + 3,
                 _hinweis: "Anlage " + (i + 1) + " zur " + m.va_nr }); }); });
  return out;
}
function asMdOeffnen(modul, anker){
  const b = AS_MD.betrieb.find(x => x.modul === modul); if(!b) return;
  const dl = asDialog({ titel: asMdInfo(b.modul, b.master_fassung).titel || "Dokument", breit: true, inhalt: `<div id="mdDlg"></div>` });
  asMdDokument(dl.querySelector("#mdDlg"), b, anker, true);
}

/* ---------------- Dokument (VA mit Anlagen) mit Bearbeiten, Versionen, Freigabe ---------------- */
async function asMdDokument(box, b, anker, imDialog){
  const neuester = asMdNeuester(b.modul) || {};
  const fassung = AS.mdUpdate === b.modul ? neuester.fassung : b.master_fassung;
  const info = asMdInfo(b.modul, fassung);
  box.innerHTML = `<p class="hinweis">Vorlage wird geladen …</p>`;
  const key = b.modul + "@" + fassung;
  if(!AS_MD.html[key]){
    const r = await apiGet(`/rest/v1/as_modul_master?modul=eq.${encodeURIComponent(b.modul)}&fassung=eq.${fassung}&select=inhalt`).catch(() => []);
    AS_MD.html[key] = r[0] && r[0].inhalt;
  }
  const inhalt = AS_MD.html[key];
  if(!inhalt){ box.innerHTML = `<p class="hinweis">Vorlage nicht gefunden.</p>`; return; }
  const vers = AS_MD.versionen[b.modul] || [];
  let kopf = "";
  if(!imDialog){
    const art = inhalt.pruefart, obj = art ? asT("as_pruefobjekt").filter(o => o.aktiv !== false && o.art === art) : [];
    const st = obj.map(asPfStand), ids = new Set(obj.map(o => o.id));
    const mg = asT("as_massnahme").filter(m => m._v1 && m._mg && m._mg.status !== "erledigt" && ids.has(m._mg.pruefobjekt_id)).length;
    const faellig = st.filter(s => ["ueberfaellig", "bald", "nie"].includes(s.k)).length, gesp = obj.filter(o => o.gesperrt).length;
    kopf = `<p class="hinweis"><a href="#organisation/va" id="mdZur">Alle Verfahrensanweisungen</a> · ${esc(info.va_nr)} ${esc(info.titel)} · ${asMdStandText(b)}</p>
      ${neuester.fassung > b.master_fassung && AS.mdUpdate !== b.modul ? `<div class="karte" style="border-left:4px solid var(--gelb)"><b>Neue Vorlage verfügbar (Fassung ${neuester.fassung})</b>
        <p class="hinweis">${esc(neuester.aenderungen || "")}</p><button class="btn klein" id="mdUpd">Übernehmen und prüfen</button></div>` : ""}
      ${art ? `<div class="kacheln">
        <div class="kachel k-blau" data-ziel="pruefungen/kataster"><div class="lbl">Im Prüfkataster</div><div class="zahl">${obj.length}</div><div class="hinweis">Anlage Kataster</div></div>
        <div class="kachel k-${faellig ? "gelb" : "gruen"}" data-ziel="pruefungen/arten"><div class="lbl">Prüfung fällig</div><div class="zahl">${faellig}</div><div class="hinweis">überfällig, bald, ungeprüft</div></div>
        <div class="kachel k-${gesp ? "rot" : "gruen"}" data-ziel="pruefungen/kataster"><div class="lbl">Gesperrt</div><div class="zahl">${gesp}</div><div class="hinweis">bis Prüfung „in Ordnung“</div></div>
        <div class="kachel k-${mg ? "rot" : "gruen"}" data-ziel="maengel"><div class="lbl">Offene Mängel</div><div class="zahl">${mg}</div><div class="hinweis">aus Prüfung und Check</div></div></div>` : ""}`;
  }
  box.innerHTML = kopf + `<iframe class="md-dok" title="${esc(info.titel || "")}" style="width:100%;height:${imDialog ? "78vh" : "calc(100vh - 260px)"};min-height:480px;border:1px solid var(--linie);border-radius:10px;background:#fff"></iframe>`;
  const zur = box.querySelector("#mdZur"); if(zur) zur.onclick = ev => { ev.preventDefault(); AS.mdAkt = null; AS.mdUpdate = null; asZeige(); };
  box.querySelectorAll("[data-ziel]").forEach(k => k.onclick = () => { if(inhalt.pruefart) AS.pfFilter = { art: inhalt.pruefart, q: "" }; asGehe(k.dataset.ziel); });
  const upd = box.querySelector("#mdUpd"); if(upd) upd.onclick = () => { AS.mdUpdate = b.modul; asZeige(); };
  asMdHost(b, vers, fassung);
  const fr = box.querySelector(".md-dok");
  fr.onload = () => { try{ const z = fr.contentDocument.getElementById("de-a" + (anker || 1)); if(z && anker > 1) z.scrollIntoView(); }catch(e){} };
  fr.srcdoc = inhalt.html;
}

/* Gastgeber für den Editor im iframe */
function asMdHost(b, vers, fassung){
  const zuEditor = v => ({ rev: v.rev, datum: asDat(v.freigegeben_am), name: v.erstellt_von || v.freigegeben_von, aenderung: v.aenderung,
    geprueft: v.geprueft || "", freigabe: v.freigegeben_von + ", " + asDat(v.freigegeben_am), werte: v.werte || {}, texte: v.texte || {}, zusaetze: v.zusaetze || [] });
  const update = AS.mdUpdate === b.modul && fassung > b.master_fassung;
  const stand = () => ({ werte: b.werte || {}, texte: b.texte || {}, zusaetze: b.zusaetze || [] });
  window.asModulHost = {
    stand: () => ({ modul: b.modul, va: asMdInfo(b.modul, fassung).va_nr, master_fassung: fassung, versionen: vers.map(zuEditor),
      entwurf: update ? null : stand(), alt: update ? stand() : null,
      darf: { bearbeiten: asDarf("pflegen"), freigeben: asDarf("freigeben") } }),
    entwurfSpeichern: e => {
      clearTimeout(AS_MD.speichernTimer);
      AS_MD.speichernTimer = setTimeout(async () => {
        try{
          const zeile = { werte: e.werte, texte: e.texte, zusaetze: e.zusaetze, status: "entwurf", geaendert_von: AS.ich, geaendert_am: new Date().toISOString() };
          if(update) zeile.master_fassung = fassung;
          await apiSend("PATCH", `/rest/v1/as_modul_betrieb?id=eq.${b.id}`, zeile, "return=minimal");
          Object.assign(b, zeile);
        }catch(err){ if(window.OAK_FEHLER) OAK_FEHLER("as-module", "Modul-Entwurf nicht gespeichert", { modul: b.modul, fehler: String(err) }); asMeldung("Speichern fehlgeschlagen – bitte erneut versuchen."); }
      }, 600);
    },
    freigeben: async ({ aenderung, erstellt, geprueft }) => {
      clearTimeout(AS_MD.speichernTimer);
      await apiSend("PATCH", `/rest/v1/as_modul_betrieb?id=eq.${b.id}`, { werte: b.werte, texte: b.texte, zusaetze: b.zusaetze, master_fassung: fassung }, "return=minimal");
      await apiSend("POST", "/rest/v1/rpc/as_modul_freigeben", { p_modul: b.modul, p_aenderung: aenderung, p_erstellt: erstellt || AS.ich, p_geprueft: geprueft || null, p_kunde: AS.kunde });
      await asMdLaden(); AS.mdUpdate = null;
      asMeldung("Neue Version freigegeben");
      return (AS_MD.versionen[b.modul] || []).map(zuEditor);
    },
  };
}
