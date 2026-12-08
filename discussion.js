/* ═══════════════════════════════════════════════════════════
   DCT — Case « Discussion » · discussion.js · 08/12/2026
   Cobey : « C'est possible de créer un chat dans l'application et voir les personnes qui sont en ligne ou pas » ;
   « le point vert, ça veut dire qu'elle a l'écran actif de l'application […] ça veut dire qu'elle est joignable » ; « ok fais » (après l'aperçu).
   - Un groupe « Toute l'équipe » + des messages privés à deux.
   - Point vert = l'appli est ouverte à l'écran en ce moment. Sinon « Vu il y a… ».
   - Pastille des non-lus sur la case de l'accueil ; « Lu par … » sous mon dernier message.
   - Notification sur le téléphone à chaque message (sauf pour ceux qui ont déjà l'appli ouverte : ils ont un bandeau dans l'appli).
   Données (Firebase) :
     dct_presence/<ID>          = { en: true|false, vu: horodatage }       (onDisconnect → en:false)
     dct_chat/<conv>/<clé>      = { de: ID, texte, le }                     conv = 'equipe' ou 'p_<ID1>_<ID2>' (ids triés)
     dct_chat_dernier/<conv>    = { de, texte, le, n }                      n = nombre total de messages
     dct_chat_lu/<ID>/<conv>    = { le, n }                                 jusqu'où la personne a lu
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var EN_LIGNE_MS = 150000;                 // sans signe de vie depuis 2 min 30 : plus « en ligne »
  var presence = {}, dernier = {}, lu = {}, msgs = {}, decalage = 0;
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
  function membres(c){ if(c === 'equipe') return equipe().map(function(x){ return x.id; }); return c.indexOf('p_') === 0 ? c.slice(2).split('_') : []; }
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
  function heure(ts){ try{ return new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }catch(e){ return ''; } }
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
      db.ref('dct_presence').on('value', function(s){ presence = s.val() || {}; maj(); });
      db.ref('dct_chat_lu').on('value', function(s){ lu = s.val() || {}; maj(); });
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
      toast('💬 ' + nomDe(d.de) + (c === 'equipe' ? ' (équipe)' : '') + ' : ' + String(d.texte || '').slice(0, 70));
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
      var p = $('dep-case-pas-discussion');
      if(p){ p.textContent = nl > 99 ? '99+' : String(nl); p.style.display = nl ? '' : 'none'; }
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
      + '<div class="content" id="dc-contenu"><div id="dc-page"></div></div>'
      + '<div class="dc-saisie" id="dc-saisie" style="display:none"><textarea id="dc-texte" rows="1" maxlength="2000" placeholder="Écrire un message…"></textarea>'
      + '<button type="button" id="dc-envoyer" aria-label="Envoyer"><svg viewBox="0 0 24 24"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg></button></div>';
    var frere = $('s-ramadan') || $('s-rappels') || $('s-espaces');
    (frere && frere.parentNode ? frere.parentNode : document.body).appendChild(e);
    $('dc-retour').onclick = function(){
      if(conv){ fermerConv(); rendre(true); return; }
      try{ goTo('s-espaces'); depRenderEspaces(); }catch(x){}
    };
    $('dc-envoyer').onclick = envoyer;
    $('dc-texte').addEventListener('input', taille);
    return e;
  }
  function taille(){ var t = $('dc-texte'); if(!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 130) + 'px'; }
  window.depOuvrirEspaceDiscussion = function(c){
    ecran(); demarrer();
    try{ goTo('s-discussion'); }catch(e){ console.error(e); }
    if(c) ouvrirConv(c); else { fermerConv(); rendre(true); }
  };

  function ligneConv(c, titre, sousT, avat, prefixe){
    var d = dernier[c], n = nonLus(c);
    var apercu = d ? (prefixe ? prefixe + ' · ' : '') + (d.de === moi() ? 'Toi : ' : (c === 'equipe' ? nomDe(d.de) + ' : ' : '')) + String(d.texte || '') : sousT;
    return '<button type="button" class="dc-ligne' + (n ? ' nl' : '') + '" data-dc-conv="' + esc(c) + '">' + avat
      + '<span class="dc-mil"><b>' + titre + '</b><small>' + esc(apercu) + '</small></span>'
      + '<span class="dc-dr">' + (d ? '<small>' + esc(quandCourt(d.le)) + '</small>' : '') + (n ? '<i class="dc-nb">' + n + '</i>' : '') + '</span></button>';
  }
  function listeHtml(){
    var eq = equipe(), autres = eq.filter(function(c){ return c.id !== moi(); });
    var on = autres.filter(function(c){ return enLigne(c.id); }), off = autres.filter(function(c){ return !enLigne(c.id); });
    off.sort(function(a, b){ return ((presence[b.id] || {}).vu || 0) - ((presence[a.id] || {}).vu || 0); });
    var groupeAv = '<span class="dc-grp"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>';
    var h = '<div class="dc-sec">Groupe</div>' + ligneConv('equipe', 'Toute l’équipe', (eq.length) + ' personnes', groupeAv);
    h += '<div class="dc-sec"><i class="dc-pt dc-pt-l"></i> Dans l’appli maintenant · ' + on.length + '</div>';
    h += on.length ? on.map(function(c){ return ligneConv(convPrivee(moi(), c.id), esc(nomDe(c.id)), 'dans l’appli', avatar(c.id, 44)); }).join('')
      : '<div class="dc-vide">Personne d’autre n’a l’appli ouverte en ce moment.</div>';
    if(off.length){
      h += '<div class="dc-sec">Pas dans l’appli</div>';
      h += off.map(function(c){
        var vu = depuis((presence[c.id] || {}).vu);
        return ligneConv(convPrivee(moi(), c.id), esc(nomDe(c.id)), vu, avatar(c.id, 44), vu);
      }).join('');
    }
    h += '<div class="dc-aide">Le point vert = la personne a l’appli ouverte à l’écran, elle peut te répondre tout de suite. Les autres reçoivent une notification sur leur téléphone.</div>';
    return h;
  }

  /* ---------- une conversation ---------- */
  function ouvrirConv(c){
    if(!c || !estAMoi(c)) return;
    fermerConv(); conv = c; msgs = {};
    var s = $('dc-saisie'); if(s) s.style.display = '';
    var r = $('dc-retour'); if(r) r.innerHTML = '&larr; Discussion';
    try{
      refMsgs = window.db.ref('dct_chat/' + c).limitToLast(150);
      refMsgs.on('value', function(sn){ msgs = sn.val() || {}; rendre(true, true); marquerLu(); });
    }catch(e){ console.error('discussion', e); }
    rendre(true, true); marquerLu();
  }
  function fermerConv(){
    if(refMsgs){ try{ refMsgs.off(); }catch(e){} refMsgs = null; }
    conv = ''; msgs = {};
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
    if(conv !== 'equipe') return qui.length ? '✓✓ Lu' : '✓ Envoyé';
    if(!qui.length) return '✓ Envoyé';
    return '✓✓ Lu par ' + (qui.length <= 3 ? qui.map(function(id){ return esc(nomDe(id)); }).join(', ') : qui.length + ' personnes');
  }
  function convHtml(){
    var cles = Object.keys(msgs).sort(), h = '', jr = '', prec = '';
    var monDernier = ''; cles.forEach(function(k){ if((msgs[k] || {}).de === moi()) monDernier = k; });
    if(!cles.length) h = '<div class="dc-vide">Aucun message pour l’instant. Écris le premier !</div>';
    cles.forEach(function(k){
      var m = msgs[k] || {}, mien = m.de === moi(), j = jour(m.le || maintenant());
      if(j !== jr){ h += '<div class="dc-jour"><span>' + esc(j) + '</span></div>'; jr = j; prec = ''; }
      var suite = prec === m.de; prec = m.de;
      var c = collab(m.de) || {};
      h += '<div class="dc-msg' + (mien ? ' mien' : '') + (suite ? ' suite' : '') + '">'
        + (!mien && conv === 'equipe' ? (suite ? '<span class="dc-av-vide"></span>' : avatar(m.de, 30)) : '')
        + '<div class="dc-bul">'
        + (!mien && conv === 'equipe' && !suite ? '<b style="color:' + esc(c.color || '#333') + '">' + esc(nomDe(m.de)) + '</b>' : '')
        + '<span class="dc-txt">' + esc(m.texte) + '</span><small>' + esc(heure(m.le || maintenant())) + '</small></div></div>';
      if(k === monDernier) h += '<div class="dc-lu">' + luPar(m) + '</div>';
    });
    return h;
  }
  function enteteConv(){
    if(conv === 'equipe'){
      var on = equipe().filter(function(c){ return enLigne(c.id) && c.id !== moi(); });
      return '<div class="dc-tete"><span class="dc-grp">' + '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>'
        + '<div><b>Toute l’équipe</b><small>' + (on.length ? '<i class="dc-pt dc-pt-l"></i> ' + on.map(function(c){ return esc(nomDe(c.id)); }).join(', ') + ' dans l’appli' : 'personne d’autre dans l’appli') + '</small></div></div>';
    }
    var a = autre(conv);
    return '<div class="dc-tete">' + avatar(a, 40) + '<div><b>' + esc(nomDe(a)) + '</b><small>' + (enLigne(a) ? '<span style="color:#0A7A45;font-weight:700">● dans l’appli</span>' : esc(depuis((presence[a] || {}).vu))) + '</small></div></div>';
  }

  /* ---------- affichage ---------- */
  function maj(){ sousTitre(); try{ rendre(false); }catch(e){} }
  function rendre(force, basEnBas){
    if(!ecranOuvert()) return;
    var z = $('dc-page'), box = $('dc-contenu'); if(!z || !box) return;
    var t = $('dc-titre'); if(t) t.textContent = conv ? (conv === 'equipe' ? 'Toute l’équipe' : nomDe(autre(conv))) : 'Discussion';
    var h = conv ? enteteConv() + '<div class="dc-fil">' + convHtml() + '</div>' : listeHtml();
    if(!force && z.getAttribute('data-sig') === h) return;
    var enBas = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    z.setAttribute('data-sig', h); z.innerHTML = h;
    if(conv && (basEnBas || enBas)){ box.scrollTop = box.scrollHeight; try{ window.scrollTo(0, document.body.scrollHeight); }catch(e){} }
  }

  /* ---------- envoyer ---------- */
  function envoyer(){
    var t = $('dc-texte'); if(!t || !conv) return;
    var texte = String(t.value || '').replace(/\s+$/, '').replace(/^\s+/, '');
    if(!texte) return;
    if(!pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    var db = window.db, id = moi(), c = conv, k = db.ref('dct_chat/' + c).push().key, now = TS();
    var u = {};
    u['dct_chat/' + c + '/' + k] = { de: id, texte: texte, le: now };
    u['dct_chat_dernier/' + c + '/de'] = id;
    u['dct_chat_dernier/' + c + '/texte'] = texte.slice(0, 200);
    u['dct_chat_dernier/' + c + '/le'] = now;
    u['dct_chat_dernier/' + c + '/n'] = INC() || ((+(dernier[c] || {}).n || 0) + 1);
    t.value = ''; taille(); t.focus();
    db.ref().update(u).then(function(){ notifier(c, texte); })
      .catch(function(e){ t.value = texte; taille(); toast('❌ Message non envoyé : ' + ((e && e.message) || 'refusé')); });
  }
  // Notification sur le téléphone : pas pour ceux qui ont déjà l'appli ouverte (ils voient le bandeau).
  function notifier(c, texte){
    try{
      var cibles = membres(c).filter(function(x){ return x !== moi() && !enLigne(x); });
      if(!cibles.length) return;
      var nom = nomDe(moi());
      window.db.ref('dct_file_push').push({
        titre: '💬 ' + nom + (c === 'equipe' ? ' · Équipe' : ''),
        corps: texte.length > 140 ? texte.slice(0, 137) + '…' : texte,
        sujet: 'chat-' + c,
        url: './dct-app.html?ouvrir=discussion',
        cibles: cibles, par: moi(), creeLe: Date.now(), envoye: false
      });
    }catch(e){ console.error('discussion : notification', e); }
  }

  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-dc-conv]') : null;
    if(b) ouvrirConv(b.getAttribute('data-dc-conv'));
  });

  /* ---------- styles (variables du thème : marche en V1, V2 clair et sombre) ---------- */
  var st = document.createElement('style');
  st.textContent = ''
    + '#s-discussion .content{padding-bottom:96px}'
    + '.dc-sec{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text3,#777);margin:16px 4px 8px;display:flex;align-items:center;gap:6px}'
    + '.dc-ligne{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--white,#fff);color:var(--text,#111);border:1px solid var(--border,#e5e5e5);border-radius:18px;padding:11px 12px;margin-bottom:8px;font:inherit;cursor:pointer}'
    + '.dc-ligne.nl{border-color:#0E9F5B;box-shadow:0 0 0 1px #0E9F5B inset}'
    + '.dc-mil{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.dc-mil b{font-size:15.5px}.dc-mil small{font-size:13px;color:var(--text3,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dc-mil em{font-style:normal}'
    + '.dc-ligne.nl .dc-mil small{color:var(--text,#111);font-weight:700}'
    + '.dc-dr{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none}.dc-dr small{font-size:11.5px;color:var(--text3,#888)}'
    + '.dc-nb{font-style:normal;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:#0E9F5B;color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center}'
    + '.dc-av-w{position:relative;display:inline-block;flex:none}.dc-av{display:flex;align-items:center;justify-content:center;border-radius:50%;font-weight:800;box-sizing:border-box}'
    + '.dc-pt{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;background:#22C55E;border:2.5px solid var(--white,#fff);box-sizing:content-box}'
    + '.dc-pt.dc-pt-l{position:static;display:inline-block;width:9px;height:9px;border:0;vertical-align:middle}'
    + '.dc-grp{width:44px;height:44px;border-radius:50%;background:linear-gradient(145deg,#0E9F5B,#0A7A45);display:flex;align-items:center;justify-content:center;flex:none}'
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
    + '.dc-msg.mien .dc-bul{background:#0E9F5B;color:#fff;border-color:#0E9F5B;border-radius:18px 18px 6px 18px}.dc-msg.mien .dc-bul small{color:rgba(255,255,255,.8)}'
    + '.dc-lu{align-self:flex-end;text-align:right;font-size:11.5px;color:var(--text3,#777);margin:3px 4px 0;font-weight:600}'
    + '.dc-saisie{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;gap:8px;align-items:flex-end;padding:10px 12px max(10px,env(safe-area-inset-bottom,0px));background:var(--white,#fff);border-top:1px solid var(--border,#e5e5e5);max-width:480px;margin:0 auto;box-sizing:border-box}'
    + '#s-discussion:not(.active) .dc-saisie{display:none !important}'
    + '.dc-saisie textarea{flex:1;resize:none;border:1.5px solid var(--border,#ddd);border-radius:20px;padding:10px 14px;font:500 16px var(--font,inherit);background:var(--bg,#f6f6f6);color:var(--text,#111);max-height:130px;box-sizing:border-box}'
    + '.dc-saisie button{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:#0E9F5B;display:flex;align-items:center;justify-content:center;cursor:pointer}'
    + '.dc-saisie button svg{width:21px;height:21px;fill:#fff}'
    + '.dep-case-pas{position:absolute;top:8px;right:8px;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;background:#E0352B;color:#fff;font-size:12.5px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(224,53,43,.4)}';
  document.head.appendChild(st);
})();
