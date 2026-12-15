/* OAK Arbeitsschutz-App – Organisation (P01, P06, P21) und Organisations-Check (OAK-Vorgehen Schritt 2 / 8). */
"use strict";

const AS_NACHWEISE = [
  ["willenserklaerung_am", "Willenserklärung der Geschäftsführung", "Startpunkt nach BGHM-Gesamtkonzept"],
  ["pflichten_am", "Pflichten schriftlich übertragen", "§ 13 ArbSchG, an alle Führungskräfte"],
  ["sifa_bestellt_am", "Fachkraft für Arbeitssicherheit bestellt", "ASiG § 5", "sifa_name"],
  ["ba_bestellt_am", "Betriebsarzt bestellt", "ASiG § 2", "ba_name"],
  ["avv_am", "Auftragsverarbeitung (AVV) abgeschlossen", "Art. 28 DSGVO – vor dem Erfassen von Personendaten"],
  ["pruefkataster_am", "Prüfkataster für gefährliche Arbeitsmittel", "BetrSichV § 14"],
  ["grundunterweisung_am", "Grundunterweisung aller Beschäftigten nachgewiesen", "§ 12 ArbSchG"],
  ["gefahrstoffe_am", "Gefahrstoffverzeichnis mit aktuellen SDB geprüft", "GefStoffV § 6 Abs. 12 – führen und aktuell halten (jährliche Durchsicht: OAK-Empfehlung, keine gesetzliche Frist)"],
  ["vorsorge_am", "Arbeitsmedizinische Vorsorge organisiert", "ArbMedVV"],
];

/* ======================= Organisation ======================= */
AS_SEITEN.organisation = { titel: "Organisation", icon: "▦", sort: 2, render(main){
  const r = asReiter("organisation", [["grund", "Grunddaten & Nachweise"], ["struktur", "Struktur"], ["organigramm", "Organigramm"],
    ["beauftragte", "Beauftragte"], ["pflichten", "Pflichten"], ["va", "Verfahrensanweisungen"], ["einsatz", "Einsatzzeiten"]].concat(asDarf("pflegen") ? [["zugaenge", "Zugänge & Geräte"]] : [])
    .filter(x => !(AS.nurModul && asOrgDaten().paket === "module") || x[0] === "va"), AS.nurModul && asOrgDaten().paket === "module" ? "va" : "grund");
  main.innerHTML = `<h1 class="seite">Organisation</h1><p class="unter">Wer ist wofür zuständig – Grundlage für alles Weitere.</p>${r.html}<div id="orgInhalt"></div>`;
  const box = document.getElementById("orgInhalt");
  ({ grund: asOrgGrund, struktur: asOrgStruktur, organigramm: asOrgOrganigramm, beauftragte: asOrgBeauftragte, pflichten: typeof asOrgPflichten === "function" ? asOrgPflichten : asOrgGrund, einsatz: asOrgEinsatz, zugaenge: asOrgZugaenge, va: asMdOrgVa })[r.akt](box);
}};

function asOrgGrund(box){
  const d = asOrgDaten(), ma = asBeschaeftigte();
  box.innerHTML = `<div class="karte"><h2>Grunddaten</h2>
      <div class="zeilen" id="grundZeilen" title="Zum Bearbeiten anklicken">
        <div class="z"><div><b>${esc(AS.org.name)}</b><small>WZ-Kode ${esc(d.wz_kode || "–")} · Schichtmodell: ${esc(d.schichtmodell || "–")}</small></div></div>
        <div class="z"><div><b>${ma.kopf} Beschäftigte</b><small>${ma.bereiche ? "Summe der Bereiche" : "Angabe der Grunddaten"} · Aufteilung ${d.ma_vz || 0} Vollzeit · ${d.ma_tz20 || 0} bis 20 h · ${d.ma_tz30 || 0} bis 30 h → ${ma.gewichtet} gewichtet (DGUV V2)${ma.personen ? " · " + ma.personen + " Personen in der Belegschaft" : ""}</small></div>
          ${ma.abweichung ? asChip("Aufteilung " + ma.angabe + " ≠ Bereiche " + ma.bereiche, "gelb") : ""}</div>
        <div class="z"><div><b>Geschäftsführung: ${esc(d.gf_name || "–")}</b><small>Fachkraft vor Ort: ${esc(d.fkv_name || "–")} · Betriebsrat: ${esc(d.br || "–")}</small></div></div>
      </div>
      ${typeof asEinProfilDialog === "function" ? `<div class="zeilen" title="Zum Bearbeiten anklicken"><div class="z" id="grundProfil"><div><b>Betriebsprofil</b><small id="grundProfilText">wird geladen …</small></div></div></div>` : ""}
      ${asDarf("pflegen") && typeof asMarkeDialog === "function" ? `<div class="zeilen" title="Zum Bearbeiten anklicken"><div class="z" id="grundMarke"><div><b>Erscheinungsbild</b><small>Logo, Farben, Datenschutz-Kontakt, Druckfuß</small></div></div></div>` : ""}</div>
    <div class="karte"><h2>Nachweise zur Organisation</h2><div class="zeilen">${AS_NACHWEISE.map(([k, t, h, name]) => `
      <div class="z" data-n="${k}"><div><b>${asPunkt(d[k] ? "gruen" : "rot")}${esc(t)}</b><small>${esc(h)}${name && d[name] ? " · " + esc(d[name]) : ""}</small></div>
      ${d[k] ? asChip(asDat(d[k]), "gruen") : asChip("fehlt", "rot")}</div>`).join("")}</div></div>`;
  const gm = box.querySelector("#grundMarke"); if(gm) gm.onclick = () => asMarkeDialog();
  /* Betriebsprofil aus dem Einrichtungs-Assistenten (portal_kunde.einrichtung.profil) – ansehen, ändern, Empfehlungen übernehmen */
  const gp = box.querySelector("#grundProfil");
  if(gp){ gp.onclick = () => asEinProfilDialog();
    apiGet("/rest/v1/portal_kunde?select=einrichtung&slug=eq." + encodeURIComponent(AS.kunde)).then(r => { const t = box.querySelector("#grundProfilText");
      if(t) t.textContent = asEinProfilKurz(((r && r[0] && r[0].einrichtung) || {}).profil) + " · Fragen zu Beschäftigten, Tätigkeiten und Betreuung"; }).catch(() => {}); }
  box.querySelectorAll("#grundZeilen .z").forEach(z => z.onclick = () => asDialog({ titel: "Grunddaten", inhalt: `<div class="form">
      ${asFeld("WZ-Kode (Branche)", "wz_kode", d.wz_kode)}${asFeld("Schichtmodell", "schichtmodell", d.schichtmodell)}
      ${asFeld("Vollzeit-Beschäftigte", "ma_vz", d.ma_vz, "number")}${asFeld("Teilzeit bis 20 h", "ma_tz20", d.ma_tz20, "number")}
      ${asFeld("Teilzeit bis 30 h", "ma_tz30", d.ma_tz30, "number")}${asFeld("Geschäftsführung", "gf_name", d.gf_name)}
      ${asFeld("Fachkraft vor Ort", "fkv_name", d.fkv_name)}${asFeld("Betriebsrat (falls vorhanden)", "br", d.br)}
      ${asFeld("Besondere Gefährdung für Leben und Gesundheit laut Gefährdungsbeurteilung (§ 22 Abs. 1 S. 3 SGB VII – Sicherheitsbeauftragte schon ab 21 Beschäftigten)", "sibe_besondere_gefaehrdung", d.sibe_besondere_gefaehrdung, "checkbox", "voll")}</div>`,
    knoepfe: [{ t: "Speichern", fn: async dl => { await asOrgSpeichern(asWerte(dl)); if(typeof asPmQuelleAbgleich === "function") await asPmQuelleAbgleich(); asZeige(); } }] }));
  box.querySelectorAll("[data-n]").forEach(z => z.onclick = () => {
    const [k, t, h, name] = AS_NACHWEISE.find(n => n[0] === z.dataset.n);
    asDialog({ titel: t, inhalt: `<p class="hinweis">${esc(h)}</p><div class="form">
        ${asFeld("Datum (leer = fehlt)", k, d[k], "date")}${name ? asFeld("Name", name, d[name]) : ""}</div>`,
      knoepfe: [{ t: "Speichern", fn: async dl => { await asOrgSpeichern(asWerte(dl)); if(typeof asPmQuelleAbgleich === "function") await asPmQuelleAbgleich(); asZeige(); } }] });
  });
}

