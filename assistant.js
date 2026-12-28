/* ═══════════════════════════════════════════════════════════
   DCT — « 💬 Poser une question » : l'assistant de l'équipe
   28/12/2026 — VERSION TEST, visible par Eric (AD) seulement.

   Cobey : « un endroit où les collaborateurs pourraient te poser des
   questions directement, au lieu de le passer par moi […] en version
   gratuite » — puis « Ok, vas-y, on lance, on teste ».

   Gratuit : l'IA tourne chez Cloudflare (Workers AI), appelée par le
   Worker (route POST /ia, cloudflare-worker.js v1.14.0). L'appli lui
   envoie la question + les fiches utiles, préparées ICI en lecture
   seule : l'IA ne peut rien modifier dans la base.

   Choix des fiches : on cherche dans la question les noms et numéros de
   téléphone connus (collectes, livraisons de fûts, dépôt, France,
   inscriptions Ramadan) ; pour chaque personne trouvée on envoie TOUTES
   ses fiches (même numéro), avec où elles sont, leurs lignes, l'argent,
   l'historique. Sans nom reconnu, on envoie un résumé général.

   Pour ouvrir à toute l'équipe plus tard : ASSISTANT_POUR = null.
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  var ASSISTANT_POUR = ['AD'];   // test : Eric seulement
  var URL_IA = 'https://dct-notifications.eric-koy77.workers.dev/ia';
  var MAX_FICHES = 18;
  var _hist = [];        // [{role, content}]
  var _enCours = false;

  function autorise(){
    var u = window.currentUser || {};
    return !!u.id && (!ASSISTANT_POUR || ASSISTANT_POUR.indexOf(u.id) >= 0);
  }
  function e(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function sansAccents(s){ return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function chiffres(s){ return String(s || '').replace(/\D/g, ''); }
  function memeTel(a, b){ var x = chiffres(a), y = chiffres(b); return x.length >= 6 && y.length >= 6 && x.slice(-9) === y.slice(-9); }
  function deco(s){ var t = document.createElement('textarea'); t.innerHTML = String(s || ''); return t.value; }
  function dateTs(t){
    if(!t || isNaN(+t)) return '';
    var d = new Date(+t); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }
  function heureTs(t){ if(!t || isNaN(+t)) return ''; var d = new Date(+t); return dateTs(t) + ' ' + ('0' + d.getHours()).slice(-2) + 'h' + ('0' + d.getMinutes()).slice(-2); }

  /* ---------- consignes données à l'IA ---------- */
  var CONSIGNES = [
    "Tu es l'assistant de l'équipe de Dakar City Transport (DCT), une petite entreprise qui envoie des colis et des fûts (barils, « barigos ») de France vers le Sénégal (Dakar) et le Mali, par container.",
    "Tu réponds aux collaborateurs (Issyaka, Aminata, Abdoulaye, Eric/Cobey le patron) sur l'application DCT et sur leurs clients.",
    "",
    "RÈGLES DE RÉPONSE :",
    "- Réponds en français simple, court et clair (5 à 10 lignes maximum), sans jargon informatique. Tutoie.",
    "- Appuie-toi UNIQUEMENT sur les DONNÉES fournies. Si l'information n'y est pas, dis-le franchement (« je ne vois pas ça dans les fiches ») et conseille de demander à Eric. N'invente jamais un nom, une date, un montant.",
    "- Cite les faits précis qui justifient ta réponse (date, qui a fait quoi, montant, étape).",
    "- Si plusieurs fiches existent pour la même personne (même numéro), dis-le : ce peut être un doublon.",
    "- Tu ne peux rien modifier toi-même. Dis quoi faire dans l'appli, étape par étape, avec les noms des boutons cités dans ce guide.",
    "- Ne donne pas les numéros de téléphone complets sauf si on te les demande.",
    "",
    "GUIDE DE L'APPLICATION :",
    "- Collecte : une journée de ramassage (souvent le dimanche). Chaque client y a une fiche (colis, prix, paiements). Dans le dispatch, chaque client est mis dans un camion ; le chauffeur le marque « validé » (ramassé) ou « refusé » (pas ramassé).",
    "- Container (Départs) : les fiches ramassées sont rangées dans un container (ex. « Chargement DKR ») qui part au Sénégal. Le Dépôt = colis en attente hors container.",
    "- Paiements : chaque fiche a un prix total et des versements (acomptes). Reste dû = total − versé. Un paiement non noté dans la fiche n'existe pas pour l'appli.",
    "- Fûts (case « Fûts ») : DCT vend des fûts vides (ligne « Achat d'un fût 270 L », souvent 35 €) qu'on livre chez le client ; le client le remplit, puis on le ramasse lors d'une collecte pour l'envoyer (ligne « Fut 270 L », ex. 130 €).",
    "  Étapes d'un fût : « À placer » (fiche créée mais dans AUCUNE journée de livraison) → « en transit / à livrer » (placé dans une journée de livraison, pas encore déposé) → « chez le client » (livré, validé dans la journée de livraison) → bascule dans une collecte (bouton « Le client est prêt : basculer dans une collecte ») → ramassé.",
    "  Boutons : « Placer dans une journée » ou cocher plusieurs clients puis « Placer coché » ; dans une journée, « Remettre à placer » renvoie le client dans « À placer » (sans le supprimer). Pour supprimer une fiche en trop : ouvrir la fiche et la supprimer (elle part dans la Corbeille 30 jours). Pour donner le fût à quelqu'un d'autre : modifier l'identité de la fiche (nom + numéro).",
    "- Offre Ramadan (case « Offre Ramadan ») : 50 fûts OFFERTS (ligne « Achat d'un fût 270 L · Offre Ramadan » à 0 €, affichée « OFFERT ») ; le client ne paie que l'envoi du fût plein (ex. 130 €). On s'inscrit sur la liste Ramadan (nom, numéro) ; les inscriptions sont reliées aux fiches par le NUMÉRO de téléphone. Étapes Ramadan : inscrit (à livrer) → chez le client → ramasse prévue → récupéré → dans le container. « Inscrit par » = celui qui a inscrit le client sur la liste.",
    "- « Ajouté par » / « Enregistré par » = le collaborateur qui a créé la fiche.",
    "- L'historique d'une fiche note qui a fait quoi et quand.",
    "",
    "Dans les DONNÉES, chaque fiche est décrite sur quelques lignes : où elle est, ses lignes de colis, l'argent, l'historique. Les inscriptions Ramadan sont listées à part."
  ].join('\n');

  /* ---------- où est une fiche ---------- */
  var _dates = null;
  function dateDe(id){
    if(!_dates){
      _dates = {};
      [].concat(window.collectes || [], window.livsFuts || []).forEach(function(c){ if(c && c.id) _dates[c.id] = c.date || ''; });
    }
    return _dates[id] || '';
  }
  function statutDispatch(colId, id){
    var d = (window.dispatchLiv || {})[colId] || (window.dispatchParCollecte || {})[colId], t = (d && d.trucks) || {}, out = '';
    Object.keys(t).forEach(function(k){
      var tk = t[k] || {}, arr = function(v){ return Array.isArray(v) ? v : (v ? Object.values(v) : []); };
      if(arr(tk.validated).indexOf(id) >= 0) out = 'validé (camion ' + (tk.name || k) + ')';
      else if(!out && arr(tk.refused).indexOf(id) >= 0) out = 'refusé / pas ramassé (camion ' + (tk.name || k) + ')';
      else if(!out && arr(tk.clients).indexOf(id) >= 0) out = 'dans le camion ' + (tk.name || k) + ', pas encore validé';
    });
    return out || 'pas encore mis dans un camion';
  }
  function lieu(x){
    var col = x.collecteId || '';
    if(x.src === 'depot') return 'Dépôt (inscrit au dépôt)';
    if(x.src === 'france') return 'France & Europe';
    if(col === 'liv_attente') return 'Fûts > « À placer » (dans aucune journée de livraison)';
    if(col.indexOf('liv_') === 0) return 'Journée de livraison de fûts du ' + (dateDe(col) || '?') + ' — ' + statutDispatch(col, x.clientId);
    return 'Collecte du ' + (dateDe(col) || '?') + ' — ' + statutDispatch(col, x.clientId);
  }
  function toutesFiches(){
    var out = [];
    try{ out = _depToutesLesFiches().slice(); }catch(err){}
    // les fiches des livraisons de fûts sont rangées à part (clientsLiv)
    var cl = window.clientsLiv || {};
    Object.keys(cl).forEach(function(lid){
      Object.keys(cl[lid] || {}).forEach(function(cid){
        if(!out.some(function(y){ return y.clientId === cid && y.collecteId === lid; })) out.push({ src: 'col', collecteId: lid, clientId: cid, c: cl[lid][cid] });
      });
    });
    return out.filter(function(x){ return x && x.c && typeof x.c === 'object'; });
  }
  function decrire(x){
    var c = x.c, L = [];
    L.push('• FICHE « ' + (c.name || ((c.prenom || '') + ' ' + (c.nom || '')).trim() || 'sans nom') + ' » (id ' + x.clientId + ')');
    L.push('  Où : ' + lieu(x));
    var dep = c.departId && (window.departsData || {})[c.departId];
    if(dep) L.push('  Container : ' + (dep.nom || c.departId) + (c.rangDepart ? ' — n° ' + c.rangDepart : ''));
    L.push('  Tél : ' + (c.tel || '—') + (c.tel2 ? ' / ' + c.tel2 : '') + ' · ' + [c.cp, c.ville].filter(Boolean).join(' ') + (c.by ? ' · ajouté par ' + c.by : '') + (c.creeLe ? ' · créée le ' + dateTs(c.creeLe) : ''));
    var lignes = [];
    try{ lignes = _depLignesColis(c); }catch(err){}
    if(lignes.length) L.push('  Lignes : ' + lignes.map(function(l){ return (l.qte > 1 ? l.qte + ' × ' : '') + (l.nom || '?') + ' ' + (l.total != null ? l.total : l.pu) + ' €'; }).join(' ; '));
    else if(c.colis) L.push('  Colis : ' + c.colis);
    try{
      var p = depCalculerPaiement(c);
      L.push('  Argent : total ' + p.total + ' €, versé ' + p.paye + ' €, reste ' + p.reste + ' €');
    }catch(err){}
    var vs = (Array.isArray(c.versements) ? c.versements : []).filter(Boolean);
    if(vs.length) L.push('  Versements : ' + vs.map(function(v){ return (v.montant || 0) + ' € ' + (v.methode || v.mode || '') + (v.le ? ' le ' + dateTs(v.le) : (v.date ? ' le ' + v.date : '')) + (v.par ? ' par ' + v.par : ''); }).join(' ; '));
    var f = [];
    if(c.ramadan) f.push('cliente Offre Ramadan');
    if(c.futLots) f.push('fût pris dans le stock');
    if(c.futDepose) f.push('fût déposé le ' + c.futDepose);
    if(c.futBascule) f.push('basculée depuis une livraison le ' + dateTs(c.futBascule.le) + ' par ' + (c.futBascule.par || '?'));
    if(c.placePar) f.push('placée par ' + c.placePar);
    if(f.length) L.push('  Fût : ' + f.join(', '));
    var h = (Array.isArray(c.hist) ? c.hist : []).filter(Boolean).slice(-6);
    if(h.length) L.push('  Historique : ' + h.map(function(y){ return heureTs(y.ts) + ' ' + (y.q || '') + ' ' + deco(y.a || '').slice(0, 140); }).join(' | '));
    if(c.observations || c.note) L.push('  Note : ' + deco(String(c.observations || c.note)).slice(0, 200));
    return L.join('\n');
  }

  /* ---------- quelles personnes la question vise ---------- */
  var MOTS_VIDES = ' les des une est pour pas que qui dans sur avec son ses elle ils mais tout fait faire bien plus aussi comment pourquoi quand quel quelle encore toujours cette client cliente clients fiche fut fût futs fûts madame monsieur mme mlle ramadan collecte livraison container depot dépôt placer place offre achat colis barigo baril est-ce avait avoir etre être deja déjà ';
  function motsCles(q){
    return sansAccents(q).replace(/[^a-z0-9\s'-]/g, ' ').split(/[\s'-]+/).filter(function(m){ return m.length >= 3 && MOTS_VIDES.indexOf(' ' + m + ' ') < 0 && !/^\d+$/.test(m); });
  }
  function trouver(q){
    var fiches = toutesFiches(), ram = [];
    try{ ram = window._ramadanResume ? window._ramadanResume() : []; }catch(err){}
    var mots = motsCles(q), tels = (String(q).match(/(?:\+?\d[\d .]{6,}\d)/g) || []).map(chiffres);
    var score = function(nom, tel, tel2){
      var n = ' ' + sansAccents(nom).replace(/[^a-z0-9]+/g, ' ') + ' ', s = 0;
      mots.forEach(function(m){ if(n.indexOf(' ' + m + ' ') >= 0) s += 2; else if(m.length >= 5 && n.indexOf(m) >= 0) s += 1; });
      tels.forEach(function(t){ if(memeTel(t, tel) || memeTel(t, tel2)) s += 5; });
      return s;
    };
    var choisis = [];
    fiches.forEach(function(x){ var s = score(x.c.name || ((x.c.prenom || '') + ' ' + (x.c.nom || '')), x.c.tel, x.c.tel2); if(s > 0) choisis.push({ s: s, x: x }); });
    var ramChoisis = ram.map(function(r){ return { s: score(r.nom, r.tel), r: r }; }).filter(function(o){ return o.s > 0; });
    var max = Math.max(0, Math.max.apply(null, choisis.map(function(o){ return o.s; }).concat(ramChoisis.map(function(o){ return o.s; }), [0])));
    // ne garder que les meilleurs (le nom entier plutôt qu'un bout)
    choisis = choisis.filter(function(o){ return o.s >= max - 1 || o.s >= 3; }).sort(function(a, b){ return b.s - a.s || ((b.x.c.creeLe || 0) - (a.x.c.creeLe || 0)); });
    ramChoisis = ramChoisis.filter(function(o){ return o.s >= max - 1 || o.s >= 3; });
    // toutes les fiches qui partagent le numéro d'une personne trouvée (doublons, anciennes fiches)
    var telsTrouves = choisis.slice(0, MAX_FICHES).map(function(o){ return o.x.c.tel; }).concat(ramChoisis.map(function(o){ return o.r.tel; })).filter(function(t){ return chiffres(t).length >= 6; });
    fiches.forEach(function(x){
      if(choisis.some(function(o){ return o.x === x; })) return;
      if(telsTrouves.some(function(t){ return memeTel(t, x.c.tel) || memeTel(t, x.c.tel2); })) choisis.push({ s: 0, x: x });
    });
    ram.forEach(function(r){
      if(ramChoisis.some(function(o){ return o.r === r; })) return;
      if(telsTrouves.some(function(t){ return memeTel(t, r.tel); })) ramChoisis.push({ s: 0, r: r });
    });
    return { fiches: choisis.slice(0, MAX_FICHES).map(function(o){ return o.x; }), ram: ramChoisis.slice(0, 10).map(function(o){ return o.r; }) };
  }
  function decrireRam(r){
    return '• INSCRIPTION RAMADAN « ' + r.nom + ' » — tél ' + (r.tel || '—') + ' · ' + r.ville + ' · ' + r.nbFuts + ' fût(s) · inscrit par ' + (r.par || '?') + (r.inscritLe ? ' le ' + dateTs(r.inscritLe) : '')
      + ' · étape : ' + ({ inscrit: 'inscrit, fût à livrer', chez: 'fût chez le client', prevu: 'ramasse prévue', recupere: 'fût récupéré', container: 'dans le container' }[r.etape] || r.etape || '?')
      + (r.livre ? ' · livré le ' + r.livre : '') + (r.prevu ? ' · ramasse prévue le ' + r.prevu : '') + (r.recupere && r.recupere !== 'oui' ? ' · récupéré le ' + r.recupere : '')
      + (r.note ? ' · note : ' + r.note : '');
  }
  function resumeGeneral(){
    var L = [];
    try{
      var st = window._depStockFuts();
      L.push('Fûts : ' + st.restants + ' libres au dépôt, ' + st.chezNb + ' chez ' + st.chezClients + ' clients, ' + st.aPlacerNb + ' à placer, ' + st.aLivrerNb + ' en transit.');
    }catch(err){}
    try{
      var aP = window._depFichesFuts().filter(function(o){ return window._depEtatFut(o) === 'a_placer'; }).map(function(o){ return o.c.name; });
      var ins = (window._depInscritsSansFiche ? window._depInscritsSansFiche() : []).map(function(x){ return x.nomAff + ' (inscrit Ramadan sans fiche)'; });
      if(aP.length || ins.length) L.push('Dans « À placer » : ' + aP.concat(ins).join(', ') + '.');
    }catch(err){}
    try{
      var ram = window._ramadanResume ? window._ramadanResume() : [], n = {};
      ram.forEach(function(r){ n[r.etape] = (n[r.etape] || 0) + 1; });
      if(ram.length) L.push('Offre Ramadan : ' + ram.length + ' inscriptions — ' + Object.keys(n).map(function(k){ return n[k] + ' ' + k; }).join(', ') + '.');
    }catch(err){}
    try{
      var dd = window.departsData || {};
      Object.keys(dd).forEach(function(id){
        var d = dd[id]; if(!d || /arrive|cloture|livre/.test(String(d.statut || ''))) return;
        var cp = compteursDepart(id);
        L.push('Container « ' + (d.nom || id) + ' » (' + (d.statut || '') + ', départ ' + (d.dateDepart || '?') + ') : ' + cp.clients + ' clients, ' + cp.colis + ' colis.');
      });
    }catch(err){}
    try{
      var MO = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
      var pd = function(c){ var m = sansAccents(c.date).match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/); return m ? (+m[3]) * 10000 + (MO.indexOf(m[2]) + 1) * 100 + (+m[1]) : 0; };
      var cols = (window.collectes || []).filter(function(c){ return c && c.date; }).sort(function(a, b){ return pd(a) - pd(b); }).slice(-4);
      if(cols.length) L.push('Dernières collectes : ' + cols.map(function(c){ return c.date + ' (' + Object.keys((window.clientsParCollecte || {})[c.id] || {}).length + ' fiches)'; }).join(', ') + '.');
    }catch(err){}
    return L.join('\n');
  }
  function contexte(q){
    _dates = null;
    var t = trouver(q + ' ' + _hist.filter(function(m){ return m.role === 'user'; }).slice(-2).map(function(m){ return m.content; }).join(' '));
    var parts = ['RÉSUMÉ GÉNÉRAL :', resumeGeneral(), ''];
    if(t.fiches.length || t.ram.length){
      parts.push('PERSONNES TROUVÉES DANS LA QUESTION (' + t.fiches.length + ' fiche(s), ' + t.ram.length + ' inscription(s) Ramadan) :');
      t.fiches.forEach(function(x){ parts.push(decrire(x)); });
      t.ram.forEach(function(r){ parts.push(decrireRam(r)); });
    } else {
      parts.push("Aucun nom ni numéro de client reconnu dans la question : seules les données générales ci-dessus sont fournies.");
    }
    return parts.join('\n');
  }

  /* ---------- écran ---------- */
  function css(){
    if(document.getElementById('ia-css')) return;
    var st = document.createElement('style'); st.id = 'ia-css';
    st.textContent =
      '#ia-ov{position:fixed;inset:0;z-index:9000;background:#f4f5fb;display:flex;flex-direction:column;font-family:inherit;}'
      + '#ia-ov .ia-hd{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px;background:#252599;color:#fff;}'
      + '#ia-ov .ia-hd b{flex:1;font-size:16px;}'
      + '#ia-ov .ia-x{background:rgba(255,255,255,.18);border:none;color:#fff;font-size:15px;font-weight:700;border-radius:10px;padding:8px 12px;font-family:inherit;}'
      + '#ia-ov .ia-fil{flex:1;overflow:auto;padding:14px;}'
      + '#ia-ov .ia-m{max-width:86%;padding:10px 13px;border-radius:16px;margin-bottom:10px;font-size:14.5px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word;}'
      + '#ia-ov .ia-moi{margin-left:auto;background:#252599;color:#fff;border-bottom-right-radius:4px;}'
      + '#ia-ov .ia-lui{background:#fff;color:#1b1b3a;border:1.5px solid #e3e5f0;border-bottom-left-radius:4px;}'
      + '#ia-ov .ia-err{background:#FDECEA;color:#B3261E;border:1.5px solid #F5C2BD;}'
      + '#ia-ov .ia-bas{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e3e5f0;}'
      + '#ia-ov textarea{flex:1;min-width:0;resize:none;border:1.5px solid #cfd2e6;border-radius:14px;padding:10px 12px;font-size:16px;font-family:inherit;max-height:120px;}'
      + '#ia-ov .ia-env{flex:none;border:none;border-radius:14px;background:#252599;color:#fff;font-weight:800;font-size:15px;padding:0 16px;font-family:inherit;}'
      + '#ia-ov .ia-aide{font-size:13px;color:#666;line-height:1.5;background:#fff;border-radius:14px;padding:12px 14px;border:1.5px dashed #cfd2e6;margin-bottom:12px;}'
      + '#ia-btn{background:#252599;color:#fff;border:none;border-radius:8px;padding:7px 11px;font-size:15px;cursor:pointer;line-height:1;font-family:inherit;}';
    document.head.appendChild(st);
  }
  function fil(){ return document.querySelector('#ia-ov .ia-fil'); }
  function ajouter(role, texte, err){
    var f = fil(); if(!f) return null;
    var d = document.createElement('div');
    d.className = 'ia-m ' + (role === 'user' ? 'ia-moi' : 'ia-lui') + (err ? ' ia-err' : '');
    d.textContent = texte;
    f.appendChild(d); f.scrollTop = f.scrollHeight;
    return d;
  }
  window.iaFermer = function(){ var o = document.getElementById('ia-ov'); if(o) o.remove(); };
  window.iaOuvrir = function(){
    if(!autorise()) return;
    css();
    var o = document.getElementById('ia-ov'); if(o) o.remove();
    o = document.createElement('div'); o.id = 'ia-ov';
    o.innerHTML = '<div class="ia-hd"><b>&#128172; Poser une question</b>'
      + '<button type="button" class="ia-x" onclick="iaNouvelle()">Effacer</button>'
      + '<button type="button" class="ia-x" onclick="iaFermer()">Fermer</button></div>'
      + '<div class="ia-fil"><div class="ia-aide">Pose ta question comme à un collègue, en citant le <b>nom</b> ou le <b>numéro</b> du client.<br>'
      + 'Ex. : « Pourquoi Mme X est encore dans À placer ? », « Combien doit M. Y ? »<br><br>'
      + '<i>Version d\'essai (IA gratuite) : elle peut se tromper, vérifie avant d\'agir. Elle ne modifie rien.</i></div></div>'
      + '<div class="ia-bas"><textarea id="ia-q" rows="1" placeholder="Ta question…" oninput="this.style.height=\'auto\';this.style.height=this.scrollHeight+\'px\'"></textarea>'
      + '<button type="button" class="ia-env" onclick="iaEnvoyer()">Envoyer</button></div>';
    document.body.appendChild(o);
    _hist.forEach(function(m){ ajouter(m.role, m.content); });
  };
  window.iaNouvelle = function(){ _hist = []; window.iaOuvrir(); };

  function jeton(){
    try{ var u = firebase.auth && firebase.auth().currentUser; return u ? u.getIdToken() : Promise.resolve(null); }
    catch(err){ return Promise.resolve(null); }
  }
  window.iaEnvoyer = function(){
    var ta = document.getElementById('ia-q'); if(!ta || _enCours) return;
    var q = ta.value.trim(); if(!q) return;
    ta.value = ''; ta.style.height = 'auto';
    ajouter('user', q);
    var attente = ajouter('assistant', '… je regarde les fiches');
    _enCours = true;
    var ctx = contexte(q), histo = _hist.slice(-6);
    jeton().then(function(tok){
      if(!tok) throw { code: 'connexion' };
      return fetch(URL_IA, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jeton: tok, question: q, consignes: CONSIGNES, contexte: ctx, historique: histo }) });
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok || !j.reponse) throw { code: j.erreur || ('http ' + r.status) }; return j.reponse; });
    }).then(function(rep){
      _hist.push({ role: 'user', content: q }, { role: 'assistant', content: rep });
      if(attente){ attente.textContent = rep; }
    }).catch(function(err){
      var c = (err && err.code) || '';
      var msg = c === 'ia_absente' ? "⚠️ L'IA n'est pas encore branchée sur Cloudflare (Workers AI à ajouter au Worker)."
        : c === 'quota' ? "⚠️ Le quota gratuit du jour est épuisé. Réessaie demain."
        : c === 'connexion' ? '⚠️ Connexion à vérifier : ferme et rouvre l\'appli.'
        : '⚠️ Pas de réponse (réseau ou Worker pas à jour). Réessaie.';
      if(attente){ attente.textContent = msg; attente.className = 'ia-m ia-lui ia-err'; }
      console.error('assistant', err);
    }).then(function(){ _enCours = false; var f = fil(); if(f) f.scrollTop = f.scrollHeight; });
  };

  /* ---------- bouton 💬 dans l'en-tête de l'accueil (Espaces) ---------- */
  function majBouton(){
    var b = document.getElementById('ia-btn');
    if(!autorise()){ if(b) b.remove(); return; }
    if(b) return;
    var act = document.getElementById('dep-esp-activite-btn');
    if(!act || !act.parentNode || !act.parentNode.parentNode) return;
    css();
    b = document.createElement('button');
    b.id = 'ia-btn'; b.type = 'button'; b.title = 'Poser une question'; b.innerHTML = '&#128172;';
    b.onclick = function(){ window.iaOuvrir(); };
    act.parentNode.parentNode.insertBefore(b, act.parentNode);
  }
  setInterval(majBouton, 1500);

  // Pour les tests : le contexte préparé pour une question.
  window._iaContexte = contexte;
})();
