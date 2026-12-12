/* ═══════════════════════════════════════════════════════════════════════
   APPELS — audio, vidéo et conférences dans la Discussion (11/12/2026)
   Cobey : « est-ce qu'on peut faire des appels vidéo et des appels en multiple, des conférences ? »

   Comment ça marche (version SANS Cloudflare, 11/12/2026 — Cobey : « Je ne mets pas de carte, c'est bon ») :
   - Le son et l'image passent DIRECTEMENT d'un téléphone à l'autre (WebRTC « pair à pair »). Firebase sert
     seulement à se trouver : chaque téléphone y dépose ses « coordonnées » (offre / réponse / chemins réseau)
     pour l'autre, dans dct_appels/<id>/sig/<destinataire>. Gratuit, sans compte. Limites : sur certains réseaux
     mobiles très fermés la liaison peut échouer (pas de relais) ; une conférence = 4 personnes au plus
     (chaque téléphone envoie son image à chacun des autres).
   - Pour chaque paire, c'est l'ID le plus petit (ordre alphabétique) qui fait l'offre : jamais deux offres croisées.
   - Données Firebase :
       dct_appels/<id>            = { conv, de, video, groupe, debut, etat:'sonne'|'en_cours'|'fini'|'manque'|'refuse',
                                      k (clé du message dans le fil), fin,
                                      participants:{ <ID>:{ cam, mic, le } }, refus:{ <ID>:true },
                                      sig:{ <destinataire>:{ <clé>:{ de, type:'offer'|'answer'|'ice', sdp | c } } } }
       dct_appel_sonne/<ID>/<id>  = { de, conv, video, groupe, le }   « ça sonne chez <ID> » (retiré à la réponse / fin)
       dct_chat/<conv>/<k>        = { type:'appel', appel:{ id, video, groupe, etat, duree } }   la ligne dans le fil
   - Appli ouverte : l'appel s'affiche tout de suite (écoute de dct_appel_sonne/<moi>), avec sonnerie.
     Appli fermée : notification (file dct_file_push ; le Worker v1.13.0, route POST /pousser, l'envoie tout de suite,
     sinon elle part au passage suivant du Worker, dans la minute).
   - Sans réponse au bout de 60 s : « Appel manqué ».
   - Toucher la notification (?ouvrir=appel-<id>) : après la connexion, on arrive droit sur « Répondre / Refuser »,
     ou, si l'appel est fini entre-temps, dans la conversation avec le bouton « Rappeler » (window._apDepuisNotif).
   ═══════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var WORKER = 'https://dct-notifications.eric-koy77.workers.dev';
  var RELANCE_MS = 5000;   // 11/12/2026 — Cobey : « pas un moyen de faire sonner quand l'appli est fermée ? » → la notification est renvoyée toutes les 5 s
  var SONNE_MS = 60000;   // 60 s (12/12/2026) : laisse le temps de toucher la notification et de se connecter
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  var MAX_CONF = 4;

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
      a.tickS = setInterval(majStatut, 500);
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
        // Appli fermée chez l'autre : la même notification (même sujet → elle remplace la précédente) repart toutes les 5 s et refait le son,
        // jusqu'à la réponse, le refus, la fin de la sonnerie ou le raccroché.
        a.tRelance = setInterval(function(){
          if(appel !== a || Date.now() >= a.finSonne - 1000 || (a.rejoint && !a.groupe)){ clearInterval(a.tRelance); return; }
          notifierAppel(a, false, true);
        }, RELANCE_MS);
        a.tSonne = setTimeout(function(){ finSonnerie(a); }, SONNE_MS);
        a.finSonne = Date.now() + SONNE_MS; majStatut();   // compte à rebours affiché (12/12/2026)
        connecter(a);
      }).catch(function(e){ console.error('appel', e); toast('❌ Appel impossible : ' + ((e && e.message) || 'erreur')); raccrocher(); });
    }).catch(erreurMedia);
  }

  // Notification sur le téléphone de ceux qui n'ont pas l'appli ouverte (envoyée tout de suite).
  function notifierAppel(a, manque, relance){
    var A = api(); if(!A) return;
    try{
      var cibles = (a.invites || []).filter(function(m){ return manque || !A.enLigne(m); });
      if(manque || relance){ var p = a.parts || {}; cibles = cibles.filter(function(m){ return !p[m]; }); }
      if(!cibles.length) return;
      var nom = A.nomDe(moi()), quoi = a.video ? 'vidéo' : 'audio';
      var titre = manque ? '📵 Appel manqué de ' + nom : (a.groupe ? (a.video ? '🎥 ' : '📞 ') + nom + ' lance une conférence' : (a.video ? '🎥 ' : '📞 ') + nom + ' t’appelle');
      var corps = manque ? 'Ouvre la Discussion pour le rappeler.' : (a.groupe ? A.nomConv(a.conv) + ' · touche pour rejoindre (' + quoi + ')' : 'Touche pour répondre (appel ' + quoi + ')');
      var r = db().ref('dct_file_push').push({ titre: titre, corps: corps, sujet: 'appel-' + a.id, url: './dct-app.html?ouvrir=appel-' + encodeURIComponent(a.id),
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
    a.stream = stream; a.flux = {}; a.parts = {}; a.pcs = {};
    a.facing = 'user'; a.mic = true; a.cam = !!a.video; a.rejoint = false;
    appel = a;
    if(a.appelant) sonnerie('sortant');
    ecranAppel();
    try{ api().rendre(); }catch(x){}
  }

  // On s'inscrit dans l'appel, puis on écoute : les participants, et les messages de mise en relation qui nous sont adressés.
  function connecter(a){
    a.pcs = {}; a.sigVus = {}; a.chaine = Promise.resolve();
    var vi = a.stream.getVideoTracks()[0];
    var r = db().ref('dct_appels/' + a.id + '/participants/' + moi());
    try{ r.onDisconnect().remove(); }catch(e){}
    r.set({ cam: !!vi, mic: true, le: TS() }).then(function(){
      try{ db().ref('dct_appels/' + a.id + '/vus/' + moi()).set(true); }catch(e){}   // reste après l'appel (onglet Appels)
      if(appel !== a) return;
      a.refSig = db().ref('dct_appels/' + a.id + '/sig/' + moi());
      a.refSig.on('value', function(s){ if(appel === a) recevoir(a, s.val() || {}); });
      a.inscrit = true;
      // l'autre a vraiment raccroché (appel à deux) : il écrit etat='fini'
      a.refEtat = db().ref('dct_appels/' + a.id + '/etat');
      a.cbEtat = function(s){ var v = s.val(); if(appel === a && a.rejoint && !a.groupe && /^(fini|manque|refuse)$/.test(v || '')) raccrocher(v); };
      a.refEtat.on('value', a.cbEtat);
      // la connexion à la base revient : on se réinscrit (l'onDisconnect a pu nous retirer)
      a.refCo = db().ref('.info/connected');
      a.cbCo = function(s){
        if(s.val() !== true || appel !== a || !a.inscrit) return;
        try{ r.onDisconnect().remove(); }catch(e){}
        r.update({ cam: !!a.cam, mic: !!a.mic, le: TS() });
      };
      a.refCo.on('value', a.cbCo);
      a.refParts = db().ref('dct_appels/' + a.id + '/participants');
      a.refParts.on('value', function(s){ if(appel === a){ a.parts = s.val() || {}; majParticipants(a); } });
      if(a.appelant && !a.groupe){
        a.refRefus = db().ref('dct_appels/' + a.id + '/refus');
        a.refRefus.on('value', function(s){
          var rf = s.val(); if(appel !== a || !rf || a.rejoint) return;
          var qui = Object.keys(rf)[0]; stopSon(); toast('📵 ' + api().nomDe(qui) + ' a refusé l’appel'); raccrocher('refuse');
        });
      }
      majStatut();
    }).catch(function(e){ console.error('appel : inscription', e); toast('❌ Appel impossible : ' + ((e && e.message) || 'erreur')); raccrocher(a.appelant ? 'manque' : null); });
  }
  // La liaison directe avec une personne (une par personne).
  function lien(a, id){
    if(a.pcs[id]) return a.pcs[id];
    var pc = new RTCPeerConnection({ iceServers: ICE });
    var x = { pc: pc, attente: [], pret: false, echec: false }; a.pcs[id] = x;
    a.stream.getTracks().forEach(function(t){ pc.addTrack(t, a.stream); });
    pc.onicecandidate = function(e){ if(e.candidate && appel === a) envoyerSig(a, id, { type: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.ontrack = function(e){
      if(appel !== a) return;
      var f = a.flux[id] || (a.flux[id] = new MediaStream());
      f.getTracks().filter(function(t){ return t.kind === e.track.kind; }).forEach(function(t){ f.removeTrack(t); });
      f.addTrack(e.track);
      // 10/12/2026 : quand l'image de l'autre s'arrête (piste « muette »), on remet sa photo au lieu d'un écran noir ; elle revient seule.
      e.track.onmute = e.track.onunmute = e.track.onended = function(){ if(appel === a){ majGrille(); majStatut(); } };
      majGrille();
    };
    pc.oniceconnectionstatechange = function(){
      if(appel !== a) return;
      var st = pc.iceConnectionState;
      if(st === 'failed' && !x.echec){ x.echec = true; toast('⚠️ Liaison impossible avec ' + api().nomDe(id) + ' : réseau trop fermé. Essayez en Wi-Fi.'); }
      if(st === 'connected' || st === 'completed'){ x.echec = false; clearTimeout(x.tRelien); x.tRelien = null; }
      /* 10/12/2026 : coupure réseau passagère (Wi-Fi ↔ 4G, tunnel…) : au bout de 3 s on relance la liaison (« ICE restart »)
         au lieu de laisser l'image figée ou noire. C'est celui qui a fait l'offre (ID le plus petit) qui relance. */
      if((st === 'disconnected' || st === 'failed') && moi() < id && !x.tRelien){
        x.tRelien = setTimeout(function(){
          x.tRelien = null;
          if(appel !== a || a.pcs[id] !== x || !/disconnected|failed/.test(pc.iceConnectionState)) return;
          if(x.dernierRelien && Date.now() - x.dernierRelien < 8000) return;
          x.dernierRelien = Date.now(); proposer(a, id, true);
        }, 3000);
      }
      majGrille(); majStatut();
    };
    return x;
  }
  function envoyerSig(a, dest, m){
    m.de = moi();
    try{ db().ref('dct_appels/' + a.id + '/sig/' + dest).push(m); }catch(e){}
  }
  function recevoir(a, msgs){
    Object.keys(msgs).sort().forEach(function(k){
      if(a.sigVus[k]) return; a.sigVus[k] = 1;
      var m = msgs[k];
      try{ db().ref('dct_appels/' + a.id + '/sig/' + moi() + '/' + k).remove(); }catch(e){}
      if(m && m.de) traiter(a, m);
    });
  }
  function traiter(a, m){
    var x = lien(a, m.de), pc = x.pc;
    a.chaine = a.chaine.then(function(){
      if(appel !== a) return;
      if(m.type === 'offer'){
        return pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }).then(function(){ x.pret = true; return viderAttente(x); })
          .then(function(){ return pc.createAnswer(); })
          .then(function(r){ return pc.setLocalDescription(r).then(function(){ envoyerSig(a, m.de, { type: 'answer', sdp: r.sdp }); }); });
      }
      if(m.type === 'answer'){
        if(pc.signalingState !== 'have-local-offer') return;
        return pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).then(function(){ x.pret = true; return viderAttente(x); });
      }
      if(m.type === 'ice' && m.c){
        if(!x.pret){ x.attente.push(m.c); return; }
        return pc.addIceCandidate(m.c).catch(function(){});
      }
    }).catch(function(e){ console.error('appel : mise en relation avec ' + m.de, e); });
  }
  function viderAttente(x){ var l = x.attente; x.attente = []; return Promise.all(l.map(function(c){ return x.pc.addIceCandidate(c).catch(function(){}); })); }
  function proposer(a, id, relance){
    var x = lien(a, id), pc = x.pc;
    a.chaine = a.chaine.then(function(){
      if(appel !== a) return;
      if(relance && pc.signalingState !== 'stable') return;
      return pc.createOffer(relance ? { iceRestart: true } : undefined).then(function(o){ return pc.setLocalDescription(o).then(function(){ envoyerSig(a, id, { type: 'offer', sdp: o.sdp }); }); });
    }).catch(function(e){ console.error('appel : offre à ' + id, e); });
  }
  function fermerLien(a, id){
    var x = a.pcs[id]; if(x){ try{ x.pc.close(); }catch(e){} delete a.pcs[id]; }
    delete a.flux[id];
  }

  function majParticipants(a){
    var ids = Object.keys(a.parts).filter(function(id){ return id !== moi() && a.parts[id]; });
    // pour chaque paire, l'ID le plus petit fait l'offre ; l'autre attend (sa liaison se crée à l'arrivée de l'offre)
    ids.forEach(function(id){ if(!a.pcs[id] && moi() < id) proposer(a, id); });
    /* 12/12/2026 (Cobey : « l'appel a coupé […] pendant le partage ») : quand la connexion à la BASE saute une seconde chez
       quelqu'un, son entrée « participants » disparaît (onDisconnect) alors que le son et l'image passent encore en direct.
       On ne coupe donc plus tout de suite : on attend 12 s, et seulement si la liaison directe est elle aussi coupée. */
    a.absents = a.absents || {};
    Object.keys(a.pcs).forEach(function(id){
      if(a.parts[id]){ if(a.absents[id]){ clearTimeout(a.absents[id]); delete a.absents[id]; } return; }
      if(a.absents[id]) return;
      a.absents[id] = setTimeout(function verif(){
        if(appel !== a){ return; }
        if(a.parts[id]){ delete a.absents[id]; return; }
        var x = a.pcs[id];
        if(x && /connected|completed/.test(x.pc.iceConnectionState)){ a.absents[id] = setTimeout(verif, 5000); return; }
        delete a.absents[id]; fermerLien(a, id); majParticipants(a);
      }, 12000);
    });
    if(ids.length && !a.rejoint){
      a.rejoint = true; a.debut = Date.now(); stopSon();
      if(a.tSonne && !a.groupe){ clearTimeout(a.tSonne); retirerSonneries(a); }
      db().ref('dct_appels/' + a.id + '/etat').set('en_cours');
      majMessage(a, { etat: 'en_cours' });
      a.tick = setInterval(majStatut, 1000); clearInterval(a.tickS);
    }
    // à deux : l'autre est parti (sa fin d'appel est aussi signalée par etat='fini', voir connecter) ; sinon on attend la fin de la liaison
    if(a.rejoint && !a.groupe && !ids.length && !Object.keys(a.pcs).length){ raccrocher('fini'); return; }
    majGrille(); majStatut();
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
    clearTimeout(a.tSonne); clearInterval(a.tick); clearInterval(a.tickS);
    try{ if(a.refParts) a.refParts.off(); }catch(e){}
    try{ if(a.refRefus) a.refRefus.off(); }catch(e){}
    try{ if(a.refSig) a.refSig.off(); }catch(e){}
    try{ if(a.refEtat) a.refEtat.off('value', a.cbEtat); }catch(e){}
    try{ if(a.refCo) a.refCo.off('value', a.cbCo); }catch(e){}
    a.inscrit = false; Object.keys(a.absents || {}).forEach(function(id){ clearTimeout(a.absents[id]); });
    Object.keys(a.pcs || {}).forEach(function(id){ fermerLien(a, id); });
    try{ (a.stream ? a.stream.getTracks() : []).forEach(function(t){ t.stop(); }); }catch(e){}
    try{ db().ref('dct_appels/' + a.id + '/participants/' + moi()).remove(); }catch(e){}
    retirerSonneries(a);
    var restants = Object.keys(a.parts || {}).filter(function(id){ return id !== moi(); });
    if(!a.groupe || !restants.length){
      var e = etat || (a.rejoint ? 'fini' : (a.appelant ? 'manque' : 'fini'));
      if(e === 'manque' && a.rejoint) e = 'fini';
      if(e === 'manque' && a.appelant && !a.manqueEnvoye){ a.manqueEnvoye = true; a.parts = {}; notifierAppel(a, true); }
      var champs = { etat: e };
      if(a.rejoint) champs.duree = Math.round((Date.now() - a.debut) / 1000);
      var fin = { etat: e, fin: TS(), sig: null, ens: null }; if(champs.duree) fin.duree = champs.duree;
      try{ db().ref('dct_appels/' + a.id).update(fin); }catch(x){}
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
    if(entrant && !entrant.notif && ids.indexOf(entrant.id) < 0){ fermerEntrant(); toast('📵 Appel manqué de ' + api().nomDe(entrant.de)); entrant = null; }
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
  function fermerEntrant(){ stopSon(); var d = $('ap-entrant'); if(d) d.remove(); if(suiviNotif){ try{ suiviNotif.off(); }catch(e){} suiviNotif = null; } }

  /* ═════ On vient de toucher la notification d'un appel (12/12/2026) ═════
     Cobey : « quand je reçois un appel, je clique sur la notification, il faut que je rentre le code et tout… pour accéder à l'appel ».
     Appelé juste après la connexion (departs.js, intention « appel-<id> ») : on ouvre la conversation, puis
     - l'appel sonne encore (ou la conférence continue) → l'écran « Répondre / Refuser » tout de suite ;
     - il est fini → on reste dans la conversation, où la ligne de l'appel porte « Rappeler ». */
  var suiviNotif = null;
  window._apDepuisNotif = function(id, essai){
    if(!essai){ try{ if(typeof window.depOuvrirEspaceDiscussion === 'function') window.depOuvrirEspaceDiscussion(); }catch(e){} }
    var A = api();
    if(!A || !A.pret() || !db() || !moi()){ if((essai || 0) < 40) setTimeout(function(){ window._apDepuisNotif(id, (essai || 0) + 1); }, 250); return; }
    if(appel && appel.id === id){ ecranAppel(); return; }
    db().ref('dct_appels/' + id).once('value').then(function(s){
      var i = s.val(); if(!i || !i.conv) return;
      try{ A.ouvrir(i.conv); }catch(e){}
      var vivant = (i.etat === 'sonne' || i.etat === 'en_cours') && !(i.refus || {})[moi()] && !(i.participants || {})[moi()];
      if(!i.groupe && i.etat !== 'sonne') vivant = false;
      if(!vivant){
        if(i.de !== moi() && i.etat !== 'fini') toast('📵 Appel manqué de ' + A.nomDe(i.de) + ' · touche « Rappeler »');
        return;
      }
      if(appel || entrant) return;
      entrant = { id: id, de: i.de, conv: i.conv, video: !!i.video, groupe: !!i.groupe, notif: true };
      montrerEntrant();
      // L'appelant raccroche pendant qu'on regarde l'écran : on le ferme.
      suiviNotif = db().ref('dct_appels/' + id + '/etat');
      suiviNotif.on('value', function(e){
        var et = e.val();
        if(entrant && entrant.id === id && et !== 'sonne' && et !== 'en_cours'){ var de = entrant.de; entrant = null; fermerEntrant(); toast('📵 Appel manqué de ' + A.nomDe(de) + ' · touche « Rappeler »'); try{ A.rendre(); }catch(x){} }
      });
    }).catch(function(e){ console.error('appel : notification', e); });
  };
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
      var deja = Object.keys(i.participants || {}).filter(function(p){ return p !== moi(); }).length;
      if(deja >= MAX_CONF){ toast('📵 Conférence complète (' + MAX_CONF + ' personnes au plus).'); return; }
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
    reduire: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    ensemble: '<svg viewBox="0 0 24 24"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.8-2.4L4.3 15.3a1.5 1.5 0 0 1 2.3-2L9 15.5"/></svg>',
    tourner: '<svg viewBox="0 0 24 24"><path d="M3 7h4l2-3h6l2 3h4v12H3z"/><path d="M9 13a3 3 0 0 1 5-2M15 13a3 3 0 0 1-5 2"/></svg>'
  };
  function ecranAppel(){
    var ex = $('ap-ecran');
    if(ex && appel){ ex.classList.remove('reduit'); document.documentElement.classList.add('ap-en-appel'); cacherBulle(); majGrille(); majStatut(); return; }
    fermerEcran(true);
    var a = appel, A = api(); if(!a) return;
    var d = document.createElement('div'); d.className = 'ap-ecran'; d.id = 'ap-ecran';
    d.innerHTML = '<div class="ap-top"><button type="button" class="ap-red" data-ap="reduire" aria-label="Réduire l’appel">' + ICO.reduire + '</button><div class="ap-top-t"><b>' + esc(A.nomConv(a.conv)) + '</b><small id="ap-statut"></small></div><span class="ap-badge">DCT</span></div>'
      + '<div class="ap-attente" id="ap-attente" style="display:none"></div>'
      + '<div class="ap-grille" id="ap-grille"></div>'
      + '<div class="ap-barre">'
      + '<button type="button" class="ap-rond" data-ap="mic"><i class="gris">' + ICO.mic + '</i>Micro</button>'
      + (a.video ? '<button type="button" class="ap-rond" data-ap="cam"><i class="gris">' + ICO.cam + '</i>Caméra</button>'
        + '<button type="button" class="ap-rond" data-ap="tourner"><i class="gris">' + ICO.tourner + '</i>Tourner</button>' : '')
      + '<button type="button" class="ap-rond" data-ap="ensemble"><i class="gris">' + ICO.ensemble + '</i>Ensemble</button>'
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
      else if(q === 'reduire') reduire();
      else if(q === 'ensemble'){
        if(!a.rejoint){ toast('Attends que l’autre ait répondu.'); return; }
        if(typeof window._ensDemarrer === 'function') window._ensDemarrer();
        reduire();
      }
    });
    majGrille(); majStatut();
  }
  function fermerEcran(garder){
    var d = $('ap-ecran'); if(d) d.remove();
    if(!garder){ document.documentElement.classList.remove('ap-en-appel'); cacherBulle(); var so = $('ap-sons'); if(so) so.remove(); }
  }
  /* ═════ La bulle d'appel (12/12/2026) : l'appel continue en petit, on utilise l'appli ═════ */
  function reduire(){
    var d = $('ap-ecran'); if(!d || !appel) return;
    d.classList.add('reduit'); document.documentElement.classList.remove('ap-en-appel');
    montrerBulle();
  }
  function montrerBulle(){
    var a = appel, A = api(); if(!a || !A) return;
    var b = $('ap-bulle');
    if(!b){
      b = document.createElement('div'); b.id = 'ap-bulle'; b.className = 'ap-bulle'; b.setAttribute('role', 'button'); b.setAttribute('aria-label', 'Revenir à l’appel');
      var autres = Object.keys(a.parts || {}).filter(function(id){ return id !== moi(); });
      var qui = a.groupe ? A.avGroupe(a.conv, 46) : A.avatar(autres[0] || (a.invites || [])[0] || '', 46);
      b.innerHTML = '<video class="ap-b-vid" autoplay playsinline muted></video><span class="ap-b-av">' + qui + '</span><small id="ap-b-t"></small><button type="button" class="ap-b-fin" aria-label="Raccrocher">' + ICO.tel + '</button>';
      document.body.appendChild(b);
      b.addEventListener('click', function(ev){
        if(ev.target.closest('.ap-b-fin')){ ev.stopPropagation(); raccrocher(); return; }
        ecranAppel();
      });
    }
    majStatut();
  }
  /* 08/12/2026 — Cobey : « quand on passe en travaillant ensemble, l'écran d'appel se met en petit […] on voit l'icône
     de l'autre collaborateur. Est-ce que c'est possible de voir la visio de l'autre […] mais en petit ? »
     La bulle montre la vidéo de l'autre (en groupe : le premier qui a sa caméra allumée) ; sinon sa photo, comme avant. */
  function majBulleVideo(){
    var a = appel, b = $('ap-bulle'); if(!a || !b) return;
    var v = b.querySelector('.ap-b-vid'), qui = null;
    if(a.video) Object.keys(a.parts || {}).some(function(id){
      var p = a.parts[id], f = a.flux && a.flux[id];
      if(id === moi() || !p || p.cam === false || !f) return false;
      var t = f.getVideoTracks()[0];
      if(!imageVivante(a, id)) return false;
      qui = id; return true;
    });
    var f = qui ? a.flux[qui] : null;
    if(v.srcObject !== f){ v.srcObject = f; if(f) lire(v); }
    else if(f && v.paused) lire(v);   // l'iPhone met parfois la vidéo en pause (son, notification…) : on la relance
    b.classList.toggle('video', !!f);
  }
  // Une image vivante : piste vidéo présente, pas terminée, et qui reçoit vraiment des images (pas « muette »).
  function imageVivante(a, id){
    var f = a.flux && a.flux[id], t = f && f.getVideoTracks()[0], x = a.pcs && a.pcs[id];
    var p = (a.parts || {})[id] || {};
    return !!(t && t.readyState !== 'ended' && !t.muted && !(x && x.figee) && !p.pause);
  }
  /* Les images arrivent-elles encore ? (compteur d'images reçues de la liaison, relu chaque seconde). Plus rien depuis 3 s :
     image « figée » → on montre la photo ; dès que les images reviennent, la vidéo revient. */
  function surveillerImages(a){
    var n0 = Date.now(); if(a.tStats && n0 - a.tStats < 900) return; a.tStats = n0;
    Object.keys(a.pcs || {}).forEach(function(id){
      var x = a.pcs[id]; if(x.statsEnCours) return;
      var r = x.pc.getReceivers().filter(function(r){ return r.track && r.track.kind === 'video'; })[0];
      if(!r || !r.getStats) return;
      x.statsEnCours = true;
      r.getStats().then(function(st){
        x.statsEnCours = false; if(appel !== a) return;
        var n = null;
        st.forEach(function(s){ if(s.type === 'inbound-rtp' && (s.kind === 'video' || s.mediaType === 'video')) n = s.framesDecoded != null ? s.framesDecoded : s.framesReceived; });
        if(n == null) return;
        var now = Date.now(), avant = !!x.figee;
        if(n !== x.nImg){ x.nImg = n; x.tImg = now; x.figee = false; }
        else if(x.tImg && now - x.tImg > 1500) x.figee = true;   // 13/12/2026 : 1,5 s au lieu de 3 s de noir
        if(avant !== !!x.figee){ majGrille(); majStatut(); }
      }).catch(function(){ x.statsEnCours = false; });
    });
  }
  function lire(v){ try{ var pr = v.play(); if(pr && pr.catch) pr.catch(function(){}); }catch(e){} }
  function cacherBulle(){ var b = $('ap-bulle'); if(b) b.remove(); }
  window._apReduire = reduire;
  window._apAppel = function(){ var a = appel; return a ? { id: a.id, conv: a.conv, groupe: a.groupe, rejoint: a.rejoint, parts: Object.keys(a.parts || {}).filter(function(id){ return a.parts[id]; }) } : null; };
  function majStatut(){
    var a = appel, e = $('ap-statut') || { textContent: '' }; if(!a) return;
    var n = Object.keys(a.parts || {}).filter(function(id){ return a.parts[id]; }).length;
    var t = !a.rejoint ? (a.appelant ? (a.groupe ? 'En attente des autres…' : 'Ça sonne…') : 'Connexion…')
      : (a.groupe ? n + ' personne' + (n > 1 ? 's' : '') + ' · ' : '') + duree((Date.now() - a.debut) / 1000);
    var liens = Object.keys(a.pcs || {}).map(function(id){ return a.pcs[id].pc.iceConnectionState; });
    if(a.rejoint && liens.length && liens.every(function(x){ return /checking|new/.test(x); })) t = 'Connexion…';
    if(e.textContent !== t) e.textContent = t;
    /* Pendant que ça sonne : « Attends qu'Issyaka ouvre l'appli pour décrocher » + compte à rebours (Cobey, 12/12/2026). */
    var reste = a.appelant && !a.rejoint && a.finSonne ? Math.max(0, Math.ceil((a.finSonne - Date.now()) / 1000)) : -1;
    var at = $('ap-attente');
    if(at){
      if(reste < 0){ if(at.style.display !== 'none') at.style.display = 'none'; }
      else {
        var A = api(), inv = a.invites || [], h;
        if(a.groupe) h = 'Attends que les autres ouvrent l’appli pour rejoindre';
        else { var p = String(A.nomDe(inv[0]) || '').split(' ')[0]; h = A.enLigne(inv[0]) ? 'Ça sonne chez ' + p + '…' : 'Attends ' + (/^[aeiouyhàâéèêîïôû]/i.test(p) ? 'qu’' : 'que ') + p + ' ouvre l’appli pour décrocher'; }
        var ht = '<span>' + esc(h) + '</span><b>' + duree(reste) + '</b><small>avant « pas de réponse »</small>';
        if(at.getAttribute('data-h') !== ht){ at.setAttribute('data-h', ht); at.innerHTML = ht; }
        at.style.display = '';
      }
    }
    majBulleVideo(); verifCamera(a); majPause(a); if(a.video) surveillerImages(a);
    var bt = $('ap-b-t'); if(bt){ var tb = a.rejoint ? duree((Date.now() - a.debut) / 1000) : (reste >= 0 ? '⏳ ' + duree(reste) : '…'); if(bt.textContent !== tb) bt.textContent = tb; }
  }
  function majGrille(){
    var a = appel, g = $('ap-grille'), A = api(); if(!a || !g || !A) return;
    var ids = [moi()].concat(Object.keys(a.parts || {}).filter(function(id){ return id !== moi() && a.parts[id]; }));
    if(!a.rejoint && a.appelant && !a.groupe) ids = ids.concat((a.invites || []).filter(function(id){ return ids.indexOf(id) < 0; }));
    g.className = 'ap-grille n' + Math.min(ids.length, 5) + (!a.groupe && ids.length === 2 ? ' duo' : '');
    // retirer les tuiles des partis
    [].forEach.call(g.querySelectorAll('[data-ap-t]'), function(t){ if(ids.indexOf(t.getAttribute('data-ap-t')) < 0) t.remove(); });
    [].forEach.call(document.querySelectorAll('#ap-sons [data-ap-s]'), function(x){ if(ids.indexOf(x.getAttribute('data-ap-s')) < 0) x.remove(); });
    ids.forEach(function(id){
      var t = g.querySelector('[data-ap-t="' + id + '"]');
      if(!t){
        t = document.createElement('div'); t.className = 'ap-tuile' + (id === moi() ? ' moi' : ''); t.setAttribute('data-ap-t', id);
        t.innerHTML = '<video autoplay playsinline' + (id === moi() ? ' muted' : '') + '></video><span class="ap-av">' + A.avatar(id, 84) + '</span><span class="ap-n"></span>';
        if(id === moi()) g.appendChild(t); else g.insertBefore(t, g.querySelector('.ap-tuile.moi'));
      }
      var p = (a.parts || {})[id] || {}, v = t.querySelector('video');
      var flux = id === moi() ? a.stream : a.flux[id];
      if(id !== moi()) v.muted = true;   // le son passe par #ap-sons (continue quand l'appel est réduit en bulle)
      if(flux && v.srcObject !== flux){ v.srcObject = flux; lire(v); }
      else if(flux && v.paused && !(t.closest && t.closest('.reduit'))) lire(v);
      if(id !== moi() && flux) son(id, flux);
      var cam = id === moi() ? a.cam : (p.cam !== false && imageVivante(a, id));
      t.classList.toggle('cam', !!(a.video && cam && flux));
      t.classList.toggle('miroir', id === moi() && a.facing === 'user');
      var nom = (id === moi() ? 'Toi' : A.nomDe(id)) + ((id === moi() ? !a.mic : p.mic === false) ? ' 🔇' : '') + (id !== moi() && !a.parts[id] ? ' · ça sonne…' : '')
        + (id !== moi() && a.video && p.cam !== false && a.parts[id] && !cam ? ' · caméra en pause' : '');
      var n = t.querySelector('.ap-n'); if(n.textContent !== nom) n.textContent = nom;
    });
    var bm = document.querySelector('[data-ap="mic"] i'); if(bm){ bm.innerHTML = a.mic ? ICO.mic : ICO.micOff; bm.classList.toggle('blanc', !a.mic); }
    var bc = document.querySelector('[data-ap="cam"] i'); if(bc){ bc.innerHTML = a.cam ? ICO.cam : ICO.camOff; bc.classList.toggle('blanc', !a.cam); }
  }
  function son(id, flux){
    var so = $('ap-sons'); if(!so){ so = document.createElement('div'); so.id = 'ap-sons'; so.style.display = 'none'; document.body.appendChild(so); }
    var el = so.querySelector('[data-ap-s="' + id + '"]');
    if(!el){ el = document.createElement('audio'); el.autoplay = true; el.setAttribute('playsinline', ''); el.setAttribute('data-ap-s', id); so.appendChild(el); }
    if(el.srcObject !== flux){ el.srcObject = flux; try{ var pr = el.play(); if(pr && pr.catch) pr.catch(function(){}); }catch(e){} }
  }
  function basculer(q){
    var a = appel; if(!a) return;
    if(q === 'mic'){ a.mic = !a.mic; a.stream.getAudioTracks().forEach(function(t){ t.enabled = a.mic; }); }
    else { a.cam = !a.cam; a.stream.getVideoTracks().forEach(function(t){ t.enabled = a.cam; }); }
    try{ db().ref('dct_appels/' + a.id + '/participants/' + moi()).update(q === 'mic' ? { mic: a.mic } : { cam: a.cam }); }catch(e){}
    majGrille();
  }
  /* 10/12/2026 — Cobey : « je voyais son visage, mais au bout d'un moment, je voyais un écran noir au lieu de sa visio ».
     L'iPhone coupe la caméra quand on sort de l'appli quelques secondes (WhatsApp, appareil photo, centre de contrôle…) ou
     quand une autre page la prend : la piste se termine ou devient « muette » et l'autre ne reçoit plus que du noir, même
     de retour dans l'appli. On surveille donc sa propre caméra et on la rallume toute seule (même sens : avant / arrière). */
  function verifCamera(a){
    if(!a || appel !== a || !a.video || !a.cam || a.relance || document.visibilityState !== 'visible') return;
    var t = a.stream && a.stream.getVideoTracks()[0], n = Date.now();
    if(t && t.readyState !== 'ended' && !t.muted){ a.muetteDepuis = 0; return; }
    if(t && t.readyState !== 'ended'){ if(!a.muetteDepuis){ a.muetteDepuis = n; return; } if(n - a.muetteDepuis < 700) return; }   // 13/12/2026 : on rallume plus vite (2,5 s avant)
    if(a.tRelance && n - a.tRelance < 3000) return;
    a.tRelance = n; relancerCamera(a);
  }
  function relancerCamera(a){
    a.relance = true;
    var vieux = a.stream.getVideoTracks()[0];
    navigator.mediaDevices.getUserMedia({ video: { facingMode: a.facing || 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } } }).then(function(s){
      a.relance = false; a.muetteDepuis = 0;
      var nv = s.getVideoTracks()[0]; if(appel !== a){ nv.stop(); return; }
      nv.enabled = a.cam;
      if(vieux){ try{ vieux.stop(); }catch(e){} a.stream.removeTrack(vieux); }
      a.stream.addTrack(nv);
      Object.keys(a.pcs || {}).forEach(function(id){
        a.pcs[id].pc.getSenders().forEach(function(sd){ if(sd.track === vieux || (sd.track && sd.track.kind === 'video')){ try{ sd.replaceTrack(nv); }catch(e){} } });
      });
      var v = document.querySelector('[data-ap-t="' + moi() + '"] video'); if(v){ v.srcObject = null; }
      majGrille();
    }).catch(function(e){ a.relance = false; console.error('appel : caméra relancée', e); });
  }
  document.addEventListener('visibilitychange', function(){
    if(appel) majPause(appel);
    if(document.visibilityState === 'visible' && appel){ var a = appel; a.muetteDepuis = 0; setTimeout(function(){ verifCamera(a); }, 150); setTimeout(function(){ verifCamera(a); }, 900); setTimeout(function(){ verifCamera(a); }, 3500); }
  });
  /* 13/12/2026 — Cobey : « il a fait une capture vidéo de son téléphone, mon écran était noir ». L'iPhone coupe la caméra (capture,
     centre de contrôle, autre appli) : on le dit tout de suite à l'autre (participants/<moi>/pause) ; il voit notre photo avec
     « caméra en pause » au lieu du noir, et la vidéo revient dès que notre caméra repart. */
  function majPause(a){
    if(!a || appel !== a || !a.video || !a.rejoint) return;
    var t = a.stream && a.stream.getVideoTracks()[0];
    if(t && !t._apW){   // la piste prévient elle-même : pas besoin d'attendre le tour de la seconde
      t._apW = true;
      var vite = function(){ if(appel !== a) return; majPause(a); verifCamera(a); setTimeout(function(){ verifCamera(a); }, 750); };
      try{ t.addEventListener('ended', vite); t.addEventListener('mute', vite); t.addEventListener('unmute', function(){ if(appel === a) majPause(a); }); }catch(e){}
    }
    var p = !!(a.cam && (document.visibilityState !== 'visible' || !t || t.readyState === 'ended' || t.muted));
    if(p === !!a.pauseEnvoyee) return;
    a.pauseEnvoyee = p;
    try{ db().ref('dct_appels/' + a.id + '/participants/' + moi()).update({ pause: p || null }); }catch(e){}
  }
  function tourner(){
    var a = appel; if(!a || !a.video) return;
    var vieux = a.stream.getVideoTracks()[0]; if(!vieux) return;
    var sens = a.facing === 'user' ? 'environment' : 'user';
    a.relance = true;   // pas de « relance automatique » pendant qu'on tourne la caméra
    vieux.stop();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: sens, width: { ideal: 640 }, height: { ideal: 480 } } }).then(function(s){
      a.relance = false;
      var nv = s.getVideoTracks()[0]; if(appel !== a){ nv.stop(); return; }
      nv.enabled = a.cam;
      a.stream.removeTrack(vieux); a.stream.addTrack(nv); a.facing = sens;
      Object.keys(a.pcs || {}).forEach(function(id){
        a.pcs[id].pc.getSenders().forEach(function(sd){ if(sd.track === vieux || (sd.track && sd.track.kind === 'video')){ try{ sd.replaceTrack(nv); }catch(e){} } });
      });
      var v = document.querySelector('[data-ap-t="' + moi() + '"] video'); if(v){ v.srcObject = null; }
      majGrille();
    }).catch(function(e){ a.relance = false; erreurMedia(e); });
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
    + 'html.ap-en-appel body{overflow:hidden}'
    + '.ap-ecran.reduit{display:none}'
    + '.ap-attente{position:absolute;left:50%;top:calc(max(14px,env(safe-area-inset-top)) + 64px);transform:translateX(-50%);z-index:3;width:min(calc(100% - 32px),360px);display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;padding:12px 14px;border-radius:18px;background:rgba(0,0,0,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}'
    + '.ap-attente span{font-size:15px;font-weight:700;line-height:1.3}.ap-attente b{font-size:34px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1;margin-top:4px}.ap-attente small{font-size:12px;opacity:.7}'
    + '.ap-red{width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;margin-right:10px;cursor:pointer;flex:none}.ap-red svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}'
    + '.ap-top{justify-content:flex-start}.ap-top .ap-top-t{flex:1}'
    + '.ap-bulle{position:fixed;right:12px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 84px);z-index:99990;width:84px;padding:10px 0 8px;border-radius:20px;background:linear-gradient(160deg,#334155,#1e293b);box-shadow:0 8px 22px rgba(0,0,0,.35);display:flex;flex-direction:column;align-items:center;gap:5px;color:#fff;cursor:pointer}'
    + '.ap-b-vid{display:none;width:100%;height:132px;object-fit:cover;border-radius:14px;background:#000}'
    + '.ap-bulle.video{width:104px;padding:6px 6px 8px}.ap-bulle.video .ap-b-vid{display:block}.ap-bulle.video .ap-b-av{display:none}'
    + '.ap-bulle small{font:700 12px var(--font,inherit);font-variant-numeric:tabular-nums}'
    + '.ap-b-fin{width:32px;height:32px;border:0;border-radius:50%;background:#EF4444;display:flex;align-items:center;justify-content:center;cursor:pointer}.ap-b-fin svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transform:rotate(135deg)}'
    + '.ap-h{cursor:pointer}.ap-h.rate .dc-l1 b{color:#EF4444}.ap-h .dc-l2{align-items:center}'
    + '.ap-h-b{width:38px;height:38px;flex:none;border:0;border-radius:50%;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer;margin-left:6px}'
    + '.ap-h-b svg{width:22px;height:22px;fill:none;stroke:#0A84FF;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ap-h-b.vert{background:#22C55E}.ap-h-b.vert svg{stroke:#fff}'
    + '.ap-h-jour{padding-top:12px}'
    + '.ap-h-vide{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding:48px 24px;color:var(--text3,#777)}.ap-h-vide svg{width:44px;height:44px;fill:none;stroke:#0A84FF;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;margin-bottom:6px}.ap-h-vide b{color:var(--text,#111);font-size:16px}'
    + '.ap-choix > span:first-child{flex:none}';
  document.head.appendChild(st);

  /* ═════ Onglet « Appels » de la Discussion (12/12/2026) ═════
     Cobey : « la petite barre en bas… sur WhatsApp… pour les appels manqués ».
     Les 80 derniers appels (dct_appels), ceux qui me concernent ; manqués en rouge ; bouton pour rappeler.
     « Vu » : dct_appels_vu/<ID> = moment où j'ai ouvert l'onglet (la pastille rouge compte les manqués d'après). */
  var hist = {}, vuLe = 0, ecouteH = false;
  function ecouterHistorique(){
    var A = api(); if(ecouteH || !A || !A.pret() || !db()) return;
    ecouteH = true;
    try{
      /* 12/12/2026 — Issyaka : « touché non fonctionnel de temps en temps ». dct_appels change plusieurs fois par seconde pendant
         un appel (mise en relation) : on ne redessine que si l'historique a vraiment changé, et sans tout reconstruire. */
      var sigH = '';
      db().ref('dct_appels').limitToLast(80).on('value', function(s){
        hist = s.val() || {};
        var sg = JSON.stringify(Object.keys(hist).map(function(k){ var a = hist[k] || {}; return [k, a.etat, a.duree, a.debut, a.vus, a.refus]; }));
        if(sg === sigH) return; sigH = sg;
        try{ A.majDoux(); }catch(e){}
      });
      db().ref('dct_appels_vu/' + moi()).on('value', function(s){ vuLe = +s.val() || 0; try{ A.majDoux(); }catch(e){} });
    }catch(e){ ecouteH = false; }
  }
  setInterval(ecouterHistorique, 3000);
  function lignesHist(){
    var A = api(), m = moi(), out = [];
    Object.keys(hist).forEach(function(id){
      var a = hist[id]; if(!a || !a.conv || !a.debut) return;
      if(a.conv !== 'equipe' && A.membres(a.conv).indexOf(m) < 0) return;
      var sortant = a.de === m, vus = a.vus || {}, etat = a.etat || 'fini';
      var vieux = (maint() - (+a.debut || 0)) > 4 * 3600 * 1000;
      var enCours = (etat === 'sonne' || etat === 'en_cours') && !vieux;
      if(!enCours && (etat === 'sonne' || etat === 'en_cours')) etat = 'fini';
      var pris = !!vus[m] || (!a.groupe && etat === 'fini');
      var sorte = sortant ? 'sortant' : enCours ? 'cours' : pris ? 'entrant' : ((a.refus || {})[m] ? 'refuse' : 'manque');
      if(a.groupe && !sortant && sorte === 'manque' && etat === 'fini' && !Object.keys(vus).length) sorte = 'manque';
      out.push({ id: id, a: a, sorte: sorte, etat: etat, le: +a.debut });
    });
    out.sort(function(x, y){ return y.le - x.le; });
    return out;
  }
  window._apManques = function(){
    return lignesHist().filter(function(l){ return l.sorte === 'manque' && l.le > vuLe; }).length;
  };
  window._apVu = function(){ try{ db().ref('dct_appels_vu/' + moi()).set(TS()); }catch(e){} vuLe = maint(); };
  function jourDe(ts){
    var d = new Date(ts), a = new Date(maint()); a.setHours(0, 0, 0, 0);
    var j = Math.round((a - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if(j <= 0) return 'Aujourd’hui'; if(j === 1) return 'Hier';
    try{ return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }catch(e){ return ''; }
  }
  window._apHistoriqueHtml = function(){
    var A = api(), m = moi();
    var h = '<button type="button" class="dc-nv-grp" id="ap-nv"><span class="dc-grp" style="width:34px;height:34px"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>Nouvel appel</button>';
    var L = lignesHist();
    if(!L.length) return h + '<div class="ap-h-vide">' + ICO.tel + '<b>Pas encore d’appel</b><span>Les appels passés et reçus s’afficheront ici.</span></div>';
    var jour = '';
    h += '<div class="dc-liste ap-hist">' + L.map(function(l){
      var a = l.a, j = jourDe(l.le), t = '';
      if(j !== jour){ jour = j; t = '<div class="dc-sec ap-h-jour">' + esc(j.charAt(0).toUpperCase() + j.slice(1)) + '</div>'; }
      var nom = a.groupe ? A.nomConv(a.conv) : A.nomDe(a.de === m ? A.membres(a.conv).filter(function(x){ return x !== m; })[0] : a.de);
      var av = a.conv === 'equipe' ? '<span class="dc-grp" style="width:50px;height:50px"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>' : a.groupe ? A.avGroupe(a.conv, 50) : A.avatar(a.de === m ? A.membres(a.conv).filter(function(x){ return x !== m; })[0] : a.de, 50);
      var type = a.groupe ? 'Conférence' + (a.video ? ' vidéo' : '') : (a.video ? 'vidéo' : 'audio');
      var d = +a.duree || 0, nb = Object.keys(a.vus || {}).length;
      var detail = l.sorte === 'sortant' ? '↗ ' + (l.etat === 'manque' ? 'Pas de réponse' : l.etat === 'refuse' ? 'Refusé' : type + (d ? ' · ' + dureeTexte(d) : ''))
        : l.sorte === 'cours' ? '● En cours · ' + type
        : l.sorte === 'refuse' ? '↙ Refusé · ' + type
        : l.sorte === 'manque' ? '↙ Manqué · ' + type + (a.groupe ? ' · ' + A.nomDe(a.de) : '')
        : '↙ ' + type + (d ? ' · ' + dureeTexte(d) : '');
      if(a.groupe && nb > 1 && l.sorte !== 'manque') detail += ' · ' + nb + ' pers.';
      var hr = ''; try{ hr = new Date(l.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }catch(e){}
      var bouton = l.sorte === 'cours' ? '<button type="button" class="ap-h-b vert" data-ap-rejoindre="' + esc(l.id) + '" aria-label="Rejoindre">' + ICO.tel + '</button>'
        : '<button type="button" class="ap-h-b" data-ap-h-rappel="' + esc(a.conv) + '|' + (a.video ? '1' : '0') + '" aria-label="Rappeler">' + (a.video ? ICO.cam : ICO.tel) + '</button>';
      return t + '<div class="dc-ligne ap-h' + (l.sorte === 'manque' ? ' rate' : '') + '" role="button" tabindex="0" data-dc-conv="' + esc(a.conv) + '" data-dc-nom="' + esc(String(nom).toLowerCase()) + '">' + av
        + '<span class="dc-mil"><span class="dc-l1"><b>' + esc(nom) + '</b><small>' + esc(hr) + '</small></span><span class="dc-l2"><small>' + esc(detail) + '</small>' + bouton + '</span></span></div>';
    }).join('') + '</div>';
    return h;
  };
  // Choisir quelqu'un à appeler (le « Nouvel appel » de l'onglet).
  function nouvelAppel(){
    var A = api(), m = moi();
    var gens = (A.equipe() || []).filter(function(c){ return c && c.id && c.id !== m; });
    var v = document.createElement('div'); v.className = 'dc-voile';
    v.innerHTML = '<div class="dc-feuille" role="dialog"><h3>Appeler</h3>'
      + '<button type="button" class="ap-choix" data-ap-qui="equipe"><span>' + A.avGroupe('equipe', 42) + '</span><span><b>Toute l’équipe</b><small>Conférence</small></span></button>'
      + gens.map(function(c){ return '<button type="button" class="ap-choix" data-ap-qui="' + esc(A.convPrivee(m, c.id)) + '"><span>' + A.avatar(c.id, 42) + '</span><span><b>' + esc(A.nomDe(c.id)) + '</b><small>' + (A.enLigne(c.id) ? 'En ligne' : '&nbsp;') + '</small></span></button>'; }).join('')
      + '<button type="button" class="dc-annul" data-ap-qui="x">Annuler</button></div>';
    document.body.appendChild(v);
    v.addEventListener('click', function(e){
      if(e.target === v) return v.remove();
      var b = e.target.closest('[data-ap-qui]'); if(!b) return;
      var c = b.getAttribute('data-ap-qui'); v.remove();
      if(c !== 'x'){ A.ouvrir(c); setTimeout(menuAppel, 50); }
    });
  }
  // Clics de l'onglet : capturés avant la Discussion (sinon toucher le bouton ouvrirait aussi la conversation).
  document.addEventListener('click', function(e){
    if(!e.target.closest) return;
    if(e.target.closest('#ap-nv')){ e.stopPropagation(); nouvelAppel(); return; }
    var rj = e.target.closest('.ap-hist [data-ap-rejoindre]'); if(rj){ e.stopPropagation(); rejoindre(rj.getAttribute('data-ap-rejoindre')); return; }
    var b = e.target.closest('[data-ap-h-rappel]'); if(!b) return;
    e.stopPropagation(); e.preventDefault();
    var p = b.getAttribute('data-ap-h-rappel').split('|');
    api().ouvrir(p[0]); setTimeout(function(){ lancer(p[1] === '1'); }, 50);
  }, true);

  window._apEtat = function(){ return { appel: appel ? { id: appel.id, liens: Object.keys(appel.pcs || {}).map(function(id){ return id + ':' + appel.pcs[id].pc.iceConnectionState; }), rejoint: appel.rejoint, parts: Object.keys(appel.parts || {}), flux: Object.keys(appel.flux || {}), mic: appel.mic, cam: appel.cam } : null, entrant: entrant ? entrant.id : null }; };
})();