function asOrgStruktur(box){
  const zweig = pid => { const k = asKinder(pid); if(!k.length) return "";
    return `<ul class="baum">${k.map(e => `<li><div data-e="${e.id}"><span><b>${esc(e.name)}</b> <span class="hinweis">${esc(e.art)}${e.kst_nr ? " · KSt " + esc(e.kst_nr) : ""}${e.leitung ? " · " + esc(e.leitung) : ""}</span></span>
      <span class="hinweis">${e.beschaeftigte ? e.beschaeftigte + " MA · " + e.schichten + " Schicht" + (e.schichten > 1 ? "en" : "") : ""}</span></div>${zweig(e.id)}</li>`).join("")}</ul>`; };
  box.innerHTML = `<div class="karte"><h2>Organisationsstruktur <button class="btn klein" id="eNeu">+ Einheit</button></h2>
    <p class="hinweis">Standort → Bereich/Abteilung → Kostenstelle. Beschäftigte und Schichten je Einheit bestimmen die nötigen Ersthelfer und Brandschutzhelfer.</p>
    ${asKinder(null).length ? zweig(null) : `<div class="leer">Noch keine Struktur. Mit „+ Einheit“ beginnen, z. B. mit dem Standort.</div>`}</div>`;
  document.getElementById("eNeu").onclick = () => asEinheitDialog(null);
  box.querySelectorAll("[data-e]").forEach(z => z.onclick = () => asEinheitDialog(asNach("as_einheit", z.dataset.e)));
}
/* Bereich stilllegen ohne Sackgasse (Prozessmodell P01): alles Zugeordnete – Anlagen, Beurteilungen, Prüfobjekte, Mängel,
   Termine, Nachweise, Gefahrstoffe, Personen, Zugänge, Unterbereiche – wird in den gewählten Bereich umgehängt. */
function asEinheitStilllegen(e){
  const ziele = asBereichListe().filter(([x]) => x.id !== e.id);
  asDialog({ titel: "Bereich stilllegen: " + e.name, inhalt: `<p>Alles, was diesem Bereich zugeordnet ist, wird in den gewählten Bereich umgehängt –
      Anlagen, Beurteilungen, Prüfobjekte, Mängel, Termine, Nachweise, Gefahrstoffe, Personen, Zugänge und Unterbereiche. Danach ist „${esc(e.name)}“ archiviert.</p>
    <div class="form">${asAuswahl("Umhängen nach", "ziel", e.parent_id || "", [["", "– betriebsweit (kein Bereich) –"]].concat(ziele.map(([x, t]) => [x.id, " ".repeat(t) + x.name])), "voll")}</div>`,
    knoepfe: [{ t: "Stilllegen", klasse: "gefahr", fn: async d => {
      const ziel = asWerte(d).ziel || null;
      const n = await apiSend("POST", "/rest/v1/rpc/portal_einheit_stilllegen", { p_einheit: e.id, p_ziel: ziel });
      const z = Object.entries(n || {}).filter(([, v]) => v).map(([k, v]) => v + " " + k).join(", ");
      asMeldung("„" + e.name + "“ stillgelegt" + (z ? " – umgehängt: " + z : ""));
      if(typeof asBereichVorbereiten === "function") await asBereichVorbereiten().catch(() => {});
      await asLaden(); asZeige(); } }] });
}
function asEinheitDialog(e){
  const neu = !e; e = e || { art: "bereich", schichten: 1, beschaeftigte: 0 };
  const eltern = [["", "– oberste Ebene –"]].concat(asT("as_einheit").filter(x => !e.id || x.id !== e.id).map(x => [x.id, x.name]));
  const kn = [{ t: "Speichern", fn: async d => { const w = asWerte(d); if(!w.name){ asMeldung("Name fehlt"); return false; }
    w.parent_id = w.parent_id || null; w.beschaeftigte = w.beschaeftigte || 0; w.schichten = w.schichten || 1;
    await asSpeichern("as_einheit", Object.assign({ id: e.id }, w)); asZeige(); } }];
  if(!neu){
    kn.unshift({ t: "+ Untereinheit", klasse: "sek", fn: () => { asEinheitDialog({ parent_id: e.id, art: "kostenstelle", schichten: e.schichten, beschaeftigte: 0 }); return false; } });
    if(asDarf("pflegen")) kn.unshift({ t: "Stilllegen", klasse: "sek", fn: () => { asEinheitStilllegen(e); return false; } });
    if(asDarf("loeschen")) kn.unshift({ t: "Löschen", klasse: "gefahr", fn: async () => { if(!await asLoeschenBestaetigt("Einheit mit allen Untereinheiten löschen?", "as_einheit", e.id)) return false; await asLaden(); asZeige(); } });
  }
  asDialog({ titel: neu ? "Neue Einheit" : e.name, inhalt: `<div class="form">
      ${asFeld("Name", "name", e.name, "text", "voll")}
      ${asAuswahl("Art", "art", e.art, [["standort", "Standort"], ["bereich", "Bereich"], ["abteilung", "Abteilung"], ["kostenstelle", "Kostenstelle"]])}
      ${asAuswahl("Gehört zu", "parent_id", e.parent_id || "", eltern)}
      ${asFeld("Kostenstellen-Nr.", "kst_nr", e.kst_nr)}${asFeld("Leitung (verantwortliche Führungskraft)", "leitung", e.leitung)}
      ${asFeld("Beschäftigte (nur in der untersten Ebene zählen)", "beschaeftigte", e.beschaeftigte, "number")}${asFeld("Schichten", "schichten", e.schichten, "number")}
      ${asFeld("Verwaltung/Büro (Ersthelfer 5 % statt 10 %)", "verwaltung", e.verwaltung, "checkbox", "voll")}</div>`, knoepfe: kn });
}

