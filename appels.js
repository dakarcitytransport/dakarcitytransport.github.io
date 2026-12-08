/* ═══════════════════════════════════════════════════════════════════════
   APPELS — audio, vidéo et conférences dans la Discussion (11/12/2026)
   Cobey : « est-ce qu'on peut faire des appels vidéo et des appels en multiple, des conférences ? »

   Comment ça marche :
   - Le son et l'image passent par le service « Realtime SFU » de Cloudflare : chaque téléphone y envoie
     son micro / sa caméra (« pousser ») et y récupère ceux des autres (« tirer »). La clé Cloudflare reste
     dans le Worker (cloudflare-worker.js, route POST /appel) : l'appli lui envoie son jeton Firebase.
   - Tout le reste passe par Firebase :
       dct_appels/<id>            = { conv, de, video, groupe, debut, etat:'sonne'|'en_cours'|'fini'|'manque'|'refuse',
                                      k (clé du message dans le fil), fin,
                                      participants:{ <ID>:{ sid, a, v, cam, mic, le } }, refus:{ <ID>:true } }
       dct_appel_sonne/<ID>/<id>  = { de, conv, video, groupe, le }   « ça sonne chez <ID> » (retiré à la réponse / fin)
       dct_chat/<conv>/<k>        = { type:'appel', appel:{ id, video, groupe, etat, duree } }   la ligne dans le fil
   - Appli ouverte : l'appel s'affiche tout de suite (écoute de dct_appel_sonne/<moi>), avec sonnerie.
     Appli fermée : notification envoyée tout de suite (file dct_file_push + POST /pousser au Worker).
   - Sans réponse au bout de 45 s : « Appel manqué ».
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var WORKER = 'https://dct-notifications.eric-koy77.workers.dev';
  var SONNE_MS = 45000;
  var ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];

  function api(){ return window._dcApi || null; }
  function $(id){ return document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(m){ try{ showToastNew(m); }catch(e){} }
  function db(){ return window.db; }
  function moi(){ var a = api(); return a ? a.moi() : ''; }
  function TS(){ try{ return firebase.database.ServerValue.TIMESTAMP; }catch(e){ return Date.now(); } }
  function maint(){ var a = api(); return a ? a.maintenant() : Date.now(); }
  function duree(s){ s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ':' + String(s % 60).padStart(2, '0'); }
  function dureeTexte(s){ s = Math.round(s || 0); if(s < 60) return s + ' s'; var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? m % 60 + ' min' : ''); }

  /* ---------- le Worker ---------- */
  function jeton(){
    try{ var u = firebase.auth().currentUser; if(u && u.getIdToken) return u.getIdToken(); }catch(e){}
    return Promise.reject(new Error('pas connecté'));
  }
  function sfu(op, sid, corps){
    return jeton().then(function(j){
      return fetch(WORKER + '/appel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: j, op: op, sid: sid || '', corps: corps || {} }) });
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(d){
        if(!r.ok || d.errorCode || d.erreur){ var e = new Error(d.errorDescription || d.erreur || ('HTTP ' + r.status)); e.code = d.erreur || d.errorCode; throw e; }
        return d;
      });
    });
  }
  function pousserNotif(id){
    jeton().then(function(j){ return fetch(WORKER + '/pousser', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton: j, id: id }) }); }).catch(function(){});
  }

  /* ---------- sonnerie (le son doit être « déverrouillé » par un toucher, sur iPhone) ---------- */
  var actx = null, sonTimer = null;
  function ac(){
    try{
      if(!actx){ var C = window.AudioContext || window.webkitAudioContext; if(C) actx = new C(); }
      if(actx && actx.state === 'suspended') actx.resume();
    }catch(e){}
    return actx;
  }
  document.addEventListener('pointerdown', function(){ ac(); }, { capture: true, passive: true });
  function bip(freqs, dur, vol){
    var c = ac(); if(!c || c.state !== 'running') return;
    var t = c.currentTime;
    freqs.forEach(function(f){
      try{
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03);
        g.gain.setValueAtTime(vol, t + dur - .06); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .02);
      }catch(e){}
    });
  }
  function sonnerie(type){
    stopSon();
    var f = type === 'entrant'
      ? function(){ bip([880, 1320], .32, .16); setTimeout(function(){ bip([880, 1320], .32, .16); }, 420); try{ if(navigator.vibrate) navigator.vibrate([300, 150, 300]); }catch(e){} }
      : function(){ bip([425], 1.1, .07); };
    f(); sonTimer = setInterval(f, type === 'entrant' ? 2400 : 3200);
  }
  function stopSon(){ if(sonTimer){ clearInterval(sonTimer); sonTimer = null; } try{ if(navigator.vibrate) navigator.vibrate(0); }catch(e){} }

  /* ---------- micro / caméra ---------- */
  function media(video, facing){
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) return Promise.reject(Object.assign(new Error('pas pris en charge'), { name: 'NonPris' }));
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { facingMode: facing || 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } } : false
    });
  }
  function erreurMedia(e){
    console.error('appel : micro / caméra', e);
    var n = e && e.name;
    if(n === 'NotAllowedError' || n === 'SecurityError') toast('🔒 Autorise le micro' + ' et la caméra pour DCT (Réglages de l’iPhone › Safari), puis réessaie.');
    else if(n === 'NonPris') toast('⚠️ Ce téléphone ne permet pas les appels dans l’appli.');
    else toast('⚠️ Micro ou caméra indisponible : ' + ((e && e.message) || 'erreur'));
  }

  /* ═════ L'appel en cours (un seul à la fois) ═════ */
  var appel = null;

  function lancer(video){
    var A = api(); if(!A) return;
    var c = A.conv(); if(!c || appel || entrant) return;
    if(!A.pret()){ toast('⚠️ Pas de connexion à la base, réessaie.'); return; }
    var invites = A.membres(c).filter(function(id){ return id !== moi(); });
    if(!invites.length){ toast('Personne d’autre dans cette conversation.'); return; }
    var groupe = A.estGroupe(c);
    ac();
    media(video).then(function(stream){
      var ref = db().ref('dct_appels').push(), id = ref.key;
      var info = { conv: c, de: moi(), video: !!video, groupe: !!groupe, debut: TS(), etat: 'sonne' };
      var a = { id: id, conv: c, video: !!video, groupe: !!groupe, appelant: true, invites: invites };
      ouvrirAppel(a, stream);
      ref.set(info).then(function(){
        var titre = (video ? '🎥 ' : '📞 ') + (groupe ? 'Conférence' : 'Appel') + (video ? ' vidéo' : '');
        return A.ecrire({ type: 'appel', texte: titre, appel: { id: id, video: !!video, groupe: !!groupe, etat: 'sonne' } }, titre, null, c);
      }).then(function(k){
        if(appel !== a) return;
        a.k = k; db().ref('dct_appels/' + id + '/k').set(k);
        var u = {};
        invites.forEach(function(m){ u['dct_appel_sonne/' + m + '/' + id] = { de: moi(), conv: c, video: !!video, groupe: !!groupe, le: TS() }; });
        db().ref().update(u);
        invites.forEach(function(m){ try{ db().ref('dct_appel_sonne/' + m + '/' + id).onDisconnect().remove(); }catch(e){} });
        notifierAppel(a, false);
        a.tSonne = setTimeout(function(){ finSonnerie(a); }, SONNE_MS);
        connecter(a);
      }).catch(function(e){ console.error('appel', e); toast('❌ Appel impossible : ' + ((e && e.message) || 'erreur')); raccrocher(); });
    }).catch(erreurMedia);
  }

  // Notification sur le téléphone de ceux qui n'ont pas l'appli ouverte (envoyée tout de suite).
  function notifierAppel(a, manque){
    var A = api(); if(!A) return;
    try{
      var cibles = (a.invites || []).filter(function(m){ return manque || !A.enLigne(m); });
      if(manque){ var p = a.parts || {}; cibles = cibles.filter(function(m){ return !p[m]; }); }
      if(!cibles.length) return;
      var nom = A.nomDe(moi()), quoi = a.video ? 'vidéo' : 'audio';
      var titre = manque ? '📵 Appel manqué de ' + nom : (a.groupe ? (a.video ? '🎥 ' : '📞 ') + nom + ' lance une conférence' : (a.video ? '🎥 ' : '📞 ') + nom + ' t’appelle');
      var corps = manque ? 'Ouvre la Discussion pour le rappeler.' : (a.groupe ? A.nomConv(a.conv) + ' · touche pour rejoindre (' + quoi + ')' : 'Touche pour répondre (appel ' + quoi + ')');
      var r = db().ref('dct_file_push').push({ titre: titre, corps: corps, sujet: 'appel-' + a.id, url: './dct-app.html?ouvrir=discussion',
        cibles: cibles, par: moi(), creeLe: Date.now(), envoye: false });
      if(r && r.key) pousserNotif(r.key);
    }catch(e){ console.error('appel : notification', e); }
  }

  // 45 s : on arrête de faire sonner. Personne n'a répondu → « Appel manqué ».
  function finSonnerie(a){
    if(appel !== a) return;
    retirerSonneries(a);
    if(!a.rejoint){ stopSon(); a.manqueEnvoye = true; notifierAppel(a, true); toast('📵 Pas de réponse'); raccrocher('manque'); }
  }
  function retirerSonneries(a){
    if(!a.appelant) return;
    var u = {}; (a.invites || []).forEach(function(m){ u['dct_appel_sonne/' + m + '/' + a.id] = null; });
    try{ db().ref().update(u); }catch(e){}
  }

  function ouvrirAppel(a, stream){
    a.stream = stream; a.tires = {}; a.parMid = {}; a.flux = {}; a.parts = {}; a.file = Promise.resolve();
    a.facing = 'user'; a.mic = true; a.cam = !!a.video; a.rejoint = false;
    appel = a;
    if(a.appelant) sonnerie('sortant');
    ecranAppel();
    try{ api().rendre(); }catch(x){}
  }

  // Liaison avec Cloudflare : nouvelle session, on pousse micro (+ caméra), puis on s'inscrit dans participants.
  function connecter(a){
    var pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
    a.pc = pc;
    pc.ontrack = function(e){
      if(appel !== a) return;
      var mid = e.transceiver && e.transceiver.mid, qui = a.parMid[mid]; if(!qui) return;
      var f = a.flux[qui] || (a.flux[qui] = new MediaStream());
      f.getTracks().filter(function(t){ return t.kind === e.track.kind; }).forEach(function(t){ f.removeTrack(t); });
      f.addTrack(e.track);
      majGrille();
    };
    pc.oniceconnectionstatechange = function(){
      if(appel !== a) return;
      if(pc.iceConnectionState === 'failed'){ toast('⚠️ Connexion perdue'); raccrocher(); }
      majStatut();
    };
    var tx = [];
    var au = a.stream.getAudioTracks()[0], vi = a.stream.getVideoTracks()[0];
    if(au) tx.push({ t: pc.addTransceiver(au, { direction: 'sendonly' }), nom: 'a' });
    if(vi) tx.push({ t: pc.addTransceiver(vi, { direction: 'sendonly' }), nom: 'v' });
    a.envoi = {}; tx.forEach(function(x){ a.envoi[x.nom] = x.t.sender; });
    sfu('nouvelle').then(function(d){
      if(appel !== a) throw new Error('fini');
      a.sid = d.sessionId;
      return pc.createOffer();
    }).then(function(o){ return pc.setLocalDescription(o).then(function(){ return o; }); })
    .then(function(o){
      return sfu('pousser', a.sid, { sessionDescription: { type: 'offer', sdp: o.sdp },
        tracks: tx.map(function(x){ return { location: 'local', mid: x.t.mid, trackName: x.nom }; }) });
    }).then(function(d){
      if(appel !== a) throw new Error('fini');
      return pc.setRemoteDescription(new RTCSessionDescription(d.sessionDescription));
    }).then(function(){
      if(appel !== a) throw new Error('fini');
      var r = db().ref('dct_appels/' + a.id + '/participants/' + moi());
      try{ r.onDisconnect().remove(); }catch(e){}
      return r.set({ sid: a.sid, a: au ? 'a' : '', v: vi ? 'v' : '', cam: !!vi, mic: true, le: TS() });
    }).then(function(){
      if(appel !== a) return;
      a.refParts = db().ref('dct_appels/' + a.id + '/participants');
      a.refParts.on('value', function(s){ if(appel === a){ a.parts = s.val() || {}; majParticipants(a); } });
      if(a.appelant && !a.groupe){
        a.refRefus = db().ref('dct_appels/' + a.id + '/refus');
        a.refRefus.on('value', function(s){
          var r = s.val(); if(appel !== a || !r || a.rejoint) return;
          var qui = Object.keys(r)[0]; stopSon(); toast('📵 ' + api().nomDe(qui) + ' a refusé l’appel'); raccrocher('refuse');
        });
      }
      majStatut();
    }).catch(function(e){
      if(e && e.message === 'fini') return;
      console.error('appel : connexion', e);
      toast(e && e.code === 'non_configure' ? '⚠️ Les appels ne sont pas encore activés (réglage Cloudflare à faire).'
        : e && e.code === 'connexion' ? '⚠️ Reconnecte-toi à l’appli, puis réessaie.'
        : '❌ Connexion de l’appel impossible : ' + ((e && e.message) || 'erreur'));
      raccrocher(a.appelant ? 'manque' : null);
    });
  }

  function majParticipants(a){
    var ids = Object.keys(a.parts).filter(function(id){ return id !== moi() && a.parts[id] && a.parts[id].sid; });
    ids.forEach(function(id){ var p = a.parts[id]; if(a.tires[id] !== p.sid){ a.tires[id] = p.sid; tirer(a, id, p); } });
    Object.keys(a.flux).forEach(function(id){ if(!a.parts[id]){ delete a.flux[id]; delete a.tires[id]; } });
    if(ids.length && !a.rejoint){
      a.rejoint = true; a.debut = Date.now(); stopSon();
      if(a.tSonne && !a.groupe){ clearTimeout(a.tSonne); retirerSonneries(a); }
      db().ref('dct_appels/' + a.id + '/etat').set('en_cours');
      majMessage(a, { etat: 'en_cours' });
      a.tick = setInterval(majStatut, 1000);
    }
    if(a.rejoint && !a.groupe && !ids.length){ raccrocher('fini'); return; }   // à deux : l'autre a raccroché
    majGrille(); majStatut();
  }

  // Récupérer le micro / la caméra d'un participant (Cloudflare propose, on accepte).
  function tirer(a, id, p){
    a.file = a.file.then(function(){
      if(appel !== a) return;
      var tracks = [];
      if(p.a) tracks.push({ location: 'remote', sessionId: p.sid, trackName: p.a });
      if(p.v) tracks.push({ location: 'remote', sessionId: p.sid, trackName: p.v });
      if(!tracks.length) return;
      return sfu('tirer', a.sid, { tracks: tracks }).then(function(d){
        if(appel !== a) return;
        (d.tracks || []).forEach(function(t){ if(t && t.mid && !t.errorCode) a.parMid[t.mid] = id; });
        if(!d.requiresImmediateRenegotiation) return;
        return a.pc.setRemoteDescription(new RTCSessionDescription(d.sessionDescription))
          .then(function(){ return a.pc.createAnswer(); })
          .then(function(r){ return a.pc.setLocalDescription(r).then(function(){ return r; }); })
          .then(function(r){ return sfu('renego', a.sid, { sessionDescription: { type: 'answer', sdp: r.sdp } }); });
      });
    }).catch(function(e){
      console.error('appel : récupérer ' + id, e);
      if(appel === a && a.tires[id] === p.sid){ delete a.tires[id]; setTimeout(function(){ if(appel === a) majParticipants(a); }, 2500); }
    });
  }

  function majMessage(a, champs){
    if(!a.k) return;
    var u = {}; Object.keys(champs).forEach(function(k){ u['dct_chat/' + a.conv + '/' + a.k + '/appel/' + k] = champs[k]; });
    try{ db().ref().update(u); }catch(e){}
  }

  // Raccrocher (ou fin automatique). etat : 'fini' | 'manque' | 'refuse' | null (on part juste, d'autres restent).
  function raccrocher(etat){
    var a = appel; if(!a) return;
    appel = null; stopSon();
    clearTimeout(a.tSonne); clearInterval(a.tick);
    try{ if(a.refParts) a.refParts.off(); }catch(e){}
    try{ if(a.refRefus) a.refRefus.off(); }catch(e){}
    try{ (a.stream ? a.stream.getTracks() : []).forEach(function(t){ t.stop(); }); }catch(e){}
    try{ if(a.pc) a.pc.close(); }catch(e){}
    try{ db().ref('dct_appels/' + a.id + '/participants/' + moi()).remove(); }catch(e){}
    retirerSonneries(a);
    var restants = Object.keys(a.parts || {}).filter(function(id){ return id !== moi(); });
    if(!a.groupe || !restants.length){
      var e = etat || (a.rejoint ? 'fini' : (a.appelant ? 'manque' : 'fini'));
      if(e === 'manque' && a.rejoint) e = 'fini';
      if(e === 'manque' && a.appelant && !a.manqueEnvoye){ a.manqueEnvoye = true; a.parts = {}; notifierAppel(a, true); }
      var champs = { etat: e };
      if(a.rejoint) champs.duree = Math.round((Date.now() - a.debut) / 1000);
      try{ db().ref('dct_appels/' + a.id).update({ etat: e, fin: TS() }); }catch(x){}
      majMessage(a, champs);
    }
    fermerEcran();
    try{ api().rendre(); }catch(x){}
  }

  /* ═════ Appel qui arrive ═════ */
  var sonnes = {}, entrant = null, ecouteS = false;
  function ecouterSonneries(){
    var A = api(); if(ecouteS || !A || !A.pret() || !db()) return;
    ecouteS = true;
    try{ db().ref('dct_appel_sonne/' + moi()).on('value', function(s){ sonnes = s.val() || {}; majEntrant(); }); }catch(e){ ecouteS = false; }
  }
  setInterval(ecouterSonneries, 3000);
  function majEntrant(){
    var n = maint();
    var ids = Object.keys(sonnes).filter(function(id){ var x = sonnes[id]; return x && (n - (+x.le || n)) < SONNE_MS + 15000; });
    Object.keys(sonnes).forEach(function(id){ if(ids.indexOf(id) < 0){ try{ db().ref('dct_appel_sonne/' + moi() + '/' + id).remove(); }catch(e){} } });
    if(entrant && ids.indexOf(entrant.id) < 0){ fermerEntrant(); toast('📵 Appel manqué de ' + api().nomDe(entrant.de)); entrant = null; }
    if(entrant || !ids.length) return;
    var id = ids[0];
    if(appel){   // déjà en ligne : on ne dérange pas, on signale juste
      if(appel.id !== id) toast('📞 ' + api().nomDe(sonnes[id].de) + ' essaie de t’appeler');
      return;
    }
    entrant = Object.assign({ id: id }, sonnes[id]);
    montrerEntrant();
  }
  function montrerEntrant(){
    var A = api(), e = entrant; if(!e) return;
    var d = document.createElement('div'); d.className = 'ap-entrant'; d.id = 'ap-entrant';
    var qui = e.groupe ? A.nomConv(e.conv) : A.nomDe(e.de);
    d.innerHTML = '<div class="ap-e-haut">' + (e.groupe ? A.avGroupe(e.conv, 112) : A.avatar(e.de, 112)) + '<h3>' + esc(qui) + '</h3>'
      + '<div class="ap-e-q">' + (e.groupe ? (e.video ? '🎥 ' : '📞 ') + esc(A.nomDe(e.de)) + ' lance une conférence…' : (e.video ? '🎥 t’appelle en vidéo…' : '📞 t’appelle…')) + '</div><div class="ap-dct">DAKAR CITY TRANSPORT</div></div>'
      + '<div class="ap-e-btns"><button type="button" class="ap-rond" data-ap-e="non"><i class="rouge">' + ICO.tel + '</i>Refuser</button>'
      + '<button type="button" class="ap-rond" data-ap-e="oui"><i class="vert">' + ICO.tel + '</i>' + (e.groupe ? 'Rejoindre' : 'Répondre') + '</button></div>';
    document.body.appendChild(d);
    sonnerie('entrant');
    d.addEventListener('click', function(ev){
      var b = ev.target.closest('[data-ap-e]'); if(!b) return;
      if(b.getAttribute('data-ap-e') === 'oui') repondre(); else refuser();
    });
  }
  function fermerEntrant(){ stopSon(); var d = $('ap-entrant'); if(d) d.remove(); }
  function refuser(){
    var e = entrant; if(!e) return; entrant = null; fermerEntrant();
    var u = {}; u['dct_appel_sonne/' + moi() + '/' + e.id] = null;
    if(!e.groupe) u['dct_appels/' + e.id + '/refus/' + moi()] = true;
    try{ db().ref().update(u); }catch(x){}
  }
  function repondre(){
    var e = entrant; if(!e) return; entrant = null; fermerEntrant();
    try{ db().ref('dct_appel_sonne/' + moi() + '/' + e.id).remove(); }catch(x){}
    rejoindre(e.id);
  }
  // Rejoindre un appel existant (réponse, ou « Rejoindre » sur la ligne d'une conférence dans le fil).
  function rejoindre(id){
    if(appel){ if(appel.id !== id) toast('Tu es déjà dans un appel.'); return; }
    ac();
    db().ref('dct_appels/' + id).once('value').then(function(s){
      var i = s.val();
      if(!i || i.etat === 'fini' || i.etat === 'manque' || i.etat === 'refuse'){ toast('📵 Cet appel est terminé.'); return; }
      return media(!!i.video).then(function(stream){
        if(appel){ stream.getTracks().forEach(function(t){ t.stop(); }); return; }
        var a = { id: id, conv: i.conv, video: !!i.video, groupe: !!i.groupe, appelant: false, k: i.k, invites: [] };
        ouvrirAppel(a, stream);
        connecter(a);
        try{ api().ouvrir(i.conv); }catch(x){}
      }, erreurMedia);
    }).catch(function(e){ console.error('appel : rejoindre', e); toast('⚠️ Impossible de rejoindre l’appel.'); });
  }

  /* ═════ L'écran d'appel ═════ */
  var ICO = {
    tel: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    micOff: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>',
    camOff: '<svg viewBox="0 0 24 24"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/><path d="M2 2l20 20"/></svg>',
    tourner: '<svg viewBox="0 0 24 24"><path d="M3 7h4l2-3h6l2 3h4v12H3z"/><path d="M9 13a3 3 0 0 1 5-2M15 13a3 3 0 0 1-5 2"/></svg>'
  };
  function ecranAppel(){
    fermerEcran(true);
    var a = appel, A = api(); if(!a) return;
    var d = document.createElement('div'); d.className = 'ap-ecran'; d.id = 'ap-ecran';
    d.innerHTML = '<div class="ap-top"><div class="ap-top-t"><b>' + esc(A.nomConv(a.conv)) + '</b><small id="ap-statut"></small></div><span class="ap-badge">DCT</span></div>'
      + '<div class="ap-grille" id="ap-grille"></div>'
      + '<div class="ap-barre">'
      + '<button type="button" class="ap-rond" data-ap="mic"><i class="gris">' + ICO.mic + '</i>Micro</button>'
      + (a.video ? '<button type="button" class="ap-rond" data-ap="cam"><i class="gris">' + ICO.cam + '</i>Caméra</button>'
        + '<button type="button" class="ap-rond" data-ap="tourner"><i class="gris">' + ICO.tourner + '</i>Tourner</button>' : '')
      + '<button type="button" class="ap-rond" data-ap="fin"><i class="rouge rac">' + ICO.tel + '</i>Raccrocher</button></div>';
    document.body.appendChild(d);
    document.documentElement.classList.add('ap-en-appel');
    d.addEventListener('click', function(ev){
      var b = ev.target.closest('[data-ap]'); if(!b || !appel) return;
      var q = b.getAttribute('data-ap');
      if(q === 'fin') raccrocher();
      else if(q === 'mic') basculer('mic');
      else if(q === 'cam') basculer('cam');
      else if(q === 'tourner') tourner();
    });
    majGrille(); majStatut();
  }
  function fermerEcran(garder){
    var d = $('ap-ecran'); if(d) d.remove();
    if(!garder) document.documentElement.classList.remove('ap-en-appel');
  }
  function majStatut(){
    var a = appel, e = $('ap-statut'); if(!a || !e) return;
    var n = Object.keys(a.parts || {}).filter(function(id){ return a.parts[id]; }).length;
    var t = !a.rejoint ? (a.appelant ? (a.groupe ? 'En attente des autres…' : 'Ça sonne…') : 'Connexion…')
      : (a.groupe ? n + ' personne' + (n > 1 ? 's' : '') + ' · ' : '') + duree((Date.now() - a.debut) / 1000);
    if(a.pc && a.rejoint && /checking|new/.test(a.pc.iceConnectionState)) t = 'Connexion…';
    if(e.textContent !== t) e.textContent = t;
  }
  function majGrille(){
    var a = appel, g = $('ap-grille'), A = api(); if(!a || !g || !A) return;
    var ids = [moi()].concat(Object.keys(a.parts || {}).filter(function(id){ return id !== moi() && a.parts[id]; }));
    if(!a.rejoint && a.appelant && !a.groupe) ids = ids.concat((a.invites || []).filter(function(id){ return ids.indexOf(id) < 0; }));
    g.className = 'ap-grille n' + Math.min(ids.length, 5) + (!a.groupe && ids.length === 2 ? ' duo' : '');
    // retirer les tuiles des partis
    [].forEach.call(g.querySelectorAll('[data-ap-t]'), function(t){ if(ids.indexOf(t.getAttribute('data-ap-t')) < 0) t.remove(); });
    ids.forEach(function(id){
      var t = g.querySelector('[data-ap-t="' + id + '"]');
      if(!t){
        t = document.createElement('div'); t.className = 'ap-tuile' + (id === moi() ? ' moi' : ''); t.setAttribute('data-ap-t', id);
        t.innerHTML = '<video autoplay playsinline' + (id === moi() ? ' muted' : '') + '></video><span class="ap-av">' + A.avatar(id, 84) + '</span><span class="ap-n"></span>';
        if(id === moi()) g.appendChild(t); else g.insertBefore(t, g.querySelector('.ap-tuile.moi'));
      }
      var p = (a.parts || {})[id] || {}, v = t.querySelector('video');
      var flux = id === moi() ? a.stream : a.flux[id];
      if(flux && v.srcObject !== flux){ v.srcObject = flux; try{ var pr = v.play(); if(pr && pr.catch) pr.catch(function(){}); }catch(e){} }
      var cam = id === moi() ? a.cam : (p.cam !== false && !!(flux && flux.getVideoTracks().length));
      t.classList.toggle('cam', !!(a.video && cam && flux));
      t.classList.toggle('miroir', id === moi() && a.facing === 'user');
      var nom = (id === moi() ? 'Toi' : A.nomDe(id)) + ((id === moi() ? !a.mic : p.mic === false) ? ' 🔇' : '') + (id !== moi() && !a.parts[id] ? ' · ça sonne…' : '');
      var n = t.querySelector('.ap-n'); if(n.textContent !== nom) n.textContent = nom;
    });
    var bm = document.querySelector('[data-ap="mic"] i'); if(bm){ bm.innerHTML = a.mic ? ICO.mic : ICO.micOff; bm.classList.toggle('blanc', !a.mic); }
    var bc = document.querySelector('[data-ap="cam"] i'); if(bc){ bc.innerHTML = a.cam ? ICO.cam : ICO.camOff; bc.classList.toggle('blanc', !a.cam); }
  }
  function basculer(q){
    var a = appel; if(!a) return;
    if(q === 'mic'){ a.mic = !a.mic; a.stream.getAudioTracks().forEach(function(t){ t.enabled = a.mic; }); }
    else { a.cam = !a.cam; a.stream.getVideoTracks().forEach(function(t){ t.enabled = a.cam; }); }
    try{ db().ref('dct_appels/' + a.id + '/participants/' + moi()).update(q === 'mic' ? { mic: a.mic } : { cam: a.cam }); }catch(e){}
    majGrille();
  }
  function tourner(){
    var a = appel; if(!a || !a.video) return;
    var vieux = a.stream.getVideoTracks()[0]; if(!vieux) return;
    var sens = a.facing === 'user' ? 'environment' : 'user';
    vieux.stop();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: sens, width: { ideal: 640 }, height: { ideal: 480 } } }).then(function(s){
      var nv = s.getVideoTracks()[0]; if(appel !== a){ nv.stop(); return; }
      nv.enabled = a.cam;
      a.stream.removeTrack(vieux); a.stream.addTrack(nv); a.facing = sens;
      if(a.envoi && a.envoi.v) a.envoi.v.replaceTrack(nv);
      var v = document.querySelector('[data-ap-t="' + moi() + '"] video'); if(v){ v.srcObject = null; }
      majGrille();
    }).catch(function(e){ erreurMedia(e); });
  }

  /* ═════ Dans la Discussion : bouton 📞 et lignes « appel » du fil ═════ */
  function poserBouton(){
    var sc = $('s-discussion'), h = sc && sc.querySelector('.header'); if(!h || h.querySelector('.ap-hb')) return;
    var der = h.lastElementChild; if(!der) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ap-hb'; b.id = 'ap-hb'; b.setAttribute('aria-label', 'Appeler');
    b.innerHTML = ICO.cam;
    der.style.display = 'flex'; der.style.justifyContent = 'flex-end'; der.appendChild(b);
    b.onclick = menuAppel;
  }
  setInterval(poserBouton, 2000);
  if(typeof window.depOuvrirEspaceDiscussion === 'function'){
    var ouvrirOrig = window.depOuvrirEspaceDiscussion;
    window.depOuvrirEspaceDiscussion = function(){ var r = ouvrirOrig.apply(this, arguments); try{ poserBouton(); }catch(e){} return r; };
  }
  function menuAppel(){
    var A = api(); if(!A || !A.conv()) return;
    if(appel){ ecranAppel(); return; }
    var g = A.estGroupe(A.conv()), v = document.createElement('div'); v.className = 'dc-voile';
    v.innerHTML = '<div class="dc-feuille" role="dialog"><h3>' + (g ? 'Conférence · ' : 'Appeler ') + esc(A.nomConv(A.conv())) + '</h3>'
      + '<button type="button" class="ap-choix" data-ap-l="0"><i>' + ICO.tel + '</i><span><b>' + (g ? 'Conférence audio' : 'Appel audio') + '</b><small>Juste la voix</small></span></button>'
      + '<button type="button" class="ap-choix" data-ap-l="1"><i>' + ICO.cam + '</i><span><b>' + (g ? 'Conférence vidéo' : 'Appel vidéo') + '</b><small>La voix et la caméra</small></span></button>'
      + (g ? '<div class="ap-note">Tout le groupe reçoit l’appel ; chacun rejoint quand il veut.</div>' : '')
      + '<button type="button" class="dc-annul" data-ap-l="x">Annuler</button></div>';
    document.body.appendChild(v);
    v.addEventListener('click', function(e){
      if(e.target === v) return v.remove();
      var b = e.target.closest('[data-ap-l]'); if(!b) return;
      var q = b.getAttribute('data-ap-l'); v.remove();
      if(q !== 'x') lancer(q === '1');
    });
  }
  // La ligne d'un appel dans le fil (appelée par discussion.js).
  window._dcAppelHtml = function(m, k, conv){
    var A = api(), a = m.appel || {}, mien = m.de === moi(), etat = a.etat || 'fini';
    var vieux = (maint() - (+m.le || 0)) > 4 * 3600 * 1000;
    if((etat === 'sonne' || etat === 'en_cours') && vieux) etat = 'fini';
    var quoi = (a.groupe ? 'Conférence' : 'Appel') + (a.video ? ' vidéo' : ' audio'), ic = a.video ? '🎥' : '📞', cls = 'fin', sous = '', bouton = '';
    var dans = appel && appel.id === a.id;
    if(etat === 'sonne' || etat === 'en_cours'){
      cls = 'cours';
      sous = a.groupe ? 'lancée par ' + (mien ? 'toi' : A.nomDe(m.de)) : (etat === 'sonne' ? 'ça sonne…' : 'en cours');
      if(dans) bouton = '<button type="button" data-ap-retour="1">Revenir</button>';
      else if(a.groupe || !mien) bouton = '<button type="button" class="vert" data-ap-rejoindre="' + esc(a.id) + '">Rejoindre</button>';
      quoi = (a.groupe ? 'Conférence' : 'Appel') + ' en cours';
    } else if(etat === 'manque'){
      cls = 'rate'; ic = '📵'; quoi = mien ? 'Pas de réponse' : (a.groupe ? 'Conférence manquée' : 'Appel manqué');
      sous = (a.video ? 'vidéo' : 'audio') + (a.groupe && !mien ? ' · ' + A.nomDe(m.de) : '');
      if(!mien || !a.groupe) bouton = '<button type="button" data-ap-rappel="' + (a.video ? '1' : '0') + '">' + (mien ? 'Rappeler' : 'Rappeler') + '</button>';
    } else if(etat === 'refuse'){
      cls = 'rate'; ic = '📵'; quoi = 'Appel refusé'; sous = a.video ? 'vidéo' : 'audio';
      bouton = '<button type="button" data-ap-rappel="' + (a.video ? '1' : '0') + '">Rappeler</button>';
    } else {
      sous = 'Terminé' + (a.duree ? ' · ' + dureeTexte(a.duree) : '');
    }
    var h = '';
    try{ h = new Date(+m.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }catch(e){}
    return '<div class="dc-ev ' + cls + '" data-k="' + esc(k) + '"><span class="dc-ev-i">' + ic + '</span><span class="dc-ev-t"><b>' + esc(quoi) + '</b><small>' + esc(sous) + ' · ' + esc(h) + '</small></span>' + bouton + '</div>';
  };
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-ap-rejoindre],[data-ap-rappel],[data-ap-retour]') : null; if(!b) return;
    if(b.hasAttribute('data-ap-rejoindre')) rejoindre(b.getAttribute('data-ap-rejoindre'));
    else if(b.hasAttribute('data-ap-retour')) ecranAppel();
    else lancer(b.getAttribute('data-ap-rappel') === '1');
  });
  window.addEventListener('pagehide', function(){ if(appel) raccrocher(); });

  /* ---------- styles ---------- */
  var st = document.createElement('style');
  st.textContent = ''
    + '.ap-hb{width:36px;height:36px;border-radius:50%;border:0;background:#0A84FF;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;box-shadow:0 2px 8px rgba(10,132,255,.35)}'
    + '.ap-hb svg{width:19px;height:19px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '#s-discussion:not(.dc-en-conv) .ap-hb{display:none}'
    + '.ap-choix{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--border,#eee);background:transparent;color:var(--text,#111);padding:12px 4px;font:inherit;cursor:pointer}'
    + '.ap-choix i{width:42px;height:42px;border-radius:50%;background:#DDEBFF;display:flex;align-items:center;justify-content:center;flex:none}.ap-choix i svg{width:21px;height:21px;fill:none;stroke:#0A84FF;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    + '.ap-choix span{display:flex;flex-direction:column}.ap-choix b{font-size:16px}.ap-choix small{font-size:13px;color:var(--text3,#777)}.ap-note{font-size:13px;color:var(--text3,#777);padding:8px 4px 0}'
    + '.dc-ev{align-self:center;display:flex;align-items:center;gap:10px;background:var(--white,#fff);color:var(--text,#111);border-radius:16px;padding:9px 12px;margin:6px auto;box-shadow:0 1px 2px rgba(0,0,0,.1);max-width:92%}'
    + '.dc-ev-i{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;flex:none;background:#DDEBFF}'
    + '.dc-ev.rate .dc-ev-i{background:#FEE2E2}.dc-ev.cours{box-shadow:0 0 0 2px #22C55E}.dc-ev.cours .dc-ev-i{background:#DCFCE7}'
    + '.dc-ev-t{display:flex;flex-direction:column;min-width:0}.dc-ev-t b{font-size:14px}.dc-ev-t small{font-size:12px;color:var(--text3,#777)}'
    + '.dc-ev button{border:0;border-radius:14px;padding:8px 12px;font:800 13px var(--font,inherit);color:#fff;background:#0A84FF;margin-left:6px;cursor:pointer;white-space:nowrap}.dc-ev button.vert{background:#22C55E}'
    + '.ap-entrant,.ap-ecran{position:fixed;inset:0;z-index:100000;color:#fff;display:flex;flex-direction:column;font-family:var(--font,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif)}'
    + '.ap-entrant{background:linear-gradient(170deg,#0b2a52,#06142a 70%);align-items:center;padding:max(70px,env(safe-area-inset-top)) 20px max(40px,env(safe-area-inset-bottom))}'
    + '.ap-e-haut{display:flex;flex-direction:column;align-items:center;text-align:center}.ap-e-haut .dc-av-w,.ap-e-haut .dc-grp{box-shadow:0 0 0 7px rgba(255,255,255,.12),0 0 0 16px rgba(255,255,255,.06);border-radius:50%;animation:apPulse 1.6s ease-in-out infinite}'
    + '@keyframes apPulse{50%{box-shadow:0 0 0 10px rgba(255,255,255,.16),0 0 0 22px rgba(255,255,255,.05)}}'
    + '.ap-e-haut h3{margin:26px 0 6px;font-size:27px}.ap-e-q{opacity:.8;font-size:15px}.ap-dct{margin-top:8px;font-size:11.5px;font-weight:800;letter-spacing:.09em;opacity:.5}'
    + '.ap-e-btns{display:flex;justify-content:space-around;width:100%;margin-top:auto}'
    + '.ap-rond{display:flex;flex-direction:column;align-items:center;gap:7px;border:0;background:transparent;color:#fff;font:700 12.5px var(--font,inherit);cursor:pointer}'
    + '.ap-rond i{width:66px;height:66px;border-radius:50%;display:flex;align-items:center;justify-content:center}.ap-rond i svg{width:28px;height:28px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}'
    + '.ap-rond i.vert{background:#22C55E}.ap-rond i.rouge{background:#EF4444}.ap-entrant [data-ap-e="non"] svg,.ap-rond i.rac svg{transform:rotate(135deg)}.ap-rond i.gris{background:rgba(255,255,255,.16)}.ap-rond i.blanc{background:#fff}.ap-rond i.blanc svg{stroke:#111}'
    + '.ap-ecran{background:#0b0f16}.ap-top{display:flex;align-items:center;justify-content:space-between;padding:max(14px,env(safe-area-inset-top)) 16px 10px}.ap-top-t{display:flex;flex-direction:column;min-width:0}.ap-top-t b{font-size:17px}.ap-top-t small{font-size:13px;opacity:.75}'
    + '.ap-badge{background:rgba(255,255,255,.12);border-radius:10px;padding:3px 8px;font-size:11px;font-weight:800;letter-spacing:.06em}'
    + '.ap-grille{flex:1;display:grid;gap:6px;padding:0 8px;grid-template-columns:1fr;grid-auto-rows:1fr;min-height:0;position:relative;overflow-y:auto}'
    + '.ap-grille.n3,.ap-grille.n4,.ap-grille.n5{grid-template-columns:1fr 1fr}.ap-grille.n5{grid-auto-rows:minmax(160px,1fr)}'
    + '.ap-tuile{position:relative;border-radius:16px;overflow:hidden;background:linear-gradient(160deg,#334155,#1e293b);display:flex;align-items:center;justify-content:center;min-height:0}'
    + '.ap-tuile video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0}.ap-tuile.cam video{opacity:1}.ap-tuile .ap-av{position:relative;z-index:1}.ap-tuile.cam .ap-av{display:none}.ap-tuile.miroir video{transform:scaleX(-1)}'
    + '.ap-tuile .ap-n{position:absolute;left:8px;bottom:8px;font-size:12.5px;font-weight:700;background:rgba(0,0,0,.45);padding:3px 8px;border-radius:9px}'
    + '.ap-grille.duo{display:block}.ap-grille.duo .ap-tuile{position:absolute;inset:0 8px}.ap-grille.duo .ap-tuile.moi{inset:auto;right:18px;bottom:12px;width:108px;height:150px;z-index:2;box-shadow:0 6px 20px rgba(0,0,0,.5)}'
    + '.ap-grille.duo .ap-tuile.moi .ap-av .dc-av-w,.ap-grille.duo .ap-tuile.moi .ap-av .dc-av{width:54px !important;height:54px !important;font-size:18px !important}.ap-grille.duo .ap-tuile.moi .ap-n{font-size:11px}'
    + '.ap-barre{display:flex;justify-content:space-around;padding:14px 8px max(18px,env(safe-area-inset-bottom))}.ap-barre .ap-rond i{width:56px;height:56px}.ap-barre .ap-rond i svg{width:24px;height:24px}'
    + 'html.ap-en-appel body{overflow:hidden}';
  document.head.appendChild(st);

  window._apEtat = function(){ return { appel: appel ? { id: appel.id, sid: appel.sid, rejoint: appel.rejoint, parts: Object.keys(appel.parts || {}), flux: Object.keys(appel.flux || {}), mic: appel.mic, cam: appel.cam } : null, entrant: entrant ? entrant.id : null }; };
})();
