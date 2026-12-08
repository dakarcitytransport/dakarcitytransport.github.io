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
      + '<div class="content" id="dc-contenu"><div id="dc-page"></div></div>'
      + '<div class="dc-saisie" id="dc-saisie" style="display:none">'
      +   '<button type="button" class="dc-photo-b" id="dc-photo" aria-label="Envoyer une photo"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg></button>'
      +   '<input type="file" id="dc-fichier" accept="image/*" style="display:none">'
      +   '<textarea id="dc-texte" rows="1" maxlength="2000" placeholder="Écrire un message…"></textarea>'
      +   '<button type="button" id="dc-micro" aria-label="Message vocal"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>'
      +   '<button type="button" id="dc-envoyer" aria-label="Envoyer" style="display:none"><svg viewBox="0 0 24 24"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg></button>'
      +   '<div class="dc-rec" id="dc-rec" style="display:none"><button type="button" class="dc-rec-x" id="dc-rec-annul">Annuler</button><span class="dc-rec-pt"></span><b id="dc-rec-t">0:00</b><span class="dc-rec-l">Enregistrement…</span>'
      +   '<button type="button" id="dc-rec-ok" aria-label="Envoyer le vocal"><svg viewBox="0 0 24 24"><path d="M3 11.5 21 3l-8.5 18-2-7.5z"/></svg></button></div>'
      + '</div>';
    var frere = $('s-ramadan') || $('s-rappels') || $('s-espaces');
    (frere && frere.parentNode ? frere.parentNode : document.body).appendChild(e);
    $('dc-retour').onclick = function(){
      if(conv){ fermerConv(); rendre(true); return; }
      try{ goTo('s-espaces'); depRenderEspaces(); }catch(x){}
    };
    $('dc-envoyer').onclick = envoyer;
    $('dc-texte').addEventListener('input', taille);
    $('dc-photo').onclick = function(){ var f = $('dc-fichier'); f.value = ''; f.click(); };
    $('dc-fichier').onchange = function(){ var f = this.files && this.files[0]; if(f) envoyerPhoto(f); };
    $('dc-micro').onclick = demarrerVocal;
    $('dc-rec-annul').onclick = function(){ arreterVocal(false); };
    $('dc-rec-ok').onclick = function(){ arreterVocal(true); };
    return e;
  }
  function taille(){
    var t = $('dc-texte'); if(!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 130) + 'px';
    var plein = !!String(t.value || '').trim();      // texte écrit : bouton Envoyer ; sinon : micro (comme WhatsApp)
    $('dc-envoyer').style.display = plein ? '' : 'none'; $('dc-micro').style.display = plein ? 'none' : '';
  }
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
    document.documentElement.classList.add('dc-conv');   // la barre du bas laisse la place à la zone de saisie
    var s = $('dc-saisie'); if(s) s.style.display = '';
    var r = $('dc-retour'); if(r) r.innerHTML = '&larr; Discussion';
    try{
      refMsgs = window.db.ref('dct_chat/' + c).limitToLast(150);
      refMsgs.on('value', function(sn){ msgs = sn.val() || {}; rendre(true, true); marquerLu(); });
    }catch(e){ console.error('discussion', e); }
    rendre(true, true); marquerLu();
  }
  function fermerConv(){
    if(rec){ arreterVocal(false); }
    if(refMsgs){ try{ refMsgs.off(); }catch(e){} refMsgs = null; }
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
        + (m.media ? '<div class="dc-media' + (m.type === 'vocal' ? ' voc' : '') + '" data-dc-media="' + esc(conv + '/' + k) + '" data-dc-type="' + esc(m.type) + '">' + (m.type === 'vocal' ? '🎤 Chargement du vocal…' : '📷 Chargement…') + '</div>' : '')
        + (m.type === 'lien' && m.lien ? carteLien(m.lien, k) : '')
        + (m.texte ? '<span class="dc-txt">' + esc(m.texte) + '</span>' : '')
        + '<small>' + (m.type === 'vocal' && m.duree ? '🎤 ' + duree(m.duree) + ' · ' : '') + esc(heure(m.le || maintenant())) + '</small></div></div>';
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
    if(conv){ remplirMedias(basEnBas || enBas); }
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
    u['dct_chat/' + c + '/' + k] = m;
    if(media){ u['dct_chat_media/' + c + '/' + k] = media; cache[c + '/' + k] = media.d; }
    u['dct_chat_dernier/' + c + '/de'] = id;
    u['dct_chat_dernier/' + c + '/texte'] = String(resume).slice(0, 200);
    u['dct_chat_dernier/' + c + '/le'] = now;
    u['dct_chat_dernier/' + c + '/n'] = INC() || ((+(dernier[c] || {}).n || 0) + 1);
    return db.ref().update(u).then(function(){ notifier(c, resume); })
      .catch(function(e){ toast('❌ Message non envoyé : ' + ((e && e.message) || 'refusé')); throw e; });
  }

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
        titre: '💬 ' + nom + (c === 'equipe' ? ' · Équipe' : ''),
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
  var ECRANS = {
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
  var CASES = { facture: function(l){ return l.france ? ['france'] : l.depot ? ['depot', 'departs'] : ['collecte', 'departs']; },
    depart: function(){ return ['departs']; }, collecte: function(){ return ['collecte']; }, tournee: function(){ return ['collecte']; },
    devis: function(){ return ['devis']; }, rappel: function(){ return ['rappel']; }, ramadan: function(){ return ['ramadan']; } };
  function permis(l){
    var f = CASES[l.k]; if(!f) return false;
    if(typeof window._depPeutCase !== 'function') return true;
    return f(l).some(function(c){ return window._depPeutCase(c); });
  }
  function ouvrirLien(l, depuisConv){
    if(!permis(l)){ toast('⛔ Réservé : tu n’as pas accès à cet écran.'); return; }
    var S = function(v){ return String(v == null ? '' : v); };
    try{
      if(l.k === 'facture'){ if(l.france) window.depOuvrirFactureFrance(S(l.clientId)); else window.depOuvrirFacture(S(l.collecteId), S(l.clientId), !!l.depot); }
      else if(l.k === 'depart') window.depDetail(S(l.departId));
      else if(l.k === 'collecte') ouvrirCollecte(S(l.collecteId));
      else if(l.k === 'tournee'){ ouvrirCollecte(S(l.collecteId)); openCamion(S(l.camion)); }
      else if(l.k === 'devis') window.depOuvrirDevisDoc(S(l.devisId));
      else if(l.k === 'rappel') window._rappelOuvrir(S(l.id));
      else if(l.k === 'ramadan') window._ramadanOuvrir(S(l.id));
    }catch(e){ console.error('discussion : ouvrir', e); toast('⚠️ Impossible d’ouvrir : la fiche a peut-être été supprimée.'); return; }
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
        var ok = $('dc-part-ok'); ok.disabled = false; ok.textContent = 'Envoyer à ' + (choix === 'equipe' ? 'toute l’équipe' : nomDe(choix));
      }
    });
    $('dc-part-annul').onclick = fermer;
    $('dc-part-ok').onclick = function(){
      if(!choix) return;
      var c = choix === 'equipe' ? 'equipe' : convPrivee(moi(), choix), mot = String(($('dc-mot') || {}).value || '').trim();
      var lien = {}; Object.keys(l).forEach(function(k){ var v = l[k]; if(v != null && typeof v !== 'object') lien[k] = typeof v === 'string' ? v.slice(0, 200) : v; });
      this.disabled = true; this.textContent = 'Envoi…';
      ecrire({ type: 'lien', lien: lien, texte: mot }, (l.ico || '🔗') + ' ' + (l.titre || '') + (mot ? ' : ' + mot : ''), null, c)
        .then(function(){ fermer(); toast('✅ Envoyé à ' + (choix === 'equipe' ? 'toute l’équipe' : nomDe(choix))); })
        .catch(function(){ var b = $('dc-part-ok'); if(b){ b.disabled = false; b.textContent = 'Réessayer'; } });
    };
  };

  /* ---------- styles (variables du thème : marche en V1, V2 clair et sombre) ---------- */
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
  document.head.appendChild(st);
})();
