/* OAK EHS-Cockpit – Module (Nik 15.12.2026): je Thema genau eine Verfahrensanweisung mit Anlagen (BA, Formulare, Aushänge,
   Prüfplakette, Unterweisung) – Master von OAK (as_modul_master), Fassung des Betriebs (as_modul_betrieb: Betriebsdaten,
   Textänderungen, Ergänzungen), freigegebene Versionen (as_modul_version, RPC as_modul_freigeben, nur Geschäftsführung).
   Dokument = Modul-HTML des Masters im iframe; Bearbeiten/Versionen/Vergleich macht tools/vorlagen/modul_editor.js darin,
   dieses Skript ist sein Gastgeber (window.asModulHost). Digitale Zwillinge der Anlagen = vorhandene Seiten (Prüfungen,
   Mängel, Unterweisungen, Kalender), hier nur verknüpft und gezählt. Buchbar auch einzeln (Paket „module“, nurModul).
   Globale Namen: asMd/AS_MD. */
"use strict";

AS_ICON.module = '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4"/><path d="M8 12h8M8 15h8M8 18h5"/>';
const AS_MD = { betrieb: [], master: [], versionen: {}, html: {}, speichernTimer: null };

async function asMdLaden(){
  const k = encodeURIComponent(AS.kunde);
  AS_MD.betrieb = await apiGet(`/rest/v1/as_modul_betrieb?kunde_slug=eq.${k}&select=*`).catch(() => []);
  AS_MD.master = await apiGet(`/rest/v1/as_modul_master?select=modul,fassung,va_nr,titel,aenderungen,freigegeben_am,erstellt_am&order=modul,fassung.desc`).catch(() => []);
  const v = await apiGet(`/rest/v1/as_modul_version?kunde_slug=eq.${k}&select=*&order=rev`).catch(() => []);
  AS_MD.versionen = {}; v.forEach(x => (AS_MD.versionen[x.modul] = AS_MD.versionen[x.modul] || []).push(x));
}
function asMdNeuesterMaster(modul){ return AS_MD.master.filter(m => m.modul === modul).sort((a, b) => b.fassung - a.fassung)[0]; }
function asMdMasterInfo(modul, fassung){ return AS_MD.master.find(m => m.modul === modul && m.fassung === fassung); }

/* Live-Zahlen aus den digitalen Zwillingen (Prüfkataster, Mängel) */
function asMdZahlen(b, inhalt){
  const art = inhalt && inhalt.pruefart;
  const obj = art ? asT("as_pruefobjekt").filter(o => o.aktiv !== false && o.art === art) : [];
  const st = obj.map(asPfStand), ids = new Set(obj.map(o => o.id));
  const mg = asT("as_massnahme").filter(m => m._v1 && m._mg && m._mg.status !== "erledigt" && ids.has(m._mg.pruefobjekt_id));
  return { objekte: obj.length, faellig: st.filter(s => s.k === "ueberfaellig" || s.k === "bald" || s.k === "nie").length,
           gesperrt: obj.filter(o => o.gesperrt).length, maengel: mg.length };
}

AS_SEITEN.module = { titel: "Module", titelKunde: "Module", icon: "▤", sort: 2.6, async render(main){
  main.innerHTML = `<h1 class="seite">Module</h1><p class="unter">wird geladen …</p>`;
  await Promise.all([asBetriebLaden(), asMdLaden()]);
  const akt = AS.mdAkt && AS_MD.betrieb.find(b => b.modul === AS.mdAkt);
  if(akt) return asMdDetail(main, akt);
  const karten = AS_MD.betrieb.map(b => {
    const m = asMdNeuesterMaster(b.modul) || {}, neu = m.fassung > b.master_fassung;
    return `<div class="z" data-md="${esc(b.modul)}"><div><b>${esc(m.va_nr || "")} ${esc(m.titel || b.modul)}</b>
      <small>${b.rev ? "Rev. " + b.rev + " freigegeben" : "noch nicht freigegeben"} · Vorlage Fassung ${b.master_fassung}${neu ? " · neue Fassung " + m.fassung + " verfügbar" : ""}</small></div>
      <span>${neu ? asChip("Update", "gelb") : b.status === "freigegeben" ? asChip("freigegeben", "gruen") : asChip("in Arbeit", "gelb")}</span></div>`;
  }).join("");
  const frei = asDarf("oak") ? [...new Set(AS_MD.master.map(m => m.modul))].filter(x => !AS_MD.betrieb.some(b => b.modul === x)) : [];
  main.innerHTML = `<h1 class="seite">Module</h1>
    <p class="unter">Je Thema eine Verfahrensanweisung mit allen Anlagen. Bearbeiten, Versionen und Freigabe hier; Kataster, Prüfungen, Mängel und Unterweisung sind verknüpft.</p>
    <div class="karte"><h2>Eingerichtete Module</h2><div class="zeilen">${karten || '<p class="hinweis">Noch kein Modul eingerichtet.</p>'}</div></div>
    ${frei.length ? `<div class="karte"><h2>Für diesen Betrieb einrichten (OAK)</h2><div class="zeilen">${frei.map(x => { const m = asMdNeuesterMaster(x);
      return `<div class="z"><div><b>${esc(m.va_nr)} ${esc(m.titel)}</b><small>Vorlage Fassung ${m.fassung}</small></div><button class="btn klein" data-einr="${esc(x)}">Einrichten</button></div>`; }).join("")}</div></div>` : ""}`;
  main.querySelectorAll("[data-md]").forEach(z => z.onclick = () => { AS.mdAkt = z.dataset.md; asZeige(); });
  main.querySelectorAll("[data-einr]").forEach(b => b.onclick = async () => {
    const m = asMdNeuesterMaster(b.dataset.einr);
    await apiSend("POST", "/rest/v1/as_modul_betrieb", { kunde_slug: AS.kunde, modul: m.modul, master_fassung: m.fassung, geaendert_von: AS.ich }, "return=minimal");
    asMeldung("Modul eingerichtet"); asZeige();
  });
}};

