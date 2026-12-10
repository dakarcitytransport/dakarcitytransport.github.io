/* ═══════════════════════════════════════════════════════════
   DCT — Case « Discussion » · discussion.js · 08/12/2026
   Cobey : « C'est possible de créer un chat dans l'application et voir les personnes qui sont en ligne ou pas » ;
   « le point vert, ça veut dire qu'elle a l'écran actif de l'application […] ça veut dire qu'elle est joignable » ; « ok fais » (après l'aperçu).
   - Un groupe « Toute l'équipe » + des messages privés à deux.
   - Point vert = l'appli est ouverte à l'écran en ce moment. Sinon « Vu il y a… ».
   - Pastille des non-lus sur la case de l'accueil ; « Lu par … » sous mon dernier message.
   - Notification sur le téléphone à chaque message (sauf pour ceux qui ont déjà l'appli ouverte : ils ont un bandeau dans l'appli).
   Données (Firebase) :
     dct_chat_media/<conv>/<clé> = { d: data-URL }  (photo JPEG réduite ou vocal ≤ 1 min, 09/12/2026 : « envoyer des pièces jointes, faire des audios »)
     dct_presence/<ID>          = { en: true|false, vu: horodatage }       (onDisconnect → en:false)
     dct_chat/<conv>/<clé>      = { de: ID, texte, le }                     conv = 'equipe' ou 'p_<ID1>_<ID2>' (ids triés)
     dct_chat_dernier/<conv>    = { de, texte, le, n }                      n = nombre total de messages
     dct_chat_lu/<ID>/<conv>    = { le, n }                                 jusqu'où la personne a lu
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var EN_LIGNE_MS = 40000;                  // sans signe de vie depuis 40 s : plus « en ligne » (08/12/2026 : avant 2 min 30, « vraiment trop long »)
  var presence = {}, dernier = {}, lu = {}, msgs = {}, decalage = 0, groupes = {};
  var ecoute = false, conv = '', refMsgs = null, premier = true, vuDernier = {}, etaitConnecte = false;

  function $(id){ return document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function user(){ return window.currentUser || {}; }
  function moi(){ return user().id || ''; }
  function toast(m){ try{ showToastNew(m); }catch(e){} }
  function maintenant(){ return Date.now() + decalage; }
  function TS(){ try{ return firebase.database.ServerValue.TIMESTAMP; }catch(e){ return Date.now(); } }
  function INC(){ try{ return firebase.database.ServerValue.increment(1); }catch(e){ return null; } }
  function connecte(){
    try{
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-login') return false;
      if(window.firebase && typeof firebase.auth === 'function'){ var au = firebase.auth(); if(au && 'currentUser' in au) return !!au.currentUser; }
    }catch(e){}
    return true;
  }
  function pret(){ return !!(window.db && window.firebaseReady && moi() && connecte()); }

  /* ---------- l'équipe ---------- */
  function equipe(){
    var l = (window.COLLABS || []).filter(function(c){ return c && c.id && !c.desactive; });
    var vus = {};
    return l.filter(function(c){ if(vus[c.id]) return false; vus[c.id] = 1; return true; });
  }
  function collab(id){ var l = window.COLLABS || []; for(var i = 0; i < l.length; i++){ if(l[i] && l[i].id === id) return l[i]; } return null; }
  function nomDe(id){
    var c = collab(id); if(!c) return id || '?';
    var memeNom = equipe().filter(function(x){ return x.name === c.name; }).length > 1;
    return c.name + (memeNom && c.admin ? ' (direction)' : '');
  }
  function enLigne(id){ var p = presence[id]; return !!(p && p.en && (maintenant() - (+p.vu || 0)) < EN_LIGNE_MS); }
  function convPrivee(a, b){ return 'p_' + [a, b].sort().join('_'); }
  /* Groupes au choix (11/12/2026) : conv = 'g_<clé>', fiche dans dct_chat_groupes/<clé> = { nom, membres:{ID:true}, par, le }. */
  function estGroupe(c){ return c === 'equipe' || String(c || '').indexOf('g_') === 0; }
  function groupe(c){ return String(c || '').indexOf('g_') === 0 ? (groupes[c.slice(2)] || null) : null; }
  function nomConv(c){ if(c === 'equipe') return 'Toute l’équipe'; var g = groupe(c); if(g) return String(g.nom || 'Groupe'); return nomDe(autre(c)); }
  function membres(c){
    if(c === 'equipe') return equipe().map(function(x){ return x.id; });
    if(String(c || '').indexOf('g_') === 0){ var g = groupe(c), m = (g && g.membres) || {}; return Object.keys(m).filter(function(id){ return m[id] && collab(id) && !collab(id).desactive; }); }
    return String(c || '').indexOf('p_') === 0 ? c.slice(2).split('_') : [];
  }
  function avGroupe(c, t){
    var n = String((groupe(c) || {}).nom || 'G').trim(), mots = n.split(/\s+/).filter(Boolean);
    var ini = (mots.length > 1 ? mots[0][0] + mots[1][0] : n.slice(0, 2)).toUpperCase();
    return '<span class="dc-grp dc-grp-g" style="width:' + t + 'px;height:' + t + 'px;font-size:' + Math.round(t * .36) + 'px">' + esc(ini) + '</span>';
  }
  function autre(c){ var m = membres(c).filter(function(x){ return x !== moi(); }); return m[0] || ''; }
  function estAMoi(c){ return c === 'equipe' || membres(c).indexOf(moi()) >= 0; }
  function nonLus(c){
    var d = dernier[c]; if(!d || !estAMoi(c) || d.de === moi()) return 0;
    var l = (lu[moi()] || {})[c] || {};
    return Math.max(0, (+d.n || 0) - (+l.n || 0)) || ((+d.le || 0) > (+l.le || 0) ? 1 : 0);
  }
  function totalNonLus(){ return Object.keys(dernier).reduce(function(s, c){ return s + nonLus(c); }, 0); }
  function nbEnLigne(){ return equipe().filter(function(c){ return c.id !== moi() && enLigne(c.id); }).length; }

  function depuis(ts){
    if(!ts) return 'pas encore vu';
    var s = Math.max(0, (maintenant() - ts) / 1000);
    if(s < 90) return 'vu à l’instant';
    if(s < 3600) return 'vu il y a ' + Math.round(s / 60) + ' min';
    if(s < 86400) return 'vu il y a ' + Math.round(s / 3600) + ' h';
    var j = Math.round(s / 86400); return 'vu il y a ' + j + ' jour' + (j > 1 ? 's' : '');
  }
  // L'heure d'un message ne change jamais : on la garde (le format « fr-FR » est lent, et la conversation est refaite souvent).
  var _heures = {}, _fmtH = null;
  function heure(ts){
    if(_heures[ts] != null) return _heures[ts];
    var r = '';
    try{ _fmtH = _fmtH || new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }); r = _fmtH.format(new Date(ts)); }catch(e){ try{ r = new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }catch(e2){} }
    return (_heures[ts] = r);
  }
  function jour(ts){
    var d = new Date(ts), a = new Date(maintenant()), h = new Date(maintenant() - 86400000);
    var meme = function(x, y){ return x.toDateString() === y.toDateString(); };
    if(meme(d, a)) return 'Aujourd’hui'; if(meme(d, h)) return 'Hier';
    try{ return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }catch(e){ return d.toDateString(); }
  }
  function quandCourt(ts){ if(!ts) return ''; var j = jour(ts); return j === 'Aujourd’hui' ? heure(ts) : (j === 'Hier' ? 'hier' : new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })); }
  function avatar(id, t){
    var c = collab(id) || {}; t = t || 38;
    return '<span class="dc-av-w" style="width:' + t + 'px;height:' + t + 'px"><span class="dc-av" data-ph="' + esc(id) + '" style="width:' + t + 'px;height:' + t + 'px;font-size:' + Math.round(t * .34) + 'px;background:' + esc(c.bg || '#eee') + ';color:' + esc(c.color || '#333') + '">' + esc(id) + '</span>'
      + (enLigne(id) ? '<i class="dc-pt"></i>' : '') + '</span>';
  }

  /* ---------- présence : « dans l'appli » = écran allumé, appli au premier plan ---------- */
  function signal(en){
    if(!pret()) return;
    try{ window.db.ref('dct_presence/' + moi()).update({ en: !!en, vu: TS() }); }catch(e){}
  }
  document.addEventListener('visibilitychange', function(){ signal(!document.hidden); });
  window.addEventListener('pagehide', function(){ signal(false); });
  document.addEventListener('freeze', function(){ signal(false); });
  // signe de vie toutes les 15 s tant que l'appli est ouverte (un téléphone qui perd le réseau disparaît en 40 s au plus)
  setInterval(function(){ if(pret() && !document.hidden) signal(true); try{ if(window._ttMaj) window._ttMaj(); }catch(e){} }, 15000);

  /* ---------- écoutes Firebase ---------- */
  function demarrer(){
    if(ecoute || !pret()) return; ecoute = true; premier = true;
    var db = window.db, id = moi();
    try{
      db.ref('.info/serverTimeOffset').on('value', function(s){ decalage = +s.val() || 0; });
      db.ref('.info/connected').on('value', function(s){
        if(s.val() !== true) return;
        try{ db.ref('dct_presence/' + id).onDisconnect().update({ en: false, vu: TS() }); }catch(e){}
        signal(!document.hidden);
      });
      db.ref('dct_presence').on('value', function(s){ presence = s.val() || {}; maj(); try{ if(window._ttMaj) window._ttMaj(); }catch(e){} });
      db.ref('dct_chat_lu').on('value', function(s){ lu = s.val() || {}; maj(); });
      db.ref('dct_chat_groupes').on('value', function(s){ groupes = s.val() || {}; if(conv && !estAMoi(conv)){ fermerConv(); } maj(); });
      db.ref('dct_chat_dernier').on('value', function(s){ dernier = s.val() || {}; bandeau(); premier = false; marquerLu(); maj(); });
      signal(!document.hidden);
    }catch(e){ console.error('discussion', e); ecoute = false; }
  }
  // Un bandeau dans l'appli quand un message arrive et qu'on n'est pas dans cette conversation.
  function bandeau(){
    Object.keys(dernier).forEach(function(c){
      var d = dernier[c] || {}, sig = (d.n || 0) + ':' + (d.le || 0);
      var neuf = vuDernier[c] !== sig;
      vuDernier[c] = sig;
      if(premier || !neuf || d.de === moi() || !estAMoi(c)) return;
      if(conv === c && ecranOuvert() && !document.hidden) return;
      toast('💬 ' + nomDe(d.de) + (estGroupe(c) ? ' (' + nomConv(c) + ')' : '') + ' : ' + String(d.texte || '').slice(0, 70));
    });
  }
  if(typeof window._demarrerEcoutesApresPin === 'function'){
    var orig = window._demarrerEcoutesApresPin;
    window._demarrerEcoutesApresPin = function(){ var r = orig.apply(this, arguments); setTimeout(demarrer, 900); return r; };
  }
  setInterval(function(){
    var c = connecte();
    if(etaitConnecte && !c){ signal(false); }
    etaitConnecte = c;
    demarrer();
    if(pret() && !document.hidden) signal(true);        // signe de vie : garde le point vert à jour
    maj();
  }, 60000);
  setInterval(function(){ demarrer(); sousTitre(); }, 4000);

  /* ---------- case de l'accueil ---------- */
  function sousTitre(){
    try{
      var el = $('dep-case-sub-discussion'); if(!el) return;
      var n = nbEnLigne(), nl = totalNonLus();
      var h = '<b style="color:#0A7A45;">● ' + n + '</b> en ligne' + (nl ? '<br><b style="color:#C0392B;">' + nl + ' non lu' + (nl > 1 ? 's' : '') + '</b>' : '');
      if(el.innerHTML !== h) el.innerHTML = h;
      var txt = nl > 99 ? '99+' : String(nl);
      var p = $('dep-case-pas-discussion');
      if(p){ p.textContent = txt; p.style.display = nl ? '' : 'none'; }
      // pastille du bouton « Discussion » de la barre du bas (V1 et V2)
      [].forEach.call(document.querySelectorAll('[data-dc-pas]'), function(x){ x.textContent = txt; x.style.display = nl ? '' : 'none'; });
    }catch(e){}
  }
  window._discussionSousTitre = sousTitre;

  /* ---------- écran ---------- */
  function ecranOuvert(){ var a = document.querySelector('.screen.active'); return !!(a && a.id === 's-discussion'); }
  function ecran(){
    var e = $('s-discussion'); if(e) return e;
    e = document.createElement('div'); e.className = 'screen'; e.id = 's-discussion';
    e.innerHTML = '<div class="header"><button class="btn-back" id="dc-retour">&larr; Espaces</button>'
      + '<div class="h-title" id="dc-titre">Discussion</div><div style="width:60px;"></div></div>'
      + '<div class="content" id="dc-contenu"><div class="dc-cherche" id="dc-cherche-w"><input id="dc-cherche" type="search" placeholder="🔍 Rechercher" autocomplete="off"></div><div id="dc-page"></div><div class="dc-ecrit" id="dc-ecrit"></div></div>'
      + '<div class="dc-saisie" id="dc-saisie" style="display:none">'
      +   '<div class="dc-rep-bar" id="dc-rep-bar" style="display:none"><div><b id="dc-rep-qui"></b><span id="dc-rep-txt"></span></div><button type="button" id="dc-rep-x" aria-label="Annuler la réponse">✕</button></div>'
      +   '<button type="button" class="dc-photo-b" id="dc-photo" aria-label="Envoyer une photo"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg></button>'
      +   '<input type="file" id="dc-fichier" accept="image/*" style="display:none">'
      +   '<textarea id="dc-texte" rows="1" maxlength="2000" placeholder="Écrire un message…"></textarea>'
      +   '<button type="button" id="dc-micro" aria-label="Message vocal"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>'
      +   '<button type="button" id="dc-envoyer" aria-label="Envoyer" style="display:none"><svg viewBox="0 0 24 24"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg></button>'
      +   '<div class="dc-rec" id="dc-rec" style="display:none"><button type="button" class="dc-rec-x" id="dc-rec-annul">Annuler</button><span class="dc-rec-pt"></span><b id="dc-rec-t">0:00</b><span class="dc-rec-l">Enregistrement…</span>'
      +   '<button type="button" id="dc-rec-ok" aria-label="Envoyer le vocal"><svg viewBox="0 0 24 24"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg></button></div>'
      + '</div>'
      // 12/12/2026 — la barre du bas de la Discussion, comme WhatsApp (Cobey : « il faut faire la même barre mais adaptée à notre appli »)
      + '<nav class="dc-barre" id="dc-barre">'
      +   '<button type="button" data-dc-tab="accueil"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>Accueil</button>'
      +   '<button type="button" data-dc-tab="discussions"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.8A8 8 0 1 1 21 12z"/></svg>Discussions<i class="dc-bp bleu" id="dc-bp-d"></i></button>'
      +   '<button type="button" data-dc-tab="appels"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>Appels<i class="dc-bp rouge" id="dc-bp-a"></i></button>'
      + '</nav>';
    var frere = $('s-ramadan') || $('s-rappels') || $('s-espaces');
    (frere && frere.parentNode ? frere.parentNode : document.body).appendChild(e);
    $('dc-retour').onclick = function(){
      if(conv){ fermerConv(); rendre(true); return; }
      try{ goTo('s-espaces'); depRenderEspaces(); }catch(x){}
    };
    $('dc-barre').addEventListener('click', function(ev){
      var b = ev.target.closest('[data-dc-tab]'); if(!b) return;
      var t = b.getAttribute('data-dc-tab');
      if(t === 'accueil'){ try{ goTo('s-espaces'); depRenderEspaces(); }catch(x){} return; }
      onglet = t; if(t === 'appels'){ try{ if(window._apVu) window._apVu(); }catch(x){} }
      var bx = $('dc-contenu'); if(bx) bx.scrollTop = 0;
      rendre(true);
    });
    $('dc-envoyer').onclick = envoyer;
    $('dc-texte').addEventListener('input', function(){ taille(); jEcris(); });
    $('dc-cherche').addEventListener('input', filtrer);
    $('dc-rep-x').onclick = function(){ repondreA(null); };
    $('dc-photo').onclick = function(){ var f = $('dc-fichier'); f.value = ''; f.click(); };
    $('dc-fichier').onchange = function(){ var f = this.files && this.files[0]; if(f) envoyerPhoto(f); };
    $('dc-micro').onclick = demarrerVocal;
    $('dc-rec-annul').onclick = function(){ arreterVocal(false); };
    $('dc-rec-ok').onclick = function(){ arreterVocal(true); };
    return e;
  }
  function taille(){
    var t = $('dc-texte'); if(!t) return;
    /* 10/12/2026 — Cobey : « Issyaka me dit que sur le chat, les touches ne répondent pas ». Avant, CHAQUE lettre remettait la case à
       « auto » puis la remesurait : toute la conversation était recalculée deux fois par lettre (0,2 à 0,4 s par lettre sur un iPhone
       plus lent : le clavier « ne répond plus »). Désormais on ne remesure que si le texte déborde (agrandir) ou a raccourci (réduire). */
    var v = String(t.value || ''), lg = v.length, avant = t._dcLg || 0; t._dcLg = lg;
    // Texte court sur une seule ligne : rien à mesurer du tout (la largeur de la case est gardée de côté).
    if(!t._dcW) t._dcW = t.clientWidth;
    var court = !t._dcGrand && lg >= avant && v.indexOf('\n') < 0 && lg * 7 < t._dcW - 24;
    if(!court && (lg < avant || t._dcGrand || t.scrollHeight > t.clientHeight + 1)){
      t.style.height = 'auto'; var sh = t.scrollHeight; t.style.height = Math.min(sh, 130) + 'px';
      if(!t._dcBase || lg === 0) t._dcBase = sh;
      t._dcGrand = sh > (t._dcBase || sh) + 2;
    }
    var plein = !!String(t.value || '').trim();      // texte écrit : bouton Envoyer ; sinon : micro (comme WhatsApp)
    if(t._dcPlein !== plein){ t._dcPlein = plein; $('dc-envoyer').style.display = plein ? '' : 'none'; $('dc-micro').style.display = plein ? 'none' : ''; }
  }
  window.depOuvrirEspaceDiscussion = function(c){
    ecran(); demarrer(); if(!ecranOuvert()) onglet = 'discussions';   // on garde l'onglet si on y est déjà (ex. rappeler depuis Appels)
    try{ goTo('s-discussion'); }catch(e){ console.error(e); }
    if(c) ouvrirConv(c); else { fermerConv(); rendre(true); }
  };

  function ligneConv(c, titre, sousT, avat, nom){
    var d = dernier[c], n = nonLus(c);
    var apercu = d ? (d.sys ? '' : d.de === moi() ? 'Toi : ' : (estGroupe(c) && d.de ? nomDe(d.de) + ' : ' : '')) + String(d.texte || '') : sousT;
    return '<button type="button" class="dc-ligne' + (n ? ' nl' : '') + '" data-dc-conv="' + esc(c) + '" data-dc-nom="' + esc(String(nom || titre).toLowerCase()) + '">' + avat
      + '<span class="dc-mil"><span class="dc-l1"><b>' + esc(titre) + '</b>' + (d ? '<small' + (n ? ' class="az"' : '') + '>' + esc(quandCourt(d.le)) + '</small>' : '') + '</span>'
      + '<span class="dc-l2"><small>' + esc(apercu) + '</small>' + (n ? '<i class="dc-nb">' + n + '</i>' : '') + '</span></span></button>';
  }
  function listeHtml(){
    var eq = equipe(), autres = eq.filter(function(c){ return c.id !== moi(); });
    var on = autres.filter(function(c){ return enLigne(c.id); });
    // en haut : les personnes dans l'appli (ronds verts), on touche pour leur écrire
    var h = '<div class="dc-sec dc-sec-on"><span class="dc-pt dc-pt-l"></span>En ligne' + (on.length ? ' · ' + on.length : '') + '</div><div class="dc-ons">' + (on.length ? on.map(function(c){ return '<button type="button" data-dc-conv="' + esc(convPrivee(moi(), c.id)) + '">' + avatar(c.id, 54) + '<span>' + esc(nomDe(c.id)) + '</span></button>'; }).join('')
      : '<span class="dc-ons-vide">Personne d’autre en ligne en ce moment</span>') + '</div>';
    // les conversations : la plus récente en premier ; sans message, les personnes dans l'appli d'abord
    var lignes = autres.map(function(c){ var k = convPrivee(moi(), c.id); return { c: c, k: k, le: +((dernier[k] || {}).le) || 0 }; });
    Object.keys(groupes).forEach(function(g){ var k = 'g_' + g; if(estAMoi(k)) lignes.push({ g: true, k: k, le: +((dernier[k] || {}).le) || +((groupes[g] || {}).le) || 0 }); });
    var vuDe = function(x){ return x.g ? 0 : (+((presence[x.c.id] || {}).vu) || 0); }, onDe = function(x){ return x.g ? 0 : (enLigne(x.c.id) ? 1 : 0); };
    lignes.sort(function(a, b){ return (b.le - a.le) || (onDe(b) - onDe(a)) || (vuDe(b) - vuDe(a)); });
    h += '<button type="button" class="dc-nv-grp" id="dc-nv-grp"><span class="dc-grp" style="width:34px;height:34px"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>Nouveau groupe</button>';
    h += '<div class="dc-liste">' + ligneConv('equipe', 'Toute l’équipe', eq.length + ' personnes', '<span class="dc-grp" style="width:50px;height:50px">' + '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>' + '</span>', 'toute l’équipe groupe');
    h += lignes.map(function(x){
      if(x.g){ var mb = membres(x.k); return ligneConv(x.k, nomConv(x.k), mb.length + ' membre' + (mb.length > 1 ? 's' : ''), avGroupe(x.k, 50)); }
      return ligneConv(x.k, nomDe(x.c.id), enLigne(x.c.id) ? 'En ligne' : depuis((presence[x.c.id] || {}).vu), avatar(x.c.id, 50)); }).join('') + '</div>';
    return h;
  }
  function filtrer(){
    var q = String(($('dc-cherche') || {}).value || '').trim().toLowerCase();
    [].forEach.call(document.querySelectorAll('#dc-page .dc-liste .dc-ligne'), function(b){
      var t = (b.getAttribute('data-dc-nom') || '') + ' ' + b.textContent.toLowerCase();
      b.style.display = !q || t.indexOf(q) >= 0 ? '' : 'none';
    });
  }

  /* ---------- une conversation ---------- */
  function ouvrirConv(c){
    if(!c || !estAMoi(c)) return;
    fermerConv(); conv = c; msgs = {};
    document.documentElement.classList.add('dc-conv');   // la barre du bas laisse la place à la zone de saisie
    var s = $('dc-saisie'); if(s) s.style.display = '';
    var r = $('dc-retour'); if(r) r.innerHTML = '&larr; Discussion';
    try{
      refMsgs = window.db.ref('dct_chat/' + c).limitToLast(150);
      refMsgs.on('value', function(sn){ msgs = sn.val() || {}; rendre(false, true); marquerLu(); });
      refEcrit = window.db.ref('dct_chat_ecrit/' + c);
      refEcrit.on('value', function(sn){ ecrits = sn.val() || {}; majEcrit(); });
    }catch(e){ console.error('discussion', e); }
    rendre(true, true); marquerLu();
  }
  function fermerConv(){
    if(rec){ arreterVocal(false); }
    if(refMsgs){ try{ refMsgs.off(); }catch(e){} refMsgs = null; }
    if(refEcrit){ try{ refEcrit.off(); }catch(e){} refEcrit = null; }
    jArrete(); ecrits = {}; majEcrit(); repondreA(null); fermerMenu();
    conv = ''; msgs = {};
    document.documentElement.classList.remove('dc-conv');
    var s = $('dc-saisie'); if(s) s.style.display = 'none';
    var r = $('dc-retour'); if(r) r.innerHTML = '&larr; Espaces';
  }
  function marquerLu(){
    if(!conv || !ecranOuvert() || document.hidden || !pret()) return;
    var d = dernier[conv]; if(!d) return;
    var l = (lu[moi()] || {})[conv] || {};
    if((+l.n || 0) >= (+d.n || 0) && (+l.le || 0) >= (+d.le || 0)) return;
    try{ window.db.ref('dct_chat_lu/' + moi() + '/' + conv).set({ le: +d.le || 0, n: +d.n || 0 }); }catch(e){}
  }
  function luPar(m){
    var qui = membres(conv).filter(function(id){ return id !== moi() && (+(((lu[id] || {})[conv] || {}).le) || 0) >= (+m.le || 0); });
    if(!estGroupe(conv)) return qui.length ? '✓✓ Lu' : '✓ Envoyé';
    if(!qui.length) return '✓ Envoyé';
    return 'Lu par <span class="dc-lu-av">' + qui.slice(0, 6).map(function(id){ return avatar(id, 18); }).join('') + '</span>' + (qui.length > 6 ? ' +' + (qui.length - 6) : '');
  }
  /* coches « à la WhatsApp » dans chaque bulle à moi — ✓ envoyé, ✓✓ lu (tout le monde, pour le groupe) */
  function coches(m){
    var autres = membres(conv).filter(function(id){ return id !== moi(); });
    var n = autres.filter(function(id){ return (+(((lu[id] || {})[conv] || {}).le) || 0) >= (+m.le || 0); }).length;
    var tous = autres.length && n >= autres.length, un = '<path d="M1.5 8.5l3.2 3.2L11.5 4"/>', deux = un + '<path d="M8.6 11.2l.5.5L16.5 4"/>';
    return '<svg class="dc-coche' + (tous ? ' lu' : n ? ' part' : '') + '" viewBox="0 0 18 16" aria-label="' + (tous ? 'Lu' : 'Envoyé') + '">' + (n ? deux : un) + '</svg>';
  }
  function convHtml(){
    var cles = Object.keys(msgs).sort(), h = '', jr = '', prec = '';
    var monDernier = ''; cles.forEach(function(k){ var x = msgs[k] || {}; if(x.de === moi() && x.type !== 'sys' && x.type !== 'appel') monDernier = k; });
    if(!cles.length) h = '<div class="dc-vide">Aucun message pour l’instant. Écris le premier !</div>';
    cles.forEach(function(k){
      var m = msgs[k] || {}, mien = m.de === moi(), j = jour(m.le || maintenant());
      if(j !== jr){ h += '<div class="dc-jour"><span>' + esc(j) + '</span></div>'; jr = j; prec = ''; }
      if(m.type === 'sys'){ h += '<div class="dc-sys"><span>' + esc(m.texte || '') + '</span></div>'; prec = ''; return; }
      if(m.type === 'appel' && typeof window._dcAppelHtml === 'function'){ h += window._dcAppelHtml(m, k, conv); prec = ''; return; }
      var suite = prec === m.de; prec = m.de;
      var c = collab(m.de) || {};
      var rea = reactionsHtml(m, k);
      h += '<div class="dc-msg' + (mien ? ' mien' : '') + (suite ? ' suite' : '') + (rea ? ' a-rea' : '') + '" data-k="' + esc(k) + '">'
        + (!mien && estGroupe(conv) ? (suite ? '<span class="dc-av-vide"></span>' : avatar(m.de, 30)) : '')
        + '<div class="dc-bul' + (m.supprime ? ' supp' : '') + '" data-dc-bul="' + esc(k) + '">'
        + (!mien && estGroupe(conv) && !suite ? '<b class="dc-nom" style="color:' + esc(c.color || '#333') + '">' + esc(nomDe(m.de)) + '</b>' : '');
      if(m.supprime){ h += '<span class="dc-txt">🚫 Message supprimé</span><small>' + esc(heure(m.le || maintenant())) + '</small></div></div>'; if(k === monDernier) h += '<div class="dc-lu">' + luPar(m) + '</div>'; return; }
      h += (m.rep && m.rep.k ? '<button type="button" class="dc-cite" data-dc-cite="' + esc(m.rep.k) + '"><b>' + esc(m.rep.de === moi() ? 'Toi' : nomDe(m.rep.de)) + '</b><span>' + esc(m.rep.t || '') + '</span></button>' : '')
        + (m.media ? '<div class="dc-media' + (m.type === 'vocal' ? ' voc' : '') + '" data-dc-media="' + esc(conv + '/' + k) + '" data-dc-type="' + esc(m.type) + '">' + (m.type === 'vocal' ? '🎤 Chargement du vocal…' : '📷 Chargement…') + '</div>' : '')
        + (m.type === 'lien' && m.lien ? carteLien(m.lien, k) : '')
        + (m.texte ? '<span class="dc-txt">' + esc(m.texte) + '</span>' : '')
        + '<small>' + (m.type === 'vocal' && m.duree ? '🎤 ' + duree(m.duree) + ' · ' : '') + esc(heure(m.le || maintenant())) + (mien ? coches(m) : '') + '</small>' + rea + '</div></div>';
      if(k === monDernier) h += '<div class="dc-lu">' + luPar(m) + '</div>';
    });
    return h;
  }
  function enteteConv(){
    if(conv === 'equipe'){
      var on = equipe().filter(function(c){ return enLigne(c.id) && c.id !== moi(); });
      return '<span class="dc-ht"><span class="dc-grp" style="width:34px;height:34px">' + '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>'
        + '<span class="dc-ht-t"><b>Toute l’équipe</b><small' + (on.length ? ' class="on"' : '') + '>' + (on.length ? '● ' + on.map(function(c){ return esc(nomDe(c.id)); }).join(', ') : 'personne d’autre en ligne') + '</small></span></span>';
    }
    if(groupe(conv)){
      var mb = membres(conv), onG = mb.filter(function(id){ return id !== moi() && enLigne(id); });
      return '<span class="dc-ht dc-ht-g" data-dc-infos="1">' + avGroupe(conv, 34) + '<span class="dc-ht-t"><b>' + esc(nomConv(conv)) + '</b><small' + (onG.length ? ' class="on">● ' + esc(onG.map(nomDe).join(', ')) : '>' + esc(mb.map(function(id){ return id === moi() ? 'Toi' : nomDe(id); }).join(', '))) + '</small></span></span>';
    }
    var a = autre(conv);
    return '<span class="dc-ht">' + avatar(a, 34) + '<span class="dc-ht-t"><b>' + esc(nomDe(a)) + '</b><small' + (enLigne(a) ? ' class="on">● En ligne' : '>' + esc(depuis((presence[a] || {}).vu))) + '</small></span></span>';
  }

  /* ---------- la barre du bas (Accueil · Discussions · Appels) ---------- */
  var onglet = 'discussions';
  function majBarre(){
    [].forEach.call(document.querySelectorAll('#dc-barre [data-dc-tab]'), function(b){ b.classList.toggle('on', b.getAttribute('data-dc-tab') === onglet); });
    var nd = totalNonLus(), na = 0;
    try{ if(window._apManques) na = window._apManques(); }catch(e){}
    var d = $('dc-bp-d'), a = $('dc-bp-a');
    if(d){ d.textContent = nd > 99 ? '99+' : nd; d.style.display = nd ? '' : 'none'; }
    if(a){ a.textContent = na > 99 ? '99+' : na; a.style.display = na && onglet !== 'appels' ? '' : 'none'; }
  }

  /* ---------- affichage ---------- */
  function maj(){ sousTitre(); try{ rendre(false); }catch(e){} }
  /* Pas de redessin pendant qu'un doigt est posé sur la Discussion (sinon la touche se perd : Issyaka, 12/12/2026,
     « touché non fonctionnel de temps en temps ») ; on redessine juste après. */
  var doigtBas = false, enAttente = null, tLeve = null;
  document.addEventListener('pointerdown', function(e){ if(e.target.closest && e.target.closest('#s-discussion')){ doigtBas = true; clearTimeout(tLeve); } }, true);
  function lever(){ if(!doigtBas) return; clearTimeout(tLeve); tLeve = setTimeout(function(){ doigtBas = false; if(enAttente){ var x = enAttente; enAttente = null; rendre(x[0], x[1]); } }, 350); }
  document.addEventListener('pointerup', lever, true);
  document.addEventListener('pointercancel', lever, true);
  function rendre(force, basEnBas){
    if(!ecranOuvert()) return;
    if(doigtBas && !force){ enAttente = [enAttente ? enAttente[0] : false, basEnBas || (enAttente && enAttente[1])]; return; }
    var z = $('dc-page'), box = $('dc-contenu'); if(!z || !box) return;
    majBarre();
    var appels = !conv && onglet === 'appels' && typeof window._apHistoriqueHtml === 'function';
    var t2 = $('dc-titre'); if(t2){ var th = conv ? enteteConv() : (appels ? 'Appels' : 'Discussion'); if(t2.innerHTML !== th) t2.innerHTML = th; }
    var sc = $('s-discussion'); if(sc) sc.classList.toggle('dc-en-conv', !!conv);
    var cw = $('dc-cherche-w'); if(cw) cw.style.display = conv || appels ? 'none' : '';
    var h = conv ? '<div class="dc-fil">' + convHtml() + '</div>' : (appels ? window._apHistoriqueHtml() : listeHtml());
    if(!force && z.getAttribute('data-sig') === h) return;
    var enBas = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    z.setAttribute('data-sig', h); z.innerHTML = h;
    if(conv){ remplirMedias(basEnBas || enBas); } else filtrer();
    if(conv && (basEnBas || enBas)){ box.scrollTop = box.scrollHeight; try{ window.scrollTo(0, document.body.scrollHeight); }catch(e){} }
  }

  /* ---------- envoyer ---------- */
  function envoyer(){
    var t = $('dc-texte'); if(!t || !conv) return;
    var texte = String(t.value || '').replace(/\s+$/, '').replace(/^\s+/, '');
    if(!texte) return;
    if(!pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    t.value = ''; taille(); t.focus();
    ecrire({ texte: texte }, texte).catch(function(){ t.value = texte; taille(); });
  }
  // Écrit un message (texte, photo ou vocal) + le résumé de la conversation, d'un seul coup.
  // Une photo / un vocal va à part (dct_chat_media) : la liste des messages reste légère.
  function ecrire(m, resume, media, versConv){
    var db = window.db, id = moi(), c = versConv || conv, k = db.ref('dct_chat/' + c).push().key, now = TS();
    var u = {};
    m.de = id; m.le = now; if(media) m.media = 1;
    if(!versConv && reponse){ m.rep = reponse; repondreA(null); }
    if(!versConv) jArrete();
    u['dct_chat/' + c + '/' + k] = m;
    if(media){ u['dct_chat_media/' + c + '/' + k] = media; cache[c + '/' + k] = media.d; }
    u['dct_chat_dernier/' + c + '/de'] = id;
    u['dct_chat_dernier/' + c + '/texte'] = String(resume).slice(0, 200);
    u['dct_chat_dernier/' + c + '/le'] = now;
    u['dct_chat_dernier/' + c + '/sys'] = m.type === 'sys' || m.type === 'appel' ? true : null;
    u['dct_chat_dernier/' + c + '/n'] = INC() || ((+(dernier[c] || {}).n || 0) + 1);
    return db.ref().update(u).then(function(){ if(m.type !== 'appel') notifier(c, resume); return k; })
      .catch(function(e){ toast('❌ Message non envoyé : ' + ((e && e.message) || 'refusé')); throw e; });
  }

  /* ---------- répondre, réagir, supprimer, copier (appui long) — 11/12/2026 ---------- */
  var reponse = null, menu = null, refEcrit = null, ecrits = {}, dernierEcris = 0;
  var EMOJIS = ['👍', '✅', '❤️', '😂', '🙏'];
  function resumeMsg(m){ return m.supprime ? 'Message supprimé' : m.type === 'photo' ? '📷 Photo' + (m.texte ? ' : ' + m.texte : '') : m.type === 'vocal' ? '🎤 Message vocal' : m.type === 'lien' && m.lien ? (m.lien.ico || '🔗') + ' ' + (m.lien.titre || '') : String(m.texte || ''); }
  function reactionsHtml(m, k){
    var r = m.rea || {}, par = {};
    Object.keys(r).forEach(function(id){ var e = r[id]; if(EMOJIS.indexOf(e) < 0) return; (par[e] = par[e] || []).push(id); });
    var es = Object.keys(par); if(!es.length) return '';
    var n = Object.keys(r).filter(function(id){ return EMOJIS.indexOf(r[id]) >= 0; }).length;
    return '<button type="button" class="dc-rea' + (r[moi()] ? ' moi' : '') + '" data-dc-rea="' + esc(k) + '" title="' + esc(es.map(function(e){ return e + ' ' + par[e].map(nomDe).join(', '); }).join(' · ')) + '">' + es.join('') + (n > 1 ? '<small>' + n + '</small>' : '') + '</button>';
  }
  function repondreA(k){
    var b = $('dc-rep-bar'); if(!b) return;
    var m = k ? msgs[k] : null;
    if(!m){ reponse = null; b.style.display = 'none'; return; }
    reponse = { k: k, de: m.de, t: resumeMsg(m).slice(0, 120) };
    $('dc-rep-qui').textContent = 'Répondre à ' + (m.de === moi() ? 'toi-même' : nomDe(m.de));
    $('dc-rep-txt').textContent = reponse.t;
    b.style.display = ''; var t = $('dc-texte'); if(t) t.focus();
  }
  function reagir(k, e){
    var m = msgs[k]; if(!m || !pret()) return;
    var deja = (m.rea || {})[moi()] === e;
    try{ window.db.ref('dct_chat/' + conv + '/' + k + '/rea/' + moi()).set(deja ? null : e); }catch(x){}
  }
  function supprimerMsg(k){
    var m = msgs[k]; if(!m || m.de !== moi() || !pret()) return;
    if(!window.confirm('Supprimer ce message pour tout le monde ?')) return;
    var u = {};
    u['dct_chat/' + conv + '/' + k] = { de: m.de, le: m.le, supprime: true };
    if(m.media) u['dct_chat_media/' + conv + '/' + k] = null;
    var d = dernier[conv]; if(d && +d.le === +m.le && d.de === m.de) u['dct_chat_dernier/' + conv + '/texte'] = '🚫 Message supprimé';
    window.db.ref().update(u).then(function(){ toast('🗑️ Message supprimé'); }).catch(function(e){ toast('❌ Échec : ' + ((e && e.message) || 'refusé')); });
  }
  function copier(k){
    var m = msgs[k], t = m ? String(m.texte || (m.lien ? m.lien.titre : '') || '') : '';
    if(!t){ toast('Rien à copier.'); return; }
    var ok = function(){ toast('📋 Copié'); };
    try{ navigator.clipboard.writeText(t).then(ok, function(){ vieuxCopier(t); ok(); }); }catch(e){ vieuxCopier(t); ok(); }
  }
  function vieuxCopier(t){ try{ var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }catch(e){} }
  function fermerMenu(){ if(menu){ menu.remove(); menu = null; } }
  function ouvrirMenu(k){
    var m = msgs[k]; if(!m || m.supprime || m.type === 'sys' || m.type === 'appel') return;
    fermerMenu();
    try{ if(navigator.vibrate) navigator.vibrate(12); }catch(e){}
    var mien = m.de === moi(), r = (m.rea || {})[moi()];
    menu = document.createElement('div'); menu.className = 'dc-flou';
    menu.innerHTML = '<div class="dc-flou-in' + (mien ? ' mien' : '') + '"><div class="dc-emo">' + EMOJIS.map(function(e){ return '<button type="button" data-dc-emo="' + e + '"' + (r === e ? ' class="sel"' : '') + '>' + e + '</button>'; }).join('') + '</div>'
      + '<div class="dc-flou-bul">' + esc(resumeMsg(m)).slice(0, 400) + '</div>'
      + '<div class="dc-menu"><button type="button" data-dc-act="rep">Répondre<span>↩︎</span></button>'
      + (m.texte || m.lien ? '<button type="button" data-dc-act="cop">Copier<span>⧉</span></button>' : '')
      + (mien ? '<button type="button" data-dc-act="sup" class="rouge">Supprimer pour tous<span>🗑</span></button>' : '') + '</div></div>';
    menu.addEventListener('click', function(e){
      var em = e.target.closest('[data-dc-emo]'), ac = e.target.closest('[data-dc-act]');
      if(em){ reagir(k, em.getAttribute('data-dc-emo')); fermerMenu(); return; }
      if(ac){ var a = ac.getAttribute('data-dc-act'); fermerMenu(); if(a === 'rep') repondreA(k); else if(a === 'cop') copier(k); else if(a === 'sup') supprimerMsg(k); return; }
      if(!e.target.closest('.dc-flou-in')) fermerMenu();
    });
    document.body.appendChild(menu);
  }
  // Appui long (≈ 0,45 s) sur une bulle ; clic droit sur ordinateur.
  (function(){
    var minu = null, x0 = 0, y0 = 0, cible = '', tire = false;
    var stop = function(){ if(minu){ clearTimeout(minu); minu = null; } };
    document.addEventListener('pointerdown', function(e){
      var b = e.target.closest ? e.target.closest('#s-discussion [data-dc-bul]') : null; if(!b || e.button > 0) return;
      if(e.target.closest('audio,.dc-rea,.dc-cite')) return;
      cible = b.getAttribute('data-dc-bul'); x0 = e.clientX; y0 = e.clientY; tire = false; stop();
      minu = setTimeout(function(){ minu = null; tire = true; ouvrirMenu(cible); }, 450);
    }, { passive: true });
    document.addEventListener('pointermove', function(e){ if(minu && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) stop(); }, { passive: true });
    document.addEventListener('pointerup', stop, { passive: true });
    document.addEventListener('pointercancel', stop, { passive: true });
    // après un appui long, le « clic » qui suit ne doit pas ouvrir la carte / la photo
    document.addEventListener('click', function(e){ if(tire){ tire = false; if(e.target.closest && e.target.closest('#s-discussion [data-dc-bul]')){ e.preventDefault(); e.stopPropagation(); } } }, true);
    document.addEventListener('contextmenu', function(e){ var b = e.target.closest ? e.target.closest('#s-discussion [data-dc-bul]') : null; if(!b) return; e.preventDefault(); stop(); ouvrirMenu(b.getAttribute('data-dc-bul')); });
  })();
  // « … en train d'écrire »
  function jEcris(){
    if(!conv || !pret()) return;
    var t = $('dc-texte'); if(!t || !String(t.value || '').trim()){ jArrete(); return; }
    if(Date.now() - dernierEcris < 3000) return; dernierEcris = Date.now();
    try{ window.db.ref('dct_chat_ecrit/' + conv + '/' + moi()).set(TS()); }catch(e){}
  }
  function jArrete(){
    if(!dernierEcris || !conv) return; dernierEcris = 0;
    try{ window.db.ref('dct_chat_ecrit/' + conv + '/' + moi()).remove(); }catch(e){}
  }
  function majEcrit(){
    var z = $('dc-ecrit'); if(!z) return;
    var qui = Object.keys(ecrits || {}).filter(function(id){ return id !== moi() && maintenant() - (+ecrits[id] || 0) < 7000; });
    var h = qui.length ? qui.slice(0, 3).map(function(id){ return avatar(id, 26); }).join('') + '<span class="dc-pts"><i></i><i></i><i></i></span><small>' + esc(qui.length === 1 ? nomDe(qui[0]) + ' écrit…' : qui.length + ' personnes écrivent…') + '</small>' : '';
    if(z.innerHTML !== h){ z.innerHTML = h; var box = $('dc-contenu'); if(h && box && box.scrollHeight - box.scrollTop - box.clientHeight < 160) box.scrollTop = box.scrollHeight; }
  }
  setInterval(function(){ if(conv) majEcrit(); }, 2000);

  /* ---------- photos et vocaux ---------- */
  var cache = {}, enCours = {};
  function duree(s){ s = Math.round(+s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function remplirMedias(bas){
    [].forEach.call(document.querySelectorAll('#dc-page [data-dc-media]'), function(el){
      var cle = el.getAttribute('data-dc-media');
      if(cache[cle]) return poserMedia(el, cache[cle], bas);
      if(enCours[cle] || !pret()) return; enCours[cle] = 1;
      window.db.ref('dct_chat_media/' + cle).once('value').then(function(sn){
        var v = sn.val(); delete enCours[cle];
        if(!v || !v.d){ el.textContent = '⚠️ Fichier introuvable'; return; }
        cache[cle] = v.d;
        [].forEach.call(document.querySelectorAll('#dc-page [data-dc-media="' + cle + '"]'), function(x){ poserMedia(x, v.d, bas); });
      }).catch(function(){ delete enCours[cle]; el.textContent = '⚠️ Pas de connexion'; });
    });
  }
  function poserMedia(el, d, bas){
    if(el.getAttribute('data-ok')) return; el.setAttribute('data-ok', '1');
    var box = $('dc-contenu'), bout = function(){ if(bas && box){ box.scrollTop = box.scrollHeight; } };
    if(el.getAttribute('data-dc-type') === 'vocal'){
      el.innerHTML = ''; var a = document.createElement('audio'); a.controls = true; a.preload = 'metadata'; a.src = d; el.appendChild(a); bout();
    } else {
      el.innerHTML = ''; var i = document.createElement('img'); i.alt = 'Photo'; i.onload = bout; i.src = d;
      i.onclick = function(){ grandePhoto(d); }; el.appendChild(i);
    }
  }
  function grandePhoto(d){
    if(window.dctZoomPhoto){ window.dctZoomPhoto(d); return; }   // zoom à deux doigts (zoom.js)
    var o = document.createElement('div'); o.className = 'dc-zoom';
    o.innerHTML = '<img alt="Photo"><button type="button" aria-label="Fermer">✕</button>';
    o.querySelector('img').src = d; o.onclick = function(){ o.remove(); };
    document.body.appendChild(o);
  }
  // Photo réduite (1280 px max, JPEG) avant l'envoi : ~150 Ko au lieu de plusieurs Mo.
  function envoyerPhoto(f){
    if(!conv) return;
    if(!pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    if(!/^image\//.test(f.type || 'image/')){ toast('⚠️ Choisis une photo.'); return; }
    var url = URL.createObjectURL(f), img = new Image();
    toast('📷 Envoi de la photo…');
    img.onload = function(){
      try{
        var max = 1280, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        var d = cv.toDataURL('image/jpeg', .72); URL.revokeObjectURL(url);
        if(d.length > 1500000) d = cv.toDataURL('image/jpeg', .5);
        var t = $('dc-texte'), leg = t ? String(t.value || '').trim() : '';
        if(t){ t.value = ''; taille(); }
        ecrire({ type: 'photo', texte: leg }, '📷 Photo' + (leg ? ' : ' + leg : ''), { d: d });
      }catch(e){ toast('❌ Photo illisible.'); }
    };
    img.onerror = function(){ URL.revokeObjectURL(url); toast('❌ Photo illisible (format non pris en charge).'); };
    img.src = url;
  }
  // Message vocal : toucher le micro → enregistrement (1 min max) → « Envoyer » ou « Annuler ».
  var VOCAL_MAX = 60, rec = null;
  function demarrerVocal(){
    if(rec || !conv) return;
    if(!pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder !== 'function'){ toast('⚠️ Ce téléphone ne permet pas d’enregistrer ici.'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function(flux){
      var types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'], type = '';
      for(var i = 0; i < types.length; i++){ try{ if(MediaRecorder.isTypeSupported(types[i])){ type = types[i]; break; } }catch(e){} }
      var mr; try{ mr = new MediaRecorder(flux, type ? { mimeType: type, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 }); }catch(e){ mr = new MediaRecorder(flux); }
      rec = { mr: mr, flux: flux, bouts: [], debut: Date.now(), garder: false, minuteur: null };
      mr.ondataavailable = function(e){ if(e.data && e.data.size) rec.bouts.push(e.data); };
      mr.onstop = finVocal;
      mr.start(1000);
      $('dc-rec').style.display = ''; $('dc-rec-t').textContent = '0:00';
      rec.minuteur = setInterval(function(){
        var s = (Date.now() - rec.debut) / 1000; $('dc-rec-t').textContent = duree(s);
        if(s >= VOCAL_MAX){ toast('⏱️ 1 minute maximum : vocal envoyé.'); arreterVocal(true); }
      }, 250);
    }).catch(function(){ toast('⚠️ Micro refusé. Autorise le micro dans les réglages du téléphone (Safari > Micro).'); });
  }
  function arreterVocal(garder){
    if(!rec) return; rec.garder = garder; clearInterval(rec.minuteur);
    $('dc-rec').style.display = 'none';
    try{ if(rec.mr.state !== 'inactive') rec.mr.stop(); else finVocal(); }catch(e){ finVocal(); }
  }
  function finVocal(){
    var r = rec; if(!r) return; rec = null;
    try{ r.flux.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
    var s = (Date.now() - r.debut) / 1000;
    if(!r.garder) return;
    if(s < 1 || !r.bouts.length){ toast('🎤 Trop court, recommence.'); return; }
    var blob = new Blob(r.bouts, { type: r.mr.mimeType || (r.bouts[0] && r.bouts[0].type) || 'audio/mp4' });
    var fr = new FileReader();
    fr.onload = function(){
      var d = String(fr.result || '');
      if(d.length > 1500000){ toast('⚠️ Vocal trop lourd, fais-le plus court.'); return; }
      ecrire({ type: 'vocal', duree: Math.round(s) }, '🎤 Message vocal (' + duree(s) + ')', { d: d });
    };
    fr.readAsDataURL(blob);
  }
  // Notification sur le téléphone : pas pour ceux qui ont déjà l'appli ouverte (ils voient le bandeau).
  function notifier(c, texte){
    try{
      var cibles = membres(c).filter(function(x){ return x !== moi() && !enLigne(x); });
      if(!cibles.length) return;
      var nom = nomDe(moi());
      window.db.ref('dct_file_push').push({
        titre: '💬 ' + nom + (c === 'equipe' ? ' · Équipe' : groupe(c) ? ' · ' + nomConv(c) : ''),
        corps: texte.length > 140 ? texte.slice(0, 137) + '…' : texte,
        sujet: 'chat-' + c,
        url: './dct-app.html?ouvrir=discussion',
        cibles: cibles, par: moi(), creeLe: Date.now(), envoye: false
      });
    }catch(e){ console.error('discussion : notification', e); }
  }

  // Quitter l'écran (barre du bas, notification…) ferme la conversation ouverte.
  if(typeof window.goTo === 'function'){
    var origGoTo = window.goTo;
    window.goTo = function(id){
      if(retourDc && id !== retourDc.ecran){ try{ finRetour(); }catch(e){} }
      var r = origGoTo.apply(this, arguments);
      if(id !== 's-discussion' && conv){ try{ fermerConv(); }catch(e){} }
      try{ poserBoutons(); }catch(e){}
      return r;
    };
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-dc-conv]') : null;
    if(b) ouvrirConv(b.getAttribute('data-dc-conv'));
    if(e.target.closest && e.target.closest('#dc-nv-grp')){ feuilleGroupe(null); return; }
    if(e.target.closest && e.target.closest('[data-dc-infos]') && groupe(conv)){ infosGroupe(); return; }
    var ra = e.target.closest ? e.target.closest('[data-dc-rea]') : null;
    if(ra){ var mr = msgs[ra.getAttribute('data-dc-rea')], mine = mr && (mr.rea || {})[moi()]; if(mine) reagir(ra.getAttribute('data-dc-rea'), mine); else ouvrirMenu(ra.getAttribute('data-dc-rea')); return; }
    var ci = e.target.closest ? e.target.closest('[data-dc-cite]') : null;
    if(ci){ var cm = document.querySelector('#dc-page [data-k="' + ci.getAttribute('data-dc-cite') + '"]'); if(cm){ cm.scrollIntoView({ block: 'center', behavior: 'smooth' }); cm.classList.add('dc-flash-m'); setTimeout(function(){ cm.classList.remove('dc-flash-m'); }, 1600); } else toast('Message trop ancien.'); return; }
    var l = e.target.closest ? e.target.closest('[data-dc-lien]') : null;
    if(l){ var m = msgs[l.getAttribute('data-dc-lien')]; if(m && m.lien) ouvrirLien(m.lien, conv); }
    var p = e.target.closest ? e.target.closest('[data-dc-partage]') : null;
    if(p){ var f = ECRANS[p.getAttribute('data-dc-partage')]; var x = f && f(); if(x) window.dcPartager(x); else toast('⚠️ Rien à envoyer sur cet écran.'); }
  });
  // Retour : depuis un écran ouvert par une carte, « ← » ramène à la conversation (sans toucher au bouton pour les autres fois).
  document.addEventListener('click', function(e){
    if(!retourDc) return;
    var bk = e.target.closest ? e.target.closest('.btn-back') : null; if(!bk) return;
    var a = document.querySelector('.screen.active');
    if(!a || a.id !== retourDc.ecran || !a.contains(bk) || bk !== premierRetour(a)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var c = retourDc.conv; finRetour(); window.depOuvrirEspaceDiscussion(c);
  }, true);

  /* ═════ « Envoyer à… » : montrer un écran de l'appli à un collègue (10/12/2026) ═════
     Cobey : « si j'ai besoin de montrer quelque chose à un autre collaborateur […] un bouton qui permet de rediriger vers un endroit ».
     Le message porte une carte { k, ico, titre, sous, + identifiants } ; la toucher rouvre le même écran (si on y a accès). */
  function txt(id){ var e = $(id); return e ? String(e.textContent || '').trim() : ''; }
  function nomClient(c){ var n = ''; try{ n = _composeNom(c.civilite, c.prenom, c.nom); }catch(e){} return (n || ((c.prenom || '') + ' ' + (c.nom || '')).trim() || c.name || 'Client').trim(); }
  // Une fiche client → carte { k:'client', collecteId, clientId, depot, france } (Cobey, 11/12/2026 : « il m'envoie directement le client »).
  function lienClient(colId, clientId, depot, france){
    var c = france ? (((window.franceData || {}).clients) || {})[clientId] : depot ? (window.depotClients || {})[clientId] : (((window.clientsParCollecte || {})[colId]) || {})[clientId];
    if(!c) return null;
    var col = (window.collectes || []).filter(function(o){ return o.id === colId; })[0];
    var ou = france ? 'France & Europe' : depot ? 'Dépôt' : ('Collecte' + (col && col.date ? ' du ' + col.date : ''));
    var nb = parseInt(c.colis || c.nbColis || 0, 10);
    return { k: 'client', ico: '👤', titre: nomClient(c), sous: [ou, c.ville || '', nb ? nb + ' colis' : ''].filter(Boolean).join(' · '),
      collecteId: depot || france ? '' : (colId || ''), clientId: clientId, depot: !!depot, france: !!france };
  }
  function ficheEnCours(){ var a = window._depFicheAcces; return a && a.clientId ? lienClient(a.colId, a.clientId, a.depot, a.france) : null; }
  var ECRANS = {
    's-client': function(){ return window.currentClientId ? lienClient(window.currentCollecteId, window.currentClientId, false, false) : null; },
    's-dep-fiche-lecture': ficheEnCours,
    's-france-client': function(){ var a = window._depFicheAcces; return a && a.france ? ficheEnCours() : null; },
    's-facture': function(){
      var x = typeof window._depFactureCtxPublic === 'function' ? window._depFactureCtxPublic() : null; if(!x || !x.clientId) return null;
      var c = x.france ? (((window.franceData || {}).clients) || {})[x.clientId] : x.depot ? (window.depotClients || {})[x.clientId] : (((window.clientsParCollecte || {})[x.collecteId]) || {})[x.clientId];
      if(!c) return null;
      var col = (window.collectes || []).filter(function(o){ return o.id === x.collecteId; })[0];
      return { k: 'facture', ico: '🧾', titre: 'Facture · ' + nomClient(c), sous: x.france ? 'France & Europe' : x.depot ? 'Dépôt' : ('Collecte' + (col && col.date ? ' du ' + col.date : '')),
        collecteId: x.collecteId || '', clientId: x.clientId, depot: !!x.depot, france: !!x.france };
    },
    's-depart-detail': function(){
      var id = typeof window._depDetailIdPublic === 'function' ? window._depDetailIdPublic() : null; if(!id) return null;
      return { k: 'depart', ico: '🚢', titre: 'Container · ' + (txt('dep-d-nom') || 'Départ'), sous: txt('dep-d-sub'), departId: id };
    },
    's-collecte': function(){
      var id = window.currentCollecteId; if(!id) return null;
      return { k: 'collecte', ico: '🚚', titre: 'Collecte · ' + (txt('col-date') || ''), sous: txt('col-statut'), collecteId: id };
    },
    's-camion': function(){
      var id = window.currentCollecteId, k = window.currentCamion; if(!id || !k) return null;
      return { k: 'tournee', ico: '🗺️', titre: 'Tournée · ' + (txt('camion-title') || 'Camion'), sous: 'Collecte ' + (txt('col-date') || ''), collecteId: id, camion: String(k) };
    },
    's-devis-doc': function(){
      var id = window._depDevisDocId, d = (window.devisData || {})[id]; if(!d) return null;
      return { k: 'devis', ico: '📋', titre: 'Devis · ' + nomClient(d), sous: (parseFloat(d.montant) ? d.montant + ' €' : ''), devisId: id };
    }
  };
  // Le bouton en haut à droite des écrans ci-dessus (à côté du bouton déjà présent, s'il y en a un).
  function poserBoutons(){
    if(!moi()) return;
    Object.keys(ECRANS).forEach(function(sid){
      var sc = $(sid), h = sc && sc.querySelector('.header'); if(!h || h.querySelector('[data-dc-partage]')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'dc-env-b'; b.setAttribute('data-dc-partage', sid);
      b.setAttribute('aria-label', 'Envoyer à un collègue dans la Discussion');
      var ic = '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
      var der = h.lastElementChild;
      if(der && der.tagName === 'DIV' && !der.textContent.trim() && !der.children.length && !der.id){ b.innerHTML = ic + 'Envoyer à…'; der.style.width = 'auto'; der.style.display = 'flex'; der.style.justifyContent = 'flex-end'; der.appendChild(b); }
      else { b.innerHTML = ic; b.classList.add('ico'); var w = document.createElement('div'); w.className = 'dc-env-w'; h.insertBefore(w, der); w.appendChild(b); if(der) w.appendChild(der); }
    });
  }
  setInterval(poserBoutons, 3000);

  var retourDc = null;
  function premierRetour(sc){ return sc.querySelector('.header .btn-back'); }
  function finRetour(){
    if(!retourDc) return;
    var sc = $(retourDc.ecran), bk = sc && premierRetour(sc);
    if(bk && retourDc.html != null && bk.getAttribute('data-dc-ret')){ bk.innerHTML = retourDc.html; bk.removeAttribute('data-dc-ret'); }
    retourDc = null;
  }
  var CASES = { client: function(l){ return l.france ? ['france'] : l.depot ? ['depot', 'departs'] : ['collecte', 'departs']; }, facture: function(l){ return l.france ? ['france'] : l.depot ? ['depot', 'departs'] : ['collecte', 'departs']; },
    depart: function(){ return ['departs']; }, collecte: function(){ return ['collecte']; }, tournee: function(){ return ['collecte']; },
    devis: function(){ return ['devis']; }, rappel: function(){ return ['rappel']; }, ramadan: function(){ return ['ramadan']; } };
  function permis(l){
    var f = CASES[l.k]; if(!f) return false;
    if(typeof window._depPeutCase !== 'function') return true;
    return f(l).some(function(c){ return window._depPeutCase(c); });
  }
  function ouvrirLien(l, depuisConv, sansRetour){
    if(!permis(l)){ toast('⛔ Réservé : tu n’as pas accès à cet écran.'); return; }
    var S = function(v){ return String(v == null ? '' : v); };
    try{
      if(l.k === 'facture'){ if(l.france) window.depOuvrirFactureFrance(S(l.clientId)); else window.depOuvrirFacture(S(l.collecteId), S(l.clientId), !!l.depot); }
      else if(l.k === 'client'){
        if(l.france) ouvrirFicheFrance(S(l.clientId));
        else if(l.depot){ var dc = (window.depotClients || {})[S(l.clientId)]; if(!dc) throw new Error('introuvable'); window.depOuvrirFicheDepot(S(dc.departId || ''), S(l.clientId)); }
        else { if(!(((window.clientsParCollecte || {})[S(l.collecteId)]) || {})[S(l.clientId)]) throw new Error('introuvable'); window.depOuvrirFicheClient(S(l.collecteId), S(l.clientId)); }
      }
      else if(l.k === 'depart') window.depDetail(S(l.departId));
      else if(l.k === 'collecte') ouvrirCollecte(S(l.collecteId));
      else if(l.k === 'tournee'){ ouvrirCollecte(S(l.collecteId)); openCamion(S(l.camion)); }
      else if(l.k === 'devis') window.depOuvrirDevisDoc(S(l.devisId));
      else if(l.k === 'rappel') window._rappelOuvrir(S(l.id));
      else if(l.k === 'ramadan') window._ramadanOuvrir(S(l.id));
    }catch(e){ console.error('discussion : ouvrir', e); toast('⚠️ Impossible d’ouvrir : la fiche a peut-être été supprimée.'); return; }
    if(sansRetour) return;
    setTimeout(function(){
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-discussion') return;
      var bk = premierRetour(a); if(!bk) return;
      retourDc = { ecran: a.id, conv: depuisConv, html: bk.innerHTML };
      bk.innerHTML = '&larr; Discussion'; bk.setAttribute('data-dc-ret', '1');
    }, 60);
  }
  function carteLien(l, k){
    var ok = permis(l);
    return '<button type="button" class="dc-carte' + (ok ? '' : ' ferme') + '" data-dc-lien="' + esc(k) + '"><span class="dc-carte-h"><span class="dc-carte-i">' + esc(l.ico || '🔗') + '</span><span class="dc-carte-t"><b>' + esc(l.titre || '') + '</b>'
      + (l.sous ? '<small>' + esc(l.sous) + '</small>' : '') + '</span></span><span class="dc-carte-o">' + (ok ? 'Ouvrir' : '🔒 Réservé') + '</span></button>';
  }

  // La feuille « Envoyer dans la Discussion » : à qui (une personne ou toute l'équipe) + un mot.
  var feuille = null;
  window.dcPartager = function(l){
    if(!l || !pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    demarrer();
    if(feuille) feuille.remove();
    var autres = equipe().filter(function(c){ return c.id !== moi(); });
    autres.sort(function(a, b){ return (enLigne(b.id) ? 1 : 0) - (enLigne(a.id) ? 1 : 0); });
    var choix = '';
    feuille = document.createElement('div'); feuille.className = 'dc-voile';
    feuille.innerHTML = '<div class="dc-feuille" role="dialog" aria-label="Envoyer dans la Discussion"><h3>Envoyer dans la Discussion</h3>'
      + '<div class="dc-carte apercu"><span class="dc-carte-h"><span class="dc-carte-i">' + esc(l.ico || '🔗') + '</span><span class="dc-carte-t"><b>' + esc(l.titre || '') + '</b>' + (l.sous ? '<small>' + esc(l.sous) + '</small>' : '') + '</span></span></div>'
      + '<div class="dc-qui">'
      + '<button type="button" class="dc-choix" data-dc-qui="equipe"><span class="dc-grp" style="width:36px;height:36px"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>Toute l’équipe<span class="dc-rad"></span></button>'
      + Object.keys(groupes).filter(function(g){ return estAMoi('g_' + g); }).map(function(g){ return '<button type="button" class="dc-choix" data-dc-qui="g_' + esc(g) + '">' + avGroupe('g_' + g, 36) + esc(nomConv('g_' + g)) + '<span class="dc-rad"></span></button>'; }).join('')
      + autres.map(function(c){ return '<button type="button" class="dc-choix" data-dc-qui="' + esc(c.id) + '">' + avatar(c.id, 36) + esc(nomDe(c.id)) + '<span class="dc-rad"></span></button>'; }).join('')
      + '</div><textarea id="dc-mot" rows="2" maxlength="500" placeholder="Ajouter un mot (facultatif)"></textarea>'
      + '<button type="button" class="dc-ok" id="dc-part-ok" disabled>Choisis à qui l’envoyer</button><button type="button" class="dc-annul" id="dc-part-annul">Annuler</button></div>';
    document.body.appendChild(feuille);
    var fermer = function(){ if(feuille){ feuille.remove(); feuille = null; } };
    feuille.addEventListener('click', function(e){
      if(e.target === feuille) return fermer();
      var q = e.target.closest('[data-dc-qui]');
      if(q){
        choix = q.getAttribute('data-dc-qui');
        [].forEach.call(feuille.querySelectorAll('[data-dc-qui]'), function(x){ x.classList.toggle('sel', x === q); });
        var ok = $('dc-part-ok'); ok.disabled = false; ok.textContent = 'Envoyer à ' + (choix === 'equipe' ? 'toute l’équipe' : choix.indexOf('g_') === 0 ? nomConv(choix) : nomDe(choix));
      }
    });
    $('dc-part-annul').onclick = fermer;
    $('dc-part-ok').onclick = function(){
      if(!choix) return;
      var c = choix === 'equipe' || choix.indexOf('g_') === 0 ? choix : convPrivee(moi(), choix), mot = String(($('dc-mot') || {}).value || '').trim();
      var lien = {}; Object.keys(l).forEach(function(k){ var v = l[k]; if(v != null && typeof v !== 'object') lien[k] = typeof v === 'string' ? v.slice(0, 200) : v; });
      this.disabled = true; this.textContent = 'Envoi…';
      ecrire({ type: 'lien', lien: lien, texte: mot }, (l.ico || '🔗') + ' ' + (l.titre || '') + (mot ? ' : ' + mot : ''), null, c)
        .then(function(){ fermer(); toast('✅ Envoyé à ' + (choix === 'equipe' ? 'toute l’équipe' : choix.indexOf('g_') === 0 ? nomConv(choix) : nomDe(choix))); })
        .catch(function(){ var b = $('dc-part-ok'); if(b){ b.disabled = false; b.textContent = 'Réessayer'; } });
    };
  };

  /* ═════ Groupes au choix (Cobey, 11/12/2026 : « faire des groupes de discussion au choix avec qui on veut ») ═════
     Créer : un nom + les personnes. Dans le groupe, toucher le titre : renommer, ajouter, retirer (créateur ou direction), quitter.
     Les changements laissent une petite ligne dans le fil (« Eric a ajouté Samba »). */
  function sysMsg(c, texte){ return ecrire({ type: 'sys', texte: texte }, texte, null, c); }
  function feuilleGroupe(c){
    if(!pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    var g = c ? groupe(c) : null, deja = g ? membres(c) : [];
    var autres = equipe().filter(function(x){ return x.id !== moi() && deja.indexOf(x.id) < 0; });
    var choisis = {};
    var v = document.createElement('div'); v.className = 'dc-voile';
    v.innerHTML = '<div class="dc-feuille" role="dialog"><h3>' + (g ? 'Ajouter au groupe' : 'Nouveau groupe') + '</h3>'
      + (g ? '' : '<input id="dc-g-nom" class="dc-champ" maxlength="40" placeholder="Nom du groupe (ex. Équipe Dakar)" autocomplete="off">')
      + '<div class="dc-sec" style="margin:6px 2px">' + (g ? 'Qui ajouter ?' : 'Avec qui ?') + '</div>'
      + '<div class="dc-qui">' + (autres.length ? autres.map(function(x){ return '<button type="button" class="dc-choix" data-dc-m="' + esc(x.id) + '">' + avatar(x.id, 36) + esc(nomDe(x.id)) + '<span class="dc-rad dc-coc"></span></button>'; }).join('') : '<div class="dc-ons-vide">Tout le monde est déjà dans le groupe.</div>') + '</div>'
      + '<button type="button" class="dc-ok" id="dc-g-ok" disabled>' + (g ? 'Choisis qui ajouter' : 'Donne un nom et choisis les personnes') + '</button><button type="button" class="dc-annul" id="dc-g-annul">Annuler</button></div>';
    document.body.appendChild(v);
    var fermer = function(){ v.remove(); };
    var etat = function(){
      var n = Object.keys(choisis).length, nom = g ? 'x' : String(($('dc-g-nom') || {}).value || '').trim(), ok = $('dc-g-ok');
      ok.disabled = !n || !nom;
      ok.textContent = !n || !nom ? (g ? 'Choisis qui ajouter' : 'Donne un nom et choisis les personnes') : (g ? 'Ajouter (' + n + ')' : 'Créer le groupe (' + (n + 1) + ' personnes)');
    };
    if(!g) $('dc-g-nom').addEventListener('input', etat);
    v.addEventListener('click', function(e){
      if(e.target === v) return fermer();
      var q = e.target.closest('[data-dc-m]'); if(!q) return;
      var id = q.getAttribute('data-dc-m'); if(choisis[id]) delete choisis[id]; else choisis[id] = true;
      q.classList.toggle('sel', !!choisis[id]); etat();
    });
    $('dc-g-annul').onclick = fermer;
    $('dc-g-ok').onclick = function(){
      var ids = Object.keys(choisis); if(!ids.length) return;
      this.disabled = true;
      var noms = ids.map(nomDe).join(', ');
      if(g){
        var u = {}; ids.forEach(function(id){ u['dct_chat_groupes/' + c.slice(2) + '/membres/' + id] = true; });
        window.db.ref().update(u).then(function(){ fermer(); sysMsg(c, nomDe(moi()) + ' a ajouté ' + noms); toast('✅ Ajouté au groupe'); })
          .catch(function(e2){ toast('❌ ' + ((e2 && e2.message) || 'refusé')); fermer(); });
        return;
      }
      var nom = String($('dc-g-nom').value || '').trim().slice(0, 40), k = window.db.ref('dct_chat_groupes').push().key, mb = {};
      mb[moi()] = true; ids.forEach(function(id){ mb[id] = true; });
      var fiche = { nom: nom, membres: mb, par: moi(), le: TS() };
      window.db.ref('dct_chat_groupes/' + k).set(fiche).then(function(){
        groupes[k] = { nom: nom, membres: mb, par: moi(), le: maintenant() };
        fermer(); sysMsg('g_' + k, nomDe(moi()) + ' a créé le groupe « ' + nom + ' » avec ' + noms);
        window.depOuvrirEspaceDiscussion('g_' + k);
      }).catch(function(e2){ toast('❌ Groupe non créé : ' + ((e2 && e2.message) || 'refusé')); fermer(); });
    };
    setTimeout(function(){ try{ if(!g) $('dc-g-nom').focus(); }catch(e){} }, 60);
  }
  function peutRetirer(c){ var g = groupe(c), me = collab(moi()) || {}; return !!(g && (g.par === moi() || me.admin)); }
  function infosGroupe(){
    var c = conv, g = groupe(c); if(!g) return;
    var mb = membres(c), retirer = peutRetirer(c);
    var v = document.createElement('div'); v.className = 'dc-voile';
    v.innerHTML = '<div class="dc-feuille" role="dialog"><div class="dc-g-tete">' + avGroupe(c, 64) + '<b id="dc-g-titre">' + esc(nomConv(c)) + '</b><small>Groupe · ' + mb.length + ' membres · créé par ' + esc(g.par === moi() ? 'toi' : nomDe(g.par)) + '</small></div>'
      + '<button type="button" class="dc-g-act" data-dc-g="renommer">✏️ Renommer le groupe</button>'
      + '<button type="button" class="dc-g-act" data-dc-g="ajouter">➕ Ajouter des personnes</button>'
      + '<div class="dc-sec" style="margin:12px 2px 6px">Membres</div><div class="dc-qui">'
      + mb.map(function(id){ return '<div class="dc-choix dc-g-m">' + avatar(id, 36) + '<span class="dc-g-n">' + esc(id === moi() ? 'Toi' : nomDe(id)) + (id === g.par ? ' <em>créateur</em>' : '') + '</span>'
          + (retirer && id !== moi() ? '<button type="button" class="dc-g-x" data-dc-retirer="' + esc(id) + '">Retirer</button>' : '') + '</div>'; }).join('')
      + '</div><button type="button" class="dc-g-act rouge" data-dc-g="quitter">🚪 Quitter le groupe</button><button type="button" class="dc-annul" data-dc-g="fermer">Fermer</button></div>';
    document.body.appendChild(v);
    var fermer = function(){ v.remove(); };
    var base = 'dct_chat_groupes/' + c.slice(2);
    v.addEventListener('click', function(e){
      if(e.target === v) return fermer();
      var x = e.target.closest('[data-dc-retirer]');
      if(x){
        var id = x.getAttribute('data-dc-retirer');
        if(!window.confirm('Retirer ' + nomDe(id) + ' du groupe ?')) return;
        window.db.ref(base + '/membres/' + id).remove().then(function(){ sysMsg(c, nomDe(moi()) + ' a retiré ' + nomDe(id)); fermer(); infosGroupe(); });
        return;
      }
      var a = e.target.closest('[data-dc-g]'); if(!a) return;
      var act = a.getAttribute('data-dc-g');
      if(act === 'fermer') return fermer();
      if(act === 'ajouter'){ fermer(); feuilleGroupe(c); return; }
      if(act === 'renommer'){
        var n = window.prompt('Nouveau nom du groupe', nomConv(c)); n = String(n || '').trim().slice(0, 40);
        if(!n || n === nomConv(c)) return;
        window.db.ref(base + '/nom').set(n).then(function(){ sysMsg(c, nomDe(moi()) + ' a renommé le groupe « ' + n + ' »'); fermer(); });
        return;
      }
      if(act === 'quitter'){
        if(!window.confirm('Quitter le groupe « ' + nomConv(c) + ' » ? Tu ne verras plus ses messages.')) return;
        sysMsg(c, nomDe(moi()) + ' a quitté le groupe').then(function(){ return window.db.ref(base + '/membres/' + moi()).remove(); })
          .then(function(){ fermer(); fermerConv(); rendre(true); toast('🚪 Tu as quitté le groupe'); });
      }
    });
  }

  /* ---------- styles (variables du thème : marche en V1, V2 clair et sombre) ---------- */
  /* Fond des conversations « à la WhatsApp » avec des petits dessins DCT au trait (Cobey, 11/12/2026) :
     camion, fût, étoile, colis, container, bateau, repère, « DCT ». */
  function fondDct(c, op){
    var star = 'M10 0l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L10 15l-5.9 3.2 1.3-6.6L.5 7l6.6-.8z';
    var t = '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260"><g fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="' + op + '">'
      + '<g transform="translate(16,22) rotate(-6)"><rect x="0" y="6" width="46" height="24" rx="2"/><path d="M8 10v16M16 10v16M24 10v16M32 10v16M40 10v16"/><path d="M46 13h12l8 9v8H46z"/><path d="M51 16v6h10"/><circle cx="12" cy="34" r="4"/><circle cx="56" cy="34" r="4"/></g>'
      + '<g transform="translate(178,16) rotate(8)"><path d="M4 2h22c3 9 3 27 0 36H4C1 29 1 11 4 2z"/><path d="M2 13h26M2 27h26"/></g>'
      + '<g transform="translate(104,30) rotate(12)"><path d="' + star + '"/></g>'
      + '<g transform="translate(110,96) rotate(-8)"><path d="M2 10 18 2l16 8v18l-16 8-16-8z"/><path d="M2 10l16 8 16-8M18 18v18M10 6l16 8"/></g>'
      + '<g transform="translate(14,124) rotate(5)"><rect x="0" y="0" width="58" height="26" rx="2"/><path d="M8 5v16M16 5v16M24 5v16M32 5v16M40 5v16M48 5v16"/></g>'
      + '<g transform="translate(176,112) rotate(-4)"><path d="M0 24h62l-8 12H8z"/><rect x="12" y="14" width="12" height="10"/><rect x="26" y="14" width="12" height="10"/><rect x="19" y="4" width="12" height="10"/><path d="M-2 44c6-4 10 4 16 0s10 4 16 0 10 4 16 0 10 4 16 0"/></g>'
      + '<g transform="translate(40,196) rotate(-10)"><path d="M10 0a9 9 0 0 1 9 9c0 7-9 16-9 16S1 16 1 9a9 9 0 0 1 9-9z"/><circle cx="10" cy="9" r="3"/></g>'
      + '<text x="108" y="214" transform="rotate(-8 130 205)" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="22" letter-spacing="2" stroke-width="1.4">DCT</text>'
      + '<g transform="translate(212,206) rotate(-14) scale(.75)"><path d="' + star + '"/></g>'
      + '<circle cx="86" cy="84" r="2.5"/><circle cx="160" cy="70" r="2"/><circle cx="92" cy="160" r="2"/><circle cx="240" cy="96" r="2.5"/><circle cx="160" cy="244" r="2"/><circle cx="16" cy="96" r="2"/>'
      + '</g></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(t) + '")';
  }
  var st = document.createElement('style');
  st.textContent = ''
    + '#s-discussion .content{padding-bottom:96px}'
    + '.dc-sec{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text3,#777);margin:16px 4px 8px;display:flex;align-items:center;gap:6px}'
    + '.dc-ligne{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--white,#fff);color:var(--text,#111);border:1px solid var(--border,#e5e5e5);border-radius:18px;padding:11px 12px;margin-bottom:8px;font:inherit;cursor:pointer}'
    + '.dc-ligne.nl{border-color:#0A84FF;box-shadow:0 0 0 1px #0A84FF inset}'
    + '.dc-mil{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.dc-mil b{font-size:15.5px}.dc-mil small{font-size:13px;color:var(--text3,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dc-mil em{font-style:normal}'
    + '.dc-ligne.nl .dc-mil small{color:var(--text,#111);font-weight:700}'
    + '.dc-dr{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none}.dc-dr small{font-size:11.5px;color:var(--text3,#888)}'
    + '.dc-nb{font-style:normal;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:#0A84FF;color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center}'
    + '.dc-av-w{position:relative;display:inline-block;flex:none}.dc-av{display:flex;align-items:center;justify-content:center;border-radius:50%;font-weight:800;box-sizing:border-box}'
    + '.dc-pt{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#22C55E;border:2.5px solid var(--white,#fff);box-sizing:content-box}'
    + '.dc-pt.dc-pt-l{position:static;display:inline-block;width:9px;height:9px;border:0;vertical-align:middle}'
    + '.dc-grp{width:44px;height:44px;border-radius:50%;background:linear-gradient(145deg,#3A9DFF,#0062CC);display:flex;align-items:center;justify-content:center;flex:none}'
    + '.dc-grp svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.dc-vide{text-align:center;color:var(--text3,#888);padding:18px 10px;font-size:14px}'
    + '.dc-aide{font-size:12.5px;color:var(--text3,#777);margin:16px 6px 0;line-height:1.4}'
    + '.dc-tete{display:flex;align-items:center;gap:12px;background:var(--white,#fff);border:1px solid var(--border,#e5e5e5);border-radius:18px;padding:10px 12px;margin-bottom:10px}'
    + '.dc-tete div{display:flex;flex-direction:column;min-width:0}.dc-tete b{font-size:16px}.dc-tete small{font-size:12.5px;color:var(--text3,#777)}'
    + '.dc-fil{display:flex;flex-direction:column;gap:3px}'
    + '.dc-jour{text-align:center;margin:12px 0 8px}.dc-jour span{font-size:11.5px;font-weight:700;color:var(--text3,#777);background:var(--bg,#f1f1f1);border-radius:10px;padding:4px 10px}'
    + '.dc-msg{display:flex;align-items:flex-end;gap:7px;margin-top:6px;max-width:100%}.dc-msg.suite{margin-top:0}.dc-msg.mien{justify-content:flex-end}'
    + '.dc-av-vide{width:30px;flex:none}'
    + '.dc-bul{max-width:78%;background:var(--white,#fff);color:var(--text,#111);border:1px solid var(--border,#e5e5e5);border-radius:18px 18px 18px 6px;padding:7px 11px 5px;display:flex;flex-direction:column;box-shadow:0 1px 2px rgba(0,0,0,.05)}'
    + '.dc-bul b{font-size:12.5px;margin-bottom:1px}.dc-txt{font-size:15px;line-height:1.35;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}'
    + '.dc-bul small{align-self:flex-end;font-size:10.5px;color:var(--text3,#888);margin-top:2px}'
    + '.dc-msg.mien .dc-bul{background:#0A84FF;color:#fff;border-color:#0A84FF;border-radius:18px 18px 6px 18px}.dc-msg.mien .dc-bul small{color:rgba(255,255,255,.8)}'
    + '.dc-lu{align-self:flex-end;text-align:right;font-size:11.5px;color:var(--text3,#777);margin:3px 4px 0;font-weight:600}'
    + '.dc-saisie{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;gap:8px;align-items:flex-end;padding:10px 12px max(10px,env(safe-area-inset-bottom,0px));background:var(--white,#fff);border-top:1px solid var(--border,#e5e5e5);max-width:480px;margin:0 auto;box-sizing:border-box}'
    + '#s-discussion:not(.active) .dc-saisie{display:none !important}'
    + '.dc-saisie textarea{flex:1;resize:none;border:1.5px solid var(--border,#ddd);border-radius:20px;padding:10px 14px;font:500 16px var(--font,inherit);background:var(--bg,#f6f6f6);color:var(--text,#111);max-height:130px;box-sizing:border-box}'
    + '.dc-saisie button{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:#0A84FF;display:flex;align-items:center;justify-content:center;cursor:pointer}'
    + '.dc-saisie button svg{width:21px;height:21px;fill:#fff}'
    + '.dc-saisie .dc-photo-b,.dc-saisie #dc-micro{background:transparent}.dc-saisie .dc-photo-b svg,.dc-saisie #dc-micro svg{width:25px;height:25px;fill:none;stroke:#0A84FF;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.dc-rec{position:absolute;inset:0;display:flex;align-items:center;gap:10px;padding:10px 12px max(10px,env(safe-area-inset-bottom,0px));background:var(--white,#fff)}'
    + '.dc-rec b{font-size:17px;font-variant-numeric:tabular-nums}.dc-rec-l{flex:1;color:var(--text3,#777);font-size:13.5px}'
    + '.dc-rec-pt{width:12px;height:12px;border-radius:50%;background:#E0352B;animation:dcbat 1s infinite}@keyframes dcbat{50%{opacity:.25}}'
    + '.dc-saisie .dc-rec-x{width:auto;height:auto;border-radius:12px;background:var(--bg,#f1f1f1);color:#C0392B;font:700 14px var(--font,inherit);padding:10px 12px}'
    + '.dc-media{margin:2px 0 3px;font-size:13px;color:var(--text3,#888)}.dc-media img{display:block;max-width:230px;max-height:300px;width:auto;height:auto;border-radius:12px;cursor:zoom-in}'
    + '.dc-media.voc audio{display:block;width:230px;max-width:100%;height:40px}'
    + '.dc-zoom{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center}.dc-zoom img{max-width:100%;max-height:100%;object-fit:contain}'
    + '.dc-zoom button{position:absolute;top:max(14px,env(safe-area-inset-top,0px));right:14px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:20px}'
    + '.dc-env-b{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:13px;background:#0A84FF;color:#fff;font:800 13px var(--font,inherit);padding:8px 11px;cursor:pointer;white-space:nowrap;box-shadow:0 3px 10px rgba(10,132,255,.3)}'
    + '.dc-env-b svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}'
    + '.dc-env-b.ico{padding:8px;border-radius:50%}.dc-env-b.large{display:flex;width:100%;justify-content:center;margin-top:10px;padding:12px;font-size:14.5px}'
    + '.dc-env-w{display:flex;align-items:center;gap:6px}'
    + '.dc-flash{box-shadow:0 0 0 3px #0A84FF !important;transition:box-shadow .3s}'
    + '.dc-carte{display:flex;flex-direction:column;gap:7px;width:100%;min-width:200px;text-align:left;background:var(--white,#fff);color:var(--text,#111);border:1px solid var(--border,#e2e2e2);border-radius:14px;padding:9px;margin:2px 0 4px;font:inherit;cursor:pointer}'
    + '.dc-carte-h{display:flex;gap:9px;align-items:center}.dc-carte-i{width:36px;height:36px;border-radius:10px;background:#DDEBFF;display:flex;align-items:center;justify-content:center;font-size:18px;flex:none}'
    + '.dc-carte-t{display:flex;flex-direction:column;min-width:0}.dc-carte-t b{font-size:14px;line-height:1.25}.dc-carte-t small{font-size:12px;color:var(--text3,#777);align-self:auto !important;margin:0 !important}'
    + '.dc-carte-o{background:#0A84FF;color:#fff;font-weight:800;font-size:13px;text-align:center;border-radius:10px;padding:8px}.dc-carte.ferme .dc-carte-o{background:var(--bg,#eee);color:var(--text3,#777)}'
    + '.dc-msg.mien .dc-carte{border-color:rgba(255,255,255,.5)}'
    + '.dc-msg.mien .dc-carte small{color:var(--text3,#777) !important}'
    + '.dc-voile{position:fixed;inset:0;z-index:100003;background:rgba(8,18,30,.45);display:flex;align-items:flex-end;justify-content:center}'
    + '.dc-feuille{width:100%;max-width:480px;max-height:88vh;overflow:auto;box-sizing:border-box;background:var(--white,#fff);color:var(--text,#111);border-radius:24px 24px 0 0;padding:16px 16px max(18px,env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:8px}'
    + '.dc-feuille h3{margin:0 0 2px;font-size:17px}.dc-carte.apercu{cursor:default;background:var(--bg,#f4f6f8)}'
    + '.dc-qui{display:flex;flex-direction:column;gap:2px}.dc-choix{display:flex;align-items:center;gap:11px;border:0;background:transparent;color:inherit;font:700 15px var(--font,inherit);padding:7px 6px;border-radius:12px;cursor:pointer;text-align:left}'
    + '.dc-choix .dc-rad{margin-left:auto;width:20px;height:20px;border-radius:50%;border:2px solid var(--border,#ccc);flex:none}.dc-choix.sel{background:#E5F0FF}.dc-choix.sel .dc-rad{background:#0A84FF;border-color:#0A84FF;box-shadow:inset 0 0 0 4px #fff}'
    + '#dc-mot{width:100%;box-sizing:border-box;border:1.5px solid var(--border,#ddd);border-radius:14px;padding:10px 12px;font:500 16px var(--font,inherit);background:var(--white,#fff);color:inherit;resize:none}'
    + '.dc-ok{border:0;border-radius:14px;background:#0A84FF;color:#fff;font:800 15px var(--font,inherit);padding:13px;cursor:pointer}.dc-ok:disabled{opacity:.5}'
    + '.dc-annul{border:0;background:transparent;color:var(--text3,#777);font:700 14px var(--font,inherit);padding:8px;cursor:pointer}'
    + '.dep-case-pas{position:absolute;top:8px;right:8px;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;background:#0A84FF;color:#fff;font-size:12.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(10,132,255,.4)}';
  // 11/12/2026 — nouveau look (aperçu validé par Cobey) : fond à motif, en-tête compact, bulles en dégradé, réactions, citations.
  st.textContent += ''
    + '#s-discussion.dc-en-conv .content{background-color:var(--dc-fond,#f3f7fc);background-image:' + fondDct('#0A84FF', .16) + ';background-size:260px 260px;background-repeat:repeat;padding-bottom:110px}'
    + '@media (prefers-color-scheme:dark){html.look-v2:not([data-mode="light"]) #s-discussion{--dc-fond:#0c1422}html.look-v2:not([data-mode="light"]) #s-discussion.dc-en-conv .content{background-image:' + fondDct('#5b8fd6', .22) + '}}html.look-v2[data-mode="dark"] #s-discussion{--dc-fond:#0c1422}html.look-v2[data-mode="dark"] #s-discussion.dc-en-conv .content{background-image:' + fondDct('#5b8fd6', .22) + '}'
    + '.dc-ht{display:inline-flex;align-items:center;gap:9px;text-align:left;max-width:100%}.dc-ht-t{display:flex;flex-direction:column;min-width:0;line-height:1.15}'
    + '.dc-ht-t b{font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dc-ht-t small{font-size:12px;font-weight:600;color:var(--text3,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px}.dc-ht-t small.on{color:#16a34a}'
    + '.dc-cherche{margin:0 0 10px}.dc-cherche input{width:100%;box-sizing:border-box;border:0;border-radius:12px;background:var(--white,#fff);color:var(--text,#111);padding:10px 14px;font:500 16px var(--font,inherit);box-shadow:inset 0 0 0 1px var(--border,#e3e8ee)}'
    + '.dc-ons{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 12px;scrollbar-width:none}.dc-ons::-webkit-scrollbar{display:none}'
    + '.dc-ons button{display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:transparent;color:var(--text,#111);font:700 11.5px var(--font,inherit);cursor:pointer;flex:none;width:62px}'
    + '.dc-ons button span:last-child{max-width:62px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.dc-ons .dc-av{box-shadow:0 0 0 2.5px var(--white,#fff),0 0 0 4.5px #22C55E}.dc-ons .dc-pt{display:none}.dc-ons-vide{font-size:13px;color:var(--text3,#888);padding:6px 2px}'
    + '.dc-liste{background:var(--white,#fff);border-radius:18px;overflow:hidden;box-shadow:0 1px 3px rgba(15,27,42,.06);border:1px solid var(--border,#e8edf2)}'
    + '.dc-ligne{border:0 !important;border-radius:0 !important;margin:0 !important;box-shadow:none !important;padding:11px 14px !important;border-bottom:1px solid var(--border,#eef1f5) !important;background:transparent !important}.dc-ligne:last-child{border-bottom:0 !important}'
    + '.dc-l1,.dc-l2{display:flex;align-items:center;justify-content:space-between;gap:8px}.dc-l1 b{font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dc-l1 small{font-size:12px;color:var(--text3,#888);flex:none}.dc-l1 small.az{color:#0A84FF;font-weight:800}'
    + '.dc-l2 small{flex:1;min-width:0}.dc-ligne.nl .dc-l2 small{color:var(--text,#111);font-weight:600}'
    + '.dc-bul{position:relative;border:0 !important;border-radius:20px 20px 20px 6px;padding:8px 12px 6px;box-shadow:0 1px 2px rgba(15,27,42,.10);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'
    + '.dc-msg.suite .dc-bul{border-radius:20px 20px 20px 6px}.dc-msg{margin-top:8px}.dc-msg.suite{margin-top:2px}.dc-msg.a-rea{margin-bottom:12px}'
    + '.dc-msg.mien .dc-bul{background:linear-gradient(160deg,#3A9DFF,#0A84FF 60%,#0070E8) !important;border-radius:20px 20px 6px 20px}'
    + '.dc-bul .dc-nom{font-size:12px;font-weight:800;margin-bottom:1px}'
    + '.dc-bul.supp,.dc-msg.mien .dc-bul.supp{background:var(--dc-fond,#f3f7fc) !important;box-shadow:inset 0 0 0 1px var(--border,#dde3ea) !important;color:var(--text3,#888) !important;font-style:italic}.dc-bul.supp small,.dc-msg.mien .dc-bul.supp small{color:var(--text3,#999) !important}'
    + '.dc-cite{display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:0;border-left:3px solid #0A84FF;background:#E3EFFF;color:var(--text,#111);border-radius:8px;padding:4px 8px;margin:2px 0 5px;font:500 12.5px var(--font,inherit);cursor:pointer;max-width:100%}'
    + '.dc-cite b{font-size:11.5px;color:#0062CC;margin:0}.dc-cite span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}'
    + '.dc-msg.mien .dc-cite{background:rgba(255,255,255,.2);border-color:#fff;color:#fff}.dc-msg.mien .dc-cite b{color:#fff}'
    + '.dc-rea{position:absolute;bottom:-14px;right:10px;display:flex;align-items:center;gap:1px;border:0;background:var(--white,#fff);border-radius:12px;padding:2px 6px;font-size:13px;line-height:1.2;box-shadow:0 1px 4px rgba(15,27,42,.2);cursor:pointer;white-space:nowrap}'
    + '.dc-rea small{font-size:11px !important;font-weight:800;color:var(--text3,#777) !important;margin:0 0 0 3px !important}.dc-rea.moi{box-shadow:0 0 0 1.5px #0A84FF,0 1px 4px rgba(15,27,42,.2)}'
    + '.dc-msg:not(.mien) .dc-rea{right:auto;left:10px}'
    + '.dc-sec-on{margin:4px 4px 6px;color:#16a34a}'
    + '.dc-grp-g{color:#fff;font-weight:800;background:linear-gradient(145deg,#2DD4BF,#0F766E)}'
    + '.dc-nv-grp{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:#0A84FF;font:800 15px var(--font,inherit);padding:4px 6px 12px;cursor:pointer}.dc-nv-grp svg{width:18px;height:18px;fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round}'
    + '.dc-sys{align-self:center;text-align:center;margin:6px auto;max-width:86%}.dc-sys span{display:inline-block;font-size:12px;font-weight:700;color:var(--text3,#666);background:var(--white,#fff);border-radius:10px;padding:4px 10px;box-shadow:0 1px 1px rgba(0,0,0,.06)}'
    + '.dc-ht-g{cursor:pointer}.dc-champ{width:100%;box-sizing:border-box;border:1px solid var(--border,#dde3ea);border-radius:12px;padding:11px 12px;font:inherit;font-size:16px;background:var(--white,#fff);color:var(--text,#111);margin-bottom:6px}'
    + '.dc-rad.dc-coc{border-radius:6px}.dc-choix.sel .dc-rad.dc-coc{box-shadow:none}.dc-choix.sel .dc-rad.dc-coc::after{content:"✓";color:#fff;font-size:13px;font-weight:900;display:flex;align-items:center;justify-content:center;width:100%;height:100%}'
    + '.dc-g-tete{display:flex;flex-direction:column;align-items:center;gap:6px;margin:4px 0 12px}.dc-g-tete b{font-size:19px}.dc-g-tete small{color:var(--text3,#777);font-size:13px}'
    + '.dc-g-act{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--border,#eee);background:transparent;color:#0A84FF;font:700 15.5px var(--font,inherit);padding:12px 4px;cursor:pointer}.dc-g-act.rouge{color:#dc2626;border-bottom:0;margin-top:8px}'
    + '.dc-g-m{cursor:default}.dc-g-n{flex:1}.dc-g-n em{font-style:normal;font-size:11.5px;color:var(--text3,#888);font-weight:700}.dc-g-x{border:1px solid #fecaca;background:#fff1f2;color:#dc2626;border-radius:10px;padding:5px 10px;font:700 12.5px var(--font,inherit);cursor:pointer}'
    + '.dc-coche{width:18px;height:16px;margin-left:3px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.75}.dc-coche.part{opacity:.9}.dc-coche.lu{opacity:1;stroke:#7DF9C4;stroke-width:2.2}'
    + '.dc-lu{display:flex;align-items:center;justify-content:flex-end;gap:4px}.dc-lu-av{display:inline-flex;padding-left:5px}.dc-lu-av .dc-av-w{margin-left:-5px}.dc-lu-av .dc-av{border:1.5px solid var(--white,#fff);font-size:7px !important}.dc-lu-av .dc-pt{display:none}'
    + '.dc-flash-m .dc-bul{box-shadow:0 0 0 3px #0A84FF !important;transition:box-shadow .3s}'
    + '.dc-ecrit{display:flex;align-items:center;gap:6px;min-height:0;margin-top:6px}.dc-ecrit:empty{display:none}.dc-ecrit small{font-size:12px;color:var(--text3,#777);font-weight:600}'
    + '.dc-pts{display:inline-flex;gap:3px;background:var(--white,#fff);border-radius:14px;padding:8px 10px;box-shadow:0 1px 2px rgba(15,27,42,.1)}.dc-pts i{width:6px;height:6px;border-radius:50%;background:#9aa5b5;animation:dcpt 1.2s infinite}.dc-pts i:nth-child(2){animation-delay:.2s}.dc-pts i:nth-child(3){animation-delay:.4s}'
    + '@keyframes dcpt{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-3px)}}@media (prefers-reduced-motion:reduce){.dc-pts i{animation:none}}'
    + '.dc-rep-bar{position:absolute;left:12px;right:12px;bottom:100%;display:flex;align-items:center;gap:8px;background:var(--white,#fff);border-left:3px solid #0A84FF;border-radius:14px 14px 0 0;padding:7px 10px 7px 12px;box-shadow:0 -4px 12px rgba(15,27,42,.08);font-size:13px}'
    + '.dc-rep-bar div{flex:1;min-width:0;display:flex;flex-direction:column}.dc-rep-bar b{font-size:12px;color:#0062CC}.dc-rep-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text2,#555)}'
    + '.dc-saisie .dc-rep-bar button{width:30px;height:30px;background:transparent;color:var(--text3,#777);font-size:16px}'
    + '.dc-saisie{background:color-mix(in srgb,var(--white,#fff) 86%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}'
    + '.dc-saisie textarea{background:var(--white,#fff) !important;border:1px solid var(--border,#dde3ea) !important;border-radius:22px !important}'
    + '.dc-saisie #dc-envoyer{background:linear-gradient(145deg,#3A9DFF,#0062CC)}'
    + '.dc-flou{position:fixed;inset:0;z-index:100004;background:rgba(10,20,35,.38);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '.dc-flou-in{display:flex;flex-direction:column;align-items:flex-start;gap:10px;width:100%;max-width:420px}.dc-flou-in.mien{align-items:flex-end}'
    + '.dc-emo{display:flex;gap:4px;background:var(--white,#fff);border-radius:30px;padding:6px 8px;box-shadow:0 10px 30px rgba(0,0,0,.22)}'
    + '.dc-emo button{width:44px;height:44px;border:0;border-radius:50%;background:transparent;font-size:25px;cursor:pointer}.dc-emo button.sel{background:#E3EFFF}'
    + '.dc-flou-bul{max-width:85%;background:var(--white,#fff);color:var(--text,#111);border-radius:18px;padding:9px 13px;font-size:15px;box-shadow:0 10px 30px rgba(0,0,0,.25);white-space:pre-wrap;overflow-wrap:anywhere}'
    + '.dc-flou-in.mien .dc-flou-bul{background:#0A84FF;color:#fff}'
    + '.dc-menu{background:var(--white,#fff);border-radius:16px;width:240px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.22)}'
    + '.dc-menu button{display:flex;justify-content:space-between;width:100%;border:0;border-bottom:1px solid var(--border,#eef1f5);background:transparent;color:var(--text,#111);padding:13px 15px;font:600 15px var(--font,inherit);cursor:pointer}.dc-menu button:last-child{border-bottom:0}.dc-menu button.rouge{color:#dc2626}';
  var st2 = document.createElement('style');
  st2.textContent = ''
    + '.dc-barre{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));width:min(calc(100% - 24px),406px);z-index:60;gap:4px;padding:6px;border-radius:26px;background:rgba(248,249,251,.94);border:1px solid rgba(0,0,0,.07);box-shadow:0 10px 30px rgba(0,0,0,.18);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}'
    + '#s-discussion.active:not(.dc-en-conv) .dc-barre{display:flex}'
    + '.dc-barre button{flex:1;position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 0 7px;border:0;border-radius:20px;background:transparent;color:#555;font:700 11px/1 var(--font,-apple-system,sans-serif);cursor:pointer}'
    + '.dc-barre button svg{width:23px;height:23px;fill:currentColor;fill-opacity:.15;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.dc-barre button.on{background:#DDEBFF;color:#0A62CC}'
    + '.dc-bp{position:absolute;top:2px;left:calc(50% + 6px);min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;color:#fff;font:800 10.5px/18px var(--font,sans-serif);font-style:normal;text-align:center}.dc-bp.bleu{background:#0A84FF}.dc-bp.rouge{background:#EF4444}'
    + '#s-discussion:not(.dc-en-conv) .content{padding-bottom:110px}'
    + 'body:has(#s-discussion.active:not(.dc-en-conv)) #lk-dock{display:none !important}'
    + '@media (prefers-color-scheme:dark){html.look-v2:not([data-mode="light"]) .dc-barre{background:rgba(22,28,38,.92);border-color:rgba(255,255,255,.08)}html.look-v2:not([data-mode="light"]) .dc-barre button{color:#aab4c0}html.look-v2:not([data-mode="light"]) .dc-barre button.on{background:rgba(10,132,255,.22);color:#7cb8ff}}'
    + 'html.look-v2[data-mode="dark"] .dc-barre{background:rgba(22,28,38,.92);border-color:rgba(255,255,255,.08)}html.look-v2[data-mode="dark"] .dc-barre button{color:#aab4c0}html.look-v2[data-mode="dark"] .dc-barre button.on{background:rgba(10,132,255,.22);color:#7cb8ff}';
  document.head.appendChild(st2);
  document.head.appendChild(st);

  // Pour appels.js (appels vidéo / conférences) : ce dont il a besoin de la Discussion.
  window._dcApi = {
    moi: moi, conv: function(){ return conv; }, pret: pret, membres: membres, nomDe: nomDe, nomConv: nomConv, estGroupe: estGroupe,
    avatar: avatar, avGroupe: avGroupe, collab: collab, enLigne: enLigne, esc: esc, toast: toast, maintenant: maintenant, TS: TS,
    ecrire: ecrire, rendre: function(){ try{ rendre(true); }catch(e){} }, majDoux: function(){ try{ rendre(false); }catch(e){} }, ouvrir: function(c){ window.depOuvrirEspaceDiscussion(c); },
    convPrivee: convPrivee, equipe: equipe, onglet: function(){ return onglet; },
    // pour ensemble.js (« Travailler ensemble ») : l'écran où je suis, et l'ouvrir chez l'autre
    lienEcran: function(sid){ var f = ECRANS[sid]; try{ return f ? f() : null; }catch(e){ return null; } },
    ouvrirLien: function(l){ ouvrirLien(l, null, true); }, permis: permis
  };
})();
