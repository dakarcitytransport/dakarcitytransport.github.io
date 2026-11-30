/* ═══════════════════════════════════════════════════════════
   DCT — Bilans de la semaine et du container · bilans.js · 29/11/2026
   Cobey : « chaque fin de semaine, un bilan de progression pour chaque collaborateur, en pop-up à sa première ouverture de l'appli la semaine
   suivante, relisible dans Objectifs, onglet Mes messages » ; « un bilan total du container quand il passe en statut Parti, avec ce que chacun a
   apporté en argent, le classement de tous et les écarts » ; « un panel de 100 phrases pour chaque » ; « moi, je vois qui a lu ou pas ».
   - Le bilan d'une semaine est calculé UNE FOIS (par le premier qui ouvre l'appli après la fin de la semaine) puis gelé dans Firebase :
       dct_bilans/<container>/s<k>   et   dct_bilans/<container>/final
   - Chaque collaborateur reçoit SON message, fabriqué à sa première ouverture : dct_messages/<id>/<container>_<clé>
       { type, titre, lignes[], me{}, eq{}, rang[], creeLe, popLe (pop-up déjà montré), luLe (« Merci, compris » ou ouvert dans la liste) }
   - Eric (admin) : « Voir comme » (page Objectifs) + « Qui a lu ? » + « Recalculer ». Le « Voir comme » ne marque jamais un message comme lu.
   - Les objectifs restent sur 5 semaines même si le container est poussé à 6 : les clients en plus sont un bonus.
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  var VREC = 4;   // version des enregistrements ; un bilan d'une autre version est refait (et ses messages supprimés)
  var FIN_DEPUIS = '2026-11-29';   // le premier bilan final est celui du container du 29/11 (envoyé quand il passe en « Parti »)
  var I = function(){ return (window.objectifs && window.objectifs._int) || null; };
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pl(n, mot){ return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function eurosFr(n){ var r = Math.round(n * 100) / 100, t = String(r).split('.'); t[0] = t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return t.join(',') + ' €'; }
  function rg(p){ return p === 1 ? '1ᵉ' : p + 'ᵉ'; }

  /* ---------- LES PHRASES (neutres : « tu », jamais masculin / féminin) ----------
     {prénom} {n}=clients de la semaine {nc}=« 9 clients » {obj}/{objc} objectif de la semaine {place} {nb} {sem}
     {ecartc} clients à rattraper pour la place d'au-dessus {avancec} avance sur la place d'en dessous {plusc} {restec} {gainp} {perte}
     {tEq}/{odEq} équipe. Une phrase dont un mot n'a pas de valeur est simplement écartée. */
  var SEM = {
    premier: ['{prénom}, tu es 1ᵉ cette semaine. Bravo, tu montres le chemin !', 'Première place avec {nc} cette semaine : belle semaine, {prénom}. Garde ce rythme !', 'Tu es en tête du classement. L’équipe peut compter sur toi !', '1ᵉ place ! Chaque client ramassé a compté, merci pour ton énergie.', 'Tu mènes le classement avec {avancec} d’avance. Continue comme ça !', 'La tête du classement est à toi cette semaine. Tu donnes l’exemple.', 'Numéro 1 de la semaine : félicitations, {prénom} ! Les autres te suivent de près.', 'Tu as pris la 1ᵉ place. Ton travail se voit, merci !'],
    podium: ['Tu es {place}ᵉ : sur le podium, bravo ! Il manque {ecartc} pour la place d’au-dessus.', 'Belle place sur le podium, {prénom}. Encore un petit effort pour monter !', '{place}ᵉ du classement avec {nc} cette semaine. Tu es tout près de la tête !', 'Le podium est à toi cette semaine. Continue, tu es dans le bon rythme.', 'Tu fais partie des meilleurs de la semaine. Merci pour ton travail !', 'Tu es {place}ᵉ : {ecartc} de plus et tu prends la place d’au-dessus. C’est possible !', 'Très belle semaine, {prénom}. Le podium te va bien !', 'Tu es dans le trio de tête. Garde le cap, la suite s’annonce belle.'],
    milieu: ['Tu es {place}ᵉ sur {nb}. Un bon rythme, continue !', 'Semaine solide, {prénom}. Quelques clients de plus et tu montes.', 'Tu tiens ta place dans l’équipe : {place}ᵉ cette semaine. Merci pour ta régularité.', 'Tu es au cœur du classement. La place d’au-dessus n’est qu’à {ecartc}.', 'Un travail sérieux cette semaine, {prénom}. Chaque client compte pour le container.', 'Tu avances bien : {nc} ramassés cette semaine. Continue sur cette lancée !', 'Bonne semaine. Tu es à {ecartc} de la place d’au-dessus, ça se joue vite !', '{place}ᵉ : une belle base pour la semaine qui vient.'],
    bas: ['Chaque client ramassé compte pour le container. Cette semaine est derrière toi, la prochaine t’appartient !', '{prénom}, merci pour cette semaine. Avec {ecartc} de plus, tu remontes d’une place.', 'Pas la semaine rêvée, mais l’équipe a besoin de toi. On repart de plus belle !', 'Tu es {place}ᵉ, mais rien n’est joué : un bon dimanche et tout change.', 'Courage, {prénom} ! Un petit pas de plus chaque semaine, et la place monte.', 'Ce n’est qu’une semaine. Tu as encore tout le temps de faire grimper ton score.', 'Merci pour ton effort. Vise un client de plus la prochaine fois, tu en es capable.', 'Le container compte sur toi. Une nouvelle semaine, une nouvelle chance !'],
    zero: ['Pas de client ramassé cette semaine. Dimanche prochain, c’est une nouvelle page !', 'Semaine blanche, {prénom} : ça arrive. On te retrouve vite dans le classement !', 'Rien cette semaine, mais l’équipe a besoin de toi. Reviens plein d’énergie !', 'Tout peut changer avec un seul dimanche. On compte sur toi !', 'Pas de souci, repars de zéro. Le premier client de la semaine est le plus important.'],
    monte: ['Tu gagnes {gainp} cette semaine ! Quelle belle progression, {prénom}.', 'Tu montes à la {place}ᵉ place. Tes efforts se voient !', 'En hausse ! Tu es maintenant {place}ᵉ. Bravo !', 'Belle remontée, {prénom}. Continue, ça paie !', 'Tu as dépassé du monde cette semaine. Bien joué !', 'Quelle progression ! Tu fais partie des plus en forme du moment.', 'Tu grimpes dans le classement. Encore une semaine comme ça et tu vises le haut !', 'Tes efforts de la semaine t’ont fait monter. Félicitations !', 'Tu gagnes des places : c’est le signe que ton travail avance. Bravo !', 'Une belle montée pour toi, {prénom}. On te le dit : continue !'],
    descend: ['Tu es {place}ᵉ cette semaine, mais l’écart se rattrape vite. Allez, {prénom} !', 'Le classement bouge beaucoup. Un bon dimanche et tu retrouves ta place.', 'Un petit recul cette semaine. Tu as les moyens de repartir vers le haut !', 'La concurrence est forte, c’est bon signe pour le container. À toi de jouer !', 'Tu perds {perte}, mais tu peux la récupérer dès dimanche.', 'Pas de panique : tu as déjà montré ce que tu sais faire. On y retourne !', 'Garde la motivation, {prénom}. La semaine prochaine peut tout changer.', 'Une semaine plus calme. Respire, et repars avec envie !'],
    stable: ['Tu gardes ta {place}ᵉ place. Bravo pour ta régularité !', 'Même place que la semaine dernière : tu es constant, {prénom}.', 'Tu tiens ta position. Un petit coup de collier et tu montes !', 'Stable à la {place}ᵉ place. Cette régularité est précieuse pour l’équipe.', 'Tu ne bouges pas dans le classement, mais tu avances : {nc} cette semaine.'],
    depasse: ['Objectif dépassé : {nc} pour {objc} demandés. Bravo, {prénom} !', 'Tu as fait plus que prévu cette semaine. Merci !', '{plusc} au-dessus de ton objectif. Quelle belle semaine !', 'Tu dépasses ton objectif. L’équipe te dit merci.', 'Un objectif battu : tu peux être très content de ta semaine.', 'Tu vas plus vite que prévu. Continue comme ça !', 'Objectif largement atteint. Tu viens de donner de l’avance au container !', 'Super semaine, {prénom} : {nc}, au-dessus de l’objectif.'],
    atteint: ['Objectif atteint pile : {nc}. Bravo, {prénom} !', 'Tu fais exactement ce qui était demandé. C’est du travail propre !', 'Objectif tenu cette semaine. Un petit plus la prochaine fois et tu dépasses !', 'Tu as rempli ton contrat : bravo. Vise un client de plus la semaine prochaine.', 'Objectif atteint, sans stress. Beau travail !'],
    presque: ['Il ne manquait que {restec} pour ton objectif. Presque, {prénom} !', 'Tu es à deux doigts de ton objectif. La semaine prochaine, c’est la bonne !', '{nc} sur {obj} : très proche. Encore un petit effort !', 'À quelques clients près, objectif atteint. Bravo pour ce travail.', 'Tu y étais presque. On ne lâche rien, {prénom} !', 'Presque parfait : {restec} de plus et c’était gagné.', 'Une belle semaine, juste à côté de l’objectif. Tu y arriveras !', 'Tu as bien travaillé. Il te manquait très peu pour atteindre l’objectif.'],
    loin: ['L’objectif était à {obj}, tu en as fait {n}. On vise un peu plus haut la semaine prochaine !', 'Chaque client compte, {prénom}. Fixe-toi un petit palier de plus cette semaine.', 'Pas facile cette semaine. Mais tu es dans l’équipe, et on avance ensemble !', 'Il reste du chemin, mais il reste aussi du temps. Courage !', 'Une semaine qui n’a pas suivi. Pas grave : on repart frais dimanche !', 'Ton objectif est encore possible sur le container. Un bon rythme et c’est rattrapé !'],
    debut: ['Semaine 1 terminée : le container est lancé, merci d’avoir démarré !', 'Premier dimanche passé, tout le monde est dans la course. À toi de jouer, {prénom} !', 'Le container est parti sur de bonnes bases. Chaque client compte dès maintenant.', 'Le classement est ouvert : tout se joue dans les semaines qui viennent.', 'Une page blanche s’est ouverte, et tu as déjà commencé à l’écrire. Bravo !'],
    fin: ['On est dans la dernière ligne droite. Chaque client compte, {prénom} !', 'Dernière semaine avant le chargement : donne tout !', 'Le container se remplit. Plus que quelques jours pour finir en beauté !', 'La fin approche. Tu peux encore changer ta place dans le classement.', 'Dernier effort : l’équipe compte sur chacun de vous.', 'Même si la date est passée, chaque client en plus est un bonus pour le container. Merci !'],
    equipe: ['L’équipe a atteint l’objectif de la semaine. Merci à tous !', 'Belle semaine collective : {tEq} clients pour l’équipe. Bravo !', 'L’équipe est à {tEq} clients pour {odEq} attendus. Ensemble, on y arrive !', 'Le container avance grâce à vous tous. Continuez !', 'Une semaine plus calme pour l’équipe : on se rattrape ensemble dimanche.', 'L’esprit d’équipe fait la différence. Merci à chacun de vous.']
  };
  var FIN = {
    premier: ['{prénom}, tu termines 1ᵉ du container avec {nc}. Félicitations, quel travail !', 'Champion du container ! Merci pour tout ce que tu as apporté.', 'Première place finale et {montant} apportés. Bravo, c’est exceptionnel !', 'Tu as mené l’équipe jusqu’au bout. Bravo, {prénom} !', 'Tu as fini en tête du classement. Ton énergie a tiré tout le monde.', 'Numéro 1 de ce container. L’équipe te dit merci !', 'La première place est à toi : tu l’as bien méritée.', 'Tu as fait la différence sur ce container. Félicitations, {prénom} !'],
    podium: ['Tu finis {place}ᵉ du container : sur le podium. Bravo, {prénom} !', 'Très belle place finale, avec {nc} et {montant} apportés.', 'Sur le podium de ce container. Ton travail a compté !', '{place}ᵉ sur {nb} collaborateurs : une belle performance.', 'Tu as joué le haut du classement jusqu’au bout. Félicitations !', 'Tout près de la première place, mais quelle belle course ! Bravo.', 'Le podium te va bien. Merci pour ton engagement.', 'Une très belle fin de container. Bravo !'],
    milieu: ['Tu finis {place}ᵉ avec {nc} et {montant} apportés. Merci pour ton travail, {prénom}.', 'Un container solide pour toi. Tu as apporté ta part à l’équipe.', 'Belle régularité sur tout le container. Merci !', 'Tu as tenu ta place dans l’équipe. Bravo pour ton sérieux.', 'Un bon container : le prochain peut être encore meilleur.', 'Chaque client que tu as ramassé a rempli ce container. Merci, {prénom}.', 'Tu es au milieu du classement, mais l’écart avec le haut est petit. À toi la prochaine fois !', 'Un travail honnête et précieux pour l’équipe. Merci !'],
    bas: ['Merci pour ta participation à ce container, {prénom}. Le prochain est une nouvelle chance !', 'Tu as apporté {montant} et {nc} : chaque client compte. Visons plus haut ensemble.', 'Ce container n’a pas été le plus simple. Il t’a appris, le prochain sera meilleur.', 'L’important est de continuer. Nous comptons sur toi pour le prochain !', 'Tu as ta place dans l’équipe. Avec {ecartc} de plus, tu montais d’une place.', 'Merci pour tes efforts. On te donne rendez-vous au prochain container, plus fort !', 'Pas facile cette fois. Mais tu es toujours là, et c’est ce qui compte.', 'Prends le temps de regarder ce que tu as réussi. La suite sera encore mieux !'],
    depasseFort: ['{nc} pour {objc} demandés : objectif largement dépassé, bravo {prénom} !', 'Tu as fait bien plus que prévu. Quelle performance !', '{plusc} au-dessus de ton objectif. Du très grand travail.', 'Tu es allé bien au-delà de ce qu’on espérait. Merci !', 'Objectif explosé ! Tu peux être très content de ce container.', 'Ton travail a tiré tout le container vers le haut.', 'Résultat exceptionnel, {prénom}. L’équipe te félicite.', 'Tu as dépassé ton objectif de beaucoup. Chapeau !'],
    atteint: ['Objectif atteint : {nc} sur {obj}. Bravo, {prénom} !', 'Tu as rempli ta mission sur ce container. Félicitations !', 'Objectif tenu du début à la fin. C’est du travail sérieux.', 'Tu avais un objectif, tu l’as atteint. Merci !', 'Un container réussi pour toi. Bravo !', 'Tu as fait ce qu’on attendait de toi, et bien. Merci.', 'Objectif atteint : visons un peu plus haut la prochaine fois !'],
    presque: ['Il ne manquait que {restec} pour atteindre ton objectif. Presque, {prénom} !', 'Tu étais très proche de ton objectif. Bravo pour ton effort.', '{nc} sur {obj} : quelques-uns de plus et c’était gagné.', 'Tu as presque réussi : le prochain container sera le tien !', 'Très proche de l’objectif, {prénom}. Merci pour ton travail.', 'À un cheveu de l’objectif. On repart plus fort au prochain !', 'Un très bon container, juste sous l’objectif. Félicitations quand même !', 'L’objectif était à portée de main. Ce sera pour la prochaine fois !'],
    non: ['Tu as ramassé {nc}, l’objectif était {obj}. Merci pour ton effort, {prénom}.', 'L’objectif n’est pas atteint, mais tu as participé. Le prochain container est une nouvelle chance !', 'On regarde devant : pour le prochain container, vise {obj} clients, un peu chaque dimanche.', 'Pas toujours facile, mais tu as apporté {montant} au container. Merci.', 'Ce container est derrière nous. On repart de zéro, ensemble.', 'L’objectif était haut. Tu as contribué, et c’est ce qui compte.', 'On a besoin de toi au prochain container. Fixe-toi un objectif simple dès le premier dimanche.', 'Chaque client ramassé a servi l’équipe. Merci d’avoir été là.'],
    gros: ['{montant} apportés : l’un des plus gros apports du container. Bravo, {prénom} !', 'Tu as fait entrer {montant} dans ce container. Merci !', 'Ton apport en argent est dans le haut de l’équipe. Quelle belle contribution !', '{montant} grâce à tes clients : un travail qui compte énormément.', 'Ton apport en argent est parmi les plus élevés. Félicitations !', 'Un énorme apport pour ce container. Merci, {prénom} !'],
    regulier: ['{montant} apportés : une belle participation au container, {prénom}.', 'Tu as une contribution solide, au niveau de la moyenne de l’équipe. Merci !', 'Ton apport en argent est dans la bonne moyenne. Beau travail.', '{montant} grâce à tes clients. Ton travail fait avancer le container.', 'Chaque euro apporté a compté. Merci pour ta régularité.', 'Un apport sérieux et utile à toute l’équipe.'],
    petit: ['{montant} apportés. Chaque client compte, et tu peux faire grandir ça au prochain container.', 'Ton apport a servi le container. Quelques clients de plus et il grandit vite !', 'Ce n’est que le début : au prochain, vise plus de clients et plus d’apport.', 'Merci pour ta contribution, {prénom}. Elle compte pour toute l’équipe.', 'Un apport modeste mais utile. On te soutient pour la suite !', 'Regarde devant : un client de plus par dimanche, et ton apport change beaucoup.'],
    finForce: ['Tu as terminé fort : de très bonnes dernières semaines, {prénom} !', 'Une belle remontée sur la fin du container. Bravo pour ton énergie !', 'Tu as fini en force, c’est ce qui compte. Merci !', 'Les dernières semaines ont été ta meilleure période. Félicitations !', 'Même au bout du container, tu as donné le maximum. Merci.'],
    regularite: ['Tu as été régulier toutes les semaines. Cette constance est précieuse !', 'Pas une seule semaine à zéro : bravo pour ta régularité, {prénom}.', 'Semaine après semaine, tu as tenu ton rythme. Merci.', 'Un travail suivi du début à la fin. Du solide !'],
    progression: ['Tu as progressé tout au long du container. Continue sur cette pente !', 'Ton niveau a monté semaine après semaine. Bravo, {prénom} !', 'Tu as commencé doucement, tu finis fort. La progression est belle.', 'Tes meilleures semaines sont devant toi. Regarde d’où tu viens !', 'Ta meilleure semaine a été la semaine {sem}. Garde ce niveau au prochain !'],
    merci: ['Le container est parti grâce à vous tous. Merci à toute l’équipe !', 'Ce container, c’est le résultat de votre travail à tous. Bravo à chacun.', 'Merci d’avoir ramassé, jour après jour, pour que ce container parte plein.', 'L’équipe a mis tout son cœur dans ce container. Félicitations !', 'Un container de plus qui part : un énorme merci pour l’effort collectif.', 'Bravo à tous. Reposez-vous un peu, on repart bientôt pour le suivant !', 'Ce container, c’est votre réussite. À très vite pour le prochain !']
  };

  /* ---------- fabrication des phrases ---------- */
  function formater(t, v){
    var ok = true;
    var x = t.replace(/\{([^{}]+)\}/g, function(m, k){ if(v[k] == null || v[k] === '') ok = false; return v[k] == null ? '' : v[k]; });
    return ok ? x : null;
  }
  function tirer(fam, v, exclure){
    var bons = [], tous = [];
    fam.forEach(function(t){ var x = formater(t, v); if(x == null) return; tous.push({ t: t, x: x }); if(!exclure || exclure.indexOf(t) < 0) bons.push({ t: t, x: x }); });
    var l = bons.length ? bons : tous; if(!l.length) return null;
    return l[Math.floor(Math.random() * l.length)];
  }
  function varsSem(r, rec, me, k){
    var v = { 'prénom': me.nom, n: me.nSem, nc: pl(me.nSem, 'client'), obj: me.objS, objc: pl(me.objS, 'client'), place: me.place, nb: rec.rang.length, sem: k, N: rec.N,
      tEq: rec.eq.t, odEq: rec.eq.od };
    var haut = rec.rang[me.place - 2], bas = rec.rang[me.place];
    if(haut && haut.n - me.n > 0){ v['ecartc'] = pl(haut.n - me.n, 'client'); }
    if(bas && me.n - bas.n > 0){ v['avancec'] = pl(me.n - bas.n, 'client'); }
    if(me.nSem > me.objS) v['plusc'] = pl(me.nSem - me.objS, 'client');
    if(me.nSem < me.objS) v['restec'] = pl(me.objS - me.nSem, 'client');
    if(me.prev && me.prev > me.place){ v['gainp'] = pl(me.prev - me.place, 'place'); }
    if(me.prev && me.prev < me.place){ v['perte'] = pl(me.place - me.prev, 'place'); }
    return v;
  }
  function lignesSem(rec, me, k, exclure){
    var v = varsSem(null, rec, me, k), fams = [], nb = rec.rang.length, tpl = [], out = [];
    var l1 = me.nSem === 0 ? 'zero' : (me.place === 1 ? 'premier' : (me.place <= 3 ? 'podium' : (me.place > nb * 0.6 ? 'bas' : 'milieu')));
    fams.push(l1);
    if(me.nSem > 0){ fams.push(me.nSem > me.objS ? 'depasse' : (me.nSem === me.objS ? 'atteint' : (me.nSem >= me.objS * 0.7 ? 'presque' : 'loin'))); }
    if(k >= rec.N) fams.push('fin');
    else if(me.prev){ fams.push(me.place < me.prev ? 'monte' : (me.place > me.prev ? 'descend' : 'stable')); }
    else if(k === 1) fams.push('debut');
    else fams.push('equipe');
    fams.forEach(function(f){
      var r = tirer(SEM[f], v, exclure); if(!r) return;
      if(tpl.indexOf(r.t) < 0){ tpl.push(r.t); out.push(r.x.charAt(0).toUpperCase() + r.x.slice(1)); }
    });
    return { lignes: out, tpl: tpl };
  }
  function lignesFin(rec, me, exclure){
    var nb = rec.rang.length, tpl = [], out = [], eqMoy = rec.eq.euMoy || 0;
    var v = { 'prénom': me.nom, n: me.n, nc: pl(me.n, 'client'), obj: me.obj, objc: pl(me.obj, 'client'), place: me.place, nb: nb, montant: eurosFr(me.eu), sem: me.meilleure };
    var haut = rec.rang[me.place - 2];
    if(haut && haut.n - me.n > 0) v['ecartc'] = pl(haut.n - me.n, 'client');
    if(me.n > me.obj) v['plusc'] = pl(me.n - me.obj, 'client');
    if(me.n < me.obj) v['restec'] = pl(me.obj - me.n, 'client');
    var fams = [];
    fams.push(me.place === 1 ? 'premier' : (me.place <= 3 ? 'podium' : (me.place > nb * 0.6 ? 'bas' : 'milieu')));
    fams.push(me.n >= me.obj * 1.15 ? 'depasseFort' : (me.n >= me.obj ? 'atteint' : (me.n >= me.obj * 0.8 ? 'presque' : 'non')));
    fams.push(me.eu >= eqMoy * 1.15 ? 'gros' : (me.eu >= eqMoy * 0.85 ? 'regulier' : 'petit'));
    var cnt = me.cnt || [], N = cnt.length;
    if(N >= 3){
      var finSomme = cnt[N - 1] + cnt[N - 2], debSomme = cnt[0] + cnt[1], sansZero = cnt.every(function(c){ return c > 0; });
      if(me.n > 0 && finSomme >= debSomme * 1.5 && finSomme > 0) fams.push('finForce');
      else if(me.n > 0 && sansZero) fams.push('regularite');
      else if(me.n > 0 && cnt[N - 1] > cnt[0]) fams.push('progression');
    }
    fams.push('merci');
    fams.forEach(function(f){
      var r = tirer(FIN[f], v, exclure); if(!r) return;
      if(tpl.indexOf(r.t) < 0){ tpl.push(r.t); out.push(r.x.charAt(0).toUpperCase() + r.x.slice(1)); }
    });
    return { lignes: out, tpl: tpl };
  }

  /* ---------- calcul du bilan (gelé dans Firebase) ---------- */
  function nomCourt(d){ var i = I(); return String(d.nom || 'Container').replace(/^Chargement\s+/i, '') + (d.dateDepart ? ' · ' + i.dateCourte(d.dateDepart) : ''); }
  function calculSem(d, info, k){
    var i = I(), liste = i.collabsClassement(), dj = i.jours(info.debut);
    // Cobey (30/11/2026) : la semaine va du LUNDI au DIMANCHE de collecte inclus (le dimanche est le dernier jour) ; le bilan est dispo dès minuit après ce dimanche.
    // Dimanches de ramasse : dj, dj+7, … ; semaine k = du lendemain du dimanche k-1 au dimanche k (la semaine 1 compte tout ce qui précède le premier dimanche).
    var finIso = i.isoDe(dj + 7 * (k - 1)), debIso = k > 1 ? i.isoDe(dj + 7 * (k - 2) + 1) : '';
    var tot = {}, tEq = 0, ct = 0;
    liste.forEach(function(co){ tot[co.id] = { id: co.id, nom: co.name, n: 0, nSem: 0, eu: 0, euSem: 0, obj: i.objPerso(co) }; });
    var tEu = 0;
    i.fichesRamassees(d._id).forEach(function(x){
      var di = i.dateRamasse(x); if(di && di > finIso) return;
      var exc = i.estExceptionnelle(x), dansSem = !exc && di && (!debIso || di >= debIso), prixX = parseFloat(x.c.prix) || 0;
      ct++; if(dansSem){ tEq++; tEu += prixX; }
      var co = i.auteurDe(x.c, liste); if(!co) return;
      tot[co.id].n++; tot[co.id].eu += prixX; if(dansSem){ tot[co.id].nSem++; tot[co.id].euSem += prixX; }
    });
    var rang = liste.map(function(co){ return tot[co.id]; }).sort(function(a, b){ return (b.eu - a.eu) || (b.n - a.n) || a.nom.localeCompare(b.nom); });
    rang.forEach(function(r, p){ r.place = p + 1; r.eu = Math.round(r.eu * 100) / 100; r.euSem = Math.round(r.euSem * 100) / 100; r.objS = Math.max(1, Math.ceil(r.obj / info.N)); });
    return { v: VREC, type: 'sem', k: k, N: info.N, cid: d._id, nom: nomCourt(d), du: debIso, au: finIso, creeLe: Date.now(), eq: { t: tEq, eu: Math.round(tEu * 100) / 100, od: Math.max(1, Math.ceil(i.config().container / info.N)), ct: ct }, rang: rang };
  }
  function calculFinal(d){
    var i = I(), st = i.statsContainer(d), euMoy = st.rang.length ? st.euT / st.rang.length : 0, N = st.N, info = st.info;
    // clients de chaque collaborateur semaine par semaine (même règle que le bilan de la semaine : lundi → dimanche de collecte inclus ; au-delà de la dernière semaine = bonus compté dans la dernière)
    var cnt = {}; st.rang.forEach(function(r){ var c = []; for(var w = 0; w < N; w++) c.push(0); cnt[r.co.id] = c; });
    if(info && !info.incertain){
      var dj = i.jours(info.debut), liste = i.collabsClassement();
      i.fichesRamassees(d._id).forEach(function(x){
        if(i.estExceptionnelle(x)) return; var di = i.dateRamasse(x); if(!di) return;
        var co = i.auteurDe(x.c, liste); if(!co || !cnt[co.id]) return;
        var j = i.jours(di) - dj, w = j <= 0 ? 0 : Math.ceil(j / 7); w = Math.max(0, Math.min(N - 1, w)); cnt[co.id][w]++;
      });
    }
    var rang = st.rang.map(function(r, p){
      var c = cnt[r.co.id], best = 0, bn = 0; c.forEach(function(v, w){ if(v > bn){ bn = v; best = w + 1; } });
      return { id: r.co.id, nom: r.co.name, n: r.n, eu: Math.round(r.eu * 100) / 100, obj: i.objPerso(r.co), place: p + 1, cnt: c, meilleure: best || null, meilleureN: bn };
    });
    return { v: VREC, type: 'final', cid: d._id, nom: nomCourt(d), N: N, du: info ? info.debut : '', au: d.dateDepart || '', creeLe: Date.now(), eq: { nT: st.nT, euT: Math.round(st.euT * 100) / 100, euMoy: Math.round(euMoy * 100) / 100 }, rang: rang };
  }
  // Flèches ▲ ▼ du bilan final : comparaison avec le container d'avant (même pays), si son bilan final est gardé dans la base.
  function chargerPrevFinal(rec, d){
    try{
      var dd = window.departsData || {}, best = '', bestId = '';
      Object.keys(dd).forEach(function(k){ var o = dd[k]; if(!o || typeof o !== 'object' || k === d._id || o.special === 'depot' || !o.dateDepart || (o.pays || 'SN') !== (d.pays || 'SN')) return;
        if(String(o.dateDepart) < String(d.dateDepart) && String(o.dateDepart) > best){ best = String(o.dateDepart); bestId = k; } });
      if(!bestId) return Promise.resolve(rec);
      return refBilans(bestId).child('final').once('value').then(function(sn){
        var f = sn.val(); if(!f || !f.rang) return rec;
        var pm = {}; f.rang.forEach(function(r){ pm[r.id] = r.place; });
        rec.rang.forEach(function(r){ if(pm[r.id]) r.prev = pm[r.id]; });
        rec.prevNom = f.nom || ''; return rec;
      }).catch(function(){ return rec; });
    }catch(e){ return Promise.resolve(rec); }
  }
  function precedent(rec, recs){
    // place de chaque personne la semaine d'avant (flèches ▲ ▼)
    if(rec.type !== 'sem' || rec.k < 2) return;
    var pr = recs['s' + (rec.k - 1)]; if(!pr || !pr.rang || pr.v !== VREC) return;
    var pm = {}; pr.rang.forEach(function(r){ pm[r.id] = r.place; });
    rec.rang.forEach(function(r){ if(pm[r.id]) r.prev = pm[r.id]; });
  }
  function messageDe(rec, cle, meId, exclure){
    var me = null; (rec.rang || []).forEach(function(r){ if(r.id === meId) me = r; }); if(!me) return null;
    var res, titre, sous;
    if(rec.type === 'sem'){
      res = lignesSem(rec, me, rec.k, exclure);
      titre = '📊 Ta semaine ' + rec.k + ' sur ' + rec.N; if(rec.k > rec.N) titre = '📊 Ta semaine ' + rec.k + ' (en plus)';
      var i = I(); sous = (rec.du ? 'Du ' + i.jourLong(rec.du).toLowerCase() + ' au ' : 'Jusqu’au ') + i.jourLong(rec.au).toLowerCase();
    } else {
      res = lignesFin(rec, me, exclure);
      titre = '🚢 Bilan final · ' + rec.nom; sous = 'Le container est parti. Voici ce que tu as apporté.';
    }
    return { cid: rec.cid, cle: cle, type: rec.type, titre: titre, sous: sous, lignes: res.lignes, tpl: res.tpl, me: me, eq: rec.eq, rang: rec.rang, N: rec.N, k: rec.k || null, nomC: rec.nom, creeLe: Date.now(), popLe: null, luLe: null };
  }

  /* ---------- Firebase : fabrication au premier passage ---------- */
  var recsCache = {}, mesMsgs = {}, tousMsgs = null, ecouteMoi = false, ecouteTous = false, genFait = false, genOk = false, t0 = Date.now(), derGen = 0;
  // La personne est-elle VRAIMENT connectée ? (firebaseReady est vrai dès le démarrage de l'appli, et currentUser vaut Issyaka par défaut : sans ce test, l'écoute se posait
  // avant le code PIN, était refusée par la base, et ne repartait jamais → aucun pop-up.)
  function connecte(){
    try{
      var a = document.querySelector('.screen.active'); if(!a || a.id === 's-login') return false;
      if(window.firebase && typeof firebase.auth === 'function'){ var au = firebase.auth(); if(au && 'currentUser' in au) return !!au.currentUser; }
    }catch(e){}
    return true;
  }
  function pret(){
    var i = I(); if(!i || !window.db || !window.firebaseReady || !window.currentUser || !window.currentUser.id || !connecte()) return false;
    if(!window.departsData || typeof window._depToutesLesFiches !== 'function' || !Array.isArray(window.collectes)) return false;
    return true;
  }
  function refBilans(cid){ return db.ref('dct_bilans/' + cid); }
  function lireRecs(cid){ return refBilans(cid).once('value').then(function(s){ var v = s.val() || {}; recsCache[cid] = v; return v; }); }
  function creerRec(cid, cle, rec, remplace){
    return refBilans(cid).child(cle).transaction(function(cur){ return (cur && !(remplace && cur.v !== VREC)) ? undefined : rec; }).then(function(res){ var v = res.snapshot.val(); if(!recsCache[cid]) recsCache[cid] = {}; recsCache[cid][cle] = v; return v; });
  }
  var sigDonnees = '';
  function signature(){
    var i = I(), cs = i.containers(), s = '';
    cs.forEach(function(d){ s += d._id + ':' + i.fichesRamassees(d._id).length + ';'; });
    i.containersPartis().forEach(function(o){ s += o._id + ':' + i.fichesRamassees(o._id).length + ';'; });
    return s;
  }
  function genererTout(){
    var i = I(), moi = window.currentUser.id, estCollab = i.collabsClassement().some(function(c){ return c.id === moi; });
    var aFaire = [], auj = i.auj();
    // 1. une semaine de plus terminée pour le container en préparation ?
    i.containers().forEach(function(d){
      var info = i.infoContainer(d); if(!info || info.incertain) return;
      var jd = i.jours(auj) - i.jours(info.debut), kmax = jd > 0 ? Math.floor((jd - 1) / 7) + 1 : 0;   // semaines dont le dimanche est déjà passé
      if(kmax >= 1 && kmax <= 12) aFaire.push({ d: d, info: info, cle: 's' + kmax, k: kmax, final: false });
    });
    // 2. un container parti récemment : bilan final
    i.containersPartis().forEach(function(o){
      if(o.statut !== 'parti' && o.statut !== 'arrive' && o.statut !== 'cloture') return;
      if(String(o.dateDepart || '') < FIN_DEPUIS) return;   // Cobey (30/11/2026) : pas de bilan final pour les containers d'avant celui du 29/11
      var age = i.jours(auj) - i.jours(o.dateDepart); if(isNaN(age) || age > 40 || age < -3) return;
      aFaire.push({ d: o, cle: 'final', final: true });
    });
    var chaine = Promise.resolve();
    aFaire.forEach(function(job){
      chaine = chaine.then(function(){ return lireRecs(job.d._id); }).then(function(recs){
        var suite = Promise.resolve();
        // bilans d'avant le changement de règle (dimanche → samedi) : refaits avec la nouvelle règle, et leurs messages supprimés (chacun recevra le nouveau)
        if(!job.final) Object.keys(recs).forEach(function(cle){
          var m = /^s(\d+)$/.exec(cle); if(!m || recs[cle].v === VREC) return;
          var rec0 = calculSem(job.d, job.info, parseInt(m[1], 10)); precedent(rec0, recs);
          suite = suite.then(function(){ return creerRec(job.d._id, cle, rec0, true); }).then(function(res){
            if(!res || res.v !== VREC) return;
            return db.ref('dct_messages').once('value').then(function(sn){
              var tous = sn.val() || {}, ups = {}, cle2 = job.d._id + '_' + cle;
              Object.keys(tous).forEach(function(u){ if((tous[u] || {})[cle2]) ups[u + '/' + cle2] = null; });
              if(Object.keys(ups).length) return db.ref('dct_messages').update(ups);
            });
          });
        });
        return suite.then(function(){ return lireRecs(job.d._id); }).then(function(recs2){
          if(recs2[job.cle]) return;
          var rec = job.final ? calculFinal(job.d) : calculSem(job.d, job.info, job.k);
          if(job.final && rec.eq.nT === 0) return;       // rien ramassé : pas de bilan
          precedent(rec, recs2);
          return (job.final ? chargerPrevFinal(rec, job.d) : Promise.resolve(rec)).then(function(r2){ return creerRec(job.d._id, job.cle, r2); });
        });
      });
    });
    return chaine.then(function(){
      if(!estCollab) return;
      var cids = {}; aFaire.forEach(function(j){ cids[j.d._id] = 1; });
      return fabriquerMessages(Object.keys(cids), moi);
    });
  }
  // Fabrique MES messages à partir des bilans déjà gelés dans la base (sans rien calculer) : c'est rapide, donc le pop-up peut s'afficher presque tout de suite.
  function fabriquerMessages(cids, moi){
      return db.ref('dct_messages/' + moi).once('value').then(function(s){
        var mes = s.val() || {}, ex = []; Object.keys(mes).forEach(function(k){ (mes[k].tpl || []).forEach(function(t){ ex.push(t); }); });
        var pr = Promise.resolve();
        cids.forEach(function(cid){
          pr = pr.then(function(){ return lireRecs(cid); }).then(function(recs){
            var ordre = Object.keys(recs).filter(function(c0){ return recs[c0] && recs[c0].v === VREC; }).sort(function(a, b){ return (recs[a].creeLe || 0) - (recs[b].creeLe || 0); });
            var suite = Promise.resolve();
            // Cobey (30/11/2026) : « uniquement celui de la semaine passée, pas la peine de mettre ceux d'avant » : un seul bilan de semaine par container (le dernier).
            var kDernier = 0; ordre.forEach(function(c0){ var m0 = /^s(\d+)$/.exec(c0); if(m0 && recs[c0].v === VREC) kDernier = Math.max(kDernier, parseInt(m0[1], 10)); });
            ordre.forEach(function(cle){
              var mk = /^s(\d+)$/.exec(cle); if(mk && parseInt(mk[1], 10) < kDernier) return;
              var id = cid + '_' + cle; if(mes[id]) return;
              var m = messageDe(recs[cle], cle, moi, ex.slice(-14)); if(!m) return;
              m.creeLe = recs[cle].creeLe || Date.now();
              m.tpl.forEach(function(t){ ex.push(t); });
              suite = suite.then(function(){ mes[id] = m; return db.ref('dct_messages/' + moi + '/' + id).set(m); });
            });
            return suite;
          });
        });
        return pr;
      });
  }
  // Containers concernés (en préparation, ou partis depuis le 29/11 et pas trop anciens), sans avoir besoin que les données soient stables.
  function cidsConcernes(){
    var i = I(), out = [], auj = i.auj();
    i.containers().forEach(function(d){ out.push(d._id); });
    i.containersPartis().forEach(function(o){
      if(o.statut !== 'parti' && o.statut !== 'arrive' && o.statut !== 'cloture') return;
      if(String(o.dateDepart || '') < FIN_DEPUIS) return;
      var age = i.jours(auj) - i.jours(o.dateDepart); if(isNaN(age) || age > 40 || age < -3) return;
      out.push(o._id);
    });
    return out;
  }
  var rapideFait = false;
  function etapeRapide(){
    if(rapideFait) return;
    var i = I(), moi = window.currentUser.id;
    if(!i.collabsClassement().some(function(c){ return c.id === moi; })){ rapideFait = true; genOk = true; return; }
    var cids = cidsConcernes();
    if(!cids.length){ if(Date.now() - t0 > 30000){ rapideFait = true; genOk = true; } return; }   // données pas encore là : on réessaie au prochain passage
    rapideFait = true;
    fabriquerMessages(cids, moi).then(function(){ genOk = true; }).catch(function(e){ console.error('bilans : messages', e); genOk = true; });
  }
  function demarrerGeneration(){
    if(genFait) return; genFait = true; derGen = Date.now();
    genererTout().then(function(){ genOk = true; }).catch(function(e){ console.error('bilans : génération', e); genOk = true; });
  }
  function surveiller(){
    // On attend que les données de l'appli soient chargées ET stables avant de figer un bilan.
    if(!pret()) return;
    etapeRapide();
    var sg = genFait ? '' : signature();
    if(!genFait){
      if(Date.now() - t0 > 5000 && sg === sigDonnees && /:[1-9]\d*;/.test(sg)) demarrerGeneration();
      else if(Date.now() - t0 > 60000) demarrerGeneration();
    } else if(Date.now() - derGen > 30 * 60000){ derGen = Date.now(); genererTout().catch(function(e){ console.error('bilans : génération', e); }); }
    sigDonnees = sg;
    ecouterMoi(); ecouterTous();
    essaiPopup();
  }
  var ecouteId = '';
  function ecouterMoi(){
    var moi = window.currentUser && window.currentUser.id; if(!moi) return;
    if(ecouteMoi && ecouteId === moi) return;
    // La personne connectée a changé (ou la première écoute visait un profil par défaut) : on repart proprement avec la bonne personne.
    if(ecouteMoi && ecouteId){ try{ db.ref('dct_messages/' + ecouteId).off(); }catch(e){} mesMsgs = {}; rapideFait = false; genOk = false; genFait = false; popOuvert = false; t0 = Date.now(); var vieux = document.querySelector('.bl-ov'); if(vieux) vieux.remove(); }
    ecouteMoi = true; ecouteId = moi;
    db.ref('dct_messages/' + moi).on('value', function(s){ if(ecouteId !== moi) return; mesMsgs = s.val() || {}; rafraichir(); essaiPopup(); }, function(e){ console.error('bilans : lecture', e); if(ecouteId === moi){ ecouteMoi = false; ecouteId = ''; } });
  }
  function ecouterTous(){
    if(ecouteTous) return; var i = I(); if(!i.admin()) return; ecouteTous = true;
    db.ref('dct_messages').on('value', function(s){ tousMsgs = s.val() || {}; rafraichir(); }, function(e){ console.error('bilans : lecture', e); ecouteTous = false; });
  }
  function rafraichir(){ try{ var i = I(); if(i && document.getElementById('obj-page')) i.rendrePage(true); majBadge(); }catch(e){} }

  /* ---------- affichage d'un message ---------- */
  function fleche(me){ if(!me.prev) return ''; return me.place < me.prev ? ' <span class="bl-up">▲ ' + (me.prev - me.place) + '</span>' : (me.place > me.prev ? ' <span class="bl-dn">▼ ' + (me.place - me.prev) + '</span>' : ''); }
  function flecheLigne(r){
    if(!r.prev) return '<span class="bl-eq">–</span>';
    return r.place < r.prev ? '<span class="bl-up">▲ ' + (r.prev - r.place) + '</span>' : (r.place > r.prev ? '<span class="bl-dn">▼ ' + (r.place - r.prev) + '</span>' : '<span class="bl-eq">=</span>');
  }
  function messageHtml(m, tu, nomVue){
    var me = m.me, h = '';
    var qui = tu ? 'TES' : 'SES';
    if(m.type === 'sem'){
      var pct = me.objS > 0 ? Math.min(100, Math.round(me.nSem / me.objS * 100)) : 0;
      h += '<div class="bl-kp"><div><small>' + qui + ' CLIENTS</small><b>' + me.nSem + '</b></div><div><small>' + (tu ? 'TON' : 'SON') + ' OBJECTIF</small><b>' + me.objS + '</b></div><div><small>PLACE</small><b>' + rg(me.place) + fleche(me) + '</b></div></div>'
        + '<div class="bl-bar"><i style="width:' + pct + '%"></i></div>'
        + '<div class="bl-ec">' + (me.euSem != null ? '💰 <b>' + (tu ? 'Tu as apporté ' : 'A apporté ') + eurosFr(me.euSem) + '</b> cette semaine' + (m.eq.eu != null ? ' (équipe : ' + eurosFr(m.eq.eu) + ')' : '') + '.<br>' : '') + (me.nSem >= me.objS ? '<b class="bl-up">' + (me.nSem > me.objS ? '+' + (me.nSem - me.objS) + ' client' + (me.nSem - me.objS > 1 ? 's' : '') + ' au-dessus de l’objectif' : 'Objectif de la semaine atteint') + '.</b> ' : '') + 'L’équipe a ramassé ' + m.eq.t + ' client' + (m.eq.t > 1 ? 's' : '') + ' cette semaine (objectif ' + m.eq.od + ').</div>';
      h += '<div class="bl-ph">' + esc(m.lignes[0] || '') + '</div>';
      for(var a = 1; a < m.lignes.length; a++) h += '<div class="bl-sm">' + esc(m.lignes[a]) + '</div>';
      // classement de l'équipe : clients de la semaine, total du container, flèche par rapport à la semaine d'avant
      var avecEu = (m.rang || []).some(function(r){ return r.euSem != null; });
      h += '<div class="bl-lb">Le classement de l’équipe</div><div class="bl-sc"><table class="bl-tb bl-tf"><tr><th>#</th><th>Évol.</th><th>Nom</th><th>Clients<br>semaine</th>' + (avecEu ? '<th>€<br>semaine</th>' : '') + '<th class="t">Clients<br>total</th>' + (avecEu ? '<th>€<br>total</th>' : '') + '</tr>';
      (m.rang || []).forEach(function(r){ h += '<tr' + (r.id === me.id ? ' class="moi"' : '') + '><td>' + r.place + '</td><td>' + flecheLigne(r) + '</td><td>' + esc(r.nom) + (r.id === me.id ? (tu ? ' (toi)' : ' 👁️') : '') + '</td><td>' + (r.nSem || 0) + '</td>' + (avecEu ? '<td>' + eurosFr(r.euSem || 0) + '</td>' : '') + '<td class="t">' + r.n + '</td>' + (avecEu ? '<td>' + eurosFr(r.eu || 0) + '</td>' : '') + '</tr>'; });
      h += '</table></div><div class="bl-note">▲ monté · ▼ descendu · = même place que la semaine d’avant. Même ordre qu’à l’accueil : l’argent apporté dans le container.</div>';
    } else {
      var pc = me.obj > 0 ? Math.round(me.n / me.obj * 100) : 0, rang = m.rang, haut = rang[me.place - 2], bas = rang[me.place];
      h += '<div class="bl-kp"><div><small>' + qui + ' CLIENTS</small><b>' + me.n + '</b></div><div><small>OBJECTIF</small><b>' + me.obj + '</b></div><div><small>RÉSULTAT</small><b class="' + (pc >= 100 ? 'bl-up' : '') + '">' + pc + ' %</b></div></div>'
        + '<div class="bl-lb">' + (tu ? 'Ton apport en argent' : 'Son apport en argent') + '</div><div><b style="font-size:20px">' + eurosFr(me.eu) + '</b> <span class="bl-up">· ' + (me.place === 1 ? 'plus gros apport de l’équipe' : rg(me.place) + ' plus gros apport de l’équipe') + '</span></div>';
      h += '<div class="bl-ph">' + esc(m.lignes[0] || '') + '</div>';
      for(var b = 1; b < m.lignes.length - 1; b++) h += '<div class="bl-sm">' + esc(m.lignes[b]) + '</div>';
      var NW = (rang[0] && rang[0].cnt) ? rang[0].cnt.length : 0, ths = '';
      for(var w2 = 1; w2 <= NW; w2++) ths += '<th>S' + w2 + '</th>';
      h += '<div class="bl-lb">Le classement de l’équipe</div><div class="bl-sc"><table class="bl-tb bl-tf"><tr><th>#</th><th>Évol.</th><th>Nom</th>' + ths + '<th class="t">Clients</th><th>Apport</th></tr>';
      rang.forEach(function(r){
        var tds = ''; (r.cnt || []).forEach(function(c){ tds += '<td>' + c + '</td>'; });
        h += '<tr' + (r.id === me.id ? ' class="moi"' : '') + '><td>' + r.place + '</td><td>' + flecheLigne(r) + '</td><td>' + esc(r.nom) + (r.id === me.id ? (tu ? ' (toi)' : ' 👁️') : '') + '</td>' + tds + '<td class="t">' + r.n + '</td><td>' + eurosFr(r.eu) + '</td></tr>';
      });
      h += '</table></div><div class="bl-note">S1 à S' + NW + ' : les clients de chacun semaine par semaine.' + (rang.some(function(r){ return r.prev; }) ? ' ▲ monté · ▼ descendu · = même place que sur le container d’avant.' : '') + '</div>';
      var ec = [];
      if(haut) ec.push('<b>' + eurosFr(haut.eu - me.eu) + ' derrière ' + esc(haut.nom) + '</b>');
      if(bas) ec.push('<b>' + eurosFr(me.eu - bas.eu) + ' devant ' + esc(bas.nom) + '</b>');
      var moy = m.eq.euMoy || 0; if(moy > 0) ec.push(me.eu >= moy ? '<b class="bl-up">+' + eurosFr(me.eu - moy) + ' au-dessus de la moyenne</b> de l’équipe (' + eurosFr(moy) + ')' : '<b>' + eurosFr(moy - me.eu) + ' sous la moyenne</b> de l’équipe (' + eurosFr(moy) + ')');
      if(ec.length) h += '<div class="bl-ec">Écart : ' + ec.join(' · ') + '.</div>';
      if(me.meilleure){ var top = []; (me.cnt || []).forEach(function(c, w){ top.push({ w: w + 1, c: c }); }); top.sort(function(a2, b2){ return b2.c - a2.c || a2.w - b2.w; });
        top = top.filter(function(x){ return x.c > 0; }).slice(0, 2); if(top.length) h += '<div class="bl-lb">' + (tu ? 'Tes' : 'Ses') + ' meilleures semaines</div><div class="bl-ec" style="margin-top:0">' + top.map(function(x){ return 'Semaine ' + x.w + ' : ' + pl(x.c, 'client'); }).join(' · ') + '</div>'; }
      if(m.lignes.length > 1) h += '<div class="bl-sm" style="font-style:italic;margin-top:10px">' + esc(m.lignes[m.lignes.length - 1]) + '</div>';
    }
    return h;
  }

  /* ---------- pop-up ---------- */
  var popOuvert = false;
  // Quand le pop-up est bloqué, on note pourquoi dans la base (visible dans « Qui a lu son bilan ? ») pour pouvoir le corriger.
  var dernierBlocage = 0, dernierBlocageTxt = '', derFrappe = 0;
  document.addEventListener('input', function(){ derFrappe = Date.now(); }, true);
  function noterBlocage(raison){
    try{
      var ids = Object.keys(mesMsgs).filter(function(k){ return !mesMsgs[k].luLe && !mesMsgs[k].ignoreLe; }); if(!ids.length || !window.db || !window.firebaseReady) return;
      var maintenant = Date.now(); if(raison === dernierBlocageTxt && maintenant - dernierBlocage < 90000) return;
      if(maintenant - dernierBlocage < 20000) return;
      dernierBlocage = maintenant; dernierBlocageTxt = raison;
      var a = document.querySelector('.screen.active');
      var up = {}; up[ids[0] + '/blocage'] = { r: raison, e: a ? a.id : '', ts: maintenant, v: window.APP_VERSION || '' };
      db.ref('dct_messages/' + window.currentUser.id).update(up);
    }catch(e){}
  }
  function essaiPopup(){
    if(popOuvert || !window.currentUser) return;
    if(!genOk && Date.now() - t0 < 40000) return;
    var a = document.querySelector('.screen.active'); if(!a || document.hidden) return;
    // Cobey (30/11/2026) : le pop-up ne doit pas rester caché parce que la personne n'est pas sur l'accueil → il s'affiche sur presque tous les écrans et PAR-DESSUS les autres
    // fenêtres (z-index plus haut) ; il attend seulement pendant une saisie : écran de connexion / ajout / modification / validation / scan / caméra, ou frappe dans les 6 dernières secondes.
    if(/login|add|edit|modif|valider|scan|camera/i.test(a.id)){ noterBlocage('écran ' + a.id); return; }
    if(Date.now() - derFrappe < 6000){ noterBlocage('saisie en cours'); return; }
    if(document.querySelector('.rp-ov, .bl-ov')){ noterBlocage('fenêtre d’appel ouverte'); return; }
    // Cobey (30/11/2026) : le pop-up revient tant que le message n'est pas lu (« Merci, compris » ou ouvert dans la liste) ; les messages plus anciens ne repassent pas en pop-up.
    var ids = Object.keys(mesMsgs).filter(function(k){ return !mesMsgs[k].luLe && !mesMsgs[k].ignoreLe; }); if(!ids.length) return;
    ids.sort(function(x, y){ return (mesMsgs[y].creeLe || 0) - (mesMsgs[x].creeLe || 0); });
    // le plus récent s'affiche ; les autres attendent dans « Mes messages »
    var id = ids[0], m = mesMsgs[id], moi = window.currentUser.id, up = {};
    up[id + '/popLe'] = Date.now(); ids.forEach(function(k){ if(k !== id) up[k + '/ignoreLe'] = true; });
    popOuvert = true;
    try{ db.ref('dct_messages/' + moi).update(up); }catch(e){}
    var ov = document.createElement('div'); ov.className = 'bl-ov'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = '<div class="bl-pop"><h2>' + esc(m.titre) + '</h2><div class="bl-date">' + esc(m.sous || '') + '</div>' + messageHtml(m, true) + '<button type="button" class="bl-ok">Merci, compris</button></div>';
    document.body.appendChild(ov);
    ov.querySelector('.bl-ok').addEventListener('click', function(){
      marquerLu(moi, id); ov.remove(); popOuvert = false;
    });
  }
  function marquerLu(moi, id){ try{ db.ref('dct_messages/' + moi + '/' + id + '/luLe').set(Date.now()); }catch(e){} if(mesMsgs[id]) mesMsgs[id].luLe = Date.now(); majBadge(); }

  /* ---------- onglet « Mes messages » de la page Objectifs ---------- */
  var ouverts = {};
  function majBadge(){
    try{
      var n = nonLus(); var b = document.getElementById('bl-nb'); if(b){ b.textContent = n ? String(n) : ''; b.style.display = n ? '' : 'none'; }
      // point rouge sur le bouton « Objectifs » de la barre du bas tant qu'un message n'est pas lu
      [].forEach.call(document.querySelectorAll('#lk-dock button[data-t="objectifs"]'), function(bt){
        var d = bt.querySelector('.bl-dot');
        if(n && !d){ d = document.createElement('i'); d.className = 'bl-dot'; bt.style.position = 'relative'; bt.appendChild(d); }
        else if(!n && d){ d.remove(); }
      });
    }catch(e){}
  }
  function nonLus(){ return Object.keys(mesMsgs).filter(function(k){ return !mesMsgs[k].luLe; }).length; }
  function dateMsg(ts){ try{ return new Date(ts).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }); }catch(e){ return ''; } }
  function listeHtml(msgs, id, lecture){
    var cles = Object.keys(msgs).sort(function(a, b){ return (msgs[b].creeLe || 0) - (msgs[a].creeLe || 0); }), h = '';
    if(!cles.length) return '<div class="pg-pied" style="text-align:center;margin-top:30px">Aucun message pour le moment.<br>Ton bilan arrive à ta première ouverture de l’appli après la fin d’une semaine de ramasse.</div>';
    cles.forEach(function(k){
      var m = msgs[k], ouv = !!ouverts[id + k], nl = !m.luLe;
      h += '<div class="bl-msg' + (ouv ? ' ouv' : '') + '" data-msg="' + esc(k) + '" data-pour="' + esc(id) + '"><div class="bl-mh">' + (nl && !lecture ? '<span class="bl-pt"></span>' : '') + '<b>' + esc(lecture ? m.titre.replace('Ta semaine', 'Sa semaine') : m.titre) + '</b><small>Reçu le ' + esc(dateMsg(m.creeLe)) + (lecture ? (nl ? ' · pas encore lu' : ' · lu') : (nl ? ' · non lu' : ' · lu')) + '</small></div>'
        + (ouv ? '<div class="bl-mb">' + messageHtml(m, !lecture) + '</div>' : '') + '</div>';
    });
    return h;
  }
  function quiALuHtml(){
    var i = I(), h = '';
    if(!tousMsgs){ return '<div class="pg-pied" style="text-align:center">Chargement…</div>'; }
    var cles = {}; Object.keys(tousMsgs).forEach(function(u){ Object.keys(tousMsgs[u] || {}).forEach(function(k){ cles[k] = (tousMsgs[u][k] || {}); }); });
    var dispo = Object.keys(cles).sort(function(a, b){ return (cles[b].creeLe || 0) - (cles[a].creeLe || 0); });
    if(!dispo.length) return '<div class="pg-t"><b>📋 QUI A LU SON BILAN ?</b></div><div class="pg-pied" style="text-align:center">Aucun bilan envoyé pour le moment.</div>';
    if(!quiCle || dispo.indexOf(quiCle) < 0) quiCle = dispo[0];
    var m0 = cles[quiCle];
    h += '<div class="pg-t"><b>📋 QUI A LU SON BILAN ?</b></div><div class="opg"><div class="ob-m b on"><select id="bl-quicle" class="bl-sel">' + dispo.map(function(k){ return '<option value="' + esc(k) + '"' + (k === quiCle ? ' selected' : '') + '>' + esc((cles[k].titre || k).replace(/^[^\wÀ-ÿ]+/, '').replace('Ta semaine', 'Semaine')) + ' · ' + esc(cles[k].nomC || '') + '</option>'; }).join('') + '</select>'
      + '<table class="bl-tb" style="margin-top:8px"><tr><th>Nom</th><th>Reçu</th><th>Lu</th></tr>';
    var nbLu = 0, nb = 0;
    i.collabsClassement().forEach(function(c){
      var m = (tousMsgs[c.id] || {})[quiCle]; nb++;
      if(m && m.luLe) nbLu++;
      h += '<tr><td>' + esc(c.name) + '</td><td>' + (m ? esc(dateCourteTs(m.creeLe)) : '—') + '</td><td>' + (m ? (m.luLe ? '<b class="bl-up">✓ ' + esc(dateCourteTs(m.luLe)) + '</b>' : (m.popLe ? '<b class="bl-or">pop-up affiché, pas fermé</b>' : '<b class="bl-or">reçu, pop-up pas encore affiché</b>' + (m.blocage ? '<div class="bl-blq">bloqué : ' + esc(m.blocage.r) + (m.blocage.e ? ' (' + esc(m.blocage.e) + ')' : '') + ' · ' + esc(tsHeure(m.blocage.ts)) + (m.blocage.v ? ' · ' + esc(m.blocage.v) : '') + '</div>' : '<div class="bl-blq">aucun blocage noté : l’appli n’a peut-être pas été rouverte depuis la mise à jour</div>'))) : '<b class="bl-or">pas encore ouvert l’appli</b>') + '</td></tr>';
    });
    h += '</table><div class="bl-ec">' + nbLu + ' sur ' + nb + ' ont lu ce bilan. Le message arrive à la première ouverture de l’appli ; « lu » = « Merci, compris » ou ouvert dans la liste.</div>'
      + '<button type="button" class="bl-ghost" data-recalc="' + esc(quiCle) + '">🔄 Recalculer ce bilan</button></div></div>';
    return h;
  }
  var quiCle = '';
  function tsHeure(ts){ try{ return new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }); }catch(e){ return ''; } }
  function dateCourteTs(ts){ try{ return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Paris' }); }catch(e){ return ''; } }
  function pageHtml(){
    var i = I(), q = i.qui(), h = '';
    if(q.admin){
      var vue = q.moi;
      if(vue){
        h += '<div class="pg-t"><b>👁️ MESSAGES DE ' + esc(q.nom.toUpperCase()) + '</b><span>lecture seule</span></div>';
        var cache = tousMsgs ? (tousMsgs[vue] || {}) : null;
        h += cache ? listeHtml(cache, vue, true) : '<div class="pg-pied" style="text-align:center">Chargement…</div>';
      } else {
        h += '<div class="pg-pied" style="margin:0 4px 8px">Choisis une personne dans « Voir comme » pour lire ses messages, tels qu’elle les voit.</div>';
      }
      h += quiALuHtml();
    } else {
      h += listeHtml(mesMsgs, q.reel, false);
    }
    return h;
  }
  document.addEventListener('click', function(e){
    var r = e.target.closest ? e.target.closest('[data-recalc]') : null;
    if(r){
      var cle = r.getAttribute('data-recalc');
      if(!window.confirm('Recalculer ce bilan avec les chiffres d’aujourd’hui ? Les messages déjà envoyés seront refaits et chacun le recevra de nouveau en pop-up.')) return;
      var i = I(), cid = cle.split('_')[0], k = cle.slice(cid.length + 1), d = (window.departsData || {})[cid];
      if(!d){ try{ showToastNew('⚠️ Container introuvable.'); }catch(x){} return; }
      d = Object.assign({}, d, { _id: cid });
      var rec;
      try{
        if(k === 'final') rec = calculFinal(d);   // les flèches sont ajoutées plus bas
        else { var info = i.infoContainer(d), kk = parseInt(k.replace('s', ''), 10); rec = calculSem(d, info, kk); }
      }catch(err){ try{ showToastNew('❌ Calcul impossible.'); }catch(x){} return; }
      refBilans(cid).once('value').then(function(s){ var recs = s.val() || {}; precedent(rec, recs); return (k === 'final' ? chargerPrevFinal(rec, d) : Promise.resolve(rec)).then(function(r2){ return refBilans(cid).child(k).set(r2); }); }).then(function(){
        var ups = {}; Object.keys(tousMsgs || {}).forEach(function(u){ if((tousMsgs[u] || {})[cle]) ups[u + '/' + cle] = null; });
        return db.ref('dct_messages').update(ups);
      }).then(function(){ genFait = false; genOk = false; t0 = Date.now() - 13000; try{ showToastNew('✅ Bilan recalculé : chacun le recevra à sa prochaine ouverture'); }catch(x){} })
        .catch(function(err){ try{ showToastNew('❌ Échec : ' + ((err && err.message) || 'écriture refusée')); }catch(x){} });
      return;
    }
    var t = e.target.closest ? e.target.closest('.bl-msg .bl-mh') : null; if(!t) return;
    var box = t.parentNode, k = box.getAttribute('data-msg'), pour = box.getAttribute('data-pour'), q = I().qui();
    ouverts[pour + k] = !ouverts[pour + k];
    if(ouverts[pour + k] && !q.admin && mesMsgs[k] && !mesMsgs[k].luLe) marquerLu(q.reel, k);
    I().rendrePage(true);
  });
  document.addEventListener('change', function(e){ var t = e.target; if(t && t.id === 'bl-quicle'){ quiCle = t.value; I().rendrePage(true); } });

  /* ---------- style ---------- */
  var st = document.createElement('style');
  st.textContent = '.bl-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(10,20,15,.55);display:flex;align-items:center;justify-content:center;padding:18px;overflow:auto}'
    + '.bl-pop{background:var(--white,#fff);color:var(--text,#14211b);border-radius:20px;padding:18px;width:100%;max-width:390px;max-height:92vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35)}'
    + '.bl-pop h2{font-size:18px;margin:0 0 2px;font-weight:800}.bl-date{color:var(--text2,#55675E);font-size:12.5px;margin-bottom:10px}'
    + '.bl-kp{display:flex;gap:8px;margin:10px 0}.bl-kp div{flex:1;min-width:0;background:rgba(14,159,91,.1);border-radius:12px;padding:8px 10px}.bl-kp small{display:block;font-size:10px;font-weight:800;letter-spacing:.05em;color:var(--text2,#55675E)}.bl-kp b{font-size:21px;font-variant-numeric:tabular-nums}'
    + '.bl-up{color:#0a8a4c;font-weight:800}.bl-dn{color:#c0392b;font-weight:800}.bl-or{color:#b45a00;font-weight:800}'
    + '.bl-bar{height:8px;background:rgba(0,0,0,.1);border-radius:6px;overflow:hidden}.bl-bar i{display:block;height:100%;background:#0E9F5B}'
    + '.bl-ec{font-size:12.5px;color:var(--text2,#55675E);margin-top:8px;line-height:1.45}'
    + '.bl-ph{background:rgba(14,159,91,.14);border-radius:12px;padding:10px 12px;font-weight:700;margin:10px 0 6px;line-height:1.4}.bl-sm{font-size:13px;color:var(--text,#14211b);margin:6px 2px;line-height:1.4}'
    + '.bl-lb{font-weight:800;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--text2,#55675E);margin:12px 0 5px}'
    + '.bl-tb{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.bl-tb td,.bl-tb th{padding:6px 4px;text-align:right;border-bottom:1px solid var(--border,rgba(0,0,0,.12))}.bl-tb th{font-size:10.5px;color:var(--text2,#55675E)}.bl-tb td:nth-child(1),.bl-tb th:nth-child(1){text-align:left;width:22px}.bl-tb td:nth-child(2),.bl-tb th:nth-child(2){text-align:left}.bl-tb tr.moi td{background:rgba(14,159,91,.16);font-weight:800}'
    + '.bl-ok{display:block;width:100%;margin-top:14px;padding:12px;border:0;border-radius:13px;background:#0E9F5B;color:#fff;font:800 15px var(--font,inherit);cursor:pointer}'
    + '.bl-ghost{display:block;width:100%;margin-top:10px;padding:10px;border:1.5px solid var(--border,rgba(0,0,0,.2));border-radius:12px;background:transparent;color:inherit;font:800 13px var(--font,inherit);cursor:pointer}'
    + '.bl-sel{width:100%;box-sizing:border-box;padding:11px;border-radius:12px;border:1.5px solid var(--border,#ddd);font:700 14px var(--font,inherit);background:var(--white,#fff);color:inherit}'
    + '.bl-msg{background:var(--white,#fff);border:1px solid var(--border,rgba(0,0,0,.12));border-radius:14px;padding:11px 13px;margin:0 0 8px;cursor:pointer}.bl-mh b{display:block}.bl-mh small{color:var(--text2,#55675E)}.bl-mb{margin-top:8px;cursor:default}'
    + '.bl-pt{display:inline-block;width:9px;height:9px;border-radius:50%;background:#0E9F5B;margin-right:6px}'
    + '.bl-eq{color:var(--text2,#55675E)}.bl-note{font-size:12px;color:var(--text2,#55675E);margin-top:8px}.bl-sc{overflow-x:auto}.bl-tf{font-size:12px}.bl-tf td,.bl-tf th{white-space:nowrap;padding:6px 3px}.bl-tb td.t,.bl-tb th.t{border-left:2px solid var(--border,rgba(0,0,0,.12));font-weight:800}'
    + '.bl-tb td:nth-child(2),.bl-tb th:nth-child(2),.bl-tb td:nth-child(3),.bl-tb th:nth-child(3){text-align:left}.bl-dot{position:absolute;top:6px;right:calc(50% - 20px);width:11px;height:11px;border-radius:50%;background:#e0430f;border:2px solid #fff}'
    + '#bl-nb{display:inline-block;min-width:17px;padding:0 5px;margin-left:5px;border-radius:9px;background:#e0430f;color:#fff;font-size:11px;line-height:17px}';
  document.head.appendChild(st);

  setInterval(surveiller, 3000);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) setTimeout(function(){ try{ essaiPopup(); majBadge(); }catch(e){} }, 1200); });
  setInterval(function(){ try{ majBadge(); }catch(e){} }, 5000);
  window.bilans = { _diag: function(){
      var a = document.querySelector('.screen.active'), ae = document.activeElement;
      return { popOuvert: popOuvert, genOk: genOk, age: Date.now() - t0, ecran: a && a.id, cache: document.hidden, focus: ae && ae.tagName + '#' + (ae.id || ''), regex: !!(a && /login|add|edit|modif|valider|scan|camera|photo/i.test(a.id)),
        overlays: [].map.call(document.querySelectorAll('.modal-overlay.open, .modal-overlay.show, .rp-ov, .ph-ov, .bl-ov'), function(e){ return e.className + '#' + e.id; }), nonLus: Object.keys(mesMsgs).filter(function(k){ return !mesMsgs[k].luLe && !mesMsgs[k].ignoreLe; }), moi: window.currentUser && window.currentUser.id, mes: Object.keys(mesMsgs), ecouteMoi: ecouteMoi, rapideFait: rapideFait, genFait: genFait }; },
    pageHtml: pageHtml, nonLus: nonLus, majBadge: majBadge, _reset: function(){ popOuvert = false; rapideFait = false; genOk = false; genFait = false; ecouteMoi = false; ecouteId = ''; t0 = Date.now(); },
    _test: { SEM: SEM, FIN: FIN, lignesSem: lignesSem, lignesFin: lignesFin, calculSem: calculSem, calculFinal: calculFinal, messageDe: messageDe, messageHtml: messageHtml, genererTout: genererTout, mes: function(){ return mesMsgs; } } };
})();
