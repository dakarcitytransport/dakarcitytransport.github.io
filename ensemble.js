/* ═══════════════════════════════════════════════════════════════════════
   TRAVAILLER ENSEMBLE — pendant un appel (12/12/2026)
   Cobey : « lorsque je fais un appel avec un collaborateur, c'est possible qu'on se partage notre écran pour qu'on
   puisse manipuler l'application à deux […] lui il peut ajouter quelque chose et moi aussi, et je le vois en instant T »
   puis « pour que […] Issaka il voit ce que je fais et où est-ce que je veux appuyer ».

   Ce n'est pas un partage d'écran (l'iPhone ne le permet pas aux applis web) : chacun reste sur SON téléphone, avec
   SON profil (ses modifications sont à son nom), et l'appli recopie chez les autres :
     1. l'écran du « meneur » (le même client, la même collecte…) et sa position dans la page ;
     2. le doigt de chacun : un rond de couleur avec son prénom là où il touche, une onde quand il appuie ;
     3. ce que chacun tape dans les cases d'un formulaire, lettre par lettre, avec « X écrit… ».
   13/12/2026 : dans les DEUX sens — celui qui bouge, l'autre le suit (plus de « Prendre la main ») ; si les deux touchent en même
   temps, le geste le plus récent gagne. Tous les écrans, onglets, cartes et fenêtres sont suivis (voir « 1. le même écran »).
   Chacun peut enregistrer, mais pas dans les 5 s qui suivent l'« Enregistrer / Valider » de l'autre (pas de client créé deux fois).

   Données : dct_appels/<id>/ens = { actif, meneur, par, le, ok:{ID:true},
                                     ecran:{ sid, pas, l, col, m, de, t, sig }, enreg:{ de, t }, defil:{ f, t },
                                     doigts:{ ID:{ s, fx, fy, tap, t } }, champs:{ <id du champ>:{ v, de, t } } }
   Tout est effacé quand on arrête ou quand l'appel se termine (appels.js). Écrans suivis : ceux qu'on peut déjà
   « Envoyer à… » (fiche client, facture, container, collecte, tournée, devis), le formulaire « Nouveau client »
   d'une collecte et l'accueil. Ailleurs, l'autre voit « écran pas encore suivi ».
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  function api(){ return window._dcApi || null; }
  function $(id){ return document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(m){ try{ showToastNew(m); }catch(e){} }
  function db(){ return window.db; }
  function moi(){ var a = api(); return a ? a.moi() : ''; }
  function TS(){ try{ return firebase.database.ServerValue.TIMESTAMP; }catch(e){ return Date.now(); } }
  function maint(){ var a = api(); return a ? a.maintenant() : Date.now(); }
  function couleur(id){ var c = (api() && api().collab(id)) || {}; return c.color || '#0A84FF'; }
  function prenom(id){ var a = api(); return a ? String(a.nomDe(id) || id).split(' ')[0] : id; }

  var appelId = null, ref = null, ens = null, refuse = {}, applique = '', dernierEcran = '', defilVu = 0, dernierMeneur = null;
  function actif(){ return !!(ens && ens.actif && appelId && (ens.ok || {})[moi()]); }
  // 13/12/2026 — plus de « meneur » fixe : celui qui bouge, l'autre le suit (dans les deux sens). ens.meneur = le dernier qui a bougé.
  function meneur(){ return actif() && ens.meneur === moi(); }
  function chemin(){ return 'dct_appels/' + appelId + '/ens'; }

  /* ---------- suivre l'appel en cours ---------- */
  setInterval(function(){
    var a = typeof window._apAppel === 'function' ? window._apAppel() : null;
    var id = a && a.rejoint ? a.id : null;
    if(id === appelId) return;
    if(ref){ try{ ref.off(); }catch(e){} ref = null; }
    appelId = id; ens = null; refuse = {}; applique = ''; dernierEcran = ''; appliqueSig = '';
    nettoyer();
    if(!id || !db()) return;
    ref = db().ref(chemin());
    ref.on('value', function(s){ ens = s.val(); majEns(); });
  }, 700);

  window._ensDemarrer = function(){
    if(!appelId || !db()){ toast('Attends que l’appel soit établi.'); return; }
    var o = {}; o[moi()] = true;
    db().ref(chemin()).set({ actif: true, meneur: moi(), par: moi(), le: TS(), ok: o });
    dernierEcran = ''; publierEcran(true);
    toast('🤝 Demande envoyée : l’autre va suivre ton écran.');
  };
  function arreter(){ if(appelId && db()) db().ref(chemin()).remove(); }

  /* ---------- ce qui change dans la base ---------- */
  function majEns(){
    var A = api(); if(!A) return;
    if(!ens || !ens.actif){ nettoyer(); return; }
    var ok = ens.ok || {};
    if(!ok[moi()]){
      if(!refuse[ens.le] && !$('ens-invit')) invitation();
      return;
    }
    var inv = $('ens-invit'); if(inv) inv.remove();
    bandeau();
    suivreEcran(); suivreDefil();
    doigts();
    champs();
  }
  function invitation(){
    var A = api(), d = document.createElement('div'); d.className = 'dc-voile'; d.id = 'ens-invit';
    d.innerHTML = '<div class="dc-feuille" role="dialog"><h3>🤝 ' + esc(prenom(ens.par)) + ' veut travailler avec toi</h3>'
      + '<div class="ens-txt">Ton téléphone va suivre son écran. Vous verrez chacun le doigt de l’autre et ce qu’il tape. Chacun garde son profil.</div>'
      + '<button type="button" class="ens-gros" data-ens="oui">Accepter</button><button type="button" class="dc-annul" data-ens="non">Non merci</button></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function(e){
      var b = e.target.closest('[data-ens]'); if(!b) return;
      var le = ens && ens.le; d.remove();
      if(b.getAttribute('data-ens') === 'oui'){ db().ref(chemin() + '/ok/' + moi()).set(true); if(window._apReduire) window._apReduire(); }
      else refuse[le] = true;
    });
  }
  function bandeau(){
    var A = api(), b = $('ens-band');
    if(!b){
      b = document.createElement('div'); b.id = 'ens-band'; b.className = 'ens-band';
      document.body.appendChild(b);
      document.documentElement.classList.add('ens-on');
      b.addEventListener('click', function(e){
        var x = e.target.closest('[data-ens-b]'); if(!x) return;
        var q = x.getAttribute('data-ens-b');
        if(q === 'stop') arreter();
      });
    }
    var autres = Object.keys(ens.ok || {}).filter(function(id){ return id !== moi(); });
    var txt = autres.length ? 'Ensemble avec ' + autres.map(prenom).join(', ') : 'En attente de l’autre…';
    if(nonSuiviDe) txt = prenom(nonSuiviDe) + ' est sur un écran pas encore suivi';
    var h = '<span class="ens-pt"></span><span class="ens-t">' + esc(txt) + '</span>'
      + '<button type="button" data-ens-b="stop">Arrêter</button>';
    if(b.getAttribute('data-h') !== h){ b.setAttribute('data-h', h); b.innerHTML = h; }
  }
  function nettoyer(){
    var b = $('ens-band'); if(b) b.remove();
    var i = $('ens-invit'); if(i) i.remove();
    document.documentElement.classList.remove('ens-on');
    [].forEach.call(document.querySelectorAll('.ens-doigt,.ens-tag'), function(x){ x.remove(); });
    vusChamps = {};
  }

  /* ---------- 1. le même écran ---------- */
  /* 13/12/2026 — Cobey : « lui, comme il allait par exemple dans une carte, moi, ça restait sur la page d'avant […] Il faut que
     ce soit fluide des deux côtés ». Avant, seuls une dizaine d'écrans étaient suivis. Maintenant, l'appli note COMMENT on arrive
     à chaque écran : les fonctions qui ouvrent quelque chose (écran, onglet, carte, fenêtre : ouvrir…, depOuvrir…, open…, goTo,
     …Onglet, switch…), avec leurs paramètres ; à défaut, le bouton touché lui-même (jamais un bouton qui enregistre ou supprime).
     L'autre téléphone refait les mêmes gestes. Ça marche dans les deux sens : celui qui bouge, l'autre le suit. */
  function ecranActif(){ var a = document.querySelector('.screen.active'); return a ? a.id : ''; }
  function fenetresOuvertes(){ return [].map.call(document.querySelectorAll('.modal-overlay.show[id]'), function(x){ return x.id; }).sort(); }
  var OUVRE = /^(_?ouvrir|depOuvrir|open|_?afficher|depAfficher|voir|depVoir|_?fermer|depFermer|closeModal$|goTo$|goBack$|retour|depRetour|switch|setTab|showAdminTab$|depChoisirPaysClient$|depEntrerLivraison$|depSortirLivraison$)|Onglet$|Tab$/;
  var JAMAIS = /^open$|^show(Directory|Open|Save)|Picker|Toast|Suggestion|Photo|PDF|Scan|Impression|Etiquette$|Pin|Protege|Confirm|Delete|Suppression|^render|Discussion|InterfaceMamadou|_ens|^_ap|^_dc/;
  var DANGER = /enregistr|valid|suppr|effac|confirm|envoy|payer|versement|cr[ée]er|sauv|annuler|archiv|bascul|termin|d[ée]connex|raccroch|imprim|partag|fusion|placer/i;
  var pas = [], pasSid = '', prof = 0, tRejeu = 0, tDebutSuivi = 0, enCours = false, fnDepuisClic = false, appliqueSig = '', nonSuiviDe = '';
  var tToucher = 0, tToucherSrv = 0, tMaPub = 0;
  document.addEventListener('pointerdown', function(e){ if(!dansNous(e.target)){ tToucher = Date.now(); tToucherSrv = maint(); } }, true);
  // Un geste est à MOI si mon doigt a touché l'écran (moins de 3 s) APRÈS le dernier geste recopié de l'autre.
  function enRejeu(){ return enCours || tToucher <= tRejeu; }
  function geste(){ return Date.now() - tToucher < 3000 && !enRejeu(); }
  function argsOk(args){
    var a = []; for(var i = 0; i < args.length; i++){
      var x = args[i], t = typeof x;
      if(x == null || t === 'string' || t === 'number' || t === 'boolean') a.push(x === undefined ? null : x);
      else if(x && x.nodeType === 1){ var c = cheminDe(x); if(!c) return null; a.push({ el: c }); }          // le bouton touché (this)
      else if(x && typeof x.preventDefault === 'function' && x.target){ var c2 = cheminDe(x.currentTarget && x.currentTarget.nodeType === 1 ? x.currentTarget : x.target); if(!c2) return null; a.push({ ev: c2 }); }
      else return null;
    }
    while(a.length && a[a.length - 1] === null) a.pop();
    return a;
  }
  function noter(pasX, avant, avantM){
    var apres = ecranActif();
    if(apres !== avant || !pas.length || pasSid !== apres){ pas = [pasX]; pasSid = apres; }
    else {
      var d = pas[pas.length - 1];
      if(JSON.stringify(d) !== JSON.stringify(pasX)) pas.push(pasX);
      if(pas.length > 10) pas = [pas[0]].concat(pas.slice(-9));
    }
    publierBientot();
    // un écran qui s'ouvre un peu plus tard (après une lecture de la base…) : le geste devient celui de ce nouvel écran
    setTimeout(function(){ var e2 = ecranActif(); if(e2 !== pasSid && e2 !== avant){ pas = [pasX]; pasSid = e2; publierBientot(); } }, 450);
  }
  function envelopper(){
    Object.keys(window).forEach(function(k){
      if(!OUVRE.test(k) || JAMAIS.test(k)) return;
      var f; try{ f = window[k]; }catch(e){ return; }
      if(typeof f !== 'function' || f._ensW) return;
      var g = function(){
        if(prof > 0 || !geste()) return f.apply(this, arguments);
        var avant = ecranActif(), a = argsOk(arguments);
        prof++;
        try{ return f.apply(this, arguments); }
        finally{
          prof--;
          if(a){ fnDepuisClic = true; try{ noter({ f: k, a: a }, avant); }catch(e){} }
        }
      };
      try{ Object.keys(f).forEach(function(q){ g[q] = f[q]; }); }catch(e){}   // garder les marqueurs posés par l'appli (ex. « déjà greffé »)
      g._ensW = true; g._ensOrig = f;
      try{ window[k] = g; }catch(e){}
    });
  }
  envelopper(); setInterval(envelopper, 2000);
  // le bouton touché, quand aucune fonction d'ouverture n'a été notée (et jamais un bouton qui enregistre)
  document.addEventListener('click', function(e){
    if(enRejeu() || dansNous(e.target)) return;
    var el = e.target.closest ? e.target.closest('button,a,[onclick],.btn,[role="button"],.screen [data-id],li,.card') : null; if(!el) return;
    var txt = String(el.textContent || '').slice(0, 80) + ' ' + (el.getAttribute('onclick') || '');
    if(DANGER.test(txt)) return;
    var chemin0 = cheminDe(el); if(!chemin0) return;
    var avant = ecranActif(), avantM = fenetresOuvertes().join(','); fnDepuisClic = false;
    setTimeout(function(){
      if(fnDepuisClic || enRejeu()) return;
      if(ecranActif() !== avant || fenetresOuvertes().join(',') !== avantM){ noterClic(chemin0, avant); }
    }, 350);
  }, true);
  function noterClic(c, avant){
    var apres = ecranActif(), x = { c: c };
    if(apres !== avant){ pas = [x]; pasSid = apres; } else { pas.push(x); if(pas.length > 10) pas = [pas[0]].concat(pas.slice(-9)); }
    publierBientot();
  }
  function etatEcran(){
    var A = api(), sid = ecranActif(); if(!A || !sid) return null;
    var e = { sid: sid };
    if(pasSid === sid && pas.length) e.pas = pas.slice();
    var l = null; try{ l = A.lienEcran(sid); }catch(x){}
    if(l) e.l = l;
    if(window.currentCollecteId) e.col = String(window.currentCollecteId);
    if(sid === 's-discussion' || (!e.pas && !e.l && sid !== 's-espaces')) e.nonSuivi = true;
    e.m = fenetresOuvertes();
    return e;
  }
  var tPub = null;
  function publierBientot(){ clearTimeout(tPub); tPub = setTimeout(function(){ publierEcran(); }, 30); }
  function publierEcran(force){
    if(!actif()) return;
    if(!force && !geste()) return;          // on ne publie que ce que MON doigt a fait (pas ce qu'on vient de recopier)
    var e = etatEcran(); if(!e) return;
    var sig = JSON.stringify(e); if(sig === dernierEcran && !force) return;
    var ancien = dernierEcran ? JSON.parse(dernierEcran) : null;
    dernierEcran = sig; e.de = moi(); e.t = maint(); e.sig = moi() + '@' + e.t; tMaPub = e.t;
    var u = { ecran: e, meneur: moi() };
    if(!ancien || ancien.sid !== e.sid || JSON.stringify(ancien.l || '') !== JSON.stringify(e.l || '')) u.champs = null;   // nouvel écran : cases vides
    appliqueSig = e.sig;
    db().ref(chemin()).update(u);
  }
  setInterval(function(){ publierEcran(); }, 250);
  setInterval(function(){
    var g = window.goTo; if(typeof g !== 'function' || g._ensP) return;
    var h = function(){ var r = g.apply(this, arguments); if(geste()){ setTimeout(publierEcran, 20); setTimeout(publierEcran, 250); } return r; };
    try{ Object.keys(g).forEach(function(q){ h[q] = g[q]; }); }catch(e){}
    h._ensP = true; window.goTo = h;
  }, 1000);
  function cle(e){ if(!e) return ''; return JSON.stringify({ sid: e.sid, pas: e.pas || null, l: e.l || null }); }
  function memes(a, b){ return JSON.stringify(a) === JSON.stringify(b); }
  function faire(x){
    if(x.f){
      var f = window[x.f]; if(typeof f !== 'function') return;
      var args = (x.a || []).map(function(v){
        if(v && typeof v === 'object' && (v.el || v.ev)){
          var el = null; try{ el = document.querySelector(v.el || v.ev); }catch(e){}
          if(v.el) return el;
          return { target: el, currentTarget: el, preventDefault: function(){}, stopPropagation: function(){} };
        }
        return v;
      });
      (f._ensOrig || f).apply(window, args); return;
    }
    if(x.c){ var el = null; try{ el = document.querySelector(x.c); }catch(e){} if(el && el.getClientRects().length) el.click(); }
  }
  function suite(liste, fin){
    var i = 0, debut = Math.max(tRejeu, tDebutSuivi);
    (function un(){
      if(tToucher > debut) return;                      // j'ai touché l'écran entre-temps : c'est moi qui mène, on arrête de recopier
      debut = Date.now();
      if(i >= liste.length){ fin && fin(); return; }
      enCours = true; tRejeu = Date.now();
      try{ faire(liste[i]); }catch(e){ console.error('ensemble : refaire', liste[i], e); }
      enCours = false; tRejeu = Date.now();
      i++; setTimeout(un, 140);
    })();
  }
  function suivreEcran(){
    var A = api(), e = ens && ens.ecran; if(!A || !e) return;
    if(e.de === moi()){ nonSuiviDe = ''; return; }
    if(Date.now() - tToucher > 3000) fenetres(e);   // jamais pendant que je touche moi-même l'écran (ma fenêtre vient de s'ouvrir)
    if(e.sig && e.sig === appliqueSig) return;
    /* Les deux touchent presque en même temps : le geste le plus récent gagne (sinon chacun suivrait l'autre et ils se croiseraient).
       Si j'ai touché après lui sans changer d'écran, on le suit quand même un instant après. */
    var tE = +e.t || 0;
    if(tE && (tMaPub > tE || tToucherSrv > tE)){
      if(tMaPub <= tE){ clearTimeout(suivreEcran._t); suivreEcran._t = setTimeout(function(){ if(ens && ens.ecran && ens.ecran.sig === e.sig && tMaPub <= tE){ tToucherSrv = 0; suivreEcran(); } }, 900); }
      return;
    }
    appliqueSig = e.sig || ''; tDebutSuivi = Date.now();
    if(e.nonSuivi){ nonSuiviDe = e.de || ''; bandeau(); return; }
    nonSuiviDe = ''; bandeau();
    var lst = e.pas ? Object.keys(e.pas).map(function(k){ return e.pas[k]; }) : [];   // Firebase peut rendre la liste en objet
    lst.forEach(function(x){ if(x && x.a && !Array.isArray(x.a)) x.a = Object.keys(x.a).map(function(k){ return x.a[k]; }); });
    tRejeu = Date.now();
    var fin = function(){
      tRejeu = Date.now();
      pas = lst.slice(); pasSid = e.sid; dernierEcran = '';
      setTimeout(function(){ fenetres(e); if(ecranActif() !== e.sid){ nonSuiviDe = e.de || ''; bandeau(); } }, 350);
    };
    try{
      var cur = ecranActif();
      // déjà sur le même écran, avec le début des mêmes gestes : on ne refait que les nouveaux (onglet, fenêtre…)
      if(cur === e.sid && pasSid === cur && pas.length && lst.length >= pas.length && memes(pas, lst.slice(0, pas.length))){ suite(lst.slice(pas.length), fin); return; }
      if(e.l && A.permis(e.l)){
        if(tToucher > tDebutSuivi) return;
        enCours = true; tRejeu = Date.now(); try{ A.ouvrirLien(e.l); }finally{ enCours = false; tRejeu = Date.now(); }
        setTimeout(function(){ suite(ecranActif() === e.sid ? lst.slice(1) : lst, fin); }, 300);
        return;
      }
      if(e.l && !A.permis(e.l)){ toast('⛔ ' + prenom(e.de) + ' est sur un écran réservé.'); return; }
      if(lst.length){
        if(e.col && String(window.currentCollecteId) !== e.col && typeof ouvrirCollecte === 'function'
           && (window.collectes || []).some(function(c){ return c && String(c.id) === e.col; }) && lst[0].f !== 'depOuvrirEspaceCollecte'){
          enCours = true; try{ (ouvrirCollecte._ensOrig || ouvrirCollecte)(e.col); }catch(x){} enCours = false; tRejeu = Date.now();
        }
        setTimeout(function(){ suite(lst, fin); }, 60);
        return;
      }
      if(e.sid === 's-espaces'){ enCours = true; try{ goTo('s-espaces'); depRenderEspaces(); }catch(x){} enCours = false; fin(); }
    }catch(x){ console.error('ensemble : suivre', x); }
  }
  function fenetres(e){
    var garder = e.m ? Object.keys(e.m).map(function(k){ return e.m[k]; }) : [];   // Firebase peut rendre la liste en objet
    [].forEach.call(document.querySelectorAll('.modal-overlay.show[id]'), function(x){ if(garder.indexOf(x.id) < 0) x.classList.remove('show'); });
    // une fenêtre ouverte chez l'autre (un peu après l'écran) et prête chez moi : on la montre aussi
    garder.forEach(function(id){ var x = $(id); if(x && x.classList.contains('modal-overlay') && !x.classList.contains('show')) x.classList.add('show'); });
  }
  // le défilement de la page du meneur
  function scroller(){ var a = document.querySelector('.screen.active'); return a ? a.querySelector('.content') : null; }
  /* 12/12/2026 — Cobey : « je veux que ce soit comme un partage d'écran, mais en direct ».
     Le défilement part toutes les 60 ms pendant qu'on glisse, PLUS la position finale ; il est repéré sur l'élément
     tout en haut de l'écran (même endroit chez l'autre, même si son iPhone n'a pas la même taille). */
  var tDefil = 0, tFinDefil = null;
  function envoyerDefil(){
    var c = scroller(); if(!c || !actif() || enRejeu() || Date.now() - tToucher > 2500) return;   // seulement MON doigt
    var max = c.scrollHeight - c.clientHeight, r = c.getBoundingClientRect(), d = { f: max > 0 ? c.scrollTop / max : 0, t: Date.now(), de: moi() };
    try{
      var el = document.elementFromPoint(r.left + Math.min(40, r.width / 2), r.top + 6);
      if(el && c.contains(el) && el !== c){
        while(el.parentElement && el.parentElement !== c && el.getBoundingClientRect().height < 24) el = el.parentElement;
        var s = cheminDe(el); if(s){ d.s = s; d.o = Math.round(r.top - el.getBoundingClientRect().top); }
      }
    }catch(e){}
    if(c.scrollTop <= 0) { d.f = 0; delete d.s; }
    if(max > 0 && c.scrollTop >= max - 1){ d.f = 1; delete d.s; }
    db().ref(chemin() + '/defil').set(d);
  }
  document.addEventListener('scroll', function(e){
    if(!actif() || enRejeu() || Date.now() - tToucher > 2500) return;
    var c = scroller(); if(!c || e.target !== c) return;
    clearTimeout(tFinDefil); tFinDefil = setTimeout(envoyerDefil, 90);   // la position où l'on s'arrête part toujours
    var n = Date.now(); if(n - tDefil < 60) return; tDefil = n;
    envoyerDefil();
  }, true);
  function suivreDefil(){
    if(!actif() || !ens.defil || ens.defil.t === defilVu || ens.defil.de === moi() || Date.now() - tToucher < 1200) return;
    var d = ens.defil, c = scroller(); if(!c) return;
    defilVu = d.t;
    var el = null; if(d.s){ try{ el = document.querySelector(d.s); }catch(e){} }
    if(el && c.contains(el)) c.scrollTop += el.getBoundingClientRect().top - c.getBoundingClientRect().top + (+d.o || 0);
    else c.scrollTop = (c.scrollHeight - c.clientHeight) * (+d.f || 0);
  }

  /* ---------- 2. le doigt de chacun ---------- */
  function dansNous(el){ return !!(el && el.closest && el.closest('#ens-band,#ens-invit,.ens-doigt,.ap-ecran,.ap-bulle,.dc-voile')); }
  function cheminDe(el){
    var parts = [];
    while(el && el.nodeType === 1 && el !== document.body){
      if(el.id){ parts.unshift('#' + CSS.escape(el.id)); return parts.join(' > '); }
      var p = el.parentElement; if(!p) break;
      parts.unshift(':nth-child(' + (Array.prototype.indexOf.call(p.children, el) + 1) + ')');
      el = p;
    }
    return null;
  }
  var tDoigt = 0, depart = null;
  function envoyerDoigt(ev, tap){
    if(!actif()) return;
    var el = ev.target; if(dansNous(el)) return;
    var x = ev.clientX, y = ev.clientY;
    if(el && el.nodeType === 1 && (el.tagName === 'svg' || el.closest('svg'))) el = el.closest('button,a,[id],div') || el;
    var s = cheminDe(el); if(!s) return;
    var r = el.getBoundingClientRect();
    var d = { s: s, fx: r.width ? (x - r.left) / r.width : .5, fy: r.height ? (y - r.top) / r.height : .5, tap: !!tap, t: Date.now() };
    db().ref(chemin() + '/doigts/' + moi()).set(d);
  }
  document.addEventListener('pointerdown', function(e){ depart = { x: e.clientX, y: e.clientY }; tDoigt = Date.now(); envoyerDoigt(e, false); }, true);
  document.addEventListener('pointermove', function(e){ if(!depart) return; var n = Date.now(); if(n - tDoigt < 120) return; tDoigt = n; envoyerDoigt(e, false); }, true);
  document.addEventListener('pointerup', function(e){ var tap = depart && Math.abs(e.clientX - depart.x) < 12 && Math.abs(e.clientY - depart.y) < 12; depart = null; envoyerDoigt(e, tap); }, true);
  var tapsVus = {};
  function doigts(){
    var D = (actif() && ens.doigts) || {}, n = Date.now();
    Object.keys(D).forEach(function(id){
      if(id === moi() || !(ens.ok || {})[id]) return;
      var d = D[id], el = null; try{ el = document.querySelector(d.s); }catch(e){}
      var dot = document.querySelector('.ens-doigt[data-id="' + id + '"]');
      if(!el || n - (+d.t || 0) > 4000 || el.getClientRects().length === 0){ if(dot) dot.classList.remove('on'); return; }
      if(!dot){
        dot = document.createElement('div'); dot.className = 'ens-doigt'; dot.setAttribute('data-id', id);
        dot.style.setProperty('--c', couleur(id)); dot.innerHTML = '<b>' + esc(prenom(id)) + '</b>';
        document.body.appendChild(dot);
      }
      var r = el.getBoundingClientRect();
      dot.style.left = (r.left + r.width * Math.min(1, Math.max(0, +d.fx || 0))) + 'px';
      dot.style.top = (r.top + r.height * Math.min(1, Math.max(0, +d.fy || 0))) + 'px';
      dot.classList.add('on');
      if(d.tap && tapsVus[id] !== d.t){
        tapsVus[id] = d.t;
        var o = document.createElement('div'); o.className = 'ens-onde'; o.style.left = dot.style.left; o.style.top = dot.style.top; o.style.color = couleur(id);
        document.body.appendChild(o); setTimeout(function(){ o.remove(); }, 800);
      }
    });
    [].forEach.call(document.querySelectorAll('.ens-doigt'), function(dot){ if(!D[dot.getAttribute('data-id')]) dot.classList.remove('on'); });
  }
  // suit la page qui défile et fait disparaître les doigts immobiles
  setInterval(function(){ if(actif()){ doigts(); suivreDefil(); } }, 150);

  /* ---------- 3. ce que chacun tape ---------- */
  function champOk(el){
    if(!el || !el.id || dansNous(el)) return false;
    if(!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return false;
    if(/^(password|file|hidden|checkbox|radio)$/i.test(el.type || '')) return false;
    if(el.id === 'dc-texte' || el.id === 'dc-cherche') return false;
    var sc = el.closest('.screen'); return !!(sc && sc.classList.contains('active'));
  }
  function envoyerChamp(e){
    if(!actif()) return; var el = e.target; if(!champOk(el) || el._ensPose) return;
    db().ref(chemin() + '/champs/' + el.id).set({ v: String(el.value).slice(0, 2000), de: moi(), t: Date.now() });
  }
  document.addEventListener('input', envoyerChamp, true);
  document.addEventListener('change', envoyerChamp, true);
  var vusChamps = {};
  function champs(){
    var C = (actif() && ens.champs) || {};
    Object.keys(C).forEach(function(fid){
      var c = C[fid]; if(!c || c.de === moi()) return;
      var el = $(fid); if(!el || !champOk(el)) return;
      if(el.value !== c.v){ el._ensPose = true; el.value = c.v; el._ensPose = false; }
      if(vusChamps[fid] !== c.t){ vusChamps[fid] = c.t; etiquette(el, c.de); }
    });
  }
  function etiquette(el, id){
    var tg = document.querySelector('.ens-tag[data-f="' + el.id + '"]');
    if(!tg){ tg = document.createElement('div'); tg.className = 'ens-tag'; tg.setAttribute('data-f', el.id); document.body.appendChild(tg); }
    tg.textContent = prenom(id) + ' écrit…'; tg.style.background = couleur(id);
    el.style.outline = '2px solid ' + couleur(id); el.style.outlineOffset = '1px';
    var r = el.getBoundingClientRect(); tg.style.left = Math.max(8, r.left + 6) + 'px'; tg.style.top = (r.top - 12) + 'px';
    clearTimeout(tg._t);
    tg._t = setTimeout(function(){ tg.remove(); el.style.outline = ''; el.style.outlineOffset = ''; }, 1600);
  }

  /* ---------- un seul enregistre à la fois ---------- */
  // Chacun peut enregistrer. Mais si l'autre vient d'appuyer sur « Enregistrer / Valider » (moins de 5 s), on bloque, pour ne pas créer deux fois.
  document.addEventListener('click', function(e){
    if(!actif()) return;
    var b = e.target.closest ? e.target.closest('button,[onclick],.btn') : null; if(!b || dansNous(b)) return;
    var sc = b.closest('.screen,.modal-overlay'); if(!sc) return;
    var t = String(b.textContent || '').replace(/[^\wÀ-ÿ ]/g, ' ').trim();
    if(!/^(Enregistrer|Valider|Confirmer|Ajouter le client|Sauvegarder)\b/i.test(t)) return;
    var en = ens.enreg;
    if(en && en.de !== moi() && Date.now() - (+en.t || 0) < 5000){
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      toast('✋ ' + prenom(en.de) + ' vient d’enregistrer : attends quelques secondes.');
      return;
    }
    db().ref(chemin() + '/enreg').set({ de: moi(), t: Date.now() });
  }, true);

  /* ---------- styles ---------- */
  var st = document.createElement('style');
  st.textContent = ''
    + '.ens-band{position:fixed;left:50%;transform:translateX(-50%);top:max(8px,env(safe-area-inset-top));z-index:99980;width:min(calc(100% - 16px),460px);display:flex;align-items:center;gap:8px;padding:7px 8px 7px 12px;border-radius:16px;color:#fff;background:linear-gradient(135deg,#0A84FF,#0062CC);box-shadow:0 8px 22px rgba(10,100,220,.35);font:700 13px var(--font,-apple-system,sans-serif)}'
    + '.ens-band .ens-t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.ens-band button{border:0;border-radius:11px;background:rgba(255,255,255,.22);color:#fff;font:800 12px var(--font,inherit);padding:7px 10px;cursor:pointer;white-space:nowrap}'
    + '.ens-pt{width:8px;height:8px;border-radius:50%;background:#7DF9C4;flex:none;animation:ensCl 1.2s infinite}@keyframes ensCl{50%{opacity:.3}}'
    + 'html.ens-on .screen.active > .header{padding-top:calc(var(--ens-h,0px) + 52px) !important}'
    + '.ens-doigt{position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:2.5px solid var(--c);background:color-mix(in srgb,var(--c) 30%,transparent);z-index:99985;pointer-events:none;opacity:0;transition:opacity .2s,left .12s linear,top .12s linear}'
    + '.ens-doigt.on{opacity:1}.ens-doigt b{position:absolute;left:24px;top:-10px;background:var(--c);color:#fff;font:800 11px var(--font,sans-serif);border-radius:8px;padding:2px 7px;white-space:nowrap}'
    + '.ens-onde{position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid currentColor;z-index:99984;pointer-events:none;animation:ensOnde .7s ease-out forwards}@keyframes ensOnde{to{transform:scale(2.6);opacity:0}}'
    + '.ens-tag{position:fixed;z-index:99985;color:#fff;font:800 11px var(--font,sans-serif);border-radius:8px;padding:2px 7px;pointer-events:none;white-space:nowrap}'
    + '.ens-txt{font-size:14px;color:var(--text3,#666);line-height:1.45;margin-bottom:6px}'
    + '.ens-gros{border:0;border-radius:14px;background:#0A84FF;color:#fff;font:800 16px var(--font,inherit);padding:14px;cursor:pointer}'
    + '@media (prefers-reduced-motion:reduce){.ens-onde{display:none}.ens-doigt{transition:opacity .2s}}';
  document.head.appendChild(st);

  setInterval(function(){
    var f = window.depChoisirPaysClient; if(typeof f !== 'function' || f._ensW) return;
    var g = function(p){ var r = f.apply(this, arguments); if(geste()) setTimeout(publierEcran, 30); return r; };
    g._ensW = true; g._ensOrig = f; window.depChoisirPaysClient = g;
  }, 2000);
  window._ensEtat = function(d){ var o = { appelId: appelId, actif: actif(), meneur: ens && ens.meneur, ecran: ens && ens.ecran && ens.ecran.sid };
    if(d){ o.de = ens && ens.ecran && ens.ecran.de; o.t = ens && ens.ecran && ens.ecran.t; o.tMaPub = tMaPub; o.tToucherSrv = tToucherSrv; o.applique = appliqueSig; o.pas = pas; o.pasSid = pasSid; o.tRejeu = tRejeu; o.tToucher = tToucher; }
    return o; };
})();