function asOrgOrganigramm(box){
  const d = asOrgDaten(), heute = asHeute();
  const namen = f => asT("as_beauftragter").filter(b => b.funktion === f && (!b.gueltig_bis || b.gueltig_bis >= heute)).map(b => b.person);
  const knoten = e => { const k = asKinder(e.id);
    const eh = asT("as_beauftragter").filter(b => b.einheit_id === e.id && b.funktion === "ersthelfer").length;
    const bsh = asT("as_beauftragter").filter(b => b.einheit_id === e.id && b.funktion === "brandschutzhelfer").length;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:10px"><div class="box"><b>${esc(e.name)}</b>${esc(e.leitung || "Leitung offen")}
      ${(eh || bsh) ? `<div class="hinweis">EH ${eh} · BSH ${bsh}</div>` : ""}</div>
      ${k.length ? `<div class="ebene">${k.map(knoten).join("")}</div>` : ""}</div>`; };
  box.innerHTML = `<div class="karte"><h2>Organigramm Arbeitsschutz <button class="btn sek klein nodruck" onclick="window.print()">Drucken</button></h2>
    <p class="hinweis nodruck">Wird automatisch aus Struktur, Pflichtenmatrix, Bestellungen und Beauftragten erzeugt – nie von Hand pflegen.</p>
    <div class="org">
      <div class="box"><b>Geschäftsführung</b>${esc(d.gf_name || "–")}</div>
      <div class="ebene">
        <div class="box stab"><b>Fachkraft für Arbeitssicherheit</b>${esc(d.sifa_name || "nicht bestellt")}</div>
        <div class="box stab"><b>Betriebsarzt</b>${esc(d.ba_name || "nicht bestellt")}</div>
        <div class="box stab"><b>Sicherheitsbeauftragte</b>${esc(namen("sibe").join(", ") || "keine")}</div>
        <div class="box stab"><b>Arbeitsschutzausschuss</b>${asT("as_asa").filter(a => a.abgeschlossen && String(a.datum).startsWith(String(new Date().getFullYear()))).length} Sitzungen ${new Date().getFullYear()}</div>
      </div>
      ${typeof asPmFunktionen === "function" && asPmFunktionen().some(f => f.art === "linie") ? `<div class="ebene">${asPmFunktionen().filter(f => f.art === "linie").map(f => `<div class="box"><b>${esc(f.name)}</b>${esc(asPmPerson(f) || "Person offen")}</div>`).join("")}</div>` : ""}
      <div class="ebene">${asKinder(null).map(knoten).join("") || `<div class="leer">Struktur unter „Struktur“ anlegen.</div>`}</div>
    </div></div>`;
}

function asOrgBeauftragte(box){
  const soll = asBeauftragteSoll(), heute = asHeute();
  box.innerHTML = `<div class="karte"><h2>Soll / Ist je Bereich und Schicht</h2>
      ${soll.length ? `<div class="tabwrap"><table class="tab"><tr><th>Funktion</th><th>Bereich</th><th>Schicht</th><th>Anwesend</th><th>Soll</th><th>Ist</th><th></th></tr>
      ${soll.map(z => `<tr><td>${esc(AS_KAT.beauftragte[z.funktion].titel)}</td><td>${esc(z.einheit)}</td><td>${z.schicht || "–"}</td><td>${z.n}</td>
        <td>${z.soll}${z.richtwert ? " *" : ""}</td><td>${z.ist}</td><td>${z.ist >= z.soll ? asChip("erfüllt", "gruen") : asChip("fehlt " + (z.soll - z.ist), "rot")}</td></tr>`).join("")}</table></div>
      <p class="hinweis">Ersthelfer: 1 bei 2–20 Anwesenden, darüber 10 % (Verwaltung 5 %) – DGUV V1 § 26. Brandschutzhelfer: in der Regel 5 % – ASR A2.2. * Sicherheitsbeauftragte: Pflicht ab 50 Beschäftigten, bei 21–49 nur bei besonderer Gefährdung (§ 22 Abs. 1 SGB VII, seit 29.05.2026). Die Anzahl legt der Unternehmer fest (DGUV Regel 100-001 Nr. 4.2.1); Soll = OAK-Empfehlung 1 je angefangene 50 Beschäftigte.</p>`
      : `<div class="leer">Unter „Struktur“ Einheiten mit Beschäftigten und Schichten anlegen – dann rechnet die App das Soll.</div>`}</div>
    <div class="karte"><h2>Personen <span>${typeof asBsDruckUebersicht === "function" ? `<button class="btn sek klein" id="bsUeb">Übersicht drucken</button><button class="btn sek klein" id="bsVorl">Bestellschreiben</button>` : ""}<button class="btn klein" id="bNeu">+ Person</button></span></h2><div class="zeilen">
      ${asT("as_beauftragter").sort((a, b) => a.funktion.localeCompare(b.funktion)).map(b => { const ab = b.gueltig_bis && b.gueltig_bis < heute;
        return `<div class="z" data-b="${b.id}"><div><b>${esc(b.person)}</b><small>${esc((AS_KAT.beauftragte[b.funktion] || {}).titel || b.funktion)} · ${esc(asEinheitName(b.einheit_id))}${b.schicht ? " · Schicht " + b.schicht : ""}${b.vertretung ? " · Vertretung: " + esc(b.vertretung) : ""}</small></div>
        ${ab ? asChip("abgelaufen " + asDat(b.gueltig_bis), "rot") : b.gueltig_bis ? asChip("bis " + asDat(b.gueltig_bis), "gruen") : asChip(b.bestellt_am ? "bestellt" : "ohne Datum", b.bestellt_am ? "gruen" : "grau")}</div>`; }).join("") || `<div class="leer">Noch niemand erfasst.</div>`}</div></div>`;
  document.getElementById("bNeu").onclick = () => asBeauftragterDialog(null);
  const bu = document.getElementById("bsUeb"); if(bu) bu.onclick = () => asBsDruckUebersicht();
  const bv = document.getElementById("bsVorl"); if(bv) bv.onclick = () => asBsVorlagenDialog();
  box.querySelectorAll("[data-b]").forEach(z => z.onclick = () => asBeauftragterDialog(asNach("as_beauftragter", z.dataset.b)));
}
function asBeauftragterDialog(b){
  const neu = !b; b = b || { funktion: "ersthelfer" };
  const kn = [{ t: "Speichern", fn: async d => { const w = asWerte(d); if(!w.person){ asMeldung("Name fehlt"); return false; }
    w.einheit_id = w.einheit_id || null;
    if(w.schulung_am && !w.gueltig_bis){ const m = (AS_KAT.beauftragte[w.funktion] || {}).auffrischung_monate;
      if(m){ const x = new Date(w.schulung_am); x.setMonth(x.getMonth() + m); w.gueltig_bis = x.toISOString().slice(0, 10); } }
    await asSpeichern("as_beauftragter", Object.assign({ id: b.id }, w)); asZeige(); } }];
  if(!neu && asDarf("loeschen")) kn.unshift({ t: "Löschen", klasse: "gefahr", fn: async () => { if(!await asLoeschenBestaetigt("Beauftragten löschen?", "as_beauftragter", b.id)) return false; asZeige(); } });
  if(!neu && typeof asBsSchluessel === "function" && asBsSchluessel(b)) kn.unshift({ t: "Bestellschreiben drucken", klasse: "sek", fn: () => { asBsDruckPerson(b); return false; } });
  asDialog({ titel: neu ? "Person erfassen" : b.person, inhalt: `<div class="form">
      <label class="voll">Name<input type="text" data-f="person" list="asBeaPersonen" value="${esc(b.person || "")}" autocomplete="off"></label>
      <datalist id="asBeaPersonen">${(AS.personen || []).map(p => `<option value="${esc(p.name)}">`).join("")}</datalist>
      ${asAuswahl("Funktion", "funktion", b.funktion, Object.entries(AS_KAT.beauftragte).map(([k, v]) => [k, v.titel]))}
      ${asBereichWahl("Bereich", "einheit_id", b.einheit_id || "", "", "– Betrieb gesamt –")}
      ${asFeld("Schicht (leer = alle)", "schicht", b.schicht, "number")}${asFeld("Schriftlich bestellt am", "bestellt_am", b.bestellt_am, "date")}
      ${asFeld("Letzte Schulung", "schulung_am", b.schulung_am, "date")}${asFeld("Gültig bis (leer = aus Schulung berechnen)", "gueltig_bis", b.gueltig_bis, "date")}
      ${asFeld("Vertretung", "vertretung", b.vertretung, "text", "voll")}</div>`, knoepfe: kn });
}

function asOrgEinsatz(box){
  const e = asEinsatz(), d = asOrgDaten(), r1 = x => Math.round(x * 10) / 10;
  const balken = (ist, soll) => `<div class="balken"><span style="width:${Math.min(100, asProz(ist, soll))}%;background:${ist >= soll ? "var(--gruen)" : "var(--blau)"}"></span></div>`;
  box.innerHTML = `<div class="karte"><h2>Betreuungsumfang ${e.jahr} (DGUV Vorschrift 2, Anlage 2) <span class="hinweis">Kachel anklicken zum Anpassen</span></h2>
      ${e.gruppe ? `<div class="kacheln">
        <div class="kachel"><div class="lbl">Grundbetreuung gesamt</div><div class="zahl">${r1(e.grund)} h</div><div class="hinweis">${r1(e.ma)} Beschäftigte × ${AS_KAT.betreuungsgruppen[e.gruppe].stunden} h (Gruppe ${e.gruppe})</div></div>
        <div class="kachel"><div class="lbl">Sifa: Soll / Ist</div><div class="zahl">${r1(e.istSifa)} / ${r1(e.sollSifa)} h</div>${balken(e.istSifa, e.sollSifa)}<div class="hinweis">Grund ${r1(e.sifaGrund)} h + spezifisch ${r1(e.spezSifa)} h</div></div>
        <div class="kachel"><div class="lbl">Betriebsarzt: Soll / Ist</div><div class="zahl">${r1(e.istBa)} / ${r1(e.sollBa)} h</div>${balken(e.istBa, e.sollBa)}<div class="hinweis">Grund ${r1(e.baGrund)} h + spezifisch ${r1(e.spezBa)} h</div></div>
      </div><p class="hinweis">Aufteilung der Grundbetreuung: Sifa ${e.anteil} % / Betriebsarzt ${100 - e.anteil} % – je mindestens 20 % und 0,2 h je Beschäftigtem. ${d.einsatz_vereinbart_am ? "Vereinbart am " + asDat(d.einsatz_vereinbart_am) + "." : "<b>Noch nicht vereinbart.</b>"}</p>`
      : `<div class="leer bda-klick" data-einsatz>Betreuungsgruppe noch nicht gewählt – hier klicken und festlegen.</div>`}</div>
    <div class="karte"><h2>Erfasste Einsatzzeiten <button class="btn klein" id="eNeuZeit">+ Einsatz</button></h2><div class="zeilen">
      ${asT("as_einsatz").sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 40).map(x => `<div class="z" data-x="${x.id}"><div><b>${asDat(x.datum)} · ${x.rolle === "ba" ? "Betriebsarzt" : "Sifa"} · ${x.stunden} h</b><small>${x.art === "spezifisch" ? "betriebsspezifisch" : "Grundbetreuung"}${x.taetigkeit ? " · " + esc(x.taetigkeit) : ""}</small></div></div>`).join("") || `<div class="leer">Noch keine Einsätze erfasst.</div>`}</div></div>`;
  const einsatzDlg = () => {
    const sp = d.spezifisch || {};
    asDialog({ titel: "Betreuungsumfang berechnen", breit: true, inhalt: `<div class="form">
        ${asAuswahl("Betreuungsgruppe (aus WZ-Kode)", "betreuungsgruppe", d.betreuungsgruppe || "", [["", "– wählen –"]].concat(Object.entries(AS_KAT.betreuungsgruppen).map(([k, v]) => [k, v.text])), "voll")}
        ${asFeld("Anteil Sifa an der Grundbetreuung in % (20–80)", "anteil_sifa", d.anteil_sifa || 50, "number")}
        ${asFeld("Umfang vereinbart am", "einsatz_vereinbart_am", d.einsatz_vereinbart_am, "date")}</div>
        <h4 style="margin:16px 0 6px">Betriebsspezifischer Teil (Anhang 4) – Stunden pro Jahr</h4>
        <div class="form">${AS_KAT.aufgabenfelder_spezifisch.map((f, i) => `<label class="voll">${esc(f)}<span style="display:flex;gap:8px">
          <input type="number" step="0.5" placeholder="Sifa h" data-sp="${i}" data-r="sifa" value="${esc((sp[i] || {}).sifa || "")}">
          <input type="number" step="0.5" placeholder="BA h" data-sp="${i}" data-r="ba" value="${esc((sp[i] || {}).ba || "")}"></span></label>`).join("")}</div>`,
      knoepfe: [{ t: "Speichern", fn: async dl => { const w = asWerte(dl); const s = {};
        dl.querySelectorAll("[data-sp]").forEach(f => { s[f.dataset.sp] = s[f.dataset.sp] || {}; s[f.dataset.sp][f.dataset.r] = +f.value || 0; });
        w.spezifisch = s; await asOrgSpeichern(w);
        /* vereinbartes Soll merken – weicht es später um > 10 % ab, meldet das Cockpit „neu vereinbaren“ (DGUV V2) */
        if(w.einsatz_vereinbart_am && w.einsatz_vereinbart_am !== d.einsatz_vereinbart_am){ const e2 = asEinsatz();
          await asOrgSpeichern({ einsatz_vereinbart_soll: Math.round((e2.sollSifa + e2.sollBa) * 10) / 10 }); }
        asZeige(); } }] });
  };
  box.querySelectorAll(".karte:first-child .kachel, [data-einsatz]").forEach(k => { k.classList.add("bda-klick"); k.onclick = einsatzDlg; });
  const zeitDlg = x => { const neu = !x; x = x || { datum: asHeute(), rolle: "sifa", art: "grund" };
    const kn = [{ t: "Speichern", fn: async dl => { const w = asWerte(dl); if(!w.stunden){ asMeldung("Stunden fehlen"); return false; }
      await asSpeichern("as_einsatz", Object.assign({ id: x.id }, w)); asZeige(); } }];
    if(!neu && asDarf("loeschen")) kn.unshift({ t: "Löschen", klasse: "gefahr", fn: async () => { if(!await asLoeschenBestaetigt("Einsatzzeit löschen?", "as_einsatz", x.id)) return false; asZeige(); } });
    asDialog({ titel: neu ? "Einsatz erfassen" : "Einsatz", inhalt: `<div class="form">${asFeld("Datum", "datum", x.datum, "date")}${asFeld("Stunden", "stunden", x.stunden, "number")}
      ${asAuswahl("Wer", "rolle", x.rolle, [["sifa", "Sifa"], ["ba", "Betriebsarzt"]])}${asAuswahl("Art", "art", x.art, [["grund", "Grundbetreuung"], ["spezifisch", "betriebsspezifisch"]])}
      ${asFeld("Tätigkeit (z. B. Begehung, ASA, Beratung)", "taetigkeit", x.taetigkeit, "text", "voll")}</div>`, knoepfe: kn }); };
  document.getElementById("eNeuZeit").onclick = () => zeitDlg(null);
  box.querySelectorAll("[data-x]").forEach(z => z.onclick = () => zeitDlg(asNach("as_einsatz", z.dataset.x)));
}

/* ======================= Organisations-Check ======================= */
AS_SEITEN.check = { titel: "Organisations-Check", icon: "✓", sort: 3, render(main){
  const offenId = AS.reiter.check && AS.reiter.check.length > 20 ? AS.reiter.check : null;
  if(offenId && asNach("as_orgcheck", offenId)) return asCheckEditor(main, asNach("as_orgcheck", offenId));
  const liste = asT("as_orgcheck").slice().sort((a, b) => b.datum.localeCompare(a.datum));
  const letzt = asLetzterCheck("voll"), faellig = !letzt || asTageSeit(letzt.datum) > 365;
  main.innerHTML = `<h1 class="seite">Organisations-Check</h1>
    <p class="unter">Bewertung der Arbeitsschutzorganisation nach den 7 Kernelementen des BGHM-Reifegradinstruments. Quellen: Gespräch/Fragebogen, Auditbericht ISO 45001, Begehung, Unterlagen.</p>
    <div class="karte"><h2>Checks ${asDarf("pflegen") ? `<span><button class="btn sek klein" id="ckKurz">Erstaufnahme starten</button> <button class="btn sek klein" id="ckVoll">Reifegrad-Check starten</button></span>` : ""}</h2>
      ${faellig ? `<p>${asChip("Jährlicher Reifegrad-Check fällig", "gelb")}</p>` : ""}
      <div class="zeilen">${liste.map(c => { const rg = asCheckReifegrad(c);
        return `<div class="z" data-c="${c.id}"><div><b>${c.art === "voll" ? "Reifegrad-Check (Vollfassung)" : "Erstaufnahme (Kurzfassung)"} · ${asDat(c.datum)}</b>
          <small>${Object.entries(rg).map(([k, s]) => (AS_KE_KURZ[k] || k) + " " + (s ? "I".repeat(s) : "–")).join(" · ")}</small></div>${c.abgeschlossen ? asChip("abgeschlossen", "gruen") : asChip("in Arbeit", "gelb")}</div>`; }).join("") || `<div class="leer">Noch kein Check. Bei einem neuen Kunden mit der Erstaufnahme beginnen.</div>`}</div></div>`;
  const start = async art => { const c = await asSpeichern("as_orgcheck", { art, datum: asHeute(), antworten: {}, reifegrad: {}, erstellt_von: AS.ich }); asGehe("check/" + c.id); };
  const k = document.getElementById("ckKurz"); if(k) k.onclick = () => start("kurz");
  const v = document.getElementById("ckVoll"); if(v) v.onclick = () => start("voll");
  main.querySelectorAll("[data-c]").forEach(z => z.onclick = () => asGehe("check/" + z.dataset.c));
}};

let AS_CK_TIMER = null;
function asCheckEditor(main, c){
  const kes = asCheckFragen(c.art);
  AS.ckKe = AS.ckKe && (AS.ckKe === "erg" || kes.some(k => k.id === AS.ckKe)) ? AS.ckKe : "K1";
  const nur = !asDarf("pflegen") || c.abgeschlossen;   // Erstaufnahme/Reifegrad-Check führt der Betrieb selbst (oder OAK)
  const zaehl = k => k.fragen.filter(q => asCheckGrad(c.antworten[q.id]) !== "offen").length;
  const TXT = { umfassend: ["umfassend", "gruen"], teilweise: ["teilweise", "gelb"], keine: ["keine", "rot"], offen: ["offen", "grau"], nrel: ["nicht relevant", "grau"] };
  const speichernSpaeter = () => { clearTimeout(AS_CK_TIMER); AS_CK_TIMER = setTimeout(() => asSpeichern("as_orgcheck", { id: c.id, antworten: c.antworten, reifegrad: c.reifegrad, geaendert_am: new Date().toISOString() }).catch(e => asMeldung("Nicht gespeichert: " + e.message)), 500); };
  const zeichnen = () => {
    let h = `<p class="nodruck"><a href="#check" onclick="AS.reiter.check='';">← alle Checks</a></p>
      <h1 class="seite">${c.art === "voll" ? "Reifegrad-Check" : "Erstaufnahme"} · ${asDat(c.datum)}</h1>
      <p class="unter">${esc(AS.org.name)} · Regelung = schriftlich festgelegt · gelebte Praxis = so wird es tatsächlich gemacht ${c.abgeschlossen ? "· abgeschlossen" : ""}</p>
      <div class="reiter nodruck">${kes.map(k => `<button class="${AS.ckKe === k.id ? "an" : ""}" data-ke="${k.id}">${k.id} · ${zaehl(k)}/${k.fragen.length}</button>`).join("")}
        <button class="${AS.ckKe === "erg" ? "an" : ""}" data-ke="erg">Ergebnis</button></div>`;
    if(AS.ckKe !== "erg"){
      const k = kes.find(x => x.id === AS.ckKe);
      h += `<div class="karte"><h2>${esc(k.titel)}</h2><p class="hinweis">ISO 45001: ${esc(k.iso)}</p>
        ${k.fragen.map(q => { const a = c.antworten[q.id] || {}, g = asCheckGrad(a);
          const seg = (f, werte) => `<span class="seg">${werte.map((w, i) => `<button class="${a[f] === i ? "an" : ""}" data-q="${q.id}" data-feld="${f}" data-w="${i}" ${nur ? "disabled" : ""}>${w}</button>`).join("")}</span>`;
          return `<div class="frage"><div style="display:flex;justify-content:space-between;gap:10px"><div class="ft">${q.id.split(".")[1]}. ${esc(q.text)}</div>${asChip(TXT[g][0], TXT[g][1])}</div>
            ${q.hinweis ? `<div class="hw">Prüfen: ${esc(q.hinweis)}</div>` : ""}
            <div class="reihe">Regelung ${seg("r", ["nein", "teilweise", "ja"])} Gelebte Praxis ${seg("p", ["punktuell", "überwiegend", "umfassend"])}
              <label><input type="checkbox" data-nr="${q.id}" ${a.nr ? "checked" : ""} ${nur ? "disabled" : ""}> nicht relevant</label></div>
            <div class="reihe" style="margin-top:6px"><select data-qq="${q.id}" ${nur ? "disabled" : ""}>${["Gespräch / Fragebogen", "Auditbericht ISO 45001", "Begehung", "Unterlagen"].map(o => `<option ${a.q === o ? "selected" : ""}>${o}</option>`).join("")}</select>
              <input style="flex:1 1 240px" placeholder="Beleg / Notiz" data-qb="${q.id}" value="${esc(a.b || "")}" ${nur ? "disabled" : ""}></div></div>`; }).join("")}</div>`;
    } else h += asCheckErgebnis(c, nur);
    main.innerHTML = h;
    main.querySelectorAll("[data-ke]").forEach(b => b.onclick = () => { AS.ckKe = b.dataset.ke; zeichnen(); });
    const a = id => (c.antworten[id] = c.antworten[id] || { q: "Gespräch / Fragebogen" });
    main.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { const x = a(b.dataset.q), f = b.dataset.feld, w = +b.dataset.w; x[f] = x[f] === w ? null : w; speichernSpaeter(); zeichnen(); });
    main.querySelectorAll("[data-nr]").forEach(b => b.onchange = () => { a(b.dataset.nr).nr = b.checked; speichernSpaeter(); zeichnen(); });
    main.querySelectorAll("[data-qq]").forEach(b => b.onchange = () => { a(b.dataset.qq).q = b.value; speichernSpaeter(); });
    main.querySelectorAll("[data-qb]").forEach(b => b.oninput = () => { a(b.dataset.qb).b = b.value; speichernSpaeter(); });
    main.querySelectorAll("[data-rg]").forEach(s => s.onchange = () => { c.reifegrad[s.dataset.rg] = +s.value || null; if(!c.reifegrad[s.dataset.rg]) delete c.reifegrad[s.dataset.rg]; speichernSpaeter(); zeichnen(); });
    const ab = document.getElementById("ckAbschluss"); if(ab) ab.onclick = async () => { c.abgeschlossen = true; await asSpeichern("as_orgcheck", { id: c.id, abgeschlossen: true, antworten: c.antworten, reifegrad: c.reifegrad }); asMeldung("Check abgeschlossen"); zeichnen(); };
    const lu = document.getElementById("ckLuecken"); if(lu) lu.onclick = async () => {
      const vorh = new Set(asT("as_massnahme").filter(m => m.quelle === "orgcheck" && m.quelle_id === c.id).map(m => m.text)); const mt = q => asKlartext(q.massnahme);
      let n = 0;
      for(const l of asCheckLuecken(c)){ if(vorh.has(l.q.massnahme) || vorh.has(mt(l.q))) continue;
        await asSpeichern("as_massnahme", { quelle: "orgcheck", quelle_id: c.id, stop: "O", text: mt(l.q), umsetzung: "zentral", status: "offen" }); vorh.add(mt(l.q)); n++; }
      asMeldung(n + " Maßnahmen angelegt"); };
  };
  zeichnen();
}
function asCheckLuecken(c){
  const L = [];
  asCheckFragen(c.art).forEach(k => k.fragen.forEach(q => { const g = asCheckGrad(c.antworten[q.id]); if(g === "keine" || g === "teilweise" || g === "offen") L.push({ q, g, k }); }));
  const rang = { keine: 0, offen: 1, teilweise: 2 };
  return L.sort((a, b) => a.q.stufe - b.q.stufe || rang[a.g] - rang[b.g]);
}
function asCheckErgebnis(c, nur){
  const rg = asCheckReifegrad(c), F = { umfassend: "var(--gruen)", teilweise: "var(--gelb)", keine: "var(--rot)", offen: "#c5ced8" };
  let h = `<div class="karte"><h2>Reifegrad je Kernelement <button class="btn sek klein nodruck" onclick="window.print()">Drucken</button></h2>`;
  asCheckFragen(c.art).forEach(k => { const g = k.fragen.map(q => asCheckGrad(c.antworten[q.id])).filter(x => x !== "nrel"), n = t => g.filter(x => x === t).length;
    h += `<div style="display:grid;grid-template-columns:minmax(200px,1.3fr) 2fr 170px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--linie)">
      <b>${esc(k.titel)}</b>
      <div class="balken">${["umfassend", "teilweise", "keine", "offen"].map(t => n(t) ? `<span style="flex:${n(t)};background:${F[t]}"></span>` : "").join("")}</div>
      <div>${rg[k.id] ? asChip("Stufe " + "I".repeat(rg[k.id]), ["", "rot", "gelb", "gruen"][rg[k.id]]) : "–"}
        <select class="nodruck" data-rg="${k.id}" ${nur ? "disabled" : ""}><option value="">auto</option>${[1, 2, 3].map(s => `<option value="${s}" ${(c.reifegrad || {})[k.id] === s ? "selected" : ""}>${"I".repeat(s)}</option>`).join("")}</select></div></div>`; });
  h += `<p class="hinweis">${esc(AS_CHECK.erfuellung.reifegrad)}</p></div>`;
  const L = asCheckLuecken(c), ST = { 1: "Stufe 1 – Fundament", 2: "Stufe 2 – System", 3: "Stufe 3 – Steuerung", 4: "Stufe 4 – Kultur" };
  h += `<div class="karte"><h2>Lücken nach Dringlichkeit ${!nur || c.abgeschlossen ? `<span class="nodruck">${asDarf("pflegen") ? `<button class="btn sek klein" id="ckLuecken">Lücken als Maßnahmen übernehmen</button>` : ""} ${!c.abgeschlossen && asDarf("pflegen") ? `<button class="btn klein" id="ckAbschluss">Abschließen</button>` : ""}</span>` : ""}</h2>`;
  [1, 2, 3, 4].forEach(s => { const l = L.filter(x => x.q.stufe === s); if(!l.length) return;
    h += `<h3>${ST[s]}</h3>` + l.map(x => `<div class="krit"><span>${asPunkt(x.g === "teilweise" ? "gelb" : x.g === "offen" ? "grau" : "rot")}</span>
      <div><b>${esc(asKlartext(x.q.massnahme))}</b><div class="hinweis">${esc(AS_KE_KURZ[x.q.id.split(".")[0]] || "")}, Frage ${x.q.id.split(".")[1]} · ${esc(x.q.text)}${(c.antworten[x.q.id] || {}).b ? " – " + esc(c.antworten[x.q.id].b) : ""}</div></div></div>`).join(""); });
  if(!L.length) h += `<div class="leer">Keine Lücken.</div>`;
  return h + `</div>`;
}

/* ---------------- Zugänge (Plan intern/portal-eigenstaendig.md, Schritt 6) ----------------
   Der Betrieb verwaltet seine Konten selbst (Edge Function zugang-anlegen prüft alle Rechte serverseitig):
   Geschäftsführung = alles im eigenen Betrieb, Fachkraft = einfache Konten anlegen und Passwörter neu setzen. */
const AS_ZG_ROLLE = { kunde: "Betrieb (lesen, melden, erledigen)", fachkraft: "Fachkraft (beurteilen, pflegen, quittieren)" };
async function asZgAufruf(daten){
  const t = await token();
  const r = await fetch(CFG.url + "/functions/v1/zugang-anlegen", { method: "POST",
    headers: { "Content-Type": "application/json", apikey: CFG.anon, Authorization: "Bearer " + t },
    body: JSON.stringify(Object.assign({ kunde_slug: AS.kunde }, daten)) });
  const j = await r.json().catch(() => ({}));
  if(!r.ok || !j.ok) throw new Error(j.fehler || ("Fehler " + r.status));
  return j;
}
function asZgPasswort(){   // Vorschlag: 14 Zeichen, gut lesbar (ohne 0/O/l/1)
  const z = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", a = new Uint32Array(14); crypto.getRandomValues(a);
  return Array.from(a, x => z[x % z.length]).join("");
}
function asOrgZugaenge(box){
  box.innerHTML = `<div id="zgKonten"></div><div id="zgGeraete" style="margin-top:14px"></div>`;
  asOrgKonten(document.getElementById("zgKonten")); asOrgGeraete(document.getElementById("zgGeraete"));
}
async function asOrgKonten(box){
  box.innerHTML = `<div class="karte"><div class="leer">Zugänge werden geladen …</div></div>`;
  let d;
  try{ d = await asZgAufruf({ aktion: "liste" }); }
  catch(e){ box.innerHTML = `<div class="karte"><div class="leer">Konnte nicht geladen werden: ${esc(e.message || e)}</div></div>`; return; }
  const liste = d.zugaenge || [], darf = d.darf || {};
  // Bereichszuordnung (as-bereich.js): ohne Zuordnung sieht ein Zugang den ganzen Betrieb
  const zuo = await apiGet("/rest/v1/portal_mitglied_einheit?select=user_id,einheit_id&kunde_slug=eq." + encodeURIComponent(AS.kunde)).catch(() => []);
  const einhName = id => (asNach("as_einheit", id) || {}).name || "";
  const bereicheVon = uid => zuo.filter(x => x.user_id === uid).map(x => einhName(x.einheit_id)).filter(Boolean);
  const darfBereiche = asDarf("pflegen");
  box.innerHTML = `<div class="karte"><h2>Zugänge zum EHS-Cockpit <button class="btn klein" id="zgNeu">+ Zugang anlegen</button></h2>
      <p class="hinweis">Jede Person bekommt einen eigenen Zugang – so ist im Logbuch nachvollziehbar, wer was eingetragen hat.
        ${darf.sperren ? "Als Geschäftsführung können Sie alle Zugänge Ihres Betriebs verwalten." : "Als Fachkraft können Sie Zugänge mit der Rolle „Betrieb“ anlegen und deren Passwort neu setzen."}
        Über <b>Bereiche</b> legen Sie fest, welchen Teil der Organisation ein Zugang sieht (z. B. Meister Werkzeugbau) – ohne Zuordnung den ganzen Betrieb.</p>
      <div class="zeilen">${liste.map((z, i) => `<div class="z" style="cursor:default"><div><b>${esc(z.name || z.email)}</b>
          <small>${esc(z.email)} · ${esc(z.gf ? "Geschäftsführung" : (AS_ZG_ROLLE[z.rolle] || z.rolle))}${z.gesperrt || z.status === "gesperrt" ? " · <b>gesperrt</b>" : ""}
          · ${z.zuletzt ? "zuletzt angemeldet " + esc(asDat(String(z.zuletzt).slice(0, 10))) : "noch nie angemeldet"}
          · Bereich: ${esc(bereicheVon(z.user_id).join(", ") || "ganzer Betrieb")}</small></div>
          <div class="sv-akt" style="display:flex;gap:6px">${darfBereiche && z.user_id ? `<button class="btn sek klein" data-be="${i}">Bereiche</button>` : ""}
            ${(darf.sperren || (z.rolle === "kunde" && !z.gf)) ? `<button class="btn sek klein" data-pw="${i}">Passwort neu</button>` : ""}
            ${darf.sperren && z.user_id !== AS.uid ? `<button class="btn sek klein" data-sp="${i}">${z.gesperrt || z.status === "gesperrt" ? "Entsperren" : "Sperren"}</button>` : ""}</div></div>`).join("")
        || `<div class="leer">Noch keine Zugänge.</div>`}</div></div>`;
  box.querySelector("#zgNeu").onclick = () => asZgNeu(box, darf);
  box.querySelectorAll("[data-be]").forEach(b => b.onclick = () => asZgBereiche(box, liste[+b.dataset.be], zuo));
  box.querySelectorAll("[data-pw]").forEach(b => b.onclick = () => {
    const z = liste[+b.dataset.pw], pw = asZgPasswort();
    asDialog({ titel: "Neues Passwort für " + (z.name || z.email), inhalt: `<div class="form">${asFeld("Neues Passwort (mindestens 10 Zeichen)", "pw", pw, "text", "voll")}</div>
        <p class="hinweis">Geben Sie das Passwort der Person persönlich weiter; sie kann es danach unter „Passwort“ selbst ändern.</p>`,
      knoepfe: [{ t: "Setzen", fn: async dl => { const w = asWerte(dl);
        try{ await asZgAufruf({ aktion: "passwort", user_id: z.user_id, passwort: w.pw || "" }); }
        catch(e){ asMeldung(e.message || String(e)); return false; }
        asMeldung("Passwort gesetzt"); } }] });
  });
  box.querySelectorAll("[data-sp]").forEach(b => b.onclick = async () => {
    const z = liste[+b.dataset.sp], weg = !(z.gesperrt || z.status === "gesperrt");
    if(weg && !confirm((z.name || z.email) + " sperren? Die Person kann sich danach nicht mehr anmelden.")) return;
    try{ await asZgAufruf({ aktion: weg ? "sperren" : "entsperren", user_id: z.user_id }); }
    catch(e){ asMeldung(e.message || String(e)); return; }
    asMeldung(weg ? "Zugang gesperrt" : "Zugang entsperrt"); asOrgKonten(box);
  });
}
/* Bereiche eines Zugangs: Häkchen je Einheit der Organisationsstruktur; Unterbereiche gelten automatisch mit */
function asZgBereiche(box, z, zuo){
  const hat = new Set(zuo.filter(x => x.user_id === z.user_id).map(x => x.einheit_id));
  const einh = asT("as_einheit");
  const kinder = p => einh.filter(e => (e.parent_id || null) === p).sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(b.name));
  const zeilen = [];
  (function lauf(p, t){ kinder(p).forEach(e => { zeilen.push([e, t]); lauf(e.id, t + 1); }); })(null, 0);
  asDialog({ titel: "Bereiche für " + (z.name || z.email), inhalt: `
      <p class="hinweis">Der Zugang sieht die angehakten Bereiche mit allen Unterbereichen. Übergeordnete und betriebsweite Einträge
        sieht er nur zum Lesen. Ohne Häkchen sieht er den ganzen Betrieb.</p>
      <div class="form">${zeilen.map(([e, t]) => `<label class="voll" style="flex-direction:row;align-items:center;gap:8px;padding-left:${t * 18}px">
        <input type="checkbox" data-eid="${esc(e.id)}" ${hat.has(e.id) ? "checked" : ""}> ${esc(e.name)}${e.art ? ` <span class="hinweis">(${esc(e.art)})</span>` : ""}</label>`).join("")
        || `<div class="leer">Noch keine Organisationsstruktur – zuerst unter „Struktur“ Standorte und Bereiche anlegen.</div>`}</div>`,
    knoepfe: [{ t: "Speichern", fn: async dl => {
      const neu = new Set([...dl.querySelectorAll("[data-eid]")].filter(c => c.checked).map(c => c.dataset.eid));
      const weg = [...hat].filter(id => !neu.has(id)), dazu = [...neu].filter(id => !hat.has(id));
      try{
        for(const id of weg) await apiSend("DELETE", "/rest/v1/portal_mitglied_einheit?user_id=eq." + encodeURIComponent(z.user_id) + "&einheit_id=eq." + encodeURIComponent(id), null, "return=minimal");
        if(dazu.length) await apiSend("POST", "/rest/v1/portal_mitglied_einheit",
          dazu.map(id => ({ user_id: z.user_id, einheit_id: id, kunde_slug: AS.kunde, angelegt_von: AS.ich })), "return=minimal");
      }catch(e){ asMeldung("Konnte nicht gespeichert werden: " + (e.message || e)); return false; }
      asMeldung(neu.size ? "Bereiche gespeichert" : "Zugang sieht jetzt den ganzen Betrieb"); asOrgKonten(box);
    } }] });
}
function asZgNeu(box, darf){
  const pw = asZgPasswort();
  asDialog({ titel: "Zugang anlegen", inhalt: `<div class="form">
      ${asFeld("Name", "name", "", "text", "voll")}${asFeld("E-Mail-Adresse (Anmeldename)", "email", "", "email", "voll")}
      ${darf.anlegen_fachkraft ? asAuswahl("Rolle", "rolle", "kunde", Object.entries(AS_ZG_ROLLE)) : ""}
      ${darf.anlegen_fachkraft ? asFeld("Geschäftsführung (gibt Beurteilungen frei, verwaltet Zugänge)", "gf", false, "checkbox", "voll") : ""}
      ${asFeld("Erstes Passwort (mindestens 10 Zeichen)", "pw", pw, "text", "voll")}</div>
      <p class="hinweis">Geben Sie Anmeldename und Passwort der Person persönlich weiter. Sie meldet sich unter
        www.oak-engineering.de/portal2/ an und kann das Passwort dort ändern.</p>`,
    knoepfe: [{ t: "Anlegen", fn: async dl => {
      const w = asWerte(dl);
      try{ await asZgAufruf({ aktion: "anlegen", name: w.name || "", email: w.email || "", rolle: w.rolle || "kunde", gf: !!w.gf, passwort: w.pw || "" }); }
      catch(e){ asMeldung(e.message || String(e)); return false; }
      asMeldung("Zugang angelegt"); asOrgKonten(box);
    } }] });
}

/* ---------------- Geräte & Codes (Plan Schritt 6): Melde-Code + Aushang, Terminal-Geräte ----------------
   RPCs portal_melde_token_erneuern / terminal_geraet_anlegen / terminal_geraet_sperren prüfen GF/Fachkraft serverseitig. */
async function asOrgGeraete(box){
  if(!asDarf("pflegen")){ box.innerHTML = ""; return; }
  const k = "&kunde_slug=eq." + encodeURIComponent(AS.kunde);
  const [mt, tt] = await Promise.all([
    apiGet("/rest/v1/portal_melde_token?select=token&aktiv=is.true" + k).catch(() => []),
    apiGet("/rest/v1/portal_terminal_token?select=token,bezeichnung,aktiv,gesperrt,angelegt_am&order=angelegt_am" + k).catch(() => [])]);
  const melde = ((mt || [])[0] || {}).token || "";
  const geraete = (tt || []).filter(t => !/geteilt|handy/i.test(t.bezeichnung || ""));
  const aktiv = geraete.filter(t => !t.gesperrt), weg = geraete.length - aktiv.length;
  box.innerHTML = `<div class="karte"><h2>Melde-Code & Aushang „Vorfall melden“</h2>
      <p class="hinweis">Beschäftigte melden über den QR-Code am Aushang – ohne Login. Wer ohne QR meldet, tippt den Code ein.</p>
      ${melde ? `<p>Aktueller Code: <b class="code">${esc(melde)}</b></p>` : `<div class="leer">Noch kein Melde-Code – bitte „Code erzeugen“.</div>`}
      <p style="display:flex;gap:8px;flex-wrap:wrap">${melde ? `<button class="btn klein" id="gerAushang">Aushang drucken</button>` : ""}
        <button class="btn sek klein" id="gerMeldeNeu">${melde ? "Code erneuern" : "Code erzeugen"}</button></p>
      <p class="hinweis">Code erneuern, wenn der alte missbraucht wird. Danach gilt der alte QR-Aushang nicht mehr – bitte sofort neu drucken und aushängen.</p></div>
    <div class="karte" style="margin-top:14px"><h2>Unterweisungs-Terminals <button class="btn klein" id="gerNeu">+ Gerät einrichten</button></h2>
      <p class="hinweis">Jedes feste Gerät (Tablet, Surface im Pausenraum) bekommt einen eigenen Link. Geht ein Gerät verloren, sperren Sie nur dieses.
        Den Link für Handys der Beschäftigten schalten Sie unter Unterweisungen → „Handy & Tablet“.</p>
      <div class="zeilen">${aktiv.map(t => `<div class="z" style="cursor:default"><div><b>${esc(t.bezeichnung || "Terminal")}</b>
          <small>eingerichtet ${esc(asDat(String(t.angelegt_am || "").slice(0, 10)))}${t.aktiv ? "" : " · ausgeschaltet"}</small></div>
          <div style="display:flex;gap:6px"><button class="btn sek klein" data-gl="${esc(t.token)}">Link & QR</button>
            <button class="btn sek klein" data-gs="${esc(t.token)}">Sperren</button></div></div>`).join("") || `<div class="leer">Noch kein Gerät eingerichtet.</div>`}</div>
      ${weg ? `<p class="hinweis">${weg} gesperrte${weg === 1 ? "s Gerät" : " Geräte"} ausgeblendet.</p>` : ""}</div>`;
  const ab = box.querySelector("#gerAushang"); if(ab) ab.onclick = () => asAushangVorfall(melde);
  box.querySelector("#gerMeldeNeu").onclick = async () => {
    if(melde && !confirm("Neuen Melde-Code erzeugen? Der aushängende QR-Code und der alte Code funktionieren danach nicht mehr.")) return;
    try{ await apiSend("POST", "/rest/v1/rpc/portal_melde_token_erneuern", { p_slug: AS.kunde }); }
    catch(e){ asMeldung(e.message || String(e)); return; }
    if(typeof AS_VF === "object") AS_VF.kunde = null;   // Vorfälle-Seite lädt den Code neu
    asMeldung("Neuer Melde-Code – bitte den Aushang neu drucken"); asOrgGeraete(box);
  };
  box.querySelector("#gerNeu").onclick = () => asDialog({ titel: "Terminal-Gerät einrichten",
    inhalt: `<div class="form">${asFeld("Bezeichnung (z. B. „Tablet Pausenraum“)", "bez", "", "text", "voll")}</div>`,
    knoepfe: [{ t: "Einrichten", fn: async dl => { const w = asWerte(dl); let tok;
      try{ tok = await apiSend("POST", "/rest/v1/rpc/terminal_geraet_anlegen", { p_slug: AS.kunde, p_bezeichnung: w.bez || "" }); }
      catch(e){ asMeldung(e.message || String(e)); return false; }
      asOrgGeraete(box); setTimeout(() => asGeraetLink(tok, w.bez), 0); } }] });
  box.querySelectorAll("[data-gl]").forEach(b => b.onclick = () => asGeraetLink(b.dataset.gl, (aktiv.find(t => t.token === b.dataset.gl) || {}).bezeichnung));
  box.querySelectorAll("[data-gs]").forEach(b => b.onclick = async () => {
    const t = aktiv.find(x => x.token === b.dataset.gs) || {};
    if(!confirm((t.bezeichnung || "Gerät") + " sperren? Das Gerät kann danach nicht mehr unterweisen. Für ein Ersatzgerät richten Sie ein neues ein.")) return;
    try{ await apiSend("POST", "/rest/v1/rpc/terminal_geraet_sperren", { p_slug: AS.kunde, p_token: b.dataset.gs }); }
    catch(e){ asMeldung(e.message || String(e)); return; }
    asMeldung("Gerät gesperrt"); asOrgGeraete(box);
  });
}
async function asQrSvg(url){
  try{ if(typeof asUwQrLib === "function" && await asUwQrLib()){ const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 8, margin: 4, scalable: true }); } }catch(e){}
  return "";
}
async function asGeraetLink(tok, bez){
  const url = new URL("../portal/kiosk.html", location.href).href + "#t=" + encodeURIComponent(tok);
  const svg = await asQrSvg(url);
  const dlg = asDialog({ titel: "Gerät einrichten · " + (bez || "Terminal"), inhalt: `
    <p class="hinweis">Am Gerät den QR-Code scannen oder den Link im Browser öffnen und als Lesezeichen bzw. „Zum Startbildschirm“ speichern.
      Der Link ist der Schlüssel des Geräts – nicht weitergeben.</p>
    <div style="max-width:240px;margin:10px auto">${svg || '<p class="hinweis">QR-Code nicht verfügbar – bitte den Link kopieren.</p>'}</div>
    <div class="form"><label class="voll">Link<input type="text" readonly id="gerUrl" value="${esc(url)}"></label></div>
    <p><button class="btn sek klein" id="gerKopie">Link kopieren</button> <span class="hinweis" id="gerMsg"></span></p>` });
  dlg.querySelector("#gerKopie").onclick = async () => { const f = dlg.querySelector("#gerUrl"); f.select();
    try{ await navigator.clipboard.writeText(url); }catch(e){ try{ document.execCommand("copy"); }catch(e2){} }
    dlg.querySelector("#gerMsg").textContent = "kopiert"; };
}
/* Aushang „Vorfall melden“ im Browser bauen und drucken (Layout wie tools/vorfall_aushang.py, Kundenmarke aus portal_kunde) */
async function asAushangVorfall(tok){
  if(!tok){ asMeldung("Kein Melde-Code vorhanden"); return; }
  const link = "https://www.oak-engineering.de/portal/melden.html?t=" + encodeURIComponent(tok);
  const qr = await asQrSvg(link);
  if(!qr){ asMeldung("QR-Code konnte nicht erzeugt werden"); return; }
  const m = Object.assign({ farbe: "#2D6A4F", farbe_tief: "#1B4332", akzent: "#D8F3DC" }, (AS.kundeV1 && AS.kundeV1.marke) || {});
  const fb = (c, std) => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : std;
  const F = fb(m.farbe, "#2D6A4F"), FT = fb(m.farbe_tief, "#1B4332"), FA = fb(m.akzent, "#D8F3DC");
  const kunde = (AS.kundeV1 && AS.kundeV1.name) || AS.kunde;
  const logo = m.logo && /^[\w\-./]+$/.test(m.logo) && !m.logo.includes("..") ? new URL("../portal/" + m.logo, location.href).href : "";
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Aushang – Vorfall melden (${esc(kunde)})</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#fff}
body{font-family:'Segoe UI',Jost,Arial,sans-serif;color:#1d2939;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.blatt{width:210mm;height:297mm;padding:16mm 18mm 14mm;display:flex;flex-direction:column;align-items:center;overflow:hidden}
.kopf{width:100%;display:flex;align-items:center;justify-content:space-between;border-bottom:4px solid ${F};padding-bottom:5mm}
.kopf img{height:18mm;width:auto;display:block}.kopf .ohne-logo{font-size:26px;font-weight:700;color:${FT}}
.kopf .bereich{font-size:15px;font-weight:600;color:${F};letter-spacing:.04em;text-transform:uppercase}
h1{font-size:64px;line-height:1;font-weight:800;color:${FT};margin:16mm 0 4mm;text-align:center}
.unter{font-size:22px;color:${F};font-weight:600;text-align:center}
.qr{width:112mm;margin:11mm 0 4mm;padding:4mm;border:3px solid ${F};border-radius:8mm;background:#fff}
.qr svg{width:100%;height:auto;display:block;shape-rendering:crispEdges}
.scan{font-size:24px;font-weight:700;color:${FT};text-align:center}
.code{margin-top:3mm;font-size:15px;color:#475467;text-align:center}.code b{font-family:Consolas,monospace;letter-spacing:.04em;color:#1d2939}
.punkte{display:flex;gap:4mm;margin-top:6mm}
.punkte span{font-size:17px;font-weight:600;color:${FT};background:${FA};border-radius:99px;padding:2.2mm 6mm}
.notruf{margin-top:auto;width:100%;background:#fdecea;border-left:8px solid #c0392b;border-radius:4mm;padding:5mm 7mm;font-size:21px;color:#7b1d14;text-align:center}
.fuss{width:100%;display:flex;justify-content:flex-end;margin-top:5mm;font-size:11.5px;color:#667085}
</style></head><body><div class="blatt">
<div class="kopf">${logo ? `<img src="${esc(logo)}" alt="${esc(kunde)}">` : `<span class="ohne-logo">${esc(kunde)}</span>`}<span class="bereich">Arbeitssicherheit</span></div>
<h1>Vorfall melden</h1><div class="unter">Unfall · Beinahe-Unfall · unsicherer Zustand · Umwelt</div>
<div class="qr">${qr}</div><div class="scan">Mit der Handykamera scannen</div>
<div class="code">ohne Kamera: oak-engineering.de/portal/melden.html · Code <b>${esc(tok)}</b></div>
<div class="punkte"><span>ohne Login</span><span>Name freiwillig</span><span>mit Foto</span></div>
<div class="notruf">Jemand verletzt? <b>Zuerst Notruf 112</b>, dann Schichtführer.</div>
<div class="fuss"><span>${m.druckfuss_oak !== false ? "betreut durch OAK engineering · " : ""}Stand ${esc(asDat(asHeute()))}</span></div>
</div></body></html>`;
  let f = document.getElementById("asAushangRahmen"); if(f) f.remove();
  f = document.createElement("iframe"); f.id = "asAushangRahmen"; f.title = "Aushang";
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  f.onload = () => { const img = f.contentDocument.querySelector("img");
    const los = () => { try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ asMeldung("Drucken nicht möglich"); } };
    if(img && !img.complete){ img.onload = img.onerror = los; } else los(); };
  f.srcdoc = html; document.body.appendChild(f);
}
