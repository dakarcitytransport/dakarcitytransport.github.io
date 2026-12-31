/* ═══════════════════════════════════════════════════════════
   DCT — Case « Offre Ramadan » · ramadan.js · 05/12/2026
   Cobey : « une offre spéciale Ramadan où on offre 50 fûts à des clients ; ils n'ont qu'à payer les frais d'envoi 270 litres. On l'a mise sur TikTok,
   on aura un nombre de clients qui vont s'inscrire. On voudrait une case pour lister toutes ces personnes » ; « c'est les collaborateurs qui inscrivent
   les clients au fur et à mesure qu'ils ont des confirmations » ; reliée à ce qui existe pour les fûts ; « les fûts n'ont pas encore été achetés »
   (on les entre dans le stock normal ; c'est au moment de les donner qu'ils sont « offerts »).
   Parcours (au plus simple) : 1. on inscrit le client → 2. on lui donne un fût vide (gratuit) → 3. il le rapporte rempli (il ne paie que l'envoi)
   → 4. le fût part dans le container. Chaque client avance tout seul : l'étape est lue dans les livraisons de fûts et les fiches (même téléphone).
   Données : dct_ramadan/<id> = { tel, prenom, nom, adresse, cp, villeFr (adresse de l'expéditeur en France ; « ville » = ancienne ville d'arrivée), note, par, parId, creeLe, etape (étape posée à la main, facultative), etapePar, etapeLe }
   Les 50 premiers inscrits (ordre d'inscription) ont un fût ; les suivants sont en liste d'attente et remontent tout seuls si quelqu'un se désiste.
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var K = 'dct_ramadan', NB_FUTS = 50;
 
  var ETAPES = [
    { k: 'inscrit',   ico: '📝', lib: 'Inscrit · en attente du fût' },
    { k: 'fut_remis', ico: '🛢️', lib: 'Fût vide remis' },
    { k: 'recupere',  ico: '📦', lib: 'Fût rempli récupéré' },
    { k: 'container', ico: '🚢', lib: 'Dans le container' }
  ];
  var data = {}, ecoute = false, ov = null, filtre = '';

  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id){ return document.getElementById(id); }
  function user(){ return window.currentUser || {}; }
  function moi(){ var u = user(); return { id: u.id || '', nom: u.name || u.id || '' }; }
  function tsFr(ts){ try{ var d = new Date(ts); return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Paris' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }); }catch(e){ return ''; } }
  function chiffres(t){ return String(t || '').replace(/\D/g, ''); }
  function memeTel(a, b){ var x = chiffres(a), y = chiffres(b); if(x.length < 6 || y.length < 6) return false; return x.slice(-9) === y.slice(-9); }
  // Adresse (France) de l'expéditeur ; les anciennes inscriptions gardent leur « ville d'arrivée ».
  function adrAff(r){ var a = [r.adresse, ((r.cp || '') + ' ' + (r.villeFr || '')).trim()].filter(Boolean).join(', '); return a || r.ville || ''; }
  function nomAff(r){ var n = ((r.prenom || '') + ' ' + (r.nom || '')).trim(); return n || 'Client sans nom'; }
  function toast(m){ try{ showToastNew(m); }catch(e){ try{ alert(m); }catch(x){} } }
  function ref(id){ return window.db.ref(K + (id ? '/' + id : '')); }
  function connecte(){
    try{
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-login') return false;
      if(window.firebase && typeof firebase.auth === 'function'){ var au = firebase.auth(); if(au && 'currentUser' in au) return !!au.currentUser; }
    }catch(e){}
    return true;
  }
  function pret(){ return !!(window.db && window.firebaseReady && user().id && connecte()); }
  function liste(){
    return Object.keys(data).map(function(k){ var r = data[k]; if(r && typeof r === 'object'){ r.id = k; return r; } return null; })
      .filter(Boolean).sort(function(a, b){ return (a.creeLe || 0) - (b.creeLe || 0); });
  }
  // 10/12/2026 — Cobey : « à la base, on a fait l'offre de 50 fut offerts » : on compte les FÛTS, pas les clients.
  // Un client peut en prendre plusieurs (nbFuts) ; dans l'ordre d'inscription, dès que les 50 sont promis, les suivants vont en liste d'attente.
  function nbDe(r){ var n = parseInt(r && r.nbFuts, 10); return n > 0 ? Math.min(n, NB_FUTS) : 1; }
  function places(){
    var cumul = 0, att = 0, plein = false;
    var out = liste().map(function(r){
      var nb = nbDe(r);
      if(!plein && cumul + nb <= NB_FUTS){ var x = { r: r, nb: nb, de: cumul + 1, a: cumul + nb, att: 0 }; cumul += nb; return x; }
      plein = true; att++; return { r: r, nb: nb, att: att };
    });
    out.donnes = cumul; out.attente = att; return out;
  }
  /* 31/12/2026 — Cobey : « mets plutôt 50. Calcule plutôt en nombre de fûts. Donc 51 fûts sur 50 ». Le compteur = fûts des inscrits + fûts de l'offre
     réellement sortis pour quelqu'un qui n'est plus (ou pas) sur la liste (ex. désistement, mais sa fiche avec le fût offert existe encore).
     Si cette fiche est supprimée, le compteur redescend tout seul. Ne sert qu'à l'affichage : la liste d'attente ne change pas. */
  function horsListe(){
    var out = { nb: 0, noms: [] };
    try{
      if(!window._ramadanCharge) return out;
      var l = liste();
      window._depFichesFuts().forEach(function(f){
        var c = f.c || {}, nb = 0;
        window._depLignesColis(c).forEach(function(x){ var t = String((x && x.nom) || ''); if(RE_ACHAT.test(t) && /ramadan/i.test(t)) nb += Math.max(1, parseInt(x.qte, 10) || 1); });
        if(!nb || l.some(function(r){ return memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel); })) return;
        out.nb += nb; out.noms.push(c.name || 'Client');
      });
    }catch(e){}
    return out;
  }
  function placeDe(id){ var l = places(); for(var i = 0; i < l.length; i++){ if(l[i].r.id === id) return l[i]; } return null; }
  function placeTxt(x){ return !x ? '' : x.att ? 'Liste d’attente' : x.nb > 1 ? x.nb + ' fûts (n°' + x.de + '-' + x.a + ' / ' + NB_FUTS + ')' : 'Fût ' + x.a + ' / ' + NB_FUTS; }
  function idxEtape(k){ for(var i = 0; i < ETAPES.length; i++){ if(ETAPES[i].k === k) return i; } return 0; }

  /* ---------- étape lue toute seule dans l'appli (même numéro de téléphone) ---------- */
  function aFutVendu(c){ try{ return typeof window._depNbFutsFiche === 'function' && window._depNbFutsFiche(c) > 0; }catch(e){ return false; } }
  // 13/12/2026 : une ligne d'ACHAT de fût (vendu ou offert Ramadan) n'est pas un fût rempli ramassé — sauf si la fiche n'a que ça (fiche fût basculée en collecte).
  var RE_ACHAT = /^\s*achat\s+(d['’]\s*un\s+)?f[uû]ts?\b/i, RE_FUT = /f[uû]t|barigo|bargo/i;
  function futOffertIci(c){
    var d = Array.isArray(c && c.colisDetail) ? c.colisDetail : [];
    var offert = d.some(function(l){ return RE_ACHAT.test((l && l.nom) || '') && /ramadan/i.test((l && l.nom) || ''); });
    return offert && d.some(function(l){ return !RE_ACHAT.test((l && l.nom) || ''); });
  }
  function contientFut(c){
    if(!c) return false;
    var d = Array.isArray(c.colisDetail) ? c.colisDetail : [];
    if(d.length){
      var tr = d.filter(function(l){ return !RE_ACHAT.test((l && l.nom) || ''); });
      if(!tr.length) return aFutVendu(c);
      return tr.some(function(l){ return RE_FUT.test((l && l.nom) || ''); });
    }
    return RE_FUT.test(String(c.colis || '').split(',').filter(function(t){ return !RE_ACHAT.test(t.replace(/^\s*\d+\s+/, '')); }).join(',')) || aFutVendu(c);
  }
  // 13/12/2026 — Cobey (Jean Pierre Joseph, injoignable, retiré de la tournée) : « Fût vide remis » seulement quand le chauffeur a validé
  // « Livré — fût déposé » ; une fiche encore à placer ou à livrer laisse le client « Inscrit · attend son fût ».
  function futDepose(lid, id){ try{ return typeof window._depLivreFut === 'function' ? !!window._depLivreFut(lid, id) : true; }catch(e){ return true; } }
  function etapeAuto(r){
    var n = 0, depuis = (r.creeLe || 0) - 86400000;
    // 06/12/2026 : seulement une fiche marquée Ramadan, ou créée APRÈS l'inscription (une ancienne fiche sans date, d'un client
    // qui avait déjà envoyé des fûts, mettait à tort « Dans le container » — cas de Jeanne).
    var recente = function(c){ return !!c.ramadan || (+c.creeLe > 0 && c.creeLe >= depuis); };
    var tel = function(c){ return c && typeof c === 'object' && (memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel)); };
    // 2. fût vide remis : fiche « Vendre un fût » (case Fûts, ou bouton « Donner le fût vide ») avec le même numéro
    try{
      var cl = window.clientsLiv || {};
      Object.keys(cl).forEach(function(lid){ var m = cl[lid] || {};
        Object.keys(m).forEach(function(id){ var c = m[id]; if(tel(c) && aFutVendu(c) && recente(c) && futDepose(lid, id)) n = Math.max(n, 1); }); });
    }catch(e){}
    // 3. / 4. fût rempli : fiche de collecte ou de dépôt créée après l'inscription, avec un fût ; rangée dans un container = étape 4
    var voir = function(c){
      if(!tel(c)) return;
      if(c.futBascule && aLigneOfferte(c)) return;   // 24/12/2026 : fût livré puis basculé → lu par suivi() (ramasse prévue / récupéré)
      // 13/12/2026 — Cobey (Mme Tine) : la fiche où le fût Ramadan a été OFFERT pendant la collecte ne prouve pas son retour :
      // ses colis (ex. 2 Barigo) sont partis AVANT. Elle compte seulement comme « Fût vide remis ».
      if(futOffertIci(c)){ n = Math.max(n, 1); return; }
      // 13/12/2026 (Mme Tine) : la marque « ramadan » restée sur une fiche de collecte après le retrait du fût offert ne compte plus ;
      // sur une fiche de collecte / dépôt, elle ne vaut que si la fiche porte encore une ligne Ramadan (fiche fût basculée en collecte).
      var recenteCol = (+c.creeLe > 0 && c.creeLe >= depuis) || (!!c.ramadan && aLigneOfferte(c));
      if(!contientFut(c) || !recenteCol) return;
      n = Math.max(n, (c.departId && c.rangDepart && c.rangDepartId === c.departId) ? 3 : 2);
    };
    try{ var cp = window.clientsParCollecte || {}; Object.keys(cp).forEach(function(col){ if(String(col).indexOf('liv_') === 0) return; var m = cp[col] || {}; Object.keys(m).forEach(function(id){ voir(m[id]); }); }); }catch(e){}
    try{ var dd = window.depotClients || {}; Object.keys(dd).forEach(function(id){ voir(dd[id]); }); }catch(e){}
    return n;
  }
  /* 24/12/2026 — Cobey : « les fûts Ramadan récupérés sont-ils notés quelque part ? » ; « il faudrait avoir une liste des fûts livrés, pour savoir où on en est ».
     Suivi lu dans les fiches (même numéro) : date de livraison du fût vide, ramasse prévue (fiche basculée dans une collecte pas encore validée),
     récupéré (le chauffeur a validé la ramasse), dans le container (container parti). */
  var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  function jjmm(t){
    t = String(t || '');
    var m = t.match(/(\d{4})-(\d{2})-(\d{2})/); if(m) return m[3] + '/' + m[2];
    m = t.toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)/);
    if(m){ var i = MOIS.indexOf(m[2]); if(i >= 0) return String(m[1]).padStart(2, '0') + '/' + String(i + 1).padStart(2, '0'); }
    return '';
  }
  function dateCol(id){
    var l = [].concat(window.livsFuts || [], window.collectes || []);
    for(var i = 0; i < l.length; i++){ if(l[i] && l[i].id === id) return jjmm(l[i].date); }
    return '';
  }
  function valide(col, id){ try{ return typeof window._depLivreFut === 'function' && !!window._depLivreFut(col, id); }catch(e){ return false; } }
  function containerParti(c){ try{ var d = (window.departsData || {})[c.departId]; return !!d && /^(parti|arrive|cloture)$/.test(String(d.statut || '')); }catch(e){ return false; } }
  function suivi(r){
    var s = { livre: '', prevu: '', recup: '', cont: false }, depuis = (r.creeLe || 0) - 86400000;
    var tel = function(c){ return c && typeof c === 'object' && (memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel)); };
    try{
      var cl = window.clientsLiv || {};
      Object.keys(cl).forEach(function(lid){ var m = cl[lid] || {};
        Object.keys(m).forEach(function(id){ var c = m[id];
          if(tel(c) && aFutVendu(c) && (c.ramadan || (+c.creeLe || 0) >= depuis) && futDepose(lid, id)){ var d = dateCol(lid) || jjmm(c.futDepose); if(d && (!s.livre || s.livre.split('/').reverse().join('') < d.split('/').reverse().join(''))) s.livre = d; }
        }); });
    }catch(e){}
    try{
      var cp = window.clientsParCollecte || {};
      Object.keys(cp).forEach(function(col){ if(String(col).indexOf('liv_') === 0) return; var m = cp[col] || {};
        Object.keys(m).forEach(function(id){ var c = m[id];
          if(!tel(c) || !((c.futBascule && aLigneOfferte(c)) || (!c.futBascule && c.ramadan && c.futLots && typeof c.futLots === 'object' && Object.keys(c.futLots).length))) return;
          if(!s.livre) s.livre = (c.futBascule && c.futBascule.livraison && dateCol(c.futBascule.livraison)) || jjmm(c.futDepose);
          if(valide(col, id)){ s.recup = dateCol(col) || s.recup || 'oui'; if(c.departId) s.dep = c.departId; if(containerParti(c)) s.cont = true; }   // 'oui' : collecte archivée, date inconnue
          else s.prevu = dateCol(col) || s.prevu || '?';
        }); });
    }catch(e){}
    return s;
  }
  function etapeDe(r){
    var s = suivi(r), a = s.cont ? 3 : s.recup ? 2 : (s.livre || s.prevu) ? 1 : 0;
    return Math.max(a, etapeAuto(r), r.etape ? idxEtape(r.etape) : 0);
  }
  // Où en est le fût : 'inscrit' (à livrer) | 'chez' (fût vide chez le client) | 'prevu' (ramasse prévue) | 'recupere' | 'container'
  function categorie(r){
    var e = etapeDe(r); if(e >= 3) return 'container'; if(e === 2) return 'recupere'; if(e === 0) return 'inscrit';
    return suivi(r).prevu ? 'prevu' : 'chez';
  }

  /* ---------- écoute Firebase ---------- */
  function demarrer(){
    if(ecoute || !pret()) return; ecoute = true;
    try{ ref().on('value', function(s){ data = s.val() || {}; window._ramadanCharge = true; try{ window._depAuteursRamadan && window._depAuteursRamadan(); }catch(e){} majSous(); try{ rendre(); }catch(e){}
      // 17/12/2026 : les inscrits apparaissent dans Fûts › Clients ; l'écran Fûts ouvert se met à jour.
      try{ var sc = document.querySelector('.screen.active'); if(sc && sc.id === 's-dep-futs' && typeof window._depRafraichirFuts === 'function') window._depRafraichirFuts(); }catch(e){} }, function(e){ console.error('ramadan : lecture', e); ecoute = false; }); }catch(e){ console.error('ramadan', e); ecoute = false; }
  }
  if(typeof window._demarrerEcoutesApresPin === 'function'){
    var orig = window._demarrerEcoutesApresPin;
    window._demarrerEcoutesApresPin = function(){ var r = orig.apply(this, arguments); setTimeout(demarrer, 900); return r; };
  }
  setInterval(function(){ demarrer(); try{ nettoyerOffertsRetires(); }catch(e){} try{ if(window._depRattrapageDesistes) window._depRattrapageDesistes(); }catch(e){} try{ if(window._depRattrapageTransportRamadan) window._depRattrapageTransportRamadan(); }catch(e){} majSous(); try{ rendre(); }catch(e){} }, 4000);

  /* ---------- sous-titre de la case de l'accueil ---------- */
  function majSous(){
    try{
      var el = $('dep-case-sub-ramadan'); if(!el) return;
      var p = places(), n = p.donnes + horsListe().nb, att = p.attente;
      el.innerHTML = '<b' + (n >= NB_FUTS ? ' style="color:#C0392B;"' : '') + '>' + n + ' / ' + NB_FUTS + '</b> fûts offerts' + (att ? '<br>' + att + ' en attente' : '');
    }catch(e){}
  }
  window._ramadanSousTitre = majSous;

  /* ---------- écran ---------- */
  function ecran(){
    var e = $('s-ramadan'); if(e) return e;
    e = document.createElement('div'); e.className = 'screen'; e.id = 's-ramadan';
    e.innerHTML = '<div class="header"><button class="btn-back" onclick="goTo(\'s-espaces\');try{depRenderEspaces()}catch(e){}">&larr; Espaces</button>'
      + '<div class="h-title">Offre Ramadan</div><div style="width:60px;"></div></div><div class="content"><div id="rm-page"></div></div>';
    var frere = $('s-rappels') || $('s-dep-futs') || $('s-espaces');
    (frere && frere.parentNode ? frere.parentNode : document.body).appendChild(e);
    return e;
  }
  window.depOuvrirEspaceRamadan = function(){
    try{ if(typeof window._depPeutCase === 'function' && !window._depPeutCase('ramadan')){ toast('⛔ Réservé.'); return; } }catch(e){}
    ecran(); demarrer(); filtre = '';
    try{ goTo('s-ramadan'); }catch(e){ console.error(e); }
    rendre(true);
  };
  function carteHtml(x){
    var r = x.r, e = etapeDe(r), et = ETAPES[e], attente = !!x.att;
    return '<div class="rm-carte' + (attente ? ' att' : '') + '" data-rm-carte="' + esc(r.id) + '">'
      + '<div class="rm-l1"><button type="button" class="rm-rang' + (x.nb > 1 && !attente ? ' multi' : '') + '" data-rm-nb="' + esc(r.id) + '" title="Nombre de fûts">'
        + (attente ? '<small>ATTENTE</small><b>' + x.att + '</b>' + (x.nb > 1 ? '<small>' + x.nb + ' fûts</small>' : '')
          : x.nb > 1 ? '<small>' + x.nb + ' FÛTS</small><b>' + x.de + '-' + x.a + '</b><small>/ ' + NB_FUTS + '</small>'
          : '<small>FÛT</small><b>' + x.a + '</b><small>/ ' + NB_FUTS + '</small>') + '</button><button type="button" class="rm-nom" data-rm-modif="' + esc(r.id) + '" title="Modifier le client">' + esc(nomAff(r)) + ' <i>✏️</i></button></div>'
      + '<div class="rm-tel">📞 ' + esc(r.tel || '—') + (adrAff(r) ? ' · 📍 ' + esc(adrAff(r)) : '') + '</div>'
      + '<div class="rm-etapes">' + ETAPES.map(function(x, i){ return '<span class="rm-st' + (i <= e ? ' on' : '') + '"><span class="rm-pt' + (i <= e ? ' on' : '') + '" title="' + esc(x.lib) + '">' + x.ico + '</span><small>' + MOTS[i] + '</small></span>'; }).join('<i></i>') + '</div>'
      + '<div class="rm-et e' + e + '">' + (attente ? '⏳ Liste d’attente : pas de fût pour l’instant' + (x.nb > 1 ? ' (' + x.nb + ' fûts demandés)' : '') : et.ico + ' ' + esc(et.lib)) + '</div>'
      + (function(){ if(attente) return ''; var s = suivi(r), p = [];
          if(s.livre) p.push('🛢️ Livré le ' + esc(s.livre));
          if(s.recup) p.push(s.recup === 'oui' ? '📦 Récupéré' : '📦 Récupéré le ' + esc(s.recup)); else if(s.prevu) p.push('📅 Ramasse prévue le ' + esc(s.prevu));
          return p.length ? '<div class="rm-suivi">' + p.join(' · ') + '</div>' : ''; })()
      // 10/12/2026 — Cobey / Issyaka : « il faut qu'on puisse voir les notes et les modifier » : toucher la note (ou « Ajouter une note ») l'ouvre.
      + (r.note ? '<button type="button" class="rm-note" data-rm-note="' + esc(r.id) + '"><span>📝 ' + esc(r.note) + '</span><i>✏️</i>'
          + (r.noteLe ? '<small>modifiée par ' + esc(r.notePar || '?') + ' le ' + esc(tsFr(r.noteLe)) + '</small>' : '') + '</button>'
        : '<button type="button" class="rm-note vide" data-rm-note="' + esc(r.id) + '">📝 Ajouter une note</button>')
      + '<div class="rm-l3">Inscrit par <b>' + esc(r.par || '?') + '</b> le ' + esc(tsFr(r.creeLe)) + '</div>'
      // 11/12/2026 — Cobey : « même si on va faire une livraison d'un seul client, on le fera dans une tournée de livraison » : plus de « Donner le fût vide »,
      // le fût se donne par « 🗺️ Carte des livraisons » (journée + camion).
      + '<div class="rm-bts"><button type="button" class="rm-btn g" data-rm-etape="' + esc(r.id) + '">Changer l’étape</button>'
      + '<button type="button" class="rm-btn g" data-rm-suppr="' + esc(r.id) + '">🗑️ Désistement</button></div>'
      + (typeof window.dcPartager === 'function' ? '<button type="button" class="dc-env-b large" data-rm-partage="' + esc(r.id) + '">💬 Envoyer à…</button>' : '')
      + '</div>';
  }
  var MOTS = ['Inscrit', 'Fût remis', 'Récupéré', 'Container'];
  var FILTRE_LIB = ['Inscrits · attendent leur fût', 'Fût vide remis', 'Fût rempli récupéré', 'Dans le container'];
  function pageHtml(){
    var l = places(), hl = horsListe(), n = l.donnes + hl.nb, att = l.attente;
    // 17/12/2026 — Cobey : « le détail n'est pas très clair, je crois que c'est à cause des clients qui ont deux fûts » → clients ET fûts.
    var parEt = [0, 0, 0, 0], futsEt = [0, 0, 0, 0], futsTous = 0, futsAtt = 0, cat = {}, nCat = {}, fCat = {};
    l.forEach(function(x){ futsTous += x.nb; if(x.att){ futsAtt += x.nb; return; } var e = etapeDe(x.r); parEt[e]++; futsEt[e] += x.nb;
      var k = categorie(x.r); cat[x.r.id] = k; nCat[k] = (nCat[k] || 0) + 1; fCat[k] = (fCat[k] || 0) + x.nb; });
    // 24/12/2026 — Cobey : « une liste des fûts livrés, pour savoir où on en est » : où sont les fûts, en un coup d'œil (toucher = filtrer).
    var SUIVI = [['inscrit', 'À livrer'], ['chez', 'Chez le client'], ['prevu', 'Ramasse prévue'], ['recupere', 'Récupérés'], ['container', 'Dans le container']];
    var cf = function(nc, nf){ return nc + ' client' + (nc > 1 ? 's' : '') + ' · ' + nf + ' fût' + (nf > 1 ? 's' : ''); };
    var h = '<div class="rm-tete"><div class="rm-lune">🌙</div><div><div class="rm-gros' + (n >= NB_FUTS ? ' plein' : '') + '">' + n + ' / ' + NB_FUTS + '</div><div class="rm-sous">fûts attribués · <b>' + (n >= NB_FUTS ? 'plus aucun fût libre' : 'il reste ' + (NB_FUTS - n) + ' fût' + (NB_FUTS - n > 1 ? 's' : '')) + '</b>' + (att ? ' · ' + att + ' en attente' : '') + (hl.nb ? '<br>dont ' + hl.nb + ' hors liste : ' + esc(hl.noms.join(', ')) : '') + '</div></div></div>'
      + '<div class="rm-barre"><span style="width:' + Math.min(100, Math.round(n / NB_FUTS * 100)) + '%"></span></div>'
      + (n >= NB_FUTS ? '<div class="rm-plein">Les ' + NB_FUTS + ' fûts sont attribués. Les nouveaux inscrits vont en liste d’attente.</div>'
          : att ? '<div class="rm-plein">Le 1er en attente veut plus de fûts qu’il n’en reste : réduis son nombre de fûts ou attends un désistement.</div>' : '')
      + '<div class="rm-2b"><button type="button" class="rm-nouveau" id="rm-nouveau">＋ Inscrire un client</button>'
      +   '<button type="button" class="rm-nouveau rm-carte-b" id="rm-carte">🗺️ Carte des livraisons</button></div>'
      + '<div class="rm-ou"><div class="rm-ou-t">Où en sont les fûts</div><div class="rm-ou-g">'
      +   SUIVI.map(function(z){ return '<button type="button" class="rm-ou-c' + (filtre === z[0] ? ' on' : '') + '" data-rm-f="' + (filtre === z[0] ? '' : z[0]) + '"><b>' + (fCat[z[0]] || 0) + '</b><span>' + z[1] + '</span></button>'; }).join('')
      + '</div></div>'
      + '<select class="dep-select-filtre rm-select" id="rm-filtre" aria-label="Filtrer par étape">'
      +   '<option value=""' + (filtre === '' ? ' selected' : '') + '>Tous les clients (' + cf(l.length, futsTous) + ')</option>'
      +   SUIVI.map(function(z){ var ic = { inscrit: '📝', chez: '🛢️', prevu: '📅', recupere: '📦', container: '🚢' }[z[0]];
            return '<option value="' + z[0] + '"' + (filtre === z[0] ? ' selected' : '') + '>' + ic + ' ' + z[1] + ' (' + cf(nCat[z[0]] || 0, fCat[z[0]] || 0) + ')</option>'; }).join('')
      +   (att ? '<option value="attente"' + (filtre === 'attente' ? ' selected' : '') + '>⏳ Liste d’attente (' + cf(att, futsAtt) + ')</option>' : '')
      + '</select>';
    var cartes = l.filter(function(x){
      if(!filtre) return true;
      if(filtre === 'attente') return !!x.att;
      return !x.att && cat[x.r.id] === filtre;
    });
    h += cartes.length ? cartes.map(carteHtml).join('') : '<div class="rm-vide">' + (l.length ? 'Personne à cette étape.' : 'Aucun inscrit pour le moment. Touche « Inscrire un client » dès qu’un client confirme.') + '</div>';
    return h;
  }
  function rendre(force){
    var z = $('rm-page'); if(!z) return;
    var a = document.querySelector('.screen.active'); if(!a || a.id !== 's-ramadan') return;
    var h = pageHtml(); if(!force && z.getAttribute('data-sig') === h) return; z.setAttribute('data-sig', h); z.innerHTML = h;
  }

  /* ---------- fenêtres ---------- */
  function fermer(){ if(ov){ ov.remove(); ov = null; } }
  function fenetre(html){
    if(ov) ov.remove();
    ov = document.createElement('div'); ov.className = 'rm-ov'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = '<div class="rm-pop">' + html + '</div>';
    ov.addEventListener('click', function(e){ if(e.target === ov) fermer(); });
    document.body.appendChild(ov); return ov;
  }
  function champ(id, lib, type, ph, liste){ return '<label class="rm-lb" for="' + id + '">' + lib + '</label><input class="rm-in" id="' + id + '" type="' + (type || 'text') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (liste ? ' list="' + liste + '"' : '') + '>'; }
  function val(id){ var e = $(id); return e ? String(e.value || '').trim() : ''; }

  function ouvrirInscription(){
    var p = places(), reste = (p.attente ? 0 : NB_FUTS - p.donnes);
    fenetre('<h2>🌙 Inscrire un client</h2>'
      + (reste <= 0 ? '<div class="rm-alerte">' + (p.donnes >= NB_FUTS ? 'Les ' + NB_FUTS + ' fûts sont déjà attribués' : 'La liste d’attente est ouverte') + ' : ce client ira en liste d’attente.</div>' : '<div class="rm-aide">Il reste <b>' + reste + ' fût' + (reste > 1 ? 's' : '') + '</b> sur ' + NB_FUTS + '. Seul le numéro est obligatoire.</div>')
      + champ('rm-tel', 'Téléphone *', 'tel', 'ex. 06 12 34 56 78') + champ('rm-prenom', 'Prénom') + champ('rm-nom', 'Nom')
      + champ('rm-adresse', 'Adresse', 'text', 'ex. 4 allée des Lilas') + champ('rm-cp', 'Code postal', 'text', 'ex. 77184') + champ('rm-ville', 'Ville', 'text', 'ex. Émerainville')
      + champ('rm-nb', 'Nombre de fûts', 'number')
      + '<label class="rm-lb" for="rm-note">Note</label><textarea class="rm-in" id="rm-note" rows="2" placeholder="ex. vu sur TikTok, rappeler le soir"></textarea>'
      + '<div class="rm-aide">Inscrit par <b>' + esc(moi().nom) + '</b></div>'
      + '<button type="button" class="rm-btn" id="rm-enreg">Inscrire</button><button type="button" class="rm-btn g" id="rm-annul">Annuler</button>');
    $('rm-annul').onclick = fermer; $('rm-enreg').onclick = enregistrer;
    try{ var nbi = $('rm-nb'); nbi.value = '1'; nbi.min = '1'; nbi.max = String(NB_FUTS); nbi.setAttribute('inputmode', 'numeric'); }catch(e){}
    // Adresse de l'expéditeur, comme sur les fiches clients (Issyaka / Cobey, 09/12/2026) : l'adresse se complète en tapant
    // (Base Adresse Nationale) et le code postal retrouve la ville — mêmes fonctions que departs.js.
    try{ var cp = $('rm-cp'); if(cp){ cp.setAttribute('inputmode', 'numeric'); cp.maxLength = 5; }
      if(typeof window._depAdresseAutocompleteInit === 'function') window._depAdresseAutocompleteInit('rm', 'rm-adresse');
      if(typeof window._depCpVilleInit === 'function') window._depCpVilleInit('rm'); }catch(e){ console.error('ramadan: adresse', e); }
    // 13/12/2026 — Cobey : « si un client est déjà enregistré, on n'a qu'à taper soit son numéro, soit le début de son nom et ça nous le pré-remplit ».
    // Même carnet de clients que l'inscription d'une collecte : toucher une suggestion remplit prénom, nom, téléphone et adresse.
    try{ if(typeof window._depSuggestionsInit === 'function') window._depSuggestionsInit('rm', 'rm-nom'); }catch(e){ console.error('ramadan: suggestions', e); }
  }
  function enregistrer(){
    if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
    var tel = val('rm-tel'); if(chiffres(tel).length < 6){ toast('⚠️ Écris le numéro de téléphone.'); return; }
    var deja = liste().filter(function(r){ return memeTel(r.tel, tel); })[0];
    if(deja){ toast('⚠️ Ce numéro est déjà inscrit (' + nomAff(deja) + ', par ' + (deja.par || '?') + ').'); return; }
    var m = moi(), now = Date.now();
    var r = { tel: tel, prenom: val('rm-prenom'), nom: val('rm-nom'), adresse: val('rm-adresse'), cp: val('rm-cp'), villeFr: val('rm-ville'), note: val('rm-note'), nbFuts: Math.max(1, Math.min(NB_FUTS, parseInt(val('rm-nb'), 10) || 1)), par: m.nom, parId: m.id, creeLe: now };
    var b = $('rm-enreg'); if(b){ b.disabled = true; b.textContent = 'Enregistrement…'; }
    var id = 'rm' + now + Math.floor(Math.random() * 1000);
    ref(id).set(r).then(function(){
      fermer();
      var pl = placeDe(id), att = !pl || !!pl.att;
      try{ var u = user(); if(typeof addActivity === 'function') addActivity('🌙', u.bg, '<strong style="color:' + (u.color || '#333') + '">' + esc(m.nom) + '</strong> a inscrit <strong>' + esc(nomAff(r)) + '</strong> à l’offre Ramadan (' + (att ? 'liste d’attente' : placeTxt(pl).toLowerCase()) + ')', "À l'instant"); }catch(e){}
      toast(att ? '⏳ Inscrit en liste d’attente' : '🌙 Inscrit : ' + placeTxt(pl).replace(/^F/, 'f'));
    }).catch(function(e){ if(b){ b.disabled = false; b.textContent = 'Inscrire'; } toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }
  // 11/12/2026 — Cobey : « on ne peut pas modifier les clients qui sont déjà enregistrés […] il faudrait qu'on puisse cliquer dessus pour revalider leur adresse ».
  // Toucher le nom : le formulaire de l'inscription, déjà rempli.
  function ouvrirModif(id){
    var r = data[id]; if(!r) return;
    var lie = etapeAuto(r) > 0;   // une fiche de livraison / collecte est reliée par le numéro : il ne doit plus changer
    fenetre('<h2>✏️ Modifier · ' + esc(nomAff(r)) + '</h2>'
      + champ('rm-tel', 'Téléphone *', 'tel', 'ex. 06 12 34 56 78')
      + (lie ? '<div class="rm-aide">Le numéro relie ce client à sa fiche de livraison : il ne peut plus changer ici.</div>' : '')
      + champ('rm-prenom', 'Prénom') + champ('rm-nom', 'Nom')
      + champ('rm-adresse', 'Adresse', 'text', 'ex. 4 allée des Lilas') + champ('rm-cp', 'Code postal', 'text', 'ex. 77184') + champ('rm-ville', 'Ville', 'text', 'ex. Émerainville')
      + champ('rm-nb', 'Nombre de fûts', 'number')
      + (r.modifLe ? '<div class="rm-aide">Dernière modification par <b>' + esc(r.modifPar || '?') + '</b> le ' + esc(tsFr(r.modifLe)) + '</div>' : '')
      + '<button type="button" class="rm-btn" id="rm-modif-ok">Enregistrer</button><button type="button" class="rm-btn g" id="rm-annul">Annuler</button>');
    var mettre = function(i, v){ var e = $(i); if(e) e.value = v == null ? '' : String(v); };
    mettre('rm-tel', r.tel); mettre('rm-prenom', r.prenom); mettre('rm-nom', r.nom); mettre('rm-adresse', r.adresse);
    mettre('rm-cp', r.cp); mettre('rm-ville', r.villeFr || r.ville); mettre('rm-nb', nbDe(r));
    try{ var nbi = $('rm-nb'); nbi.min = '1'; nbi.max = String(NB_FUTS); nbi.setAttribute('inputmode', 'numeric'); if(lie) $('rm-tel').disabled = true; }catch(e){}
    try{ var cp = $('rm-cp'); cp.setAttribute('inputmode', 'numeric'); cp.maxLength = 5;
      if(typeof window._depAdresseAutocompleteInit === 'function') window._depAdresseAutocompleteInit('rm', 'rm-adresse');
      if(typeof window._depCpVilleInit === 'function') window._depCpVilleInit('rm'); }catch(e){ console.error('ramadan: adresse', e); }
    $('rm-annul').onclick = fermer;
    $('rm-modif-ok').onclick = function(){
      if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
      var tel = lie ? r.tel : val('rm-tel');
      if(chiffres(tel).length < 6){ toast('⚠️ Écris le numéro de téléphone.'); return; }
      var deja = liste().filter(function(x){ return x.id !== id && memeTel(x.tel, tel); })[0];
      if(deja){ toast('⚠️ Ce numéro est déjà inscrit (' + nomAff(deja) + ').'); return; }
      var v = { tel: tel, prenom: val('rm-prenom'), nom: val('rm-nom'), adresse: val('rm-adresse'), cp: val('rm-cp'), villeFr: val('rm-ville'),
        nbFuts: Math.max(1, Math.min(NB_FUTS, parseInt(val('rm-nb'), 10) || 1)) };
      var change = Object.keys(v).some(function(k){ return String(v[k]) !== String(k === 'nbFuts' ? nbDe(r) : k === 'villeFr' ? (r.villeFr || r.ville || '') : (r[k] == null ? '' : r[k])); });
      if(!change){ fermer(); return; }
      var m = moi(), b = this; v.modifPar = m.nom; v.modifParId = m.id; v.modifLe = Date.now();
      b.disabled = true; b.textContent = 'Enregistrement…';
      ref(id).update(v).then(function(){ fermer(); toast('✅ ' + nomAff(Object.assign({}, r, v)) + ' modifié'); })
        .catch(function(e){ b.disabled = false; b.textContent = 'Enregistrer'; toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
    };
  }
  function ouvrirNote(id){
    var r = data[id]; if(!r) return;
    fenetre('<h2>📝 Note · ' + esc(nomAff(r)) + '</h2>'
      + '<textarea class="rm-in" id="rm-note-txt" rows="5" placeholder="ex. vu sur TikTok, rappeler le soir">' + esc(r.note || '') + '</textarea>'
      + '<button type="button" class="rm-btn" id="rm-note-ok">Enregistrer</button><button type="button" class="rm-btn g" id="rm-annul">Annuler</button>');
    var t = $('rm-note-txt'); try{ t.focus(); t.setSelectionRange(t.value.length, t.value.length); }catch(e){}
    $('rm-annul').onclick = fermer;
    $('rm-note-ok').onclick = function(){
      if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
      var v = val('rm-note-txt'); if(v === String(r.note || '').trim()){ fermer(); return; }
      var m = moi(), b = this; b.disabled = true; b.textContent = 'Enregistrement…';
      ref(id).update({ note: v, notePar: m.nom, noteParId: m.id, noteLe: Date.now() }).then(function(){ fermer(); toast('📝 Note enregistrée'); })
        .catch(function(e){ b.disabled = false; b.textContent = 'Enregistrer'; toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
    };
  }
  // Toucher le badge du fût : changer le nombre de fûts du client.
  function ouvrirNb(id){
    var r = data[id]; if(!r) return;
    fenetre('<h2>🛢️ Nombre de fûts · ' + esc(nomAff(r)) + '</h2>'
      + '<div class="rm-aide">Combien de fûts Ramadan pour ce client ? Le compteur des ' + NB_FUTS + ' fûts se met à jour.</div>'
      + champ('rm-nb2', 'Nombre de fûts', 'number')
      + '<button type="button" class="rm-btn" id="rm-nb-ok">Enregistrer</button><button type="button" class="rm-btn g" id="rm-annul">Annuler</button>');
    var t = $('rm-nb2'); t.value = String(nbDe(r)); t.min = '1'; t.max = String(NB_FUTS); t.setAttribute('inputmode', 'numeric');
    $('rm-annul').onclick = fermer;
    $('rm-nb-ok').onclick = function(){
      if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
      var v = Math.max(1, Math.min(NB_FUTS, parseInt(val('rm-nb2'), 10) || 1)); if(v === nbDe(r)){ fermer(); return; }
      var b = this; b.disabled = true; b.textContent = 'Enregistrement…';
      ref(id).update({ nbFuts: v, nbFutsPar: moi().nom, nbFutsLe: Date.now() }).then(function(){ fermer(); toast('🛢️ ' + v + ' fût' + (v > 1 ? 's' : '')); })
        .catch(function(e){ b.disabled = false; b.textContent = 'Enregistrer'; toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
    };
  }
  function ouvrirEtape(id){
    var r = data[id]; if(!r) return;
    var auto = etapeAuto(r), cur = etapeDe(r);
    fenetre('<h2>' + esc(nomAff(r)) + '</h2><div class="rm-aide">L’étape avance toute seule quand le fût est remis (livraison de fûts) puis enregistré (collecte ou dépôt) avec le même numéro. Change-la à la main seulement si le numéro est différent.</div>'
      + ETAPES.map(function(x, i){ return '<button type="button" class="rm-btn' + (i === cur ? '' : ' g') + '" data-rm-choix="' + i + '"' + (i < auto ? ' disabled' : '') + '>' + x.ico + ' ' + esc(x.lib) + (i === cur ? ' ✓' : '') + '</button>'; }).join('')
      + '<button type="button" class="rm-btn g" id="rm-annul">Fermer</button>');
    $('rm-annul').onclick = fermer;
    Array.prototype.forEach.call(ov.querySelectorAll('[data-rm-choix]'), function(b){
      b.onclick = function(){
        var i = +b.getAttribute('data-rm-choix'), m = moi();
        ref(id).update({ etape: ETAPES[i].k, etapePar: m.nom, etapeLe: Date.now() }).then(function(){ fermer(); toast(ETAPES[i].ico + ' ' + ETAPES[i].lib); })
          .catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
      };
    });
  }
  // « Donner le fût vide » : ouvre « Vendre un fût » déjà rempli (nom, téléphone) avec « Offre Ramadan · offert » coché.
  function donner(id){
    var r = data[id]; if(!r) return;
    if(typeof window.depOuvrirVenteFut !== 'function'){ toast('⚠️ Écran des fûts indisponible.'); return; }
    try{ if(typeof window._depPeutCase === 'function' && !window._depPeutCase('futs')){ toast('⛔ Seul le bureau peut sortir un fût du stock : demande-lui.'); return; } }catch(e){}
    window.depOuvrirVenteFut(undefined, { ramadan: true });   // lots Ramadan seulement, fût offert (Cobey, 10/12/2026)
    if(!$('s-dep-fut-vente') || !$('s-dep-fut-vente').classList.contains('active')) return;   // pas de stock : le message est déjà affiché
    var mettre = function(i, v){ var x = $(i); if(x && v){ x.value = v; try{ x.dispatchEvent(new Event('input', { bubbles: true })); }catch(e){} } };
    mettre('ft-prenom', r.prenom); mettre('ft-nom', r.nom); mettre('ft-tel', r.tel);
    [['ft-adresse', r.adresse], ['ft-cp', r.cp], ['ft-ville', r.villeFr]].forEach(function(a){ var x = $(a[0]); if(x && a[1]) x.value = a[1]; });   // sans « input » : pas de suggestions qui s'ouvrent
    try{ var bk = document.querySelector('#s-dep-fut-vente .btn-back'); if(bk){ bk.onclick = function(){ window.depOuvrirEspaceRamadan(); }; bk.innerHTML = '&larr; Ramadan'; } }catch(e){}
  }
  // 10/12/2026 : « Envoyer à… » (discussion.js) — la carte reçue rouvre la case Ramadan sur ce client.
  function partager(id){
    var r = data[id]; if(!r || typeof window.dcPartager !== 'function') return;
    window.dcPartager({ k: 'ramadan', id: id, ico: '🌙', titre: 'Offre Ramadan · ' + nomAff(r), sous: placeTxt(placeDe(id)) + ' · ' + MOTS[etapeDe(r)] });
  }
  window._ramadanOuvrir = function(id){
    window.depOuvrirEspaceRamadan(); filtre = ''; rendre(true);
    setTimeout(function(){ var c = document.querySelector('[data-rm-carte="' + id + '"]'); if(!c){ toast('⚠️ Ce client n’est plus dans la liste.'); return; } c.scrollIntoView({ block: 'center' }); c.classList.add('dc-flash'); setTimeout(function(){ c.classList.remove('dc-flash'); }, 2500); }, 150);
  };
  /* 13/12/2026 — Cobey : « j'ai annulé le fût Ramadan du client qu'on a fait la collecte […] il est toujours inscrit ici ».
     Une inscription posée par le bouton « 🌙 Fût Ramadan offert » d'une fiche de collecte suit cette fiche : si la ligne offerte
     en est retirée (ou la fiche supprimée), l'inscription créée par le bouton part à la Corbeille ; une inscription déjà faite à la
     main revient simplement à son étape d'avant. Rien n'est fait tant que la collecte n'est pas chargée, ni dans les 2 minutes qui suivent le bouton. */
  var nettoyes = {};
  function lienFiche(r){
    if(!r || !r.collecteId || !r.clientId) return '';
    if(r.source === 'fiche_offert' || /^F[uû]t remis pendant la collecte/.test(r.note || '') && r.creeLe && r.creeLe === r.etapeLe && !r.offertAvant) return 'cree';
    if(r.offertFiche) return 'maj';
    return '';
  }
  function aLigneOfferte(c){
    return Array.isArray(c && c.colisDetail) && c.colisDetail.some(function(l){ return RE_ACHAT.test((l && l.nom) || '') && /ramadan/i.test((l && l.nom) || ''); });
  }
  function nettoyerOffertsRetires(){
    if(!pret()) return;
    var cp = window.clientsParCollecte || {};
    Object.keys(data || {}).forEach(function(id){
      var r = data[id], lien = lienFiche(r); if(!lien || nettoyes[id]) return;
      if(Date.now() - (+r.etapeLe || 0) < 120000) return;
      var cl = cp[r.collecteId]; if(!cl || !Object.keys(cl).length) return;   // collecte pas chargée : on ne sait pas
      var c = cl[r.clientId];
      if(c && aLigneOfferte(c)) return;
      nettoyes[id] = 1;
      if(lien === 'cree'){
        var copie = JSON.parse(JSON.stringify(r)); delete copie.id;
        try{ if(typeof window._depCorbeille === 'function') window._depCorbeille('ramadan', id, { titre: nomAff(r) + ' · ' + (r.tel || ''), sous: 'Offre Ramadan · fût offert annulé sur la fiche', conteneur: '', ecritures: [{ p: K + '/' + id, v: copie }] }); }catch(e){}
        ref(id).remove().catch(function(e){ nettoyes[id] = 0; console.error('ramadan : nettoyage', e); });
        // la fiche de collecte perd aussi sa marque Ramadan (si elle n'a plus aucune ligne de fût Ramadan)
        if(c && c.ramadan && !aLigneOfferte(c)){
          try{ c.ramadan = null; c.futLots = null; window.db.ref('dct/clients/' + r.collecteId + '/' + r.clientId).update({ ramadan: null, futLots: null }); }catch(e){}
        }
      } else {
        var av = r.offertAvant || {};
        ref(id).update({ etape: av.etape || null, etapePar: av.etapePar || null, etapeLe: av.etapeLe || null, offertAvant: null, offertFiche: null, collecteId: null, clientId: null })
          .catch(function(e){ nettoyes[id] = 0; console.error('ramadan : nettoyage', e); });
      }
    });
  }
  window._ramadanNettoyer = nettoyerOffertsRetires;
  function supprimer(id){
    var r = data[id]; if(!r || !pret()) return;
    if(!window.confirm('Désistement de ' + nomAff(r) + ' (' + (r.tel || '') + ') ? Il sort de la liste (Corbeille 30 jours) et le premier en attente prend sa place.\n\nSa fiche fût pas encore livrée part aussi à la Corbeille : le fût redevient libre.')) return;
    var copie = JSON.parse(JSON.stringify(r)); delete copie.id;
    try{ if(typeof window._depCorbeille === 'function') window._depCorbeille('ramadan', id, { titre: nomAff(r) + ' · ' + (r.tel || ''), sous: 'Offre Ramadan · désistement', conteneur: '', ecritures: [{ p: K + '/' + id, v: copie }] }); }catch(e){ console.error('ramadan : corbeille', e); }
    ref(id).remove().then(function(){
      try{ var u = user(); if(typeof addActivity === 'function') addActivity('🗑️', u.bg, '<strong style="color:' + (u.color || '#333') + '">' + esc(moi().nom) + '</strong> a retiré <strong>' + esc(nomAff(r)) + '</strong> de l’offre Ramadan (désistement)', "À l'instant"); }catch(e){}
      var rf = { n: 0, gardes: [] };
      try{ if(typeof window._depRetirerFichesDesiste === 'function') rf = window._depRetirerFichesDesiste(r.tel) || rf; }catch(e){ console.error('ramadan : fiche fût', e); }
      if(rf.gardes.length) toast('⚠️ Retiré de la liste. Fiche fût gardée (paiement ou colis) : ' + rf.gardes.join(', ') + ' — à voir dans Fûts.');
      else toast('🗑️ Retiré (Corbeille 30 jours)' + (rf.n ? ' · fiche fût aussi, le fût redevient libre' : ''));
    }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }

  document.addEventListener('change', function(e){
    if(e.target && e.target.id === 'rm-filtre'){ filtre = e.target.value; rendre(true); }
  });
  document.addEventListener('click', function(e){
    var t = e.target.closest ? e.target.closest('#rm-nouveau,#rm-carte,[data-rm-f],[data-rm-etape],[data-rm-suppr],[data-rm-donner],[data-rm-partage],[data-rm-note],[data-rm-nb],[data-rm-modif]') : null; if(!t) return;
    if(t.hasAttribute('data-rm-modif')) return ouvrirModif(t.getAttribute('data-rm-modif'));
    if(t.hasAttribute('data-rm-nb')) return ouvrirNb(t.getAttribute('data-rm-nb'));
    if(t.hasAttribute('data-rm-note')) return ouvrirNote(t.getAttribute('data-rm-note'));
    if(t.hasAttribute('data-rm-partage')) return partager(t.getAttribute('data-rm-partage'));
    if(t.hasAttribute('data-rm-donner')) return donner(t.getAttribute('data-rm-donner'));
    if(t.id === 'rm-nouveau') return ouvrirInscription();
    if(t.id === 'rm-carte') return ouvrirCarte();
    if(t.hasAttribute('data-rm-f')){ filtre = t.getAttribute('data-rm-f'); return rendre(true); }
    if(t.hasAttribute('data-rm-etape')) return ouvrirEtape(t.getAttribute('data-rm-etape'));
    if(t.hasAttribute('data-rm-suppr')) return supprimer(t.getAttribute('data-rm-suppr'));
  });

  /* ---------- carte des livraisons (Cobey / Abdoulaye, 11/12/2026) ----------
     « une carte où on voit tous les clients qui sont enregistrés ; il sélectionne, se crée une journée et fait la livraison ; ça crée son camion aussi ».
     Sur la carte : les clients qui ont un fût promis (pas en liste d'attente) et pas encore de journée de livraison — inscrits, ou déjà « À placer ». */
  var geo = {}, carteSel = {}, carteMap = null;
  function ficheAttente(r){
    try{
      var m = (window.clientsLiv || {})[window._depLivAttenteId || 'liv_attente'] || {};
      for(var id in m){ var c = m[id]; if(c && (memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel)) && aFutVendu(c) && (c.ramadan || (+c.creeLe || 0) >= (r.creeLe || 0) - 86400000)) return { id: id, c: c }; }
    }catch(e){}
    return null;
  }
  // Une fiche de fût dans une vraie livraison (pas « À placer ») pour ce numéro : le fût est déjà prévu dans une tournée.
  function ficheEnTournee(r){
    try{
      var cl = window.clientsLiv || {}, att = window._depLivAttenteId || 'liv_attente', depuis = (r.creeLe || 0) - 86400000;
      return Object.keys(cl).some(function(lid){ if(lid === att) return false; var m = cl[lid] || {};
        return Object.keys(m).some(function(id){ var c = m[id];
          return c && (memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel)) && aFutVendu(c) && (c.ramadan || (+c.creeLe || 0) >= depuis); }); });
    }catch(e){ return false; }
  }
  // 21/12/2026 — Cobey (Jean Pierre Joseph) : « on lui a livré un barigot Ramadan […] il voulait un autre barigot, Aminata lui a rajouté un barigot […]
  // où est le deuxième fût ? ». Fûts déjà couverts par des fiches (à placer, dans une journée, livrés, ou basculés en collecte / dépôt) pour ce numéro ;
  // si l'inscription en promet plus, le reste apparaît « À placer » (sa fiche est créée au placement, comme pour un nouvel inscrit).
  // 28/12/2026 — Cobey / Issyaka : une cliente Ramadan restait « À placer » alors qu'elle avait eu son fût et avait été ramassée le 13/12 : sa fiche
  // Ramadan dit « 2 Barigo » (pas « Achat d'un fût 270 L »), donc aucun fût n'était compté. Une fiche Ramadan qui a pris un fût dans
  // le stock (futLots) compte ces fûts-là, quel que soit le nom de la ligne.
  function futsLots(c){ var n = 0; if(c && c.ramadan && c.futLots && typeof c.futLots === 'object') Object.keys(c.futLots).forEach(function(k){ n += (parseInt(c.futLots[k], 10) || 0); }); return n; }
  function futsCouverts(r){
    var n = 0, depuis = (r.creeLe || 0) - 86400000, nbF = window._depNbFutsFiche;
    if(typeof nbF !== 'function') return 0;
    var voir = function(c){ if(c && typeof c === 'object' && (memeTel(c.tel, r.tel) || memeTel(c.tel2, r.tel)) && (c.ramadan || (+c.creeLe || 0) >= depuis)) n += nbF(c) || futsLots(c); };
    try{ var cl = window.clientsLiv || {}; Object.keys(cl).forEach(function(lid){ var m = cl[lid] || {}; Object.keys(m).forEach(function(id){ voir(m[id]); }); }); }catch(e){}
    try{ var cp = window.clientsParCollecte || {}; Object.keys(cp).forEach(function(col){ if(String(col).indexOf('liv_') === 0) return; var m = cp[col] || {}; Object.keys(m).forEach(function(id){ voir(m[id]); }); }); }catch(e){}
    try{ var dd = window.depotClients || {}; Object.keys(dd).forEach(function(id){ voir(dd[id]); }); }catch(e){}
    return n;
  }
  window._ramadanFutsCouverts = futsCouverts;
  // 28/12/2026 — pour l'assistant « Poser une question » (assistant.js) : les inscriptions et où en est chacune (lecture seule).
  window._ramadanResume = function(){
    return Object.keys(data || {}).map(function(id){ var r = data[id]; if(!r) return null;
      var s = {}; try{ s = suivi(r); }catch(e){}
      var cat = ''; try{ cat = categorie(r); }catch(e){}
      return { id: id, nom: nomAff(r), tel: r.tel || '', ville: r.villeFr || r.ville || '', nbFuts: r.nbFuts || 1, par: r.par || '', note: r.note || '',
               inscritLe: r.creeLe || 0, etape: cat, livre: s.livre || '', prevu: s.prevu || '', recupere: s.recup || '', departId: s.dep || '' };
    }).filter(Boolean);
  };
  function aLivrer(){
    return places().filter(function(x){ return !x.att; }).map(function(x){
      var r = x.r, fa = ficheAttente(r);
      if(fa) return { r: r, nb: (window._depNbFutsFiche ? window._depNbFutsFiche(fa.c) : 0) || x.nb, fiche: fa.id };
      var deja = futsCouverts(r);
      if(deja > 0 && x.nb > deja) return { r: r, nb: x.nb - deja, fiche: '', enPlus: true };   // fût(s) ajouté(s) après coup
      if(deja >= x.nb && etapeDe(r) === 0) return null;   // tous ses fûts sont déjà sur une fiche (ex. ligne « Barigo »)
      if(ficheEnTournee(r)) return null;   // déjà prévu dans une livraison (pas encore déposé) : pas une 2e fois
      if(etapeDe(r) === 0) return { r: r, nb: x.nb, fiche: '' };
      return null;
    }).filter(Boolean);
  }
  // Pour la tournée combinée (departs.js) : les inscrits qui attendent leur fût.
  window._ramadanALivrer = function(){
    return aLivrer().map(function(x){ var r = x.r; return { id: r.id || '', creeLe: r.creeLe || 0, prenom: r.prenom || '', nom: r.nom || '', nomAff: nomAff(r), tel: r.tel || '', adresse: r.adresse || '', cp: r.cp || '',
      ville: r.villeFr || r.ville || '', nb: x.nb, fiche: x.fiche || '', note: r.note || '', par: r.par || '' }; });
  };
  // 13/12/2026 — Cobey : « Ajouté par » d'un client Ramadan = la personne qui l'a INSCRIT sur la liste (pas celle qui l'a mis dans une tournée).
  window._ramadanSurListe = function(tel){ return liste().some(function(r){ return memeTel(r.tel, tel); }); };
  window._ramadanInscritPar = function(tel, tel2){
    var res = ''; Object.keys(data || {}).forEach(function(id){ var r = data[id]; if(!res && r && r.par && (memeTel(r.tel, tel) || (tel2 && memeTel(r.tel, tel2)))) res = r.par; });
    return res;
  };
  function cleGeo(r){ return [r.adresse || '', r.cp || '', r.villeFr || r.ville || ''].join('|').toLowerCase(); }
  function demain(){ var d = new Date(); d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ouvrirCarte(){
    var l = aLivrer();
    if(!l.length){ toast('Aucun client à livrer : tous ont déjà une journée (ou personne n’a de fût promis).'); return; }
    carteSel = {};
    var m = $('rm-carte-modal'); if(m) m.remove();
    m = document.createElement('div'); m.id = 'rm-carte-modal';
    m.innerHTML = '<div class="rmc-tete"><div><b>🌙 Livraisons Ramadan</b><small id="rmc-sous"></small></div><button type="button" id="rmc-fermer">✕ Fermer</button></div>'
      + '<div class="rmc-aide">👆 Touche les clients à livrer le même jour, puis « Créer la journée ».</div>'
      + '<div id="rmc-map"></div>'
      + '<div class="rmc-bas"><div id="rmc-total">Aucun client sélectionné</div>'
      +   '<div class="rmc-ligne"><input type="date" id="rmc-date" value="' + demain() + '"><button type="button" id="rmc-creer" disabled>🚚 Créer la journée</button></div>'
      +   '<div id="rmc-sans"></div></div>';
    document.body.appendChild(m);
    $('rmc-fermer').onclick = fermerCarte;
    $('rmc-creer').onclick = creerJournee;
    var go = function(){ if(window.L) dessinerCarte(l); else setTimeout(go, 150); };
    if(typeof window._chargerLeaflet === 'function') window._chargerLeaflet(go); else go();
  }
  function fermerCarte(){ var m = $('rm-carte-modal'); if(m) m.remove(); try{ if(carteMap) carteMap.remove(); }catch(e){} carteMap = null; }
  function icone(x){
    var on = !!carteSel[x.r.id];
    return window.L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 17],
      html: '<div class="rmc-pt' + (on ? ' on' : '') + '">' + (on ? '✓' : x.nb > 1 ? x.nb : '🛢️') + '</div>' });
  }
  var carteSans = [], cartePts = [];
  function poserPoint(x, lat, lng){
    var L = window.L, r = x.r;
    geo[cleGeo(r)] = [lat, lng]; x.lat = lat; x.lng = lng; cartePts.push(x);
    var mk = L.marker([lat, lng], { icon: icone(x) }).addTo(carteMap);
    mk.bindTooltip(esc(nomAff(r)) + (x.nb > 1 ? ' · ' + x.nb + ' fûts' : ''), { direction: 'top', offset: [0, -16] });
    mk.on('click', function(){ if(carteSel[r.id]) delete carteSel[r.id]; else carteSel[r.id] = x; mk.setIcon(icone(x)); majTotal(); });
    // 11/12/2026 — Cobey : « dans les collectes, on a un petit i à côté de chaque point » : le même, avec les infos du client.
    L.marker([lat, lng], { zIndexOffset: 500, icon: L.divIcon({ className: '', iconSize: [26, 26], iconAnchor: [-8, 30], html: '<div class="rmc-i">i</div>' }) })
      .addTo(carteMap).bindPopup('<div class="rmc-pop"><b>' + esc(nomAff(r)) + '</b>'
        + (r.tel ? '<div>📞 ' + esc(r.tel) + '</div>' : '')
        + (adrAff(r) ? '<div>📍 ' + esc(adrAff(r)) + '</div>' : '')
        + '<div>🛢️ ' + x.nb + ' fût' + (x.nb > 1 ? 's' : '') + (x.fiche ? ' · déjà « À placer »' : '') + '</div>'
        + (r.note ? '<div>📝 ' + esc(r.note) + '</div>' : '')
        + '<div class="rmc-par">Inscrit par ' + esc(r.par || '?') + ' le ' + esc(tsFr(r.creeLe)) + '</div></div>', { maxWidth: 240 });
    return mk;
  }
  function geocoder(r, cb){
    var k = cleGeo(r);
    if(!String(r.adresse || r.cp || '').trim()) return cb(null, null);
    if(geo[k]) return cb(geo[k][0], geo[k][1]);
    if(typeof window._geocodeAdresse !== 'function') return cb(null, null);
    window._geocodeAdresse([r.adresse, r.villeFr || r.ville].filter(Boolean).join(' '), r.cp || '', cb);
  }
  function majBasCarte(){
    var so = $('rmc-sous'); if(so) so.textContent = cartePts.length + ' client' + (cartePts.length > 1 ? 's' : '') + ' à livrer sur la carte';
    var sa = $('rmc-sans'); if(!sa) return;
    // 11/12/2026 — Cobey : « ok pour les sans adresse » : toucher le nom pour écrire son adresse ; le client arrive sur la carte.
    sa.innerHTML = carteSans.length ? '<b>📍 Adresse manquante ou introuvable (' + carteSans.length + ')</b> · touche un nom pour écrire l’adresse :<div class="rmc-sl">'
      + carteSans.map(function(x){ return '<button type="button" data-rmc-adr="' + esc(x.r.id) + '">' + esc(nomAff(x.r)) + ' ✏️</button>'; }).join('') + '</div>' : '';
    Array.prototype.forEach.call(sa.querySelectorAll('[data-rmc-adr]'), function(b){ b.onclick = function(){ ouvrirAdresse(b.getAttribute('data-rmc-adr')); }; });
  }
  function dessinerCarte(l){
    var el = $('rmc-map'); if(!el) return;
    var L = window.L;
    carteSans = []; cartePts = [];
    carteMap = L.map(el, { zoomControl: true }).setView([48.8566, 2.3522], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSM', maxZoom: 18 }).addTo(carteMap);
    L.marker([48.7739, 2.6158], { icon: L.divIcon({ className: '', iconAnchor: [40, 14], html: '<div class="rmc-dep">🚛 Émerainville</div>' }), zIndexOffset: -1000, interactive: false }).addTo(carteMap);
    var faits = 0;
    var fini = function(){
      if(++faits < l.length) return;
      majBasCarte();
      if(cartePts.length){ try{ carteMap.fitBounds(cartePts.map(function(x){ return [x.lat, x.lng]; }).concat([[48.7739, 2.6158]]), { padding: [40, 40] }); }catch(e){} }
    };
    l.forEach(function(x){
      geocoder(x.r, function(lat, lng){
        if(!carteMap) return;
        if(lat && lng) poserPoint(x, lat, lng); else carteSans.push(x);
        fini();
      });
    });
  }
  function ouvrirAdresse(id){
    var x = carteSans.filter(function(z){ return z.r.id === id; })[0]; if(!x) return;
    var r = data[id] || x.r;
    fenetre('<h2>📍 Adresse · ' + esc(nomAff(r)) + '</h2>'
      + (r.tel ? '<div class="rm-aide">📞 ' + esc(r.tel) + '</div>' : '')
      + champ('rm-adresse', 'Adresse', 'text', 'ex. 4 allée des Lilas') + champ('rm-cp', 'Code postal', 'text', 'ex. 77184') + champ('rm-ville', 'Ville', 'text', 'ex. Émerainville')
      + '<button type="button" class="rm-btn" id="rm-adr-ok">Enregistrer</button><button type="button" class="rm-btn g" id="rm-annul">Annuler</button>');
    $('rm-adresse').value = r.adresse || ''; $('rm-cp').value = r.cp || ''; $('rm-ville').value = r.villeFr || r.ville || '';
    try{ var cp = $('rm-cp'); cp.setAttribute('inputmode', 'numeric'); cp.maxLength = 5;
      if(typeof window._depAdresseAutocompleteInit === 'function') window._depAdresseAutocompleteInit('rm', 'rm-adresse');
      if(typeof window._depCpVilleInit === 'function') window._depCpVilleInit('rm'); }catch(e){}
    $('rm-annul').onclick = fermer;
    $('rm-adr-ok').onclick = function(){
      if(!pret()){ toast('⚠️ Connexion indisponible, réessaie.'); return; }
      var v = { adresse: val('rm-adresse'), cp: val('rm-cp'), villeFr: val('rm-ville') };
      if(!v.adresse && !v.cp){ toast('⚠️ Écris au moins l’adresse ou le code postal.'); return; }
      var b = this; b.disabled = true; b.textContent = 'Enregistrement…';
      var m = moi(); v.adressePar = m.nom; v.adresseLe = Date.now();
      ref(id).update(v).then(function(){
        fermer();
        Object.keys(v).forEach(function(k){ x.r[k] = v[k]; });
        geocoder(x.r, function(lat, lng){
          if(!carteMap) return;
          if(!(lat && lng)){ toast('⚠️ Adresse enregistrée, mais introuvable sur la carte : vérifie le code postal.'); return; }
          carteSans = carteSans.filter(function(z){ return z !== x; });
          poserPoint(x, lat, lng); majBasCarte();
          try{ carteMap.setView([lat, lng], Math.max(carteMap.getZoom(), 11)); }catch(e){}
          toast('📍 ' + nomAff(x.r) + ' est sur la carte');
        });
      }).catch(function(e){ b.disabled = false; b.textContent = 'Enregistrer'; toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
    };
  }
  function majTotal(){
    var ids = Object.keys(carteSel), nb = ids.reduce(function(t, i){ return t + carteSel[i].nb; }, 0);
    var e = $('rmc-total'); if(e) e.innerHTML = ids.length ? '<b>' + ids.length + ' client' + (ids.length > 1 ? 's' : '') + ' · ' + nb + ' fût' + (nb > 1 ? 's' : '') + '</b> : ' + ids.map(function(i){ return esc(nomAff(carteSel[i].r)); }).join(', ') : 'Aucun client sélectionné';
    var b = $('rmc-creer'); if(b) b.disabled = !ids.length;
  }
  function creerJournee(){
    var ids = Object.keys(carteSel); if(!ids.length) return;
    if(typeof window._depCreerJourneeRamadan !== 'function'){ toast('⚠️ Livraisons indisponibles, rouvre l’appli.'); return; }
    var date = val('rmc-date');
    var cl = ids.map(function(i){ var x = carteSel[i], r = x.r;
      return { prenom: r.prenom, nom: r.nom, tel: r.tel, adresse: r.adresse, cp: r.cp, ville: r.villeFr || r.ville, nb: x.nb, lat: x.lat, lng: x.lng, fiche: x.fiche, par: r.par || "" }; });
    var id = window._depCreerJourneeRamadan(date, cl, moi().nom);
    if(!id) return;
    fermerCarte();
    setTimeout(function(){ try{ window.depOuvrirLivraisonFuts(id); }catch(e){ console.error('ramadan: ouvrir livraison', e); } }, 80);
  }

  /* ---------- styles ---------- */
  var st = document.createElement('style');
  st.textContent = '.rm-tete{display:flex;gap:14px;align-items:center;background:linear-gradient(135deg,#2b1d5c,#4a2f8f);color:#fff;border-radius:20px;padding:16px 18px;margin-bottom:10px}'
    + '.rm-lune{font-size:34px}.rm-gros{font-size:30px;font-weight:800;line-height:1.05;letter-spacing:-.02em}.rm-gros.plein{color:#ffd166}.rm-sous{font-size:13px;opacity:.9}'
    + '.rm-barre{height:8px;border-radius:8px;background:rgba(74,47,143,.15);overflow:hidden;margin:0 2px 12px}.rm-barre span{display:block;height:100%;background:linear-gradient(90deg,#7a5cf0,#4a2f8f);border-radius:8px}'
    + '.rm-plein{background:#fff3e0;color:#a04800;border-radius:12px;padding:9px 12px;font-weight:700;font-size:13px;margin-bottom:10px}'
    + '#rm-carte-modal{position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column;font-family:var(--font,inherit)}'
    + '.rmc-tete{background:#2b1d5c;color:#fff;padding:12px 14px;padding-top:max(12px,env(safe-area-inset-top));display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none}'
    + '.rmc-tete b{display:block;font-size:15px}.rmc-tete small{display:block;font-size:11.5px;opacity:.85;margin-top:2px}'
    + '.rmc-tete button{background:rgba(255,255,255,.2);color:#fff;border:0;border-radius:8px;padding:8px 12px;font:700 13px var(--font,inherit)}'
    + '.rmc-aide{background:#ede7f6;color:#2b1d5c;font-size:12px;font-weight:700;padding:7px 14px;flex:none}'
    + '#rmc-map{flex:1;min-height:0}'
    + '.rmc-bas{flex:none;padding:10px 12px;padding-bottom:max(10px,env(safe-area-inset-bottom));border-top:2px solid #e3e3e3;max-height:34vh;overflow-y:auto;font-size:13px;color:#222;background:#fff}'
    + '.rmc-ligne{display:flex;gap:8px;margin:8px 0 4px}.rmc-ligne input{flex:1;min-width:0;padding:10px;border:1.5px solid #ccc;border-radius:10px;font:700 14px var(--font,inherit)}'
    + '.rmc-ligne button{flex:none;background:#1a7a40;color:#fff;border:0;border-radius:10px;padding:10px 14px;font:800 14px var(--font,inherit)}.rmc-ligne button:disabled{opacity:.4}'
    + '#rmc-sans{font-size:12px;color:#a04800;margin-top:4px}'
    + '.rmc-pt{width:30px;height:30px;border-radius:50%;background:#4a2f8f;color:#fff;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;font:800 14px/1 sans-serif}'
    + '.rmc-i{background:#546e7a;color:#fff;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);cursor:pointer;font-family:serif;font-style:italic}'
    + '.rmc-pop{font-size:12.5px;line-height:1.45;color:#333}.rmc-pop b{display:block;font-size:14px;color:#111;margin-bottom:2px}.rmc-par{font-size:11px;color:#888;margin-top:3px}'
    + '.rmc-sl{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.rmc-sl button{border:1.5px solid #e0b088;background:#fff7ef;color:#a04800;border-radius:999px;padding:6px 10px;font:700 12.5px var(--font,inherit)}'
    + '.rm-in:disabled{opacity:.55;background:#eee}'
    + '.rmc-pt.on{background:#1a7a40;transform:scale(1.15)}'
    + '.rmc-dep{background:#00c853;color:#003d00;border-radius:10px;padding:4px 10px;font-size:12px;font-weight:800;white-space:nowrap;border:2px solid #fff}'
    + '.rm-2b{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rm-2b .rm-nouveau{font-size:14px;padding:13px 8px}.rm-carte-b{background:#fff!important;color:#4a2f8f!important;box-shadow:inset 0 0 0 2px #4a2f8f}'
    + '.rm-nouveau{width:100%;padding:14px;border:0;border-radius:16px;background:#4a2f8f;color:#fff;font:800 15px var(--font,inherit);margin-bottom:12px;cursor:pointer}'
    + '.rm-select,#rm-filtre{display:block;width:100%;max-width:100%;margin:0 0 12px;font-weight:700;font-size:15px;padding:10px 12px}.rm-filtres{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.rm-filtres button{border:1.5px solid var(--border,#ddd);background:var(--white,#fff);color:var(--text,#222);border-radius:20px;padding:6px 11px;font:700 13px var(--font,inherit);cursor:pointer}.rm-filtres button.on{background:#4a2f8f;border-color:#4a2f8f;color:#fff}'
    + '.rm-carte{background:var(--white,#fff);border:1px solid var(--border,#e3e3e3);border-radius:18px;padding:12px 14px;margin-bottom:10px;box-shadow:0 1px 3px rgba(0,0,0,.05)}.rm-carte.att{opacity:.8;border-style:dashed}'
    + '.rm-l1{display:flex;gap:12px;align-items:center;font-size:16px}.rm-nom{min-width:0;flex:1;text-align:left;border:0;background:none;padding:4px 0;font:800 16px var(--font,inherit);color:inherit;cursor:pointer}.rm-nom i{font-style:normal;font-size:13px;opacity:.6}.rm-rang{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:54px;height:54px;background:#4a2f8f;color:#fff;font-weight:800;border-radius:14px;line-height:1;padding:0 4px}.rm-rang b{font-size:22px}.rm-rang small{font-size:9px;opacity:.85;letter-spacing:.04em}button.rm-rang{border:0;font-family:inherit;cursor:pointer}.rm-rang.multi{min-width:64px}.rm-rang.multi b{font-size:17px}.att .rm-rang{background:#e9e9e9;color:#555}'
    + '.rm-tel{font-size:13.5px;margin:4px 0 8px;color:var(--text2,#444)}'
    + '.rm-etapes{display:flex;align-items:flex-start;margin:6px 0 6px}.rm-st{display:flex;flex-direction:column;align-items:center;gap:3px;width:58px;flex:none}.rm-st small{font-size:10.5px;font-weight:700;color:var(--text3,#888);white-space:nowrap}.rm-st.on small{color:#4a2f8f}.rm-etapes i{flex:1;height:2px;background:var(--border,#ddd);margin:15px -10px 0}.rm-pt{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;background:#f1f1f1;filter:grayscale(1);opacity:.55}.rm-pt.on{background:#ede7fb;filter:none;opacity:1;box-shadow:0 0 0 2px #7a5cf0}'
    + '.rm-suivi{font-size:13px;font-weight:700;color:#0a5c35;background:#e8f5ee;border-radius:8px;padding:5px 9px;margin-top:6px}'
    + '.rm-ou{background:var(--white,#fff);border:1.5px solid var(--border,#ddd);border-radius:14px;padding:10px;margin:0 0 12px}.rm-ou-t{font-size:12px;font-weight:800;color:var(--text3,#667);margin:0 2px 8px}'
    + '.rm-ou-g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.rm-ou-c{border:0;border-radius:10px;background:#f3f0fb;padding:8px 2px;cursor:pointer;font:inherit;color:inherit;min-height:56px}'
    + '.rm-ou-c b{display:block;font-size:20px;font-weight:900;color:#4a2f8f}.rm-ou-c span{display:block;font-size:10.5px;font-weight:800;color:var(--text3,#667);line-height:1.2}.rm-ou-c.on{background:#4a2f8f}.rm-ou-c.on b,.rm-ou-c.on span{color:#fff}'
    + '.rm-et{font-weight:800;font-size:13.5px;color:#4a2f8f}.rm-et.e3{color:#0a7a45}.att .rm-et{color:#888}'
    + '.rm-note{display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px;width:100%;box-sizing:border-box;text-align:left;border:0;font:600 13px var(--font,inherit);color:inherit;background:var(--bg,#f6f6f6);border-radius:10px;padding:7px 10px;margin-top:6px;cursor:pointer}'
    + '.rm-note span{flex:1;min-width:0;white-space:pre-wrap;word-break:break-word}.rm-note i{font-style:normal;flex:none}.rm-note small{flex-basis:100%;font-size:11px;color:var(--text3,#888);font-weight:600}'
    + '.rm-note.vide{color:#4a2f8f;font-weight:700;background:transparent;border:1.5px dashed rgba(74,47,143,.35)}'
    + '.rm-l3{font-size:12px;color:var(--text3,#777);margin-top:8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}'
    + '.rm-bts{display:flex;gap:8px;margin-top:10px}.rm-bts .rm-btn{margin:0;padding:9px;font-size:13px}'
    + '.rm-vide{text-align:center;color:var(--text3,#888);padding:26px 10px;font-size:14px}'
    + '.rm-ov{position:fixed;inset:0;z-index:100001;background:rgba(10,20,15,.55);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}'
    + '.rm-pop{background:var(--white,#fff);color:var(--text,#14211b);border-radius:20px;padding:18px;width:100%;max-width:420px;max-height:94vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35)}'
    + '.rm-pop h2{font-size:18px;margin:0 0 6px;font-weight:800}.rm-aide{font-size:12.5px;color:var(--text2,#55675E);margin:6px 0}.rm-alerte{background:#fff3e0;color:#b45a00;border-radius:10px;padding:8px 10px;margin:8px 0;font-weight:700;font-size:13px}'
    + '.rm-lb{display:block;font-weight:800;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--text2,#55675E);margin:12px 0 4px}'
    + '.rm-in{width:100%;box-sizing:border-box;padding:11px;border-radius:12px;border:1.5px solid var(--border,#ddd);font:600 16px var(--font,inherit);background:var(--white,#fff);color:inherit}'
    + '.rm-btn{display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:14px;background:#4a2f8f;color:#fff;font:800 14.5px var(--font,inherit);cursor:pointer}.rm-btn.g{background:var(--bg,#f1f1f1);color:var(--text,#222)}.rm-btn:disabled{opacity:.45}';
  document.head.appendChild(st);
})();
