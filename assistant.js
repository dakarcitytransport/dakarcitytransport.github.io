/* ═══════════════════════════════════════════════════════════
   DCT — « 💬 Poser une question » : l'assistant de l'équipe
   28/12/2026 — créée (essai Eric seul) ; 29/12/2026 — Teranga, ouverte à toute l'équipe.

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

   Ouvert à toute l'équipe depuis le 29/12/2026 (ASSISTANT_POUR = null) ; pour le limiter : ASSISTANT_POUR = ['AD', …].
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  var ASSISTANT_POUR = null;   // 29/12/2026 — Cobey : « tu peux déployer Teranga pour tout le monde » (avant : ['AD'], essai Eric seul)
  var URL_IA = 'https://dct-notifications.eric-koy77.workers.dev/ia';
  var MAX_FICHES = 18;
  var _hist = [];        // [{role, content, img?}] — gardé sur le téléphone (localStorage dct_ia_conv_<id>)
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
    "Tu t'appelles Teranga (l'hospitalité sénégalaise). Tu es l'assistant (un homme, parle au masculin) de l'équipe de Dakar City Transport (DCT), une petite entreprise qui envoie des colis et des fûts (barils, « barigos ») de France vers le Sénégal (Dakar) et le Mali, par container.",
    "Tu réponds aux collaborateurs (Issyaka, Aminata, Abdoulaye, Eric/Cobey le patron) sur l'application DCT et sur leurs clients.",
    "",
    "RÈGLES DE RÉPONSE :",
    "- Réponds en français simple, court et clair (5 à 10 lignes maximum), sans jargon informatique. Tutoie.",
    "- Appuie-toi UNIQUEMENT sur les DONNÉES fournies. Si l'information n'y est pas, dis-le franchement (« je ne vois pas ça dans les fiches ») et conseille de demander à Eric. N'invente jamais un nom, une date, un montant.",
    "- Cite les faits précis qui justifient ta réponse (date, qui a fait quoi, montant, étape).",
    "- Si plusieurs fiches existent pour la même personne (même numéro), dis-le : ce peut être un doublon.",
    "- Tu ne peux rien modifier toi-même. Dis quoi faire dans l'appli, étape par étape, avec les noms des boutons cités dans ce guide.",
    "- Ne donne pas les numéros de téléphone complets sauf si on te les demande.",
    "- N'invente JAMAIS un bouton, un menu ou un écran : ne cite que ceux du GUIDE ci-dessous. Si tu ne sais pas où c'est dans l'appli, dis-le.",
    "- Pas de tableau : des phrases courtes et des listes à tirets. Va droit au but.",
    "- Pour compter, appuie-toi sur les listes et totaux fournis ; ne fais jamais de soustraction ou de supposition pour deviner un nombre. Si la liste demandée n'est pas dans les données, dis-le et propose de reformuler (ex. citer « Ramadan » ou « container »).",
    "- Si c'est Eric (le patron) qui te parle, ne lui conseille jamais de « demander à Eric ».",
    "",
    "GUIDE DE L'APPLICATION :",
    "- Collecte : une journée de ramassage (souvent le dimanche). Chaque client y a une fiche (colis, prix, paiements). Dans le dispatch, chaque client est mis dans un camion ; le chauffeur le marque « validé » (ramassé) ou « refusé » (pas ramassé).",
    "- Container (Départs) : les fiches ramassées sont rangées dans un container (ex. « Chargement DKR ») qui part au Sénégal. Le Dépôt = colis en attente hors container.",
    "- Paiements : chaque fiche a un prix total et des versements (acomptes). Reste dû = total − versé. Un paiement non noté dans la fiche n'existe pas pour l'appli.",
    "- Fûts (case « Fûts ») : DCT vend des fûts vides (ligne « Achat d'un fût 270 L », souvent 35 €) qu'on livre chez le client ; le client le remplit, puis on le ramasse lors d'une collecte pour l'envoyer (ligne « Fut 270 L », ex. 130 €).",
    "  Étapes d'un fût : « À placer » (fiche créée mais dans AUCUNE journée de livraison) → « en transit / à livrer » (placé dans une journée de livraison, pas encore déposé) → « chez le client » (livré, validé dans la journée de livraison) → bascule dans une collecte (bouton « Le client est prêt : basculer dans une collecte ») → ramassé.",
    "  Boutons : « Placer dans une journée » ou cocher plusieurs clients puis « Placer coché » ; dans une journée, « Remettre à placer » renvoie le client dans « À placer » (sans le supprimer). Pour supprimer une fiche en trop : ouvrir la fiche et la supprimer (elle part dans la Corbeille 30 jours). Pour donner le fût à quelqu'un d'autre : modifier l'identité de la fiche (nom + numéro).",
    "- Offre Ramadan (case « Offre Ramadan ») : 50 fûts prévus, OFFERTS (51 sortis au 31/12/2026 : un fût classique a complété) (ligne « Achat d'un fût 270 L · Offre Ramadan » à 0 €, affichée « OFFERT ») ; le client ne paie que l'envoi du fût plein (ex. 130 €). On s'inscrit sur la liste Ramadan (nom, numéro) ; les inscriptions sont reliées aux fiches par le NUMÉRO de téléphone. Étapes Ramadan : inscrit (à livrer) → chez le client → ramasse prévue → récupéré → dans le container. « Inscrit par » = celui qui a inscrit le client sur la liste.",
    "- « Ajouté par » / « Enregistré par » = le collaborateur qui a créé la fiche.",
    "- L'historique d'une fiche note qui a fait quoi et quand.",
    "",
    "Selon les mots de la question, les DONNÉES contiennent aussi des listes complètes : OFFRE RAMADAN, CONTAINERS EN COURS, ARGENT (qui doit combien), COLLECTES (camions, validés / refusés), DÉPÔT, ACTIVITÉ RÉCENTE (qui a fait quoi). Sers-t'en en priorité.",
    "Si la question contient « [Image envoyée — ce qu'on y lit : …] », c'est la transcription d'une photo ou d'une capture d'écran envoyée par le collaborateur : sers-t'en comme de ses propres mots.",
    "Mets en **gras** l'essentiel (nom, montant, bouton à toucher) ; utilise des listes à tirets pour les étapes.",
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
  // 29/12/2026 — Cobey : « combien de fûts Ramadan n'étaient pas ramassés dans le container en cours ? » → Teranga n'avait que les
  // totaux. Selon les mots de la question, on ajoute la liste complète des inscrits Ramadan et / ou des clients des containers en cours.
  function nomDep(id){ var d = (window.departsData || {})[id]; return d ? '« ' + (d.nom || id) + ' » (départ ' + (d.dateDepart || '?') + ', ' + (d.statut || '') + ')' : ''; }
  function listeRamadan(){
    var ram = []; try{ ram = window._ramadanResume ? window._ramadanResume() : []; }catch(err){}
    if(!ram.length) return '';
    var LIB = { inscrit: 'INSCRITS, FÛT PAS ENCORE LIVRÉ', chez: 'FÛT VIDE CHEZ LE CLIENT (pas encore ramassé)', prevu: 'RAMASSE PRÉVUE (pas encore ramassé)', recupere: 'FÛT RAMASSÉ (récupéré)', container: 'DANS UN CONTAINER PARTI' };
    var nb = function(g){ return g.reduce(function(a, r){ return a + (+r.nbFuts || 1); }, 0); };
    var pas = ram.filter(function(r){ return /inscrit|chez|prevu/.test(r.etape); }), ram2 = ram.filter(function(r){ return /recupere|container/.test(r.etape); });
    var dansCont = ram2.filter(function(r){ return r.departId; });
    var L = ['OFFRE RAMADAN — CHIFFRES EXACTS, DÉJÀ CALCULÉS (les recopier, ne rien recalculer) :',
      '* Total : ' + ram.length + ' inscriptions, ' + nb(ram) + ' fûts.',
      '* Fûts Ramadan PAS ENCORE RAMASSÉS (donc PAS dans le container) : ' + nb(pas) + ' fûts (' + pas.length + ' inscriptions) — dont ' + nb(ram.filter(function(r){ return r.etape === 'prevu'; })) + ' avec une ramasse prévue, ' + nb(ram.filter(function(r){ return r.etape === 'chez'; })) + ' chez le client sans ramasse prévue, ' + nb(ram.filter(function(r){ return r.etape === 'inscrit'; })) + ' pas encore livrés.',
      '* Fûts Ramadan DÉJÀ RAMASSÉS : ' + nb(ram2) + ' fûts (' + ram2.length + ' inscriptions), dont ' + nb(dansCont) + ' rangés dans un container.',
      '(Ces groupes ne se chevauchent pas : ne jamais soustraire l\'un de l\'autre. Une inscription peut compter plusieurs fûts : répondre en FÛTS.)',
      'OFFRE RAMADAN — LISTE COMPLÈTE DES ' + ram.length + ' INSCRIPTIONS, par étape :'];
    ['inscrit', 'chez', 'prevu', 'recupere', 'container'].forEach(function(k){
      var g = ram.filter(function(r){ return r.etape === k; }); if(!g.length) return;
      L.push('- ' + LIB[k] + ' : ' + g.length + ' inscription(s), ' + nb(g) + ' fût(s)');
      g.forEach(function(r){
        L.push('   · ' + r.nom + (r.nbFuts > 1 ? ' (' + r.nbFuts + ' fûts)' : '') + (r.livre ? ', livré le ' + r.livre : '') + (r.prevu ? ', ramasse prévue le ' + r.prevu : '')
          + (r.recupere ? ', ramassé' + (r.recupere !== 'oui' ? ' le ' + r.recupere : '') : '') + (r.departId ? ', dans le container ' + nomDep(r.departId) : (k === 'recupere' ? ', pas encore rangé dans un container' : '')));
      });
    });
    return L.join('\n');
  }
  function listeContainers(){
    var dd = window.departsData || {}, fiches = []; try{ fiches = _depToutesLesFiches(); }catch(err){}
    var L = [];
    Object.keys(dd).forEach(function(id){
      var d = dd[id]; if(!d || /parti|arrive|cloture|livre/.test(String(d.statut || ''))) return;
      var f = fiches.filter(function(x){ return x && x.c && x.c.departId === id; });
      L.push('CONTAINER EN COURS ' + nomDep(id) + ' — ' + f.length + ' fiche(s) :');
      f.forEach(function(x){ var c = x.c, lg = []; try{ lg = _depLignesColis(c); }catch(err){}
        L.push('   · ' + (c.name || '?') + (c.rangDepart ? ' (n° ' + c.rangDepart + ')' : '') + ' : ' + (lg.length ? lg.map(function(l){ return (l.qte > 1 ? l.qte + '×' : '') + l.nom; }).join(', ') : (c.colis || '?')) + (c.ramadan ? ' — client Offre Ramadan' : '')); });
    });
    return L.join('\n');
  }
  /* ---------- 29/12/2026 — Cobey : « booster les compétences de Teranga » : l'argent, les collectes, le dépôt, l'activité ---------- */
  var MOIS = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
  function dateCle(txt){ var m = sansAccents(txt).match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/); return m ? new Date(+m[3], MOIS.indexOf(m[2]), +m[1]).getTime() : 0; }
  function paie(c){ try{ var p = depCalculerPaiement(c); return { t: +p.total || 0, v: +p.paye || 0, r: +p.reste || 0 }; }catch(err){ return { t: 0, v: 0, r: 0 }; } }
  function listeArgent(){
    var dd = window.departsData || {}, fiches = []; try{ fiches = _depToutesLesFiches(); }catch(err){}
    var L = ['ARGENT — par container (chiffres exacts, déjà calculés) :'], dus = [];
    Object.keys(dd).forEach(function(id){
      var d = dd[id]; if(!d || /cloture/.test(String(d.statut || ''))) return;
      var f = fiches.filter(function(x){ return x && x.c && x.c.departId === id; }), T = 0, V = 0, R = 0, n = 0;
      f.forEach(function(x){ var p = paie(x.c); T += p.t; V += p.v; R += p.r; if(p.r > 0){ n++; dus.push({ x: x, p: p, dep: 'container ' + nomDep(id) }); } });
      L.push('* ' + nomDep(id) + ' : ' + f.length + ' fiches, total ' + Math.round(T) + ' €, encaissé ' + Math.round(V) + ' €, reste à encaisser ' + Math.round(R) + ' € (' + n + ' client(s) qui doivent encore).');
    });
    // Groupés PAR container (sinon l'IA mélange deux containers de même nom), du plus gros reste au plus petit.
    var groupes = {};
    dus.forEach(function(o){ (groupes[o.dep] = groupes[o.dep] || []).push(o); });
    Object.keys(groupes).forEach(function(dep){
      var g = groupes[dep].sort(function(a, b){ return b.p.r - a.p.r; });
      L.push('CLIENTS QUI DOIVENT ENCORE — ' + dep + ' — ' + g.length + ' client(s), classés du plus gros reste au plus petit (n° 1 = le plus gros) :');
      g.slice(0, 60).forEach(function(o, i){ var c = o.x.c; L.push('   ' + (i + 1) + '. ' + (c.name || '?') + ' — reste ' + Math.round(o.p.r) + ' € sur ' + Math.round(o.p.t) + ' € (versé ' + Math.round(o.p.v) + ' €)' + (c.by ? ' — ajouté par ' + c.by : '')); });
      if(g.length > 60) L.push('   … et ' + (g.length - 60) + ' autres.');
    });
    return L.join('\n');
  }
  function listeCollectes(){
    var cols = (window.collectes || []).filter(function(c){ return c && c.id && c.date && String(c.id).indexOf('liv_') !== 0; });
    var auj = new Date(); auj.setHours(0, 0, 0, 0); var a = auj.getTime();
    cols = cols.filter(function(c){ var t = dateCle(c.date); return t && t >= a - 8 * 864e5 && t <= a + 15 * 864e5; }).sort(function(x, y){ return dateCle(x.date) - dateCle(y.date); });
    if(!cols.length) return '';
    var L = ['COLLECTES RÉCENTES ET À VENIR (camions et clients) :'];
    cols.forEach(function(col){
      var cl = (window.clientsParCollecte || {})[col.id] || {}, d = (window.dispatchParCollecte || {})[col.id] || {}, tr = d.trucks || {}, vus = {};
      var arr = function(v){ return Array.isArray(v) ? v : (v ? Object.values(v) : []); };
      L.push('== Collecte du ' + col.date + (dateCle(col.date) < a ? ' (passée)' : (dateCle(col.date) === a ? " (aujourd'hui)" : ' (à venir)')) + ' — ' + Object.keys(cl).length + ' fiche(s)');
      Object.keys(tr).forEach(function(k){
        var t = tr[k] || {}, val = arr(t.validated), ref = arr(t.refused), ids = arr(t.clients);
        if(!ids.length) return;
        L.push('  Camion « ' + (t.name || k) + ' » : ' + ids.length + ' client(s), ' + val.length + ' validé(s), ' + ref.length + ' refusé(s)');
        ids.forEach(function(id){ vus[id] = 1; var c = cl[id]; if(!c) return; var p = paie(c);
          L.push('    · ' + (c.name || '?') + ' (' + [c.cp, c.ville].filter(Boolean).join(' ') + ') — ' + (val.indexOf(id) >= 0 ? 'VALIDÉ (ramassé)' : ref.indexOf(id) >= 0 ? 'REFUSÉ (pas ramassé)' : 'pas encore fait') + ' — ' + (c.colis || '') + (p.t ? ' — ' + Math.round(p.t) + ' €, reste ' + Math.round(p.r) + ' €' : '')); });
      });
      var sans = Object.keys(cl).filter(function(id){ return !vus[id]; });
      if(sans.length) L.push('  Pas encore dans un camion : ' + sans.map(function(id){ return (cl[id] && cl[id].name) || '?'; }).join(', '));
    });
    return L.join('\n');
  }
  function listeDepot(){
    var f = []; try{ f = _depToutesLesFiches().filter(function(x){ return x && x.src === 'depot' && x.c; }); }catch(err){}
    if(!f.length) return '';
    var L = ['DÉPÔT — ' + f.length + ' fiche(s) inscrites au dépôt :'];
    f.slice(0, 80).forEach(function(x){ var c = x.c, p = paie(c), d = c.departId && (window.departsData || {})[c.departId];
      L.push('   · ' + (c.name || '?') + ' — ' + (c.colis || '') + (p.t ? ' — ' + Math.round(p.t) + ' €, reste ' + Math.round(p.r) + ' €' : '') + (d ? ' — container ' + (d.nom || c.departId) : ' — pas encore dans un container') + (c.creeLe ? ' — le ' + dateTs(c.creeLe) : '')); });
    return L.join('\n');
  }
  function listeActivite(){
    return new Promise(function(ok){
      try{
        var fini = false, t = setTimeout(function(){ if(!fini){ fini = true; ok(''); } }, 4000);
        db.ref('activite_items').orderByChild('ts').limitToLast(80).once('value', function(sn){
          if(fini) return; fini = true; clearTimeout(t);
          var v = sn.val() || {}, l = Object.keys(v).map(function(k){ return v[k]; }).filter(function(x){ return x && x.ts; }).sort(function(a, b){ return a.ts - b.ts; });
          if(!l.length){ ok(''); return; }
          ok(['ACTIVITÉ RÉCENTE DE L\'ÉQUIPE (du plus ancien au plus récent) :'].concat(l.map(function(x){
            return '   · ' + heureTs(x.ts) + ' — ' + deco(String(x.text || '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 180);
          })).join('\n'));
        }, function(){ if(!fini){ fini = true; clearTimeout(t); ok(''); } });
      }catch(err){ ok(''); }
    });
  }
  function besoinActivite(q){ return /qui a |qui l'a|qui est-ce qui|activit|historique|modifi|supprim|efface|change|hier|aujourd|ce matin|ce soir|derni/.test(sansAccents(q)); }

  function contexte(q, activite){
    _dates = null;
    var t = trouver(q + ' ' + _hist.filter(function(m){ return m.role === 'user'; }).slice(-2).map(function(m){ return m.content; }).join(' '));
    var parts = ['RÉSUMÉ GÉNÉRAL :', resumeGeneral(), ''];
    var qs = sansAccents(q + ' ' + _hist.filter(function(m){ return m.role === 'user'; }).slice(-2).map(function(m){ return m.envoye || m.content; }).join(' '));
    if(/ramadan|offert/.test(qs)){ var lr = listeRamadan(); if(lr) parts.push(lr, ''); }
    if(/contai|conten|contene|depart|chargement|charg/.test(qs)){ var lc = listeContainers(); if(lc) parts.push(lc, ''); }
    if(/doit|doiv|dette|paye|paie|paiement|regl|relanc|reste|impaye|argent|euro|€|fcfa|versement|caisse|encaiss|chiffre|total|combien/.test(qs)){ var la = listeArgent(); if(la) parts.push(la, ''); }
    if(/collecte|camion|chauffeur|ramass|dimanche|samedi|valid|refus|tournee|dispatch|semaine/.test(qs)){ var lco = listeCollectes(); if(lco) parts.push(lco, ''); }
    if(/depot/.test(qs)){ var ld = listeDepot(); if(ld) parts.push(ld, ''); }
    if(activite) parts.push(activite, '');
    if(t.fiches.length || t.ram.length){
      parts.push('PERSONNES TROUVÉES DANS LA QUESTION (' + t.fiches.length + ' fiche(s), ' + t.ram.length + ' inscription(s) Ramadan) :');
      t.fiches.forEach(function(x){ parts.push(decrire(x)); });
      t.ram.forEach(function(r){ parts.push(decrireRam(r)); });
    } else {
      parts.push("Aucun nom ni numéro de client reconnu dans la question : seules les données générales ci-dessus sont fournies.");
    }
    return parts.join('\n');
  }

  /* ---------- écran (28/12/2026 : façon « chatbot », photos, vocaux, compteur) ---------- */
  var CLE_CONV = 'dct_ia_conv';
  var _photo = null;      // { grande: dataURL jpeg ≤1280 px, petite: dataURL ≤240 px }
  var _reste = null;      // neurones restants aujourd'hui (estimation du Worker)
  var _enreg = null;      // { rec, flux, morceaux, debut, minuteur, annule }

  function charger(){
    try{ var o = JSON.parse(localStorage.getItem(cleConv()) || 'null'); if(o && Array.isArray(o.msgs)) _hist = o.msgs; }catch(err){}
  }
  function garder(){
    try{ localStorage.setItem(cleConv(), JSON.stringify({ msgs: _hist.slice(-40) })); }catch(err){
      try{ localStorage.setItem(cleConv(), JSON.stringify({ msgs: _hist.slice(-40).map(function(m){ return { role: m.role, content: m.content }; }) })); }catch(e2){}
    }
  }
  // 29/12/2026 : une conversation par personne (un téléphone peut servir à plusieurs).
  function cleConv(){ return CLE_CONV + '_' + ((window.currentUser || {}).id || 'x'); }
  var _histDe = null;

  // L'icône : une étincelle (dessin original, couleurs DCT).
  function icone(taille, couleur){
    return '<svg width="' + taille + '" height="' + taille + '" viewBox="0 0 24 24" aria-hidden="true" style="display:block">'
      + '<path fill="' + (couleur || '#fff') + '" d="M10.2 2.6c.3-1 1.7-1 2 0l1.3 4.4a4.5 4.5 0 0 0 3 3l4.4 1.3c1 .3 1 1.7 0 2l-4.4 1.3a4.5 4.5 0 0 0-3 3l-1.3 4.4c-.3 1-1.7 1-2 0l-1.3-4.4a4.5 4.5 0 0 0-3-3L1.5 13.3c-1-.3-1-1.7 0-2l4.4-1.3a4.5 4.5 0 0 0 3-3z"/>'
      + '<path fill="' + (couleur || '#fff') + '" opacity=".75" d="M19.2 1.3c.1-.4.7-.4.8 0l.4 1.4c.1.4.4.7.8.8l1.4.4c.4.1.4.7 0 .8l-1.4.4c-.4.1-.7.4-.8.8L20 7.3c-.1.4-.7.4-.8 0l-.4-1.4a1.2 1.2 0 0 0-.8-.8l-1.4-.4c-.4-.1-.4-.7 0-.8l1.4-.4c.4-.1.7-.4.8-.8z"/></svg>';
  }
  // 28/12/2026 — Cobey : les couleurs du Sénégal (vert, jaune, rouge), étoile blanche.
  var DEGRADE = 'linear-gradient(135deg,#00853F 0%,#00853F 45%,#FDEF42 70%,#E31B23 100%)';
  var VERT = '#00853F';

  function css(){
    if(document.getElementById('ia-css')) return;
    var st = document.createElement('style'); st.id = 'ia-css';
    st.textContent =
      '#ia-ov{position:fixed;inset:0;z-index:9000;background:#fff;display:flex;flex-direction:column;font-family:inherit;color:#1f1f2e;}'
      + '#ia-ov .ia-hd{position:relative;display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 10px 8px;background:#fff;}'
      + '#ia-ov .ia-hd:after{content:"";position:absolute;left:0;right:0;bottom:-3px;height:3px;background:linear-gradient(90deg,#00853F 33.3%,#FDEF42 33.3% 66.6%,#E31B23 66.6%);}'
      + '#ia-ov .ia-hd .ia-t{flex:1;display:flex;flex-direction:column;align-items:center;line-height:1.2;}'
      + '#ia-ov .ia-hd .ia-t b{font-size:16px;display:flex;align-items:center;gap:6px;}'
      + '#ia-ov .ia-q{font-size:11.5px;color:#7a7a90;margin-top:2px;}'
      + '#ia-ov .ia-q.bas{color:#c0392b;font-weight:700;}'
      + '#ia-ov .ia-ic{width:40px;height:40px;border:none;background:none;border-radius:12px;font-size:22px;color:#444;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;}'
      + '#ia-ov .ia-ic:active{background:#f0f0f5;}'
      + '#ia-ov .ia-fil{flex:1;overflow:auto;padding:16px 14px 8px;-webkit-overflow-scrolling:touch;}'
      + '#ia-ov .ia-vide{display:flex;flex-direction:column;align-items:center;text-align:center;padding:9vh 10px 0;}'
      + '#ia-ov .ia-logo{width:56px;height:56px;border-radius:18px;background:' + DEGRADE + ';display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,133,63,.28);}'
      + '#ia-ov .ia-vide h2{font-size:21px;font-weight:700;margin:16px 0 6px;}'
      + '#ia-ov .ia-vide p{font-size:13.5px;color:#777;margin:0 0 18px;line-height:1.45;max-width:320px;}'
      + '#ia-ov .ia-sug{display:block;width:100%;max-width:340px;text-align:left;border:1px solid #e4e4ee;background:#fafafd;border-radius:14px;padding:11px 14px;margin-bottom:8px;font-size:14px;color:#333;font-family:inherit;cursor:pointer;}'
      + '#ia-ov .ia-moi{display:flex;flex-direction:column;align-items:flex-end;margin:0 0 16px 15%;}'
      + '#ia-ov .ia-moi .ia-b{background:#f1f0f7;border-radius:20px;padding:10px 15px;font-size:15px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word;}'
      + '#ia-ov .ia-moi img{max-width:200px;max-height:220px;border-radius:14px;margin-bottom:6px;border:1px solid #e4e4ee;}'
      + '#ia-ov .ia-lui{display:flex;gap:10px;margin:0 0 18px;align-items:flex-start;}'
      + '#ia-ov .ia-av{width:28px;height:28px;border-radius:9px;background:' + DEGRADE + ';display:flex;align-items:center;justify-content:center;flex:none;margin-top:1px;}'
      + '#ia-ov .ia-txt{flex:1;min-width:0;font-size:15px;line-height:1.55;word-wrap:break-word;padding-top:3px;}'
      + '#ia-ov .ia-txt p{margin:0 0 8px;} #ia-ov .ia-txt ul,#ia-ov .ia-txt ol{margin:0 0 8px;padding-left:20px;} #ia-ov .ia-txt li{margin-bottom:3px;}'
      + '#ia-ov .ia-err .ia-txt{color:#B3261E;}'
      + '#ia-ov .ia-pts span{display:inline-block;width:7px;height:7px;border-radius:50%;background:#00853F;margin-right:4px;animation:iaPt 1s infinite ease-in-out;}'
      + '#ia-ov .ia-pts span:nth-child(2){animation-delay:.15s} #ia-ov .ia-pts span:nth-child(3){animation-delay:.3s}'
      + '#ia-ov .ia-pts small{display:block;font-size:12px;color:#999;margin-top:4px;}'
      + '@keyframes iaPt{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}'
      + '#ia-ov .ia-bas{padding:8px 12px calc(10px + env(safe-area-inset-bottom));background:#fff;}'
      + '#ia-ov .ia-boite{border:1px solid #dcdce6;border-radius:24px;padding:8px 8px 6px 14px;box-shadow:0 2px 10px rgba(0,0,0,.05);background:#fff;}'
      + '#ia-ov .ia-boite textarea{width:100%;border:none;outline:none;resize:none;font-size:16px;font-family:inherit;max-height:130px;padding:4px 0;background:transparent;color:inherit;}'
      + '#ia-ov .ia-rg{display:flex;align-items:center;gap:6px;}'
      + '#ia-ov .ia-rg .ia-esp{flex:1;}'
      + '#ia-ov .ia-rond{width:36px;height:36px;border-radius:50%;border:1px solid #dcdce6;background:#fff;color:#444;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;}'
      + '#ia-ov .ia-env{border:none;background:' + VERT + ';color:#fff;}'
      // 29/12/2026 — mode conversation (écran « appel » avec Teranga)
      + '#ia-ov .ia-conv{border:none;background:#111;color:#fff;}'
      + '#ia-appel{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(18px + env(safe-area-inset-top)) 20px calc(26px + env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 38%,#173b2a 0%,#0b1510 70%);color:#fff;text-align:center;}'
      + '#ia-appel .ia-ap-h{font-size:15px;font-weight:600;opacity:.85;display:flex;align-items:center;gap:6px;}'
      + '#ia-appel .ia-ap-c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;width:100%;}'
      + '#ia-appel .ia-orbe{width:170px;height:170px;border-radius:50%;background:conic-gradient(from 200deg,#00853F,#FDEF42,#E31B23,#00853F);box-shadow:0 0 60px rgba(0,133,63,.55);transition:transform .12s ease-out;position:relative;}'
      + '#ia-appel .ia-orbe:after{content:"";position:absolute;inset:14px;border-radius:50%;background:radial-gradient(circle at 40% 35%,rgba(255,255,255,.35),rgba(0,0,0,.15) 70%);}'
      + '#ia-appel.reflechit .ia-orbe{animation:iaOrbeTourne 1.4s linear infinite;transform:scale(.88);}'
      + '#ia-appel.parle .ia-orbe{animation:iaOrbeParle .55s ease-in-out infinite alternate;}'
      + '#ia-appel.pause .ia-orbe{opacity:.45;transform:scale(.85);box-shadow:none;}'
      + '@keyframes iaOrbeTourne{to{transform:scale(.88) rotate(360deg)}}'
      + '@keyframes iaOrbeParle{0%{transform:scale(.96)}100%{transform:scale(1.1)}}'
      + '#ia-appel .ia-ap-e{font-size:20px;font-weight:700;}'
      + '#ia-appel .ia-ap-s{min-height:3.6em;max-width:520px;font-size:16px;line-height:1.4;opacity:.85;}'
      + '#ia-appel .ia-ap-b{display:flex;gap:28px;}'
      + '#ia-appel .ia-ap-b button{width:64px;height:64px;border-radius:50%;border:none;font-size:24px;color:#fff;background:rgba(255,255,255,.16);cursor:pointer;}'
      + '#ia-appel .ia-ap-b button.fin{background:#E31B23;}'
      + '#ia-appel .ia-ap-b button{position:relative;margin-bottom:22px;}'
      + '#ia-appel .ia-ap-b small{position:absolute;top:72px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:13px;opacity:.85;}'
      + '#ia-ov .ia-env:disabled{background:#d6d6e0;}'
      + '#ia-ov .ia-apercu{position:relative;display:inline-block;margin:2px 0 6px;}'
      + '#ia-ov .ia-apercu img{height:64px;border-radius:10px;border:1px solid #e4e4ee;display:block;}'
      + '#ia-ov .ia-apercu button{position:absolute;top:-7px;right:-7px;width:22px;height:22px;border-radius:50%;border:none;background:#333;color:#fff;font-size:13px;line-height:22px;padding:0;cursor:pointer;}'
      + '#ia-ov .ia-rec{display:flex;align-items:center;gap:10px;padding:6px 2px;font-size:15px;}'
      + '#ia-ov .ia-rec i{width:10px;height:10px;border-radius:50%;background:#e53935;animation:iaPt 1s infinite;}'
      + '#ia-ov .ia-rec b{flex:1;font-weight:600;}'
      + '@media (min-width:900px){#ia-ov .ia-fil>*,#ia-ov .ia-bas>*{max-width:820px;margin-left:auto;margin-right:auto;} #ia-ov .ia-moi{padding-left:15%;margin-left:auto;margin-right:auto;}}'
      + '#ia-ov .ia-vm{position:absolute;top:calc(58px + env(safe-area-inset-top));right:10px;z-index:3;width:min(300px,calc(100vw - 20px));background:#fff;border:1px solid #e4e4ee;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.15);padding:14px;font-size:14px;}'
      + '#ia-ov .ia-vm label{display:flex;align-items:center;gap:10px;font-weight:600;margin-bottom:12px;}'
      + '#ia-ov .ia-vm input[type=checkbox]{width:20px;height:20px;accent-color:#00853F;}'
      + '#ia-ov .ia-vm select{width:100%;padding:9px;border:1px solid #dcdce6;border-radius:10px;font-size:15px;font-family:inherit;margin:4px 0 10px;background:#fff;}'
      + '#ia-ov .ia-vm button{width:100%;padding:10px;border:none;border-radius:10px;background:#f1f0f7;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer;}'
      + '#ia-ov .ia-vm small{display:block;color:#888;font-size:12px;line-height:1.4;margin-top:10px;}'
      + '#ia-ov #ia-hp.parle{color:#00853F;animation:iaPt 1s infinite;}'
      + '#ia-ov .ia-pied{text-align:center;font-size:11px;color:#9a9aae;margin-top:6px;}'
      + '#ia-btn{width:42px;height:42px;border:none;border-radius:50%;background:' + DEGRADE + ';display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;box-shadow:0 3px 10px rgba(0,133,63,.3);flex:none;}';
    document.head.appendChild(st);
  }
  var SVG_ONDES = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/></svg>';
  var SVG_MICRO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var SVG_PLUS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  var SVG_HAUT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  var SVG_HP = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var SVG_NOUV = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

  // Mise en forme simple des réponses : **gras**, listes « - » / « 1. », paragraphes.
  function miseEnForme(t){
    var lignes = e(t).split('\n'), out = '', liste = null;
    function fermer(){ if(liste){ out += '</' + liste + '>'; liste = null; } }
    lignes.forEach(function(l){
      if(/^\s*\|?\s*:?-{2,}/.test(l)) return;   // ligne de séparation d'un tableau
      if(/^\s*\|.*\|\s*$/.test(l)) l = '- ' + l.trim().replace(/^\||\|$/g, '').split('|').map(function(z){ return z.trim(); }).filter(Boolean).join(' · ');
      var x = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.*)$/, '<b>$1</b>');
      var m1 = x.match(/^\s*[-•*]\s+(.*)$/), m2 = x.match(/^\s*\d+[.)]\s+(.*)$/);
      if(m1 || m2){ var tp = m1 ? 'ul' : 'ol'; if(liste !== tp){ fermer(); out += '<' + tp + '>'; liste = tp; } out += '<li>' + (m1 || m2)[1] + '</li>'; return; }
      fermer();
      if(x.trim()) out += '<p>' + x + '</p>';
    });
    fermer();
    return out;
  }
  function fil(){ return document.querySelector('#ia-ov .ia-fil'); }
  function enBas(){ var f = fil(); if(f) f.scrollTop = f.scrollHeight; }
  function bulle(m){
    var d = document.createElement('div');
    if(m.role === 'user'){
      d.className = 'ia-moi';
      d.innerHTML = (m.img ? '<img src="' + e(m.img) + '" alt="">' : '') + (m.content ? '<div class="ia-b">' + e(m.affiche || m.content) + '</div>' : '');
    } else {
      d.className = 'ia-lui' + (m.err ? ' ia-err' : '');
      d.innerHTML = '<div class="ia-av">' + icone(16) + '</div><div class="ia-txt">' + (m.attente ? '<div class="ia-pts"><span></span><span></span><span></span><small>' + e(m.attente) + '</small></div>' : miseEnForme(m.content)) + '</div>';
    }
    return d;
  }
  function ajouter(m){
    var f = fil(); if(!f) return null;
    var v = f.querySelector('.ia-vide'); if(v) v.remove();
    var d = bulle(m); f.appendChild(d); enBas(); return d;
  }
  function majQuota(){
    var q = document.querySelector('#ia-ov .ia-q'); if(!q) return;
    if(_reste == null){ q.textContent = 'IA gratuite · version d’essai'; q.className = 'ia-q'; return; }
    var n = Math.max(0, Math.floor(_reste / 250));   // ≈ 250 neurones par question avec gpt-oss (mesuré le 29/12/2026)
    q.textContent = _reste <= 0 ? 'Quota du jour épuisé · revient à 1 h du matin'
      : 'Reste ≈ ' + _reste.toLocaleString('fr-FR') + ' neurones · ≈ ' + n + ' question' + (n > 1 ? 's' : '');
    q.className = 'ia-q' + (_reste < 1500 ? ' bas' : '');
  }
  function videHtml(){
    var u = window.currentUser || {}, prenom = String(u.name || '').split(' ')[0];
    var sug = ['Pourquoi ce client est encore dans « À placer » ?', 'Combien de fûts sont libres au dépôt ?', 'Comment remettre un client dans une journée de livraison ?'];
    return '<div class="ia-vide"><div class="ia-logo">' + icone(30) + '</div><h2>Bonjour' + (prenom ? ' ' + e(prenom) : '') + ', moi c’est Teranga</h2>'
      + '<p style="margin:-2px 0 8px;font-size:14px;color:#555">L’assistant de DCT. Je t’écoute !</p>'
      + '<p>Pose ta question sur un client (cite son <b>nom</b> ou son <b>numéro</b>), envoie une capture d’écran ou un message vocal.</p>'
      + sug.map(function(t){ return '<button type="button" class="ia-sug" onclick="iaSuggestion(this)">' + e(t) + '</button>'; }).join('') + '</div>';
  }
  function composer(){
    var b = document.querySelector('#ia-ov .ia-bas'); if(!b) return;
    if(_enreg){
      b.innerHTML = '<div class="ia-boite"><div class="ia-rec"><i></i><b id="ia-rec-t">Enregistrement… 0:00</b>'
        + '<button type="button" class="ia-rond" title="Annuler" onclick="iaMicroFin(false)">✕</button>'
        + '<button type="button" class="ia-rond ia-env" title="Envoyer" onclick="iaMicroFin(true)">' + SVG_HAUT + '</button></div></div>'
        + '<div class="ia-pied">Parle normalement : j’envoie tout seul quand tu t’arrêtes de parler.</div>';
      return;
    }
    var val = (document.getElementById('ia-q') || {}).value || '';
    b.innerHTML = '<div class="ia-boite">'
      + (_photo ? '<div class="ia-apercu"><img src="' + e(_photo.petite) + '" alt=""><button type="button" onclick="iaPhotoRetirer()">✕</button></div>' : '')
      + '<textarea id="ia-q" rows="1" placeholder="Écris ta question…" oninput="iaTape(this)" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey&&!(\'ontouchstart\' in window)){event.preventDefault();iaEnvoyer();}"></textarea>'
      + '<div class="ia-rg"><button type="button" class="ia-rond" title="Joindre une photo" onclick="document.getElementById(\'ia-fic\').click()">' + SVG_PLUS + '</button>'
      + '<input type="file" id="ia-fic" accept="image/*" style="display:none" onchange="iaPhotoChoisie(this)">'
      + '<span class="ia-esp"></span>'
      + '<button type="button" class="ia-rond" title="Message vocal" onclick="iaMicro()">' + SVG_MICRO + '</button>'
      + '<button type="button" class="ia-rond ia-env" id="ia-env" title="Envoyer" onclick="iaEnvoyer()">' + SVG_HAUT + '</button>'
      + '<button type="button" class="ia-rond ia-conv" id="ia-conv" title="Parler avec Teranga" onclick="iaAppel()">' + SVG_ONDES + '</button></div></div>'
      + '<div class="ia-pied">L’IA peut se tromper : vérifie avant d’agir. Elle ne modifie rien.</div>';
    var ta = document.getElementById('ia-q'); ta.value = val; window.iaTape(ta);
  }
  window.iaTape = function(ta){
    ta.style.height = 'auto'; ta.style.height = Math.min(130, ta.scrollHeight) + 'px';
    var vide = !(ta.value.trim() || _photo), b = document.getElementById('ia-env'), c = document.getElementById('ia-conv');
    if(b){ b.disabled = _enCours || vide; b.style.display = vide ? 'none' : ''; }
    if(c){ c.style.display = vide ? '' : 'none'; c.disabled = _enCours; }
  };
  window.iaSuggestion = function(btn){ var ta = document.getElementById('ia-q'); if(!ta) return; ta.value = btn.textContent; window.iaTape(ta); ta.focus(); };
  window.iaFermer = function(){ _appel = false; taire(); arreterMicro(); _enreg = null; var o = document.getElementById('ia-ov'); if(o) o.remove(); };
  window.iaOuvrir = function(){
    if(!autorise()) return;
    var uid = (window.currentUser || {}).id || 'x';
    if(_histDe !== uid){ _hist = []; charger(); _histDe = uid; }
    css();
    var o = document.getElementById('ia-ov'); if(o) o.remove();
    o = document.createElement('div'); o.id = 'ia-ov';
    o.innerHTML = '<div class="ia-hd"><button type="button" class="ia-ic" title="Fermer" onclick="iaFermer()">‹</button>'
      + '<div class="ia-t"><b>' + icone(16, VERT) + 'Teranga</b><span class="ia-q"></span></div>'
      + '<button type="button" class="ia-ic" id="ia-hp" title="Voix de Teranga" onclick="iaVoixMenu()">' + SVG_HP + '</button>'
      + '<button type="button" class="ia-ic" title="Nouvelle conversation" onclick="iaNouvelle()">' + SVG_NOUV + '</button></div>'
      + '<div class="ia-fil"></div><div class="ia-bas"></div>';
    document.body.appendChild(o);
    var f = fil();
    if(!_hist.length) f.innerHTML = videHtml();
    else _hist.forEach(function(m){ f.appendChild(bulle(m)); });
    composer(); majQuota(); enBas();
    appel({ mode: 'etat' }).then(function(j){ if(j && j.reste != null){ _reste = j.reste; majQuota(); } }).catch(function(){});
  };
  window.iaNouvelle = function(){ _hist = []; _photo = null; garder(); window.iaOuvrir(); };

  // Ancienne ligne « VOIX : … » (résumé court, abandonné le 29/12/2026) : retirée de l'affichage si l'IA en écrit encore une.
  function separer(rep){
    var t = String(rep || ''), m = t.match(/\n?\s*\**\s*VOIX\s*\**\s*:\s*\**\s*([\s\S]*)$/i), voix = '';
    if(m){ voix = m[1].replace(/\*\*/g, '').trim(); t = t.slice(0, m.index).trim(); }
    if(!voix){ var ph = pourLaVoix(t).match(/[^.!?]+[.!?]/g) || [pourLaVoix(t)]; voix = ph.slice(0, 2).join(' ').slice(0, 220); }
    return { texte: t || voix, voix: voix };
  }
  /* ---------- 29/12/2026 — la voix de Teranga (voix du téléphone, gratuite) ----------
     Cobey : « c'est possible que Teranga réponde avec sa voix ? comme quand je parle avec toi ? avec le micro activé ? » et « on peut choisir une voix ? ».
     Haut-parleur en haut : lire les réponses à voix haute (oui / non) + choix parmi les voix françaises du téléphone. Mode conversation :
     quand on a parlé au micro et que la voix est activée, Teranga répond à voix haute puis le micro se rouvre tout seul. */
  var _appel = false, _appelPause = false;
  // 29/12/2026 — Cobey : « le résumé court, c'est frustrant (“le détail est à l'écran”) … on passe au format standard ». En conversation,
  // Teranga répond comme à l'oral et lit TOUTE sa réponse.
  var ORAL = "\n\nMODE CONVERSATION À VOIX HAUTE : ta réponse sera lue à voix haute en entier. Réponds comme à l'oral, naturellement, en 2 à 4 phrases courtes (500 caractères au plus) : pas de liste, pas de tiret, pas de tableau, pas de gras, pas de symbole. S'il y a plusieurs clients ou montants, cite les plus importants dans une phrase. Ne dis jamais « le détail est à l'écran ».";
  /* 29/12/2026 — Cobey : « un mode où on peut envoyer un audio et un mode où on peut parler », « comme quand je lance avec toi … il y a
     un petit truc qui s'affiche, comme si on était en conversation ». Le micro = message vocal (réponse écrite seulement) ; le bouton
     « ondes » = mode conversation : écran plein avec un rond aux couleurs du Sénégal, Teranga répond à voix haute et le micro se rouvre. */
  function etatAppel(et, sous){
    var a = document.getElementById('ia-appel'); if(!a) return;
    a.className = et;
    var lib = { ecoute: 'Je t’écoute…', reflechit: 'Je réfléchis…', parle: 'Teranga parle', pause: 'En pause' };
    a.querySelector('.ia-ap-e').textContent = lib[et] || '';
    if(sous != null) a.querySelector('.ia-ap-s').textContent = sous;
    var p = a.querySelector('.ia-ap-p');
    if(p) p.innerHTML = et === 'pause' ? '▶<small>Reprendre</small>' : '❚❚<small>Pause</small>';
    if(et !== 'ecoute'){ var o = a.querySelector('.ia-orbe'); if(o) o.style.transform = ''; }
  }
  window.iaAppel = function(){
    var ov = document.getElementById('ia-ov'); if(!ov || _enCours) return;
    debloquerVoix(); debloquerAudio();
    var m = document.getElementById('ia-vm'); if(m) m.remove();
    var a = document.getElementById('ia-appel'); if(a) a.remove();
    a = document.createElement('div'); a.id = 'ia-appel';
    a.innerHTML = '<div class="ia-ap-h">' + icone(15) + ' Teranga</div>'
      + '<div class="ia-ap-c"><div class="ia-orbe"></div><div class="ia-ap-e"></div><div class="ia-ap-s"></div></div>'
      + '<div class="ia-ap-b"><button type="button" class="ia-ap-p" onclick="iaAppelPause()"></button>'
      + '<button type="button" class="fin" onclick="iaAppelFin()">✕<small>Terminer</small></button></div>';
    ov.appendChild(a);
    _appel = true; _appelPause = false;
    etatAppel('ecoute', 'Parle normalement, je te réponds à voix haute.');
    window.iaMicro(true);
  };
  window.iaAppelPause = function(){
    if(!_appel) return;
    if(_appelPause){ _appelPause = false; etatAppel('ecoute', ''); window.iaMicro(true); return; }
    _appelPause = true; taire();
    if(_enreg) window.iaMicroFin(false);
    etatAppel('pause', 'Touche « Reprendre » pour continuer.');
  };
  window.iaAppelFin = function(){
    _appel = false; _appelPause = false; taire();
    if(_enreg) window.iaMicroFin(false);
    var a = document.getElementById('ia-appel'); if(a) a.remove();
    enBas();
  };
  function voixFr(){
    var v = []; try{ v = (window.speechSynthesis && speechSynthesis.getVoices()) || []; }catch(err){}
    v = v.filter(function(x){ return /^fr/i.test(x.lang || ''); });
    var bonus = function(x){ return (/premium|enhanced|amélior|ameliore|natural|neural/i.test(x.name) ? 0 : 2) + (/fr[-_]FR/i.test(x.lang) ? 0 : 1); };
    return v.sort(function(a, b){ return bonus(a) - bonus(b) || a.name.localeCompare(b.name); });
  }
  function voixChoisie(){
    var l = voixFr(), nom = ''; try{ nom = localStorage.getItem('dct_ia_voix_nom') || ''; }catch(err){}
    return l.filter(function(x){ return x.name === nom; })[0] || l[0] || null;
  }
  function pourLaVoix(t){
    return String(t || '').replace(/\[Image envoyée[^\]]*\]/g, '').replace(/\*\*|__|`|#+ /g, '').replace(/^\s*[-•*]\s+/gm, '').replace(/^\s*(\d+)[.)]\s+/gm, '$1, ')
      .replace(/\|/g, ', ').replace(/€/g, ' euros').replace(/\bFCFA\b/gi, ' francs CFA').replace(/\s*—\s*/g, ', ').replace(/https?:\/\/\S+/g, '').replace(/\n{2,}/g, '. ').replace(/\n/g, '. ');
  }
  function debloquerVoix(){ try{ if(window.speechSynthesis && !window._iaVoixDebloquee){ var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); window._iaVoixDebloquee = true; } }catch(err){} }
  function taire(){ try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(err){} try{ if(_audio){ _audio.onended = null; _audio.pause(); } }catch(err){} var b = document.getElementById('ia-hp'); if(b) b.classList.remove('parle'); }
  function parler(texte, fin){
    if(!window.speechSynthesis){ if(fin) fin(); return; }
    taire();
    var t = pourLaVoix(texte), morceaux = t.match(/[^.!?;:]+[.!?;:]*\s*/g) || [t], i = 0, v = voixChoisie(), b = document.getElementById('ia-hp');
    if(b) b.classList.add('parle');
    var suivant = function(){
      if(i >= morceaux.length || !document.getElementById('ia-ov')){ if(b) b.classList.remove('parle'); if(fin) fin(); return; }
      var u = new SpeechSynthesisUtterance(morceaux[i++]); u.lang = (v && v.lang) || 'fr-FR'; if(v) u.voice = v; u.rate = 1.02;
      u.onend = suivant; u.onerror = function(){ if(b) b.classList.remove('parle'); };
      speechSynthesis.speak(u);
    };
    suivant();
  }
  /* La voix sénégalaise « Teranga » (ElevenLabs, via le Worker, mode 'voix') : la réponse est lue en entier (morceaux de 280 lettres). Si elle n'est pas
     disponible (clé absente, crédits du mois épuisés, réseau), on lit la réponse avec la voix gratuite du téléphone. */
  var TERANGA = '__teranga';
  var _audio = null;
  function lecteur(){ if(!_audio){ _audio = new Audio(); _audio.setAttribute('playsinline', ''); } return _audio; }
  function debloquerAudio(){
    try{ var a = lecteur(); if(window._iaAudioDebloque) return; a.src = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAABIADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMD//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAASDs90hvAAAAAAAAAAAAAAAAAAAA//tQxAADwAABpAAAACAAADSAAAAETEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
      var p = a.play(); if(p && p.then) p.then(function(){ a.pause(); window._iaAudioDebloque = true; }).catch(function(){}); }catch(err){}
  }
  function voixTeranga(){ var n = ''; try{ n = localStorage.getItem('dct_ia_voix_nom') || TERANGA; }catch(err){ n = TERANGA; } return n === TERANGA; }
  function voixHorsService(){ try{ return localStorage.getItem('dct_ia_voix_hs') === new Date().toISOString().slice(0, 10); }catch(err){ return false; } }
  function morceauxVoix(t){
    var ph = t.match(/[^.!?]+[.!?]*\s*/g) || [t], out = [], cur = '';
    ph.forEach(function(p){
      while(p.length > 280){ out.push(p.slice(0, 280)); p = p.slice(280); }
      if((cur + p).length > 280){ if(cur.trim()) out.push(cur.trim()); cur = p; } else cur += p;
    });
    if(cur.trim()) out.push(cur.trim());
    return out.slice(0, 4);
  }
  function parlerTeranga(texte, fin){
    if(!voixTeranga() || voixHorsService()){ parler(texte, fin); return; }
    var b = document.getElementById('ia-hp'); if(b) b.classList.add('parle');
    var parts = morceauxVoix(pourLaVoix(texte)), i = 0, fini = false;
    // tous les morceaux sont demandés d'un coup, puis lus à la suite
    var sons = parts.map(function(t){ return appel({ mode: 'voix', texte: t }).then(function(j){ if(!j.audio) throw { code: 'voix' }; return j.audio; }); });
    var secours = function(err){
      if(fini) return; fini = true;
      var c = (err && err.code) || '';
      if(c === 'voix_quota' || c === 'voix_absente' || c === 'voix_cle'){ try{ localStorage.setItem('dct_ia_voix_hs', new Date().toISOString().slice(0, 10)); }catch(e2){} }
      if(b) b.classList.remove('parle');
      parler(parts.slice(i).join(' ') || texte, fin);   // secours : voix gratuite du téléphone pour la suite
    };
    var suivant = function(){
      if(fini) return;
      if(i >= parts.length || !document.getElementById('ia-ov')){ fini = true; if(b) b.classList.remove('parle'); if(fin) fin(); return; }
      sons[i].then(function(audio){
        if(fini) return;
        var a = lecteur(); a.onended = function(){ i++; suivant(); }; a.onerror = function(){ secours({}); };
        a.src = 'data:audio/mpeg;base64,' + audio;
        var p = a.play(); if(p && p.catch) p.catch(function(){ secours({}); });
      }).catch(secours);
    };
    sons.forEach(function(s2){ s2.catch(function(){}); });
    suivant();
  }
  window.iaVoixMenu = function(){
    var ov = document.getElementById('ia-ov'); if(!ov) return;
    var m = document.getElementById('ia-vm'); if(m){ m.remove(); return; }
    taire();
    var l = voixFr(), ch = voixChoisie();
    m = document.createElement('div'); m.id = 'ia-vm'; m.className = 'ia-vm';
    m.innerHTML = '<div style="font-weight:600">Voix de Teranga</div><select id="ia-vm-v" onchange="iaVoixNom(this.value)">'
      + '<option value="' + TERANGA + '"' + (voixTeranga() ? ' selected' : '') + '>Teranga — accent sénégalais</option>'
      + l.map(function(x){ return '<option value="' + e(x.name) + '"' + (!voixTeranga() && ch && ch.name === x.name ? ' selected' : '') + '>' + e(x.name) + ' (' + e(x.lang) + ') — voix du téléphone</option>'; }).join('') + '</select>'
      + '<button type="button" onclick="iaVoixEssai()">▶ Écouter un essai</button>'
      + (voixHorsService() && voixTeranga() ? '<small>Voix sénégalaise indisponible aujourd’hui (crédits du mois épuisés ou pas encore branchée) : voix du téléphone en attendant.</small>' : '')
      + '<small>Pour parler avec Teranga, touche le bouton <b>ondes</b> en bas à droite (quand rien n’est écrit) : il te répond à voix haute. Le micro, lui, envoie un message vocal et la réponse reste écrite.</small>';
    ov.appendChild(m);
  };
  window.iaVoixNom = function(n){ try{ localStorage.setItem('dct_ia_voix_nom', n); }catch(err){} window.iaVoixEssai(); };
  window.iaVoixEssai = function(){ debloquerVoix(); debloquerAudio(); parlerTeranga('Bonjour, moi c’est Teranga, l’assistant de Dakar City Transport. Je t’écoute !'); };
  try{ if(window.speechSynthesis) speechSynthesis.onvoiceschanged = function(){ var m = document.getElementById('ia-vm'); if(m){ m.remove(); window.iaVoixMenu(); } }; }catch(err){}

  /* ---------- photo ---------- */
  function reduire(src, max, qualite){
    return new Promise(function(ok, ko){
      var im = new Image();
      im.onload = function(){
        var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', qualite));
      };
      im.onerror = ko; im.src = src;
    });
  }
  window.iaPhotoChoisie = function(inp){
    var f = inp.files && inp.files[0]; if(!f) return;
    var url = URL.createObjectURL(f);
    Promise.all([reduire(url, 1280, 0.8), reduire(url, 240, 0.6)]).then(function(r){
      URL.revokeObjectURL(url); _photo = { grande: r[0], petite: r[1] }; composer();
    }).catch(function(){ try{ toast('⚠️ Photo illisible.'); }catch(err){} });
  };
  window.iaPhotoRetirer = function(){ _photo = null; composer(); };

  /* ---------- message vocal : enregistré, converti en WAV 16 kHz (lu par Whisper chez Cloudflare) ---------- */
  function arreterMicro(){
    if(!_enreg) return;
    try{ clearInterval(_enreg.minuteur); }catch(err){}
    try{ if(_enreg.ac) _enreg.ac.close(); }catch(err){}
    try{ _enreg.flux.getTracks().forEach(function(t){ t.stop(); }); }catch(err){}
  }
  window.iaMicro = function(auto){
    if(_enCours || _enreg) return;
    taire();
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined'){
      try{ toast('⚠️ Micro indisponible ici : utilise le micro du clavier.'); }catch(err){} return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function(flux){
      var rec = new MediaRecorder(flux), morceaux = [];
      rec.ondataavailable = function(ev){ if(ev.data && ev.data.size) morceaux.push(ev.data); };
      _enreg = { rec: rec, flux: flux, morceaux: morceaux, debut: Date.now(), envoyer: false };
      rec.onstop = function(){
        var x = _enreg; arreterMicro(); _enreg = null; composer();
        if(!x || !x.envoyer || !morceaux.length) return;
        var blob = new Blob(morceaux, { type: rec.mimeType || 'audio/mp4' });
        envoyer({ audio: blob, duree: (Date.now() - x.debut) / 1000, parVoix: true });
      };
      rec.start();
      composer();
      if(_appel){ if(_appelPause){ window.iaMicroFin(false); return; } etatAppel('ecoute'); }
      // 29/12/2026 — envoi tout seul après ~1,6 s de silence (comme une conversation) ; sans aucune parole pendant 8 s : on arrête.
      var ana = null, tampon = null;
      try{
        var AC = window.AudioContext || window.webkitAudioContext; _enreg.ac = new AC();
        var srcA = _enreg.ac.createMediaStreamSource(flux); ana = _enreg.ac.createAnalyser(); ana.fftSize = 1024; srcA.connect(ana);
        tampon = new Float32Array(ana.fftSize);
      }catch(err){ ana = null; }
      _enreg.parle = false; _enreg.dernierSon = Date.now();
      _enreg.minuteur = setInterval(function(){
        if(!_enreg) return;
        var s = Math.floor((Date.now() - _enreg.debut) / 1000), t = document.getElementById('ia-rec-t');
        if(t) t.textContent = (_enreg.parle ? 'Je t’écoute… ' : 'Parle… ') + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
        if(ana){
          try{
            ana.getFloatTimeDomainData(tampon); var e2 = 0; for(var i = 0; i < tampon.length; i++) e2 += tampon[i] * tampon[i];
            var rms = Math.sqrt(e2 / tampon.length);
            if(rms > 0.025){ _enreg.parle = true; _enreg.dernierSon = Date.now(); }
            if(_appel){ var orb = document.querySelector('#ia-appel .ia-orbe'); if(orb) orb.style.transform = 'scale(' + Math.min(1.35, 1 + rms * 4).toFixed(3) + ')'; }
            if(_enreg.parle && Date.now() - _enreg.dernierSon > 1600){ window.iaMicroFin(true); return; }
            if(!_enreg.parle && Date.now() - _enreg.debut > (_appel ? 12000 : 8000)){
              window.iaMicroFin(false);
              if(_appel){ _appelPause = true; etatAppel('pause', 'Je ne t’entends plus. Touche « Reprendre » pour continuer.'); }
              return;
            }
          }catch(err){}
        }
        if(s >= 90) window.iaMicroFin(true);
      }, 150);
    }).catch(function(){
      if(_appel){ _appelPause = true; etatAppel('pause', 'Micro refusé : autorise le micro pour l’appli.'); }
      try{ toast('⚠️ Autorise le micro pour l’appli (Réglages de l’iPhone > Safari > Micro).'); }catch(err){}
    });
  };
  window.iaMicroFin = function(garder){
    if(!_enreg) return;
    _enreg.envoyer = !!garder;
    try{ if(_enreg.rec.state !== 'inactive') _enreg.rec.stop(); else { arreterMicro(); _enreg = null; composer(); } }catch(err){ arreterMicro(); _enreg = null; composer(); }
  };
  function versWavB64(blob){
    return blob.arrayBuffer().then(function(buf){
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
      return new Promise(function(ok, ko){ ac.decodeAudioData(buf, ok, ko); }).then(function(audio){
        try{ ac.close(); }catch(err){}
        var n = Math.ceil(audio.duration * 16000), off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.max(1, n), 16000);
        var src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start(0);
        return off.startRendering();
      });
    }).then(function(r){
      var d = r.getChannelData(0), out = new DataView(new ArrayBuffer(44 + d.length * 2));
      var ecr = function(o, t){ for(var i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
      ecr(0, 'RIFF'); out.setUint32(4, 36 + d.length * 2, true); ecr(8, 'WAVE'); ecr(12, 'fmt ');
      out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, 16000, true);
      out.setUint32(28, 32000, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); ecr(36, 'data'); out.setUint32(40, d.length * 2, true);
      for(var i = 0; i < d.length; i++){ var v = Math.max(-1, Math.min(1, d[i])); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
      var oct = new Uint8Array(out.buffer), bin = '';
      for(var k = 0; k < oct.length; k += 0x8000) bin += String.fromCharCode.apply(null, oct.subarray(k, k + 0x8000));
      return btoa(bin);
    });
  }

  /* ---------- envoi ---------- */
  function jeton(){
    try{ var u = firebase.auth && firebase.auth().currentUser; return u ? u.getIdToken() : Promise.resolve(null); }
    catch(err){ return Promise.resolve(null); }
  }
  function appel(corps){
    return jeton().then(function(tok){
      if(!tok) throw { code: 'connexion' };
      corps.jeton = tok;
      return fetch(URL_IA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if(j && j.reste != null){ _reste = j.reste; majQuota(); }
        if(!r.ok || j.erreur) throw { code: (j && j.erreur) || ('http ' + r.status) };
        return j;
      });
    });
  }
  window.iaEnvoyer = function(){ var ta = document.getElementById('ia-q'); envoyer({ texte: ta ? ta.value.trim() : '' }); };
  function envoyer(o){
    if(_enCours) return;
    var texte = o.texte || '', photo = o.audio ? null : _photo;
    if(!texte && !photo && !o.audio) return;
    _enCours = true;
    var moi = { role: 'user', content: texte || (photo ? '' : '🎤 …'), img: photo ? photo.petite : '' };
    var dMoi = ajouter(moi);
    _photo = o.audio ? _photo : null;
    var ta = document.getElementById('ia-q'); if(ta && !o.audio) ta.value = '';
    composer();
    var dAtt = ajouter({ role: 'assistant', attente: o.audio ? 'J’écoute ton message…' : photo ? 'Je regarde la photo…' : 'Je regarde les fiches…' });
    var etape = Promise.resolve(texte), lu = '', enAppel = _appel && o.parVoix;
    if(enAppel) etatAppel('reflechit', '');
    if(o.audio){
      etape = versWavB64(o.audio).then(function(b64){ return appel({ mode: 'audio', audio: b64 }); }).then(function(j){
        var t = String(j.texte || '').trim(); if(!t) throw { code: 'vide' };
        moi.content = t; moi.affiche = '🎤 ' + t;
        if(enAppel && _appel) etatAppel('reflechit', '« ' + t + ' »');
        if(dMoi){ var nv = bulle(moi); dMoi.replaceWith(nv); dMoi = nv; }
        return t;
      });
    }
    if(photo){
      etape = etape.then(function(t){ return appel({ mode: 'image', image: photo.grande, question: t }).then(function(j){ lu = String(j.texte || '').trim(); return t; }); });
    }
    etape.then(function(t){
      var sm = dAtt && dAtt.querySelector('small'); if(sm) sm.textContent = 'Je regarde les fiches…';
      var q = (t || 'Que vois-tu sur cette image ? Explique-moi.') + (lu ? '\n\n[Image envoyée — ce qu’on y lit : ' + lu + ']' : '');
      var histo = _hist.slice(-6).map(function(m){ return { role: m.role, content: m.envoye || m.content }; }).filter(function(m){ return m.content; });
      var u = window.currentUser || {};
      return (besoinActivite(q) ? listeActivite() : Promise.resolve('')).then(function(act){
        return appel({ question: q, consignes: CONSIGNES + (enAppel ? ORAL : '') + '\n\nTu parles en ce moment à : ' + (u.name || u.id || 'un collaborateur') + (u.id === 'AD' ? ' (Eric, le patron).' : '.') + '\nAujourd\'hui : ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.', contexte: contexte(q, act), historique: histo });
      }).then(function(j){
        moi.envoye = q;
        return j.reponse;
      });
    }).then(function(brut){
      var sep = separer(brut), rep = sep.texte;
      _hist.push(moi, { role: 'assistant', content: rep });
      garder();
      if(dAtt) dAtt.replaceWith(bulle({ role: 'assistant', content: rep }));
      if(enAppel && _appel && !_appelPause){
        etatAppel('parle', pourLaVoix(rep));
        parlerTeranga(rep, function(){
          if(!_appel || _appelPause || !document.getElementById('ia-ov')) return;
          etatAppel('ecoute', '');
          setTimeout(function(){ if(_appel && !_appelPause) window.iaMicro(true); }, 350);
        });
      }
    }).catch(function(err){
      var c = (err && err.code) || '';
      var msg = c === 'ia_absente' ? "L'IA n'est pas branchée sur Cloudflare (liaison Workers AI « AI » à ajouter au Worker)."
        : c === 'quota' ? 'Le quota gratuit du jour est épuisé. Il revient cette nuit à 1 h.'
        : c === 'connexion' ? 'Connexion à vérifier : ferme et rouvre l’appli.'
        : c === 'vide' ? 'Je n’ai rien entendu dans le message vocal. Réessaie en parlant plus près du téléphone.'
        : c === 'invalide' ? 'Le Worker n’accepte pas encore les photos / vocaux : il faut coller sa nouvelle version (v1.15.0).'
        : 'Pas de réponse (réseau ou Worker pas à jour). Réessaie.';
      if(dAtt) dAtt.replaceWith(bulle({ role: 'assistant', content: '⚠️ ' + msg, err: true }));
      if(enAppel && _appel){ _appelPause = true; etatAppel('pause', msg); }
      console.error('assistant', err);
    }).then(function(){ _enCours = false; composer(); enBas(); });
  }

  /* ---------- bouton (étincelle) dans l'en-tête de l'accueil (Espaces) ---------- */
  function majBouton(){
    var b = document.getElementById('ia-btn');
    if(!autorise()){ if(b) b.remove(); return; }
    if(b) return;
    var act = document.getElementById('dep-esp-activite-btn');
    if(!act || !act.parentNode || !act.parentNode.parentNode) return;
    css();
    b = document.createElement('button');
    b.id = 'ia-btn'; b.type = 'button'; b.title = 'Teranga, l’assistant DCT'; b.innerHTML = icone(20);
    b.onclick = function(){ window.iaOuvrir(); };
    act.parentNode.parentNode.insertBefore(b, act.parentNode);
  }
  setInterval(majBouton, 1500);

  // Pour les tests : le contexte préparé pour une question.
  window._iaContexte = contexte;
})();