async function asMdDetail(main, b){
  const neuester = asMdNeuesterMaster(b.modul) || {};
  const mInfo = asMdMasterInfo(b.modul, b.master_fassung) || neuester;
  main.innerHTML = `<h1 class="seite">${esc(mInfo.va_nr || "")} ${esc(mInfo.titel || b.modul)}</h1><p class="unter">Vorlage wird geladen …</p>`;
  // Master laden: aktuelle Fassung des Betriebs; bei neuer Vorlage wahlweise die neue (Zusammenführen)
  const fassung = AS.mdUpdate === b.modul ? neuester.fassung : b.master_fassung;
  const key = b.modul + "@" + fassung;
  if(!AS_MD.html[key]){
    const r = await apiGet(`/rest/v1/as_modul_master?modul=eq.${encodeURIComponent(b.modul)}&fassung=eq.${fassung}&select=inhalt`);
    AS_MD.html[key] = r[0] && r[0].inhalt;
  }
  const inhalt = AS_MD.html[key];
  if(!inhalt){ main.innerHTML += `<p class="hinweis">Vorlage nicht gefunden.</p>`; return; }
  const z = asMdZahlen(b, inhalt), vers = AS_MD.versionen[b.modul] || [];
  const neu = neuester.fassung > b.master_fassung;
  const anl = (inhalt.anlagen || []).map((a, i) => `Anlage ${i + 1}: ${a === "UW" ? "Unterweisung" : a}`).join(" · ");
  main.innerHTML = `<h1 class="seite">${esc(mInfo.va_nr)} ${esc(mInfo.titel)}</h1>
    <p class="unter"><a href="#module" id="mdZur">Alle Module</a> · ${vers.length ? "Rev. " + vers[vers.length - 1].rev + " vom " + asDat(vers[vers.length - 1].freigegeben_am) : "noch nicht freigegeben"} · Vorlage Fassung ${fassung}</p>
    ${neu && AS.mdUpdate !== b.modul ? `<div class="karte" style="border-left:4px solid var(--gelb)"><b>Neue Vorlage verfügbar (Fassung ${neuester.fassung})</b>
      <p class="hinweis">${esc(neuester.aenderungen || "Änderungen siehe Änderungsliste.")}</p><button class="btn klein" id="mdUpd">Übernehmen und prüfen</button></div>` : ""}
    <div class="kacheln">
      <div class="kachel k-blau" data-ziel="pruefungen/kataster"><div class="lbl">Im Kataster</div><div class="zahl">${z.objekte}</div><div class="hinweis">Anlage Kataster</div></div>
      <div class="kachel k-${z.faellig ? "gelb" : "gruen"}" data-ziel="pruefungen/arten"><div class="lbl">Prüfung fällig</div><div class="zahl">${z.faellig}</div><div class="hinweis">überfällig, bald, ungeprüft</div></div>
      <div class="kachel k-${z.gesperrt ? "rot" : "gruen"}" data-ziel="pruefungen/kataster"><div class="lbl">Gesperrt</div><div class="zahl">${z.gesperrt}</div><div class="hinweis">bis zur Prüfung „in Ordnung“</div></div>
      <div class="kachel k-${z.maengel ? "rot" : "gruen"}" data-ziel="maengel"><div class="lbl">Offene Mängel</div><div class="zahl">${z.maengel}</div><div class="hinweis">aus Prüfung und Check</div></div>
    </div>
    <p class="hinweis">${esc(anl)}</p>
    <iframe id="mdDok" title="Verfahrensanweisung mit Anlagen" style="width:100%;height:calc(100vh - 260px);min-height:520px;border:1px solid var(--linie);border-radius:10px;background:#fff"></iframe>`;
  main.querySelector("#mdZur").onclick = ev => { ev.preventDefault(); AS.mdAkt = null; AS.mdUpdate = null; asZeige(); };
  main.querySelectorAll("[data-ziel]").forEach(k => k.onclick = () => { if(inhalt.pruefart) AS.pfFilter = { art: inhalt.pruefart, q: "" }; asGehe(k.dataset.ziel); });
  const upd = main.querySelector("#mdUpd");
  if(upd) upd.onclick = () => { AS.mdUpdate = b.modul; asZeige(); };
  asMdHost(b, vers, fassung);
  main.querySelector("#mdDok").srcdoc = inhalt.html;
}

/* Gastgeber für den Editor im iframe */
function asMdHost(b, vers, fassung){
  const zuEditor = v => ({ rev: v.rev, datum: asDat(v.freigegeben_am), name: v.erstellt_von || v.freigegeben_von, aenderung: v.aenderung,
    geprueft: v.geprueft || "", freigabe: v.freigegeben_von + ", " + asDat(v.freigegeben_am), werte: v.werte || {}, texte: v.texte || {}, zusaetze: v.zusaetze || [] });
  const update = AS.mdUpdate === b.modul && fassung > b.master_fassung;
  window.asModulHost = {
    stand: () => ({ modul: b.modul, va: (asMdMasterInfo(b.modul, fassung) || {}).va_nr, master_fassung: fassung, versionen: vers.map(zuEditor),
      entwurf: update ? null : { werte: b.werte || {}, texte: b.texte || {}, zusaetze: b.zusaetze || [] },
      alt: update ? { werte: b.werte || {}, texte: b.texte || {}, zusaetze: b.zusaetze || [] } : null,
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
