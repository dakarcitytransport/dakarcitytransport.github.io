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
   Un seul « mène » à la fois ; « Prendre la main » inverse. Seul le meneur peut toucher « Enregistrer / Valider »
   (sinon le client serait créé deux fois).

   Données : dct_appels/<id>/ens = { actif, meneur, par, le, ok:{ID:true},
                                     ecran:{ sid, l, col, sig }, defil:{ f, t },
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
  function meneur(){ return actif() && ens.meneur === moi(); }
  function chemin(){ return 'dct_appels/' + appelId + '/ens'; }

  /* ---------- suivre l'appel en cours ---------- */
  setInterval(function(){
    var a = typeof window._apAppel === 'function' ? window._apAppel() : null;
    var id = a && a.rejoint ? a.id : null;
    if(id === appelId) return;
    if(ref){ try{ ref.off(); }catch(e){} ref = null; }
    appelId = id; ens = null; refuse = {}; applique = ''; dernierEcran = '';
    nettoyer();
    if(!id || !db()) return;
    ref = db().ref(chemin());
    ref.on('value', function(s){ ens = s.val(); majEns(); });
  }, 700);

  window._ensDemarrer = function(){
    if(!appelId || !db()){ toast('Attends que l’appel soit établi.'); return; }
    var o = {}; o[moi()] = true;
    db().ref(chemin()).set({ actif: true, meneur: moi(), par: moi(), le: TS(), ok: o });
    dernierEcran = ''; publierEcran();
    toast('🤝 Demande envoyée : l’autre va suivre ton écran.');
  };
  function arreter(){ if(appelId && db()) db().ref(chemin()).remove(); }
  function prendreMain(){ if(appelId && db()){ db().ref(chemin() + '/meneur').set(moi()); dernierEcran = ''; } }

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
    if(ens.meneur !== dernierMeneur){ dernierMeneur = ens.meneur; applique = ''; dernierEcran = ''; suiviEtat = ''; }
    bandeau();
    if(!meneur()){ suivreEcran(); suivreDefil(); }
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
        if(q === 'stop') arreter(); else if(q === 'main') prendreMain(); else if(q === 'revenir'){ applique = ''; suivreEcran(); }
      });
    }
    var autres = Object.keys(ens.ok || {}).filter(function(id){ return id !== moi(); });
    var txt = autres.length ? (meneur() ? (autres.length > 1 ? 'Ils suivent' : prenom(autres[0]) + ' suit') + ' ton écran' : 'Tu suis l’écran de ' + prenom(ens.meneur))
      : 'En attente de ' + (A.nomConv ? '' : '') + 'l’autre…';
    var h = '<span class="ens-pt"></span><span class="ens-t">' + esc(txt) + '</span>'
      + (!meneur() ? '<button type="button" data-ens-b="main">Prendre la main</button>' : '')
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
  function ecranActif(){ var a = document.querySelector('.screen.active'); return a ? a.id : ''; }
  function etatEcran(){
    var A = api(), sid = ecranActif(); if(!A || !sid) return null;
    var e;
    var l = A.lienEcran(sid);
    if(l) e = { sid: sid, l: l };
    else if(sid === 's-add' && window.currentCollecteId) e = { sid: sid, col: String(window.currentCollecteId), pays: window._depClientPaysChoisi || '' };
    else if(sid === 's-espaces') e = { sid: sid };
    else if(dernierEspace && dernierEspace.sid === sid) e = { sid: sid, fn: dernierEspace.fn, arg: dernierEspace.arg };
    else e = { sid: sid, nonSuivi: true };
    if(sid === 's-discussion') e = { sid: sid, nonSuivi: true };
    // les fenêtres ouvertes par-dessus (ex. « Ce client part pour… ») : l'autre ferme celles que le meneur n'a pas
    e.m = [].map.call(document.querySelectorAll('.modal-overlay.show[id]'), function(x){ return x.id; }).sort();
    return e;
  }
  /* Les espaces de l'accueil (Collecte, Clients, Stats, Containers…) : on retient lequel a ouvert l'écran, pour le rouvrir chez l'autre. */
  var dernierEspace = null;
  function envelopperEspaces(){
    Object.keys(window).forEach(function(k){
      if(!/^depOuvrirEspace/.test(k) || k === 'depOuvrirEspaceDiscussion') return;
      var f = window[k]; if(typeof f !== 'function' || f._ensW) return;
      var g = function(){
        var r = f.apply(this, arguments), arg = arguments[0];
        try{ var d = dernierEspace = { fn: k, arg: (typeof arg === 'string' || typeof arg === 'number') ? arg : null, sid: ecranActif() }; setTimeout(function(){ if(dernierEspace === d) d.sid = ecranActif(); }, 400); }catch(e){}
        return r;
      };
      g._ensW = true; window[k] = g;
    });
  }
  envelopperEspaces(); setInterval(envelopperEspaces, 3000);
  function publierEcran(){
    if(actif() && !meneur()){ peutEtrePrendreMain(); return; }
    if(!meneur()) return;
    var e = etatEcran(); if(!e) return;
    var sig = JSON.stringify(e); if(sig === dernierEcran) return;
    var ancien = dernierEcran ? JSON.parse(dernierEcran) : null;
    dernierEcran = sig; e.sig = sig + '@' + Date.now();
    var u = { ecran: e };
    if(!ancien || ancien.sid !== e.sid || JSON.stringify(ancien.l || ancien.col || '') !== JSON.stringify(e.l || e.col || '')) u.champs = null;   // nouvel écran : cases vides
    db().ref(chemin()).update(u);
  }
  setInterval(publierEcran, 250);
  setInterval(function(){
    var g = window.goTo; if(typeof g !== 'function' || g._ensW) return;
    var h = function(){ var r = g.apply(this, arguments); setTimeout(publierEcran, 20); setTimeout(publierEcran, 200); return r; };
    h._ensW = true; window.goTo = h;
  }, 1000);
  /* Celui qui suit et qui se déplace lui-même (il touche l'écran et change de page) prend la main tout seul :
     Cobey, 12/12/2026 : « il me disait qu'il était dans Collecte, bah moi je le voyais pas, il était encore dans l'écran d'accueil ». */
  var suiviEtat = '', tSuivi = 0, tToucher = 0;
  document.addEventListener('pointerdown', function(e){ if(!dansNous(e.target)) tToucher = Date.now(); }, true);
  function cle(e){ if(!e) return ''; var c = Object.assign({}, e); delete c.m; delete c.pays; delete c.sig; return JSON.stringify(c); }
  function peutEtrePrendreMain(){
    var n = Date.now(); if(!suiviEtat || n - tSuivi < 1500 || n - tToucher > 4000) return;
    var e = etatEcran(); if(!e || e.nonSuivi && e.sid === 's-discussion') return;
    if(cle(e) !== suiviEtat){ suiviEtat = ''; prendreMain(); toast('👆 Tu mènes maintenant : ' + prenom(ens.meneur) + ' suit ton écran.'); }
  }
  function suivreEcran(){
    var A = api(), e = ens && ens.ecran; if(!A || !e) return;
    if(e.nonSuivi){ noteNonSuivi(true); return; }
    noteNonSuivi(false);
    fenetres(e);
    if(e.sid === 's-add' && e.pays && window._depClientPaysChoisi !== e.pays && typeof window.depChoisirPaysClient === 'function'){ try{ window.depChoisirPaysClient(e.pays); }catch(x){} }
    if(applique === cle(e)) return;   // même écran (seule une fenêtre ou le pays a changé) : on ne rouvre pas
    applique = cle(e); suiviEtat = '';   // pendant qu'on suit, on ne « prend pas la main » par erreur
    setTimeout(function(){ suiviEtat = cle(etatEcran()); tSuivi = Date.now(); }, 900);
    try{
      if(e.l){ if(!A.permis(e.l)){ toast('⛔ ' + prenom(ens.meneur) + ' est sur un écran réservé.'); return; } A.ouvrirLien(e.l); }
      else if(e.sid === 's-add'){
        if(String(window.currentCollecteId) !== String(e.col) && typeof ouvrirCollecte === 'function') ouvrirCollecte(e.col);
        if(typeof ouvrirAjoutClient === 'function') ouvrirAjoutClient();
        setTimeout(champs, 50);
      }
      else if(e.sid === 's-espaces'){ goTo('s-espaces'); try{ depRenderEspaces(); }catch(x){} }
      else if(e.fn && typeof window[e.fn] === 'function'){ if(e.arg != null) window[e.fn](e.arg); else window[e.fn](); }
      setTimeout(function(){ fenetres(e); if(e.pays && typeof window.depChoisirPaysClient === 'function') try{ window.depChoisirPaysClient(e.pays); }catch(x){} }, 250);
    }catch(x){ console.error('ensemble : suivre', x); }
  }
  function fenetres(e){
    var garder = e.m ? Object.keys(e.m).map(function(k){ return e.m[k]; }) : [];   // Firebase peut rendre la liste en objet
    [].forEach.call(document.querySelectorAll('.modal-overlay.show[id]'), function(x){ if(garder.indexOf(x.id) < 0) x.classList.remove('show'); });
  }
  function noteNonSuivi(on){
    var b = $('ens-band'), t = b && b.querySelector('.ens-t'); if(!t) return;
    t.textContent = on ? prenom(ens.meneur) + ' est sur un écran pas encore suivi' : 'Tu suis l’écran de ' + prenom(ens.meneur);
  }
  // le défilement de la page du meneur
  function scroller(){ var a = document.querySelector('.screen.active'); return a ? a.querySelector('.content') : null; }
  /* 12/12/2026 — Cobey : « je veux que ce soit comme un partage d'écran, mais en direct ».
     Le défilement part toutes les 60 ms pendant qu'on glisse, PLUS la position finale ; il est repéré sur l'élément
     tout en haut de l'écran (même endroit chez l'autre, même si son iPhone n'a pas la même taille). */
  var tDefil = 0, tFinDefil = null;
  function envoyerDefil(){
    var c = scroller(); if(!c || !meneur()) return;
    var max = c.scrollHeight - c.clientHeight, r = c.getBoundingClientRect(), d = { f: max > 0 ? c.scrollTop / max : 0, t: Date.now() };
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
    if(!meneur()) return;
    var c = scroller(); if(!c || e.target !== c) return;
    clearTimeout(tFinDefil); tFinDefil = setTimeout(envoyerDefil, 90);   // la position où l'on s'arrête part toujours
    var n = Date.now(); if(n - tDefil < 60) return; tDefil = n;
    envoyerDefil();
  }, true);
  function suivreDefil(){
    if(!actif() || meneur() || !ens.defil || ens.defil.t === defilVu) return;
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

  /* ---------- un seul enregistre : le meneur ---------- */
  document.addEventListener('click', function(e){
    if(!actif() || meneur()) return;
    var b = e.target.closest ? e.target.closest('button,[onclick],.btn') : null; if(!b || dansNous(b)) return;
    var sc = b.closest('.screen,.modal-overlay'); if(!sc) return;
    var t = String(b.textContent || '').replace(/[^\wÀ-ÿ ]/g, ' ').trim();
    if(/^(Enregistrer|Valider|Confirmer|Ajouter le client|Sauvegarder)\b/i.test(t)){
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      toast('✋ C’est ' + prenom(ens.meneur) + ' qui enregistre (ou « Prendre la main »).');
    }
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
    var g = function(p){ var r = f.apply(this, arguments); if(meneur()) setTimeout(publierEcran, 30); return r; };
    g._ensW = true; window.depChoisirPaysClient = g;
  }, 2000);
  window._ensEtat = function(){ return { appelId: appelId, actif: actif(), meneur: ens && ens.meneur, ecran: ens && ens.ecran && ens.ecran.sid }; };
})();
