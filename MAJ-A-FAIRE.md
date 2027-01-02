# Mises à jour à faire — DCT

Notes prises le 22/09/2026, à traiter à partir du 23/09.
Rien de tout cela n'est codé. Les points marqués **?** sont à préciser
avant de commencer.

---

## Règle de rédaction (Cobey, 24/09/2026)

> « Je te dis juste des consignes, à titre informatif. Tu n'es pas obligé
> de tout remettre sur l'application. »

Une consigne dit **pourquoi** construire quelque chose. Elle n'a pas à
être recopiée à l'écran. Pas de phrase d'introduction qui répète la
raison d'être d'un écran à ceux qui s'en servent déjà tous les jours.

Une seule exception, validée le 24/09 : une phrase qui **explique
pourquoi un chiffre affiché n'est pas celui qu'on attendrait** reste
utile. Les quatre encore en place sont les deux caisses séparées, la
livraison hors bénéfice, le périmètre du Bilan, et le Mali affrété par
un prestataire.

---

## 1 · Droits et profils

- ~~**Connexion par Face ID / empreinte.**~~ *Fait le 26/09 (v3.92.0 /
  v2.8.0).* Cobey : « est-il possible d'accéder à chaque profil par la
  reconnaissance faciale ? ». Pas une vraie reconnaissance faciale
  (deviner tout seul qui pose son visage devant n'importe quel téléphone
  de l'équipe — ça suppose de garder le visage de chacun quelque part,
  une vraie question de vie privée) : « ah nan la version 2 je veux pas
  ça, je veux un collaborateur sur son téléphone ». Face ID (iPhone) ou
  l'empreinte (Android) remplacent donc le code PIN, sur son propre
  téléphone, une fois qu'on a déjà choisi son nom — exactement comme ces
  capteurs déverrouillent déjà l'appareil lui-même.

  Proposé une fois, juste après une connexion réussie par PIN (jamais
  si déjà activé ou déjà refusé sur ce téléphone). La clé créée à
  l'activation (WebAuthn) reste enfermée dans le téléphone — rien
  n'est envoyé à Firebase ni ailleurs, seul un petit repère local
  (« ce téléphone a une clé pour Samba ») est gardé sur l'appareil. Une
  fois activée, ouvrir son nom tente Face ID/l'empreinte en premier,
  avant même d'afficher le clavier du code — qui reste disponible si la
  biométrie échoue ou n'est pas encore activée.

  *Ne remplace le code que sur les téléphones utilisés par une seule
  personne habituellement — sur un appareil partagé entre plusieurs
  collaborateurs, mieux vaut continuer à taper le code.*

  **v2.8.1 :** Cobey a demandé ce qui s'affichait sur Android — bonne
  remarque, le texte disait toujours « l'empreinte digitale » à tort
  (certains Android utilisent aussi le visage). Texte neutre qui ne
  présume plus laquelle des deux c'est, sauf pour l'iPhone où Face ID
  reste la norme.

  **v2.8.2-v2.8.3 : rien ne se proposait, même Face ID bien réglé.**
  Cobey a testé en vrai : après le code, aucune proposition. Un
  diagnostic temporaire (v2.8.2) a trouvé la cause exacte : « aucun
  capteur biométrique détecté (réponse : false) ». Pas son téléphone —
  depuis iOS 26.2, Apple a durci `isUserVerifyingPlatformAuthenticator
  Available()` pour qu'elle ne réponde « oui » que s'il existe déjà au
  moins une clé, ce qui la rend impossible à satisfaire avant même la
  toute première activation (et elle est connue pour répondre « false »
  à tort dans d'autres cas sur iOS). Ce test préalable n'avait donc plus
  rien de fiable — retiré en v2.8.3 : c'est désormais la création de la
  clé elle-même qui sert de seul vrai test, avec un message clair en cas
  d'échec.

  Au passage (v2.8.3) : les messages du diagnostic, comme plusieurs
  autres dans Planning et la case Notification, affichaient des accents
  en toutes lettres (« biom&eacute;trique » au lieu de « biométrique »)
  — un `toast()` affiche du texte brut, pas du HTML, contrairement au
  reste de l'écran ; toutes les entités HTML qui s'y étaient glissées
  sont corrigées.

- ~~**Planning et Notification manquaient dans le fil Activité.**~~
  *Fait le 26/09 (v3.93.0 / v2.9.0).* Cobey : « chaque action du
  collaborateur doit y être inscrite ». Le fil Activité (onglet du bas,
  pastille rouge) couvrait déjà départs, clients, dispatch, France — mais
  rien de ce qui a été construit cette semaine. Ajoutés : poser/retirer sa
  disponibilité, une correction ou un ajout d'intervenant ponctuel par un
  admin, une relance envoyée (Planning), un message envoyé à toute
  l'équipe (case Notification), et l'activation de Face ID/l'empreinte.
  Comme pour le reste de l'app, un admin (Eric) reste invisible dans ce
  fil — règle déjà en place, pas quelque chose d'ajouté ici.

- **Sécurité de la base Firebase.** *Rouvert le 09/10 — voir Étape 3
  plus bas, en cours.* Cobey : « il manquerait une étape qu'on n'avait
  pas faite » côté sécurité. Vrai trou : la base Firebase était ouverte
  à qui connaissait son adresse (visible dans le code de l'application),
  sans rien qui prouve que la demande vient bien de l'application
  elle-même.

  **Étape 1, déjà faite depuis le 31/08** — la connexion anonyme à
  Firebase (« badge invisible », aucun écran, aucun mot de passe) :
  `_depConnexionAnonyme` dans departs.js, posée sur `initFirebase()`,
  avec `firebase-auth-compat.js` préchargé en parallèle
  (`_depPrechargerFirebaseAuth`) — présente aussi dans `chauffeur.html`
  et `facture.html` (`_connexionAnonyme`). Cobey a activé
  l'authentification anonyme dans la console Firebase (Authentication →
  Sign-in method → Anonymous) et vérifié qu'un utilisateur apparaît bien
  après ouverture de l'application.

  *Au passage : sans le savoir (l'historique de cette étape remonte à
  avant cette session), une deuxième connexion anonyme avait été
  ajoutée par erreur directement dans dct-app.html — doublon avec
  `_depConnexionAnonyme`, retiré aussitôt repéré (v3.93.2).*

  **Étape 2, faite le 26/09** — règles resserrées dans la console
  Firebase (Realtime Database → Rules) :
  ```json
  { "rules": { ".read": "auth != null", ".write": "auth != null" } }
  ```
  Une seule règle à la racine plutôt qu'un détail par chemin : les trois
  points d'entrée (application, chauffeur, facture) passent tous par la
  même connexion anonyme, il n'y a pas de chemin qui doive rester public.
  Vérifié en conditions réelles par Cobey : connexion normale, lien
  chauffeur et facture fonctionnent toujours.

  **Oublié dans ce tour d'horizon, découvert par Cobey en vrai :** un
  quatrième point d'entrée — `cloudflare-worker.js`, qui tourne à part,
  sans jamais ouvrir l'application. Il parlait à Firebase par simples
  requêtes, sans la moindre connexion : dès les règles resserrées, ses
  lectures/écritures ont commencé à échouer (« j'ai envoyé une
  notification, rien reçu après trois minutes »). Corrigé (v1.3.0) :
  connexion anonyme réécrite en requêtes brutes (le fichier n'a pas le
  SDK Firebase) — voir `jetonAuth` — avec le jeton gardé en mémoire et
  réutilisé tant qu'il reste valable, pour ne pas créer un nouvel
  utilisateur anonyme à chaque réveil du minuteur. **À recoller chez
  Cloudflare** (Overview → Edit code → coller le fichier à jour →
  Deploy), sinon les notifications restent bloquées.

  **Étape 3, en cours (v2.20.37), le 09/10 — la connexion anonyme ne
  suffisait pas.** Cobey a reçu une nouvelle alerte Firebase malgré
  l'Étape 2. Raison : une connexion ANONYME ne prouve rien — n'importe
  qui connaissant la clé publique Firebase (visible dans le code, ça
  fait partie du fonctionnement normal) peut s'authentifier anonymement
  lui-même, directement, sans jamais ouvrir l'application. La règle
  `auth != null` de l'Étape 2 était donc vraie pour N'IMPORTE QUI, pas
  seulement pour l'appli.

  `_depConnexionAnonyme` (departs.js) devient `_depConnexionStaff` :
  l'appli des collaborateurs se connecte désormais avec un vrai compte
  (email/mot de passe dédié), ce qui permet aux règles de distinguer
  l'appli (`auth.provider == 'password'`) des pages publiques, qui
  restent en connexion anonyme inchangée (`facture.html`,
  `chauffeur.html`, `mamadou.html` — chacune garde sa propre copie du
  mécanisme, non touchée).

  Nouvelles règles écrites par section, plutôt qu'une seule règle
  globale : accès complet réservé au compte staff ; les 3 pages
  publiques n'ont accès qu'aux chemins précis dont chacune a
  effectivement besoin (établi en lisant entièrement leur code),
  jamais à la base entière, et jamais en écriture libre (champs
  autorisés listés un par un pour les pages qui modifient des fiches
  client).

  **Limite assumée, pas encore résolue :** `chauffeur.html` (l'écran
  Chartres) et surtout `mamadou.html` sont codés aujourd'hui pour
  télécharger des noeuds ENTIERS plutôt qu'un client précis à la fois
  (ex. `mamadou.html` charge tous les clients Collecte, tous les
  clients Dépôt, tous les clients France, à chaque connexion — pas
  seulement ceux de ses propres livraisons). Fermer ça pour de vrai
  demande de réécrire la façon dont ces deux pages chargent leurs
  données, pas seulement les règles — laissé en lecture ouverte pour
  l'instant (jamais en écriture) pour ne rien casser en production.
  À reprendre dans un prochain passage si Cobey le souhaite.

  Reste à faire pour boucler cette étape : Cobey crée le compte
  `staff@dakarcitytransport.app` dans la console (Authentication →
  Sign-in method → activer Email/Password, puis Users → Add user),
  vérifie que l'appli se connecte bien avec ce compte une fois le code
  déployé, PUIS seulement colle les nouvelles règles dans Realtime
  Database → Rules — jamais l'inverse, sinon l'appli entière perd
  l'accès à la base le temps que le compte existe.

- ~~**Ablaye** passe administrateur, comme Issyaka.~~
  **Fait le 24/09 (v1.55.0).** Abdoulaye (AB) rejoint la direction, aux
  mêmes conditions qu'Issyaka : il garde son profil, son PIN et sa
  couleur, et voit en plus DÉPARTS, RAPPORT FINANCIER, STATISTIQUES et
  RÉGLAGES. Seule la case MAINTENANCE (passe-partout) reste à Cobey —
  comme pour Issyaka.
- ~~**Le bouton « Relancer » aussi.**~~ *Fait le 26/09 (v3.89.2 /
  v2.5.2).* Cobey : « le bouton relancer laisse dans la modification et
  non dans la lecture seule ». Oubli du commit précédent — c'est une
  action, comme les corrections, elle n'a rien à faire dans la lecture
  seule.

- ~~**Les corrections passent derrière un bouton « Modifier ».**~~
  *Fait le 26/09 (v3.89.1 / v2.5.1).* Cobey, aussitôt après la
  fonctionnalité précédente : « les modifications […] doivent se faire
  dans un menu de gestion à part, car là elles sont faisables directement
  dans chaque jour, une fausse manœuvre est vite arrivée. Faut un bouton
  pour modifier le jour de planning ».

  L'onglet Équipe est maintenant en pure lecture par défaut — les
  boutons Dispo/Pas dispo/Effacer et « + Ajouter quelqu'un » n'existent
  dans la page que pour le dimanche dont on a ouvert
  **« ✏️ Modifier ce dimanche »**. Un seul dimanche modifiable à la fois ;
  la carte se souligne en orange pendant ce temps, et
  **« ✅ Terminer la modification »** referme tout.

- ~~**L'admin peut corriger le planning, et ajouter des ponctuels.**~~
  *Fait le 26/09 (v3.89.0 / v2.5.0).* Cobey : « même si un collaborateur
  dit qu'il est dispo mais qu'au final non, l'admin peut moduler le
  planning, car il se peut que l'autre collaborateur ne changera pas son
  statut ». Et : « il va falloir que les admins puissent mettre des
  intervenants externes (chauffeur externe, aide d'un neveu) — des
  personnes ponctuelles ».

  Sous chaque collaborateur, dans l'équipe (Direction + Aminata
  seulement) : trois petits boutons **Dispo / Pas dispo / Effacer**, qui
  écrivent à sa place. La personne concernée voit alors « modifié par
  Eric » à la place de « répondu le » sur sa propre fiche, pour
  comprendre que ce n'est pas elle qui a changé quoi que ce soit.

  Sous l'équipe, une section **Intervenants ponctuels** : un bouton
  « + Ajouter quelqu'un pour ce dimanche » ouvre un petit formulaire
  (nom, mot facultatif, Disponible/Pas dispo). Ces personnes n'ont pas de
  profil ni de connexion ; elles n'existent que pour ce dimanche-là, et
  les mêmes trois boutons servent à corriger ou retirer leur fiche.
  Volontairement en dehors des compteurs « X dispo / X non » de l'équipe
  fixe, pour ne pas les rendre illisibles d'une semaine à l'autre.

- ~~**Le délai de réponse : jeudi 22h, sinon absent d'office.**~~ *Fait le
  26/09 (v3.90.0 / v2.6.0 côté application ; v1.1.0 côté Cloudflare — à
  recoller chez Cloudflare pour que les rappels et le couperet partent
  réellement, voir plus bas).* Cobey : « si le collaborateur n'a pas
  répondu avant le jeudi 22h précédent le dimanche, il ne pourra plus
  répondre et sera considéré comme absent, seuls les admins pourront
  modifier ça ! […] des notifications push automatique avant et après
  l'heure de 22h ». Puis, en cours de route : « notification le lundi
  également pour rappeler de valider leur disponibilité pour le dimanche
  en cours ».

  **Le délai lui-même** (application) : passé jeudi 22h, plus aucun
  bouton pour un collaborateur — sa fiche affiche son statut final
  (« Noté disponible » / « Noté absent » / « Absent d'office » s'il n'a
  rien mis) et un mot expliquant que seule la direction peut encore
  changer ça. Avant l'échéance, un rappel du délai s'affiche tant qu'il
  n'a pas répondu. Direction + Aminata gardent la main à tout moment,
  verrouillé ou non — un badge « 🔒 verrouillé » le leur signale dans
  L'équipe.

  **Les rappels et le couperet** (Cloudflare, tourne même appli fermée) :
  trois rappels à ceux qui n'ont encore rien mis — lundi 9h, mercredi
  20h, jeudi 18h — puis, jeudi 22h passé, une fiche « absent » écrite
  d'office pour les silencieux et une notification de statut final
  (disponible ou absent) envoyée à chacun des cinq, pas seulement aux
  absents. Ce fichier ne connaît pas l'équipe par lui-même : l'application
  lui laisse un mémo à jour (`dct_planning_participants`) chaque fois que
  la case Planning s'affiche.

  *Recollé chez Cloudflare le 26/09, vérifié en ouvrant l'adresse du
  Worker : `"planning"` apparaît bien à côté de `"envoi"`.*

  **v2.6.1 :** Cobey, après avoir vu l'aperçu des nouveaux messages :
  « je veux en revoir un pour tester ». Un deuxième bouton d'essai,
  à côté de celui déjà en place, réservé à la direction et Aminata :
  « Tester le rappel du délai (texte réel) », dans Planning. Il envoie,
  à soi-même, exactement le texte que recevront lundi/mercredi/jeudi
  ceux qui n'ont pas répondu — pas juste la confirmation générique de
  l'autre bouton.

  **v2.6.2 :** Cobey, capture d'écran à l'appui : « le texte sur les
  notifications n'est pas toujours correct. Il n'est jamais correct, si
  je puis dire » — les accents s'affichaient en toutes lettres
  (« r&eacute;ussi » au lieu de « réussi »). Les deux textes d'essai
  ci-dessus avaient été écrits avec des entités HTML (`&eacute;` et
  consorts), qui ne veulent rien dire pour une vraie notification — ce
  n'est pas une page web, le texte s'affiche tel quel. Corrigé : texte
  brut, accents normaux.

  **v2.6.3 :** Eric, capture d'écran à l'appui : « moi, il me met absent
  alors que je ne participe pas. Il faudrait changer ça et je pense que
  Aminata doit aussi avoir la même chose ». « Mes disponibilités »
  n'avait jamais vérifié qui a vraiment une disponibilité à donner — Eric
  et Aminata, exclus de Planning depuis le début (ils organisent, sans
  rouler le dimanche), s'y voyaient quand même proposer des boutons, puis
  un « Noté absent » trompeur une fois le délai passé. Corrigé : pour eux
  deux, cet onglet affiche désormais un simple rappel de leur rôle
  d'organisateurs, sans bouton ni statut — la place pour suivre les
  réponses reste « L'équipe », déjà correcte de son côté.

  **v1.4.0 (Cloudflare) :** Eric : « Rajoute moi, j'ai besoin de savoir
  quand sa sera envoyer, pour vérifier si c fonctionnel ». Il n'est
  toujours pas participant (il n'organise, ne roule pas le dimanche),
  mais reçoit désormais, en plus, une notification à chaque étape du
  minuteur — les trois rappels et le résultat final — même les semaines
  où personne n'a besoin d'être relancé (« Personne à relancer, tout le
  monde avait déjà répondu »), pour vérifier que le Worker tourne
  réellement.

  **v1.4.1 (Cloudflare) :** Cobey : « Pour le résultat final on vas
  plutôt le décaler à vendredi matin 10h ! Jeudi 22h sa peut être tard ».
  Seul l'*envoi* de la notification de statut final (disponible/absent,
  à chacun des cinq, et le résumé chiffré à Eric) est décalé au
  lendemain matin 10h — le délai lui-même, et l'absence d'office pour
  qui n'a rien répondu, restent inchangés à jeudi 22h.

- ~~**La notification de relance amène directement sur Planning.**~~
  *Fait le 26/09 (v3.89.3 / v2.5.3).* Cobey : « comment ça sera quand
  l'équipe recevra les notifications de rappel ? ». En touchant la
  notification, l'équipe se retrouvait sur l'application, mais pas
  forcément sur l'écran Planning — il fallait rouvrir la case soi-même.
  Corrigé dans les deux cas : application fermée (l'adresse ouverte porte
  la destination) et application déjà ouverte en arrière-plan (le service
  worker prévient l'onglet, qui navigue tout seul).

- ~~**Planning, corrigé après le premier essai.**~~ *Fait le 26/09
  (v3.88.2 / v2.4.2).* Cobey, après avoir testé avec Samba :
  - la case Planning passe **avant** Collecte, et porte sa propre icône
    (une main levée) — elle partageait celle de Collecte ;
  - **Eric et Aminata retirés de la liste des participants** : ils
    organisent et relancent, mais ne roulent pas le dimanche — seuls les
    5 collecteurs (Issyaka, Abdoulaye, Samba, Ibrahima, Boubacar) donnent
    une disponibilité ;
  - **« Retirer ma réponse »** : on peut revenir à « rien mis », pas
    seulement basculer entre Oui et Non ;
  - **la date et l'heure** de chaque réponse s'affichent, dans l'équipe
    comme sur sa propre fiche.

  Au passage, `_depEspaceDe` — déjà appelée ailleurs via
  `window._depEspaceDe` sans jamais avoir été exportée — est maintenant
  exposée : les futures notifications par espace (colis 30 jours,
  paiement, camion) pourront s'en servir.

- ~~**Case Planning**~~ — *faite le 26/09 (v3.88.0 / v2.4.0).*
  Le problème d'Issyaka : ses frères ne répondaient pas toujours quand il
  demandait qui serait là le dimanche, et il ne pouvait pas décider s'il
  fallait un chauffeur externe.

  Chacun pose ses disponibilités à l'avance sur les 5 dimanches à venir,
  avec un mot facultatif. Tout le monde consulte le tableau de l'équipe —
  qui est dispo, qui ne l'est pas, **et qui n'a rien mis**, ce que WhatsApp
  ne savait pas montrer. La direction et Aminata peuvent relancer ceux qui
  n'ont rien mis ; la relance part dans une file que Cloudflare videra.

  **Reste :** brancher l'envoi (voir les notifications ci-dessous). En
  attendant, la relance se dépose mais ne part pas.

- ~~**Notifications sur le téléphone.**~~ *Fait le 26/09 (v3.87.0 /
  v2.3.0 pour la partie application ; Cloudflare recollé et vérifié le
  même jour pour l'envoi réel).* Manifeste, service worker (sans aucun
  cache, pour ne jamais bloquer l'équipe sur une vieille version),
  demande d'autorisation, abonnement rangé dans `dct_push/<téléphone>`,
  bandeau qui explique aux iPhone qu'il faut d'abord ajouter l'application
  à l'écran d'accueil, et `cloudflare-worker.js` qui vide la file toutes
  les minutes.

  **Trois notifications automatiques par évènement métier avaient été
  envisagées** (colis en attente depuis 30 jours, paiement encaissé,
  camion qui a fini sa tournée) — abandonnées avant d'être construites.
  Cobey, le 26/09/2026 : « on va changer de méthode […] une case
  notification pour les admin, moi et Aminata, qui va permettre d'envoyer
  une notification à tout le monde, moi y compris ». Plus simple qu'une
  détection automatique : voir la case **Notification** ci-dessous.

- ~~**Case Notification.**~~ *Fait le 26/09 (v3.91.0 / v2.7.0).* Un
  message libre, écrit par la direction ou Aminata, envoyé immédiatement
  à toute l'équipe — l'auteur compris, pour qu'il voie lui-même que ça
  part bien. Réservée à Issyaka, Abdoulaye, Aminata et Cobey (case
  `annonce`, dans `DEP_CASES_BUREAU` pour Aminata, incluse d'office pour
  la direction). Chaque envoi garde une trace dans un petit historique
  sous le champ de saisie (qui a écrit quoi, et quand), séparé de la file
  d'envoi qui se vide au fur et à mesure — l'historique, lui, reste.

- ~~**Le titre des notifications se répétait.**~~ *Fait le 26/09
  (v3.91.1 / v2.7.1, et v1.2.0 côté Cloudflare — à recoller).* Cobey,
  capture d'écran à l'appui : « Dakar City Transport, from Dakar City
  Transport […] ça parle deux fois du titre ». L'iPhone affiche déjà tout
  seul le nom de l'application (celui du manifeste) en gras ; toutes nos
  notifications reprenaient ce même nom comme titre, que l'iPhone
  affichait donc une seconde fois, précédé de « from ». Chaque
  notification a maintenant un titre court et différent : « Planning »
  pour les rappels et résultats, « Essai » pour le bouton de test.

  *v2.9.1, retour en arrière partiel : la case Notification affichait le
  nom de l'auteur (« from Eric »), le 27/09 Cobey préfère un titre neutre
  — « je veux plus que les noms apparaissent dans les notifs, vaut mieux
  avoir un message de façon générale ». Titre remplacé par « Message ».*

- ~~**Les boutons d'essai, retirés.**~~ *Fait le 26/09 (v3.91.2 /
  v2.7.2).* Ils avaient servi à vérifier que les notifications
  marchaient bien (dont à retrouver, avec Issyaka, qu'il n'avait tout
  simplement pas encore activé les siennes — pas un bug). Une fois la
  chaîne complète vérifiée bout en bout, Cobey : « tu peux supprimer les
  boutons de test qu'on avait mis, c'est plus la peine de les avoir ».
  `depTesterNotif`, `depTesterRappelDelai` et le bouton qui les affichait
  dans Planning sont retirés.

- ~~**L'écran de connexion était froid.**~~
  **Fait le 26/09 (v3.84.0 / v2.0.0).** Cobey : « je la trouve pas très
  esthétique […] assez froid en fait. Il n'y a pas de modèle de design ? ».
  Il n'y en avait aucun : quatre rectangles blancs identiques et des
  emojis pris au téléphone, dessinés dans quatre styles différents.
  Trois maquettes proposées : cartes en couleur pleine, icônes tracées
  d'un même trait, drapeau du Sénégal sous le nom, et les numéros de
  version descendus en bas — c'est du dépannage, pas de la bienvenue.
  Le fond est d'abord passé en sombre, puis toute l'application avec ;
  Cobey a tranché le 26/09 : **tout reste en clair**, accueil compris,
  une seule couleur du début à la fin (v3.86.0 / v2.2.0).

- ~~**L'accueil s'allongeait** d'une case par personne.~~
  **Fait le 25/09 (v3.82.0 / v1.94.0).** Quatre espaces, nommés par le
  métier et non par la personne, dans l'ordre d'usage réel :
  **👔 Direction** (Issyaka, Abdoulaye — tous les jours) ·
  **🏢 Bureau** (Aminata) ·
  **🚚 Terrain** (Samba, Ibrahima, Boubacar — le dimanche) ·
  **🔐 Administration** (Cobey).
  Un nouveau venu entre dans un espace existant : l'accueil reste à
  quatre cases pour toujours. Un espace vide ne s'affiche pas.

- ~~**Nouveau profil : Aminata**, et ses accès.~~
  **Fait le 26/09 (v3.83.0 / v1.99.0).** Collaboratrice, pas
  administratrice. Neuf cases sur son accueil : **Devis · Prix articles ·
  Client · Collecte · France & Europe · Inscription au dépôt · QR Code ·
  Archivage · Statistiques**. Les trois qui portent l'argent de
  l'entreprise et ses réglages lui sont fermées — **Départs, Rapport
  financier, Réglages** — case masquée *et* entrée refusée.

  Son rôle : prendre les appels, enregistrer les devis, les clients et les
  dispatchs, tenir les réseaux sociaux.

  Au passage, l'application ne connaît plus seulement « direction » et
  « les autres » : chacun porte la liste des cases qui lui sont ouvertes.
  Personne n'a rien perdu — les trois frères et la direction voient
  exactement ce qu'ils voyaient.

  **?** « numéro cette semaine » — à quoi cela correspond-il ? Rien dans
  l'application ne porte ce nom aujourd'hui.

  **Suite, le 12/10 (v2.20.50) — la case Départs s'y ajoute.** Cobey :
  « Aminata de Bureau, on lui rajoute la case de départ. » Sa liste de
  cases passe de dix à onze entrées ; Rapport financier et Réglages
  restent fermés — seule la case Départs s'ouvre désormais (case
  visible *et* entrée autorisée, comme pour les autres cases).

- **Régler les accès depuis les Réglages.** Aujourd'hui la liste des cases
  de chacun se change dans Firebase (champ `cases` de sa fiche), pas depuis
  un écran. À faire quand un deuxième poste sortira du moule.

---

## 2 · Améliorations

### ~~Notification push client « container arrivé »~~
**Essayé le 12/10 (v2.20.51), retiré le même jour.** Cobey, après
discussion sur l'envoi groupé de messages aux clients (WhatsApp ne
permet pas d'envoyer en un clic à plusieurs numéros à la fois —
seulement un par un) avait demandé un bouton « 🔔 M'avertir quand le
container est arrivé » sur chaque facture publique, pour abonner le
client à une notification push envoyée automatiquement quand Mamadou
Niass validerait l'arrivée d'un container. Construit, testé, déployé
(voir `facture.html`, mécanisme repris de `depActiverNotifs` côté
personnel — `dct_push_clients/`, une clé par facture plutôt que par
téléphone).

**Retiré après un test réel.** Cobey a testé depuis son propre
téléphone : le lien ouvert directement dans WhatsApp (le cas normal —
c'est comme ça qu'un client reçoit sa facture) affichait « Les
notifications ne sont pas disponibles sur ce téléphone ou ce
navigateur. » Deux restrictions qui s'ajoutent, aucune des deux liée à
l'application :
- le navigateur intégré de WhatsApp ne gère les notifications sur
  aucun téléphone ;
- sur iPhone, même ouvert dans Safari, il faudrait en plus que la page
  ait été ajoutée à l'écran d'accueil avant.

Seul un client Android ouvrant le lien aurait pu, dans certains cas,
activer la notification malgré tout. Mais DCT ne sait pas, parmi ses
clients, qui est sur iPhone et qui est sur Android — Cobey : « de ce
fait de ne pas avoir cette info-là, autant tout supprimer et le faire
manuellement avec les boutons WhatsApp. » Plutôt qu'une fonctionnalité
à moitié fiable selon le téléphone du client, retour à une solution
qui touche tout le monde pareil : les boutons WhatsApp par client (voir
ci-dessous), un par un, mais garantis.

### Boutons WhatsApp « container arrivé », par client
**Fait le 12/10 (v2.20.52 / v1.8.0 Mamadou).** Après l'abandon du push
ci-dessus, la solution retenue pour prévenir un client de l'arrivée d'un
container : pas d'envoi groupé en un clic (WhatsApp ne le permet pas
sans un compte WhatsApp Business payant), mais un bouton par client,
prêt à l'emploi (message déjà rédigé), pour aller plus vite que de taper
le message à chaque fois. En 2 parties, toutes les deux faites :

1. **Côté DCT** (`departs.js`, écran du départ/container — `depDetail`)
   — sur chaque client, un bouton « 💬 Prévenir (arrivé) » vers
   l'**expéditeur** (`c.tel`, numéro français → indicatif 33, même
   formatage que les relances de ramasse). N'apparaît que si le
   container est réellement arrivé (`d.statut === 'arrive'`), exactement
   la même condition que le badge « en attente de livraison » déjà en
   place (voir plus haut) — cohérent avec ce que l'équipe voit déjà.
   Fonctionne pour les 3 parcours (Collecte, Dépôt direct, France &
   Europe), `window.depPrevenirArriveeExpediteur(...)`.

2. **Côté Mamadou Niass** (`mamadou.html`, écran d'un container —
   `cdAppliquerFiltres`) — sur chaque client, un bouton « 💬 Prévenir le
   destinataire (arrivé) » vers le **destinataire**
   (`c.destinataireTel`). N'apparaît qu'une fois l'arrivée validée PAR
   LUI (`validerArriveeDepot`, son propre bouton, déjà en place) —
   indépendant du statut côté DCT, qui est une confirmation à part.
   Numéro formaté à l'indicatif du PAYS du container (Sénégal 221, Mali
   223 — jamais 33, le destinataire n'est jamais en France),
   `_mnTelIntlDestinataire(tel, pays)` + `mnPrevenirDestinataire(...)`.

**L'historique demandé** (« je veux aussi un historique des messages de
notification pour ça voir qui a reçu le message ») : WhatsApp ne donne
aucune confirmation de lecture ni d'envoi réel une fois la conversation
ouverte — chaque clic note donc dans la fiche du client QUI a ouvert le
message et QUAND (`c.hist`, type `arrivee`, déjà consultable dans le
Suivi de la fiche), avec la mention explicite « expéditeur » ou
« destinataire » selon le bouton, pour les distinguer.

Message à l'expéditeur : « 📦 Votre container est bien arrivé à Dakar !
Vous pouvez prévenir votre contact sur place pour qu'il vienne
récupérer son colis. » Message au destinataire (direct, avec l'adresse
du dépôt) : « 📦 Le colis envoyé par [expéditeur] est bien arrivé à
notre dépôt de Dakar (Parcelle Assainie, Unité 8). Vous pouvez venir le
récupérer. »

**Suite, le 12/10 (v2.20.53 / v1.9.0 Mamadou) — le bouton change
d'état.** Cobey, après avoir vu que l'historique n'était visible que
dans la fiche d'un client à la fois : « je veux que quand un
collaborateur clique sur prévenir, bah, qu'il y ait un changement sur
le bouton. Comme ça, un autre collaborateur, s'il ouvre l'application,
lui, il voit ceux qui ont été prévenus ou pas en défilant sur les
clients. » Pas de registre séparé par container, donc : directement le
bouton, dans la liste des clients déjà sous les yeux. Une fois cliqué
(un champ dédié, posé à côté de `hist` pour que chaque carte de la
liste n'ait qu'un champ à vérifier, pas tout l'historique à relire) :
- Côté DCT : « 💬 Prévenir (arrivé) » devient « ✅ Prévenu » (vert).
- Côté Mamadou : « 💬 Prévenir le destinataire (arrivé) » devient
  « ✅ Destinataire prévenu » (vert).
Le bouton reste cliquable après — une relance reste possible, pour le
cas où le client n'aurait pas vu le premier message. Le changement est
immédiat, sans recharger l'écran : toute l'équipe le voit à sa
prochaine ouverture, puisque c'est enregistré sur la fiche du client
dans Firebase, pas seulement affiché localement.

**Suite, le 12/10 (v2.20.54 / v1.10.0 Mamadou) — couleurs trop
proches.** Cobey : « faudrait un changement de couleur [...] pour
différencier l'action effectuée à l'action validée. » Les deux états du
bouton étaient tous les deux en vert (juste une nuance différente), pas
assez tranché pour repérer d'un coup d'œil en défilant — justement
l'objectif de la demande ci-dessus. Corrigé avec le même code couleur
déjà utilisé ailleurs dans l'appli pour "reste à faire" / "fait" (ex. le
badge livraison de Mamadou, `.cli-liv-reste`/`.cli-liv-soldee`) :
orange tant que le client n'a pas été prévenu, vert une fois fait.

**Suite, le 12/10 (v2.20.55 / v1.11.0 Mamadou) — date et heure sur le
bouton.** Cobey : « faudrai heure et date à côté de la case, comme ça on
sait quand le client a était prévenu, côté DCT et côté Mamadou. » Posée
directement dans le texte du bouton une fois prévenu (même esprit que le
badge « Délivré au client », qui affiche déjà sa date) : « ✅ Prévenu —
12/10 à 14h32 ». Même format court (jour/mois + heure, sans l'année) des
deux côtés — `_depDateHeureCourte` (departs.js) et `_mnDateHeureCourte`
(mamadou.html), écrites en miroir pour que les deux écrans affichent ça
pareil, sans toucher `_mnDateHeure` qui garde son propre format pour le
badge livraison.

**Suite, le 12/10 (v2.20.56) — relancer les clients qui doivent encore
de l'argent.** Cobey, captures d'écran de la Caisse d'un container à
l'appui : « un bouton de relance pour chaque client qui doit encore de
l'argent, pour leur dire que le conteneur va bientôt arriver et que
pour récupérer leur colis, ils doivent solder leur paiement [...] avec
le montant qu'il leur doit, qu'il doit rester à payer sur le montant
total. » Puis : « si le conteneur est en statut déjà arrivé [...] le
message doit changer. Il ne doit plus dire qu'il va bientôt arriver,
mais que le conteneur est arrivé et que pour récupérer, il faut
payer. » Et enfin : « fait pareil pour la livraison. »

Ajouté sur l'écran "qui doit" (Rapport financier > un container >
VOIR QUI DOIT, `depRapfinContainer`) — colis **et** livraison, chacune
sa propre caisse et sa propre liste, déjà en place. Même mécanique que
"Prévenir (arrivé)" vu plus haut : bouton « 💬 Relancer le paiement »
orange, qui devient « ✅ Relancé — JJ/MM à HHhMM » (vert) une fois
cliqué, reste cliquable pour relancer. N'apparaît que sur la vraie
liste "doit" — jamais sur "en trop" ou "sans prix fixé", où il n'y a
rien à réclamer.

Message personnalisé par client, avec son reste et son total exacts
(`depCalculerPaiement`/`depCalculerPaiementLivraison`, déjà ce qui
alimente "reste X € sur Y €" affiché sur sa carte), et deux variantes
selon `d.statut === 'arrive'` :

- **Pas encore arrivé** (colis) : « 📦 Le container [nom] arrive
  bientôt à Dakar. Pour récupérer votre colis, merci de bien vouloir
  régler le solde restant de [reste] € (sur un total de [total] €)
  avant l'arrivée. »
- **Déjà arrivé** (colis) : même message sans "bientôt" ni "avant
  l'arrivée" — « [...] est arrivé à Dakar. [...] merci de bien vouloir
  régler le solde restant de [reste] € (sur un total de [total] €). »
- **Livraison** : « Pour que nous puissions vous livrer votre colis,
  merci de bien vouloir régler le solde restant [...] pour la
  livraison » — au lieu de "récupérer votre colis", puisque justement
  il n'y a rien à venir récupérer soi-même.

**Suite, le 12/10 (v2.20.57 / v1.12.0 Mamadou) — un bouton « Copier » à
côté de chaque WhatsApp.** Cobey : « à côté de chaque case qu'on a
faite pour les nouveaux boutons WhatsApp [...] que ce soit pour les
relances ou pour prévenir de l'arrivée du conteneur, il faut mettre un
bouton copier-coller au cas où si le client n'a pas WhatsApp, qu'on
puisse copier-coller pour envoyer autre part. » Même raison et même
mécanisme que le bouton « 📋 Copier » déjà en place pour le rappel de
ramasse (`_depAjouterWhatsappCamion`/`_depCopierTexteRelance`) —
repris tel quel côté departs.js, et construit pour la première fois
côté mamadou.html (`_mnCopierTexte`), qui n'avait jusque-là jamais
rien à copier.

Posé à côté des 3 boutons WhatsApp de ce chantier : « Prévenir
(arrivé) » (DCT), « Prévenir le destinataire » (Mamadou), et
« Relancer le paiement » (colis et livraison). Marquer "prévenu" /
"relancé" (couleur + date) ne dépend donc plus du canal utilisé — un
message copié-collé pour un envoi par SMS compte tout autant qu'un
message ouvert dans WhatsApp, l'historique le précise (« a copié le
message » au lieu de « a ouvert WhatsApp »).

**Au passage (même demande, 12/10) — le message de relance paiement ne
nomme plus le container.** Cobey : « modifie le message pour les
relances, au lieu de "Chargement DKR", tu dis "votre container
France-Sénégal arrive bientôt". » Le nom interne du container (ex.
"Chargement DKR", visible seulement en interne) ne veut rien dire pour
un client — remplacé par le trajet, déduit du pays du départ :
France-Sénégal ou France-Mali. Au passage, « arrivé » redevient Bamako
pour un container Mali plutôt que Dakar — même distinction déjà faite
ailleurs dans l'appli (`depStatutLabel`), reprise ici pour rester
cohérent.

### Notification : diagnostiquer soi-même « j'ai envoyé mais rien reçu »
**Fait le 04/10 (v2.20.26).** Eric, capture d'écran de l'écran
Notification à l'appui : « j'ai envoyé une notif mais j'ai rien reçu ».
Vérifié avec lui : application bien installée sur l'écran d'accueil,
notifications déjà activées une fois par le passé — exactement le cas
que rien, dans l'application, ne savait distinguer d'un abonnement qui
marche : le bandeau de l'écran principal ne regarde que la permission
donnée au navigateur, jamais si Firebase a encore, en face, un
abonnement exploitable pour CE téléphone précis. Un abonnement peut
devenir inutilisable sans que le téléphone s'en rende compte (et sans
jamais repasser par "Activer", puisque cet état-là ressemble en tout
point à "déjà activé").

Un petit bloc apparaît maintenant en haut de l'écran Notification, pour
celui qui regarde son propre téléphone : « Abonné, dernière
confirmation il y a X » quand tout va bien, ou un avertissement avec un
bouton « 🔁 Réabonner cet appareil » quand l'abonnement local ne
correspond plus à rien de valide côté Firebase. Le bouton désabonne
l'ancien (même s'il semblait valide) et recrée un abonnement neuf,
réenregistré dans Firebase — sans attendre un git push ni un passage
par le support, pour que chacun puisse se dépanner seul en un geste.

⚠️ Le fil d'envoi (`dct_file_push`) et le chiffrement des notifications
eux-mêmes vivent dans `cloudflare-worker.js`, hors de ce dépôt — ce
correctif-ci est entièrement côté application (departs.js) et n'avait
donc besoin d'aucun déploiement Cloudflare.

### Collecte : un bouton pour reporter un client à une autre date
**Fait le 03/10 (v2.20.23, ouverte à tout le monde en v2.20.24).** Cobey,
sur l'onglet « Clients » d'une collecte : « il faudrait un bouton pour
chaque client ici pour pouvoir le changer de collecte. Il y arrive
souvent que des clients annulent et disent "on reporte ça la semaine
prochaine". Donc, il faudrait qu'on puisse déplacer directement le
client sur une autre collecte. » La première version (v2.20.23)
réservait le bouton à la direction, comme « Changer de départ » ; Cobey,
juste après : « le bouton changer de collecte peut être appliqué à tout
le monde » — ouvert à tous en v2.20.24.

Même principe que « Changer de départ » (le bouton qui change un client
de container), mais sur la date de ramassage, et accessible à tous
(pas réservé à la direction, à la différence de « Changer de départ »,
qui touche le container et la facture) : un bouton 🔁 sur chaque carte
client ouvre une liste des autres collectes pas encore terminées ; le
client change de collecte avec sa fiche intacte (nom, prix,
paiements…), son éventuelle affectation à un camion de l'ancienne
collecte est nettoyée, et un avertissement bloque le
premier appui si un client au même nom ou au même téléphone existe
déjà dans la collecte de destination (comme pour « Changer de
départ »).

### Administration : ménage dans la grille, « Livreur » remontée à l'écran principal
**Fait le 03/10 (v2.20.22).** Cobey, capture d'écran de la grille
Administration à l'appui : « on va un peu changer les réglages, il y a
des choses qui ne servent plus à rien comme Tournées par exemple [...]
vérifie ce qui fonctionne, ce qui fonctionne pas, vérifie les espaces.
La case Livreur, on va la remettre dans l'écran principal mais on va
l'appeler Mamadou Niass. » Puis, mi-turn : « Code espace sert plus à
rien aussi. »

- **MAMADOU NIASS** (ex-« Livreur ») a quitté Réglages pour devenir
  une vraie case sur l'écran principal (Espaces), à côté de Réglages
  et Notification — toujours réservée à la direction, même accès
  qu'avant. Même contenu exact (lien à envoyer à Mamadou, accès de
  test sans code, réinitialisation du mot de passe) : rien
  réimplémenté, juste déménagé sur son propre écran.
- **TOURNÉES** retirée : reliquat documenté depuis la suppression de
  l'espace Global Logistique (v1.22.1) — ne restait plus derrière
  qu'une liste en lecture seule, sans action réelle.
- **CODES ESPACES** retirée : des codes d'accès par société, pensés
  pour un outil multi-sociétés — jamais utile pour une seule société
  (Dakar City Transport), où chacun a déjà son propre code personnel
  (voir Codes Admin, conservée).

Vérifié que le reste fonctionne : Équipe, Codes Admin, Maintenance,
Alertes (alimentée en vrai par les tentatives de code erroné),
Données et Outils (Civilités, Diagnostic) sont bien vivants. Message
(bandeau affiché à la connexion) n'est pas un doublon de la case
Notification de l'écran principal (qui envoie une vraie notification
push) — les deux ont un rôle différent, aucune des deux touchée.

### Programme de fidélité — premier jet
**Premier jet livré le 02/10 (v2.20.0).** Cobey, depuis la fiche client
(« Actions ») : « on veut créer un programme de fidélité pour chaque
client par rapport à l'envoi [...] le client bénéficie de 10 euros de
réduction à chaque envoi de 200 euros [...] c'est à la date du premier
déclenchement [de la première remise] qu'il a un an pour utiliser ses
remises [...] le compteur se remet à zéro à chaque utilisation totale de
la remise ». Puis, par échanges successifs, « Ne code rien pour
l'instant » répété à plusieurs reprises pendant tout le réglage des
règles, jusqu'au feu vert : « Ok on commence par ce premier jet, Aminata
aussi doit y avoir accès. »

Règle retenue, telle que confirmée point par point par Cobey :
1. 10 € de remise à chaque cumul de 200 € de colis **encaissé** (l'argent
   réellement reçu, pas juste facturé).
2. Seuls les envois dont le container est parti **à partir du
   13 septembre 2026** comptent — rétroactif, mais pas avant cette date.
3. La première fois que 200 € est atteint déclenche un délai d'un an —
   une seule échéance pour toutes les remises, même celles gagnées
   ensuite dans l'année (pas une échéance par remise).
4. S'il utilise **toutes** ses remises avant l'échéance, le compteur
   repart à zéro et un nouveau cycle (avec sa propre nouvelle échéance)
   démarre au prochain palier de 200 €.
5. Si l'échéance passe sans que tout soit utilisé, il perd tout : les
   remises non utilisées ET le cumul en cours repartent à zéro.
6. Sur la facture, appliquer une remise n'est **jamais automatique** —
   toujours un choix du client/collaborateur — et affiche la date
   d'expiration de la remise appliquée.
7. Une case dédiée **« Programme de fidélité »** liste les remises de
   tous les clients, triable par date d'expiration ou par nombre de
   remises, avec le détail par client (ses remises, leur échéance, et
   la liste de ses envois pour vérifier quand et combien).

Ce que ce premier jet construit :
- Bouton **« 🎁 Fidélité »** dans les Actions de chaque fiche client,
  ouvert à tout le monde (comme « Historique d'envoi »), qui montre le
  cumul en cours, les remises disponibles/utilisées/expirées avec leurs
  dates, et ses envois (tous parcours confondus) pour la traçabilité.
- Nouvelle case **« Programme de fidélité »**, réservée à la direction et
  à Aminata, qui liste tous les clients ayant au moins une remise, avec
  le tri par échéance ou par nombre.
- Sur la facture : un encart montre les remises disponibles, leur valeur
  totale et leur échéance, avec un bouton « Appliquer une remise » —
  rien ne s'applique tout seul.

Rien n'est encore stocké en compteur : chaque calcul rejoue à chaque
consultation les versements réels et l'historique des remises déjà
utilisées, pour rester fiable même si une fiche est corrigée après coup.

**Premier jet** — à affiner avec Cobey à l'usage, comme pour la taxe
prestataire (Mali).

**v2.20.1 :** Cobey, après avoir testé en vrai, capture d'écran de la
facture à l'appui (quatre « 🎁 Remise fidélité » accumulées sur la même
ligne « Colis ») : « j'ai appliqué des remises pour tester, mais du
coup, je l'ai enlevé. Comment on fait ? J'arrive pas à supprimer. »
Il n'y avait effectivement aucun moyen de revenir en arrière une fois
une remise appliquée. Un bouton **« ↩️ Annuler »** apparaît maintenant à
côté de chaque remise appliquée sur la facture en cours : il retire la
ligne, remet le prix à ce qu'il était, et la remise redevient
disponible pour ce client (elle n'est pas perdue, juste pas utilisée
sur cette facture-ci).

En creusant pour le construire : `_depLignesColis` (la fonction qui
reconstruit le détail d'une fiche à l'affichage) reconstruit une ligne
toute neuve pour chaque article, et perdait au passage un repère interne
posé sur la ligne de remise — pire, elle pouvait même la "recoller"
depuis le texte et la dédoubler, la ligne de remise n'étant pas un vrai
colis physique et faisant donc mentir le compte de colis de la fiche.
Les deux fonctions de remise (appliquer/annuler) partent désormais
directement du détail déjà enregistré sur la fiche plutôt que de le
faire refabriquer par cette fonction, pour ne plus jamais perdre ce
repère.

**v2.20.2 :** Cobey, en re-testant le bouton Annuler de la v2.20.1 sur
ses 4 remises de test, deux soucis :
1. Le bouton répondait « cette remise ne se trouve plus sur cette
   facture » et n'annulait rien. Cause : ses 4 remises avaient été
   posées AVANT le correctif précédent — leur ligne n'a donc jamais reçu
   le repère que l'annulation cherche. Ajout d'un repli : si aucune
   ligne ne porte ce repère, la dernière ligne de remise trouvée est
   retirée (elles valent toutes rigoureusement la même chose, 10 €,
   peu importe laquelle). Les remises posées à partir de maintenant ne
   passeront plus par ce repli, déjà bien taguées.
2. « Quand j'appuie sur retour [...] ça revient sur la case des clients.
   J'avais dit que chaque retour doit revenir à la case précédente [...]
   Le bouton retour doit toujours revenir en arrière. » Une facture
   ouverte depuis « Ses envois » (écran Fidélité d'un contact) empruntait
   par erreur le même chemin de retour que l'écran Historique d'envoi
   (un paramètre partagé entre les deux pour profiter du même libellé
   « ← Retour »), qui ramenait donc au mauvais endroit. Un repère propre
   à la Fidélité fait maintenant revenir bien sur cet écran-là, pour le
   contact qu'on regardait.

**v2.20.3 :** Cobey, sur l'échéance d'un an : « elle doit être en date de
la fin du mois. Pourquoi ? Car les conteneurs [...] ne sont jamais à la
même date [...] peut-être que dans un an [...] le conteneur partira le
24 septembre [...] pour ne pas pénaliser, on va lui laisser quand même
la possibilité de finaliser le mois avec ses remises. » L'échéance se
calculait jour pour jour (gagnée le 6 septembre 2026 → expire le
6 septembre 2027 pile) — recalée sur la fin du mois (expire le
30 septembre 2027), pour que la cliente garde ses remises jusqu'au
départ réel du container de ce mois-là, quelle que soit sa date exacte.

**v2.20.12 :** Cobey, capture d'écran de la fiche fidélité de Fatou
Sylva Gomis (6 remises disponibles) et de sa facture (1320 € payés,
0 € restant) à l'appui : « je peux appliquer les remises sur la
facture qu'il a déjà payée. C'est pas logique de pouvoir faire ça. »
Exact : une fois la facture soldée, appliquer une remise aurait fait
tomber le prix sous ce qui a déjà été encaissé — comme si DCT devait de
l'argent au client. Le bouton « Appliquer une remise » ne s'affiche
plus dès que « Reste à payer » est à 0 € ; les remises restent
visibles et disponibles (rien n'est perdu), juste plus applicables sur
cette facture-là — un message le dit, à la place du bouton.

**v2.20.13 :** Cobey, sur la fiche de Fallou FALL : un des envois de
« Ses envois » s'affichait sans date, juste « — ». Le tap l'ouvrait
bien (la bonne facture, confirmé par Cobey), mais Cobey : « c'est pas
compréhensible [...] mettre des dates, ou des anciennes collectes [...]
pour que ce soit compréhensible. » Un envoi d'une collecte Sénégal déjà
ancienne/clôturée n'a pas toujours de date posée sur la fiche
elle-même (lacune de données antérieure à ce chantier) ; la date de LA
COLLECTE elle-même, elle, est toujours connue — affichée désormais à la
place du « — » (« Collecte du dimanche 27 septembre 2026 », par
exemple).

Au passage, confirmé avec Cobey : cet envoi étant une facture à 0 €
encaissé sur une collecte déjà clôturée n'a rien d'anormal — une
collecte se clôture dès que chaque client a sa facture **faite**, pas
forcément **payée** (le client peut régler jusqu'à l'arrivée à Dakar,
règle déjà en place).

**v2.20.14 :** en creusant le cas de Fallou FALL, Cobey a remis la règle
au clair : « il faut que les remises commencent à partir du conteneur
du 13 septembre. Tout ce qui a été fait avant ne compte pas. Parce
qu'avant, on n'avait pas de conteneur, l'appli ne gérait pas les
conteneurs. » La règle existait bien depuis le premier jet — mais un
envoi jamais rattaché à un container (comme celui de Fallou FALL, voir
juste au-dessus) était jusqu'ici **toujours** compté éligible, sur
l'hypothèse que « pas de container » voulait dire « forcément récent ».
Vrai pour un client tout juste collecté cette semaine ; faux pour une
vieille fiche Collecte d'avant que les containers n'existent dans
l'application — elle n'a jamais eu de container pour une tout autre
raison (le champ n'existait pas encore), et se faisait donc compter à
tort dans le cumul.

Le cumul distingue maintenant les deux cas par la date elle-même : un
vrai container connu fait foi (inchangé) ; sinon la date de création de
la fiche ; et à défaut (vieille fiche Collecte sans date propre, voir
v2.20.13) la date de la collecte elle-même. Sans aucune date fiable,
l'envoi est exclu par prudence plutôt que compté à tort.

**v2.20.15 :** Cobey, capture d'écran de « Ses envois » (Fallou FALL) à
l'appui : « on peut carrément supprimer au lieu de griser les dates
avant le 13/09/26. » Les envois antérieurs au 13/09/2026 (hors
programme, voir v2.20.14) s'affichaient grisés avec une note en
dessous — ils ne comptent de toute façon pour rien ici, et comme celui
de Fallou FALL (sans date compréhensible), ça n'apportait que de la
confusion. Ils n'apparaissent plus du tout dans « Ses envois » ; le
compteur (« Ses envois (N) ») ne porte plus que sur ceux qui comptent
réellement pour le programme.

**v2.20.16 :** Cobey, capture d'écran du « Suivi financier global »
d'une collecte France & Europe terminée : « ici dans le suivi global de
tout les camions on a le total facturé mais on n'a pas le total
encaissé réel ! dans chaque camion on l'a mais, mais j'ai vu que là ici
y'a pas, je crois c'est un oubli. » Le bandeau global (tous camions
confondus) n'affichait que le « 📋 Facturé » (valeur des clients
ramassés/validés), jamais le « ✅ Collecté » (l'argent réellement
encaissé via les versements) — côté Sénégal ET côté France. En
creusant, le détail d'un camion France non plus ne l'avait jamais eu
(seul le détail d'un camion Sénégal l'affichait déjà). Le « ✅ Collecté »
apparaît maintenant aux trois endroits qui en manquaient : le bandeau
global Sénégal, le bandeau global France, et le détail d'un camion
France.

**v2.20.17 :** Cobey, correction du principe même du programme de
fidélité (le premier jet du 02/10/2026 additionnait les encaissements à
travers PLUSIEURS envois pour atteindre 200€) : « ce n'est pas au cumul
que ça fonctionne, le client gagne une remise de 10€ à chaque facture
qui dépasse 200€ ! ça fonctionne par facture, il peut pour les
prochaines factures utiliser ou non la remise, si il garde il peut les
utiliser jusqu'à 1 an à date de la première facture qui a était
éligible en dépassant les 200€. si il solde ses remises il sera de
nouveau éligible à de prochaines remises avec une facture minimum de
200€ et sa date de 12 mois pour les cumuler recommence » — puis, sur la
base du montant à considérer : « je parle du prix payé par le client
sur sa facture sur les colis, pas sur la livraison à Dakar. »

Le calcul ne regarde donc plus une somme d'encaissements à travers
plusieurs envois d'un même client : chaque FACTURE est jugée seule, sur
ce qui a été payé dessus pour les colis (jamais la livraison, caisse à
part). Une facture dont le payé colis atteint 200€ fait gagner UNE
remise de 10€ — même si elle fait 1000€, jamais plus d'une. Plusieurs
petites factures qui ne dépassent pas 200€ chacune ne s'additionnent
plus entre elles. Les remises de plusieurs factures qualifiantes
partagent toujours la même échéance (1 an, fin de mois), ancrée sur la
PREMIÈRE d'entre elles ; une fois toutes les remises utilisées, le
compteur repart à zéro et une nouvelle facture qualifiante relance son
propre cycle, avec sa propre échéance — ce mécanisme-là ne change pas.

**v2.20.18 :** en signalant le point précédent (aucune remise n'avait en
fait encore été appliquée en vrai depuis le déploiement — le risque
n'était qu'hypothétique), Cobey a tranché sur le principe : « ah nan ça
faut corriger, faut laisser uniquement les remises du nouveau calcul,
une erreur est vite arrivée. » Le moteur ne garde donc JAMAIS plus de
remises « utilisées » que ce que le nouveau calcul (par facture)
reconnaît légitimement : un usage réel qui ne correspondrait à aucune
remise recalculée ne serait pas conservé comme valable — il ne compte
simplement pas, plutôt que d'être toléré par prudence.

**v2.20.19 :** Cobey, capture d'écran de la facture d'Ibrahima Diouf
("Une petite moto piwi Enfant", 0 € de colis, 0 € payé, 0 € restant,
mais 1 remise fidélité disponible via un autre envoi) : « trouve-moi ce
qui ne va pas. » La garde posée en v2.20.12 (pas de remise sur une
facture déjà soldée) se basait sur « reste à payer = 0 » — vrai aussi
pour une facture à 0 € où rien n'a jamais été payé, qui affichait donc
à tort « Facture déjà payée en totalité ». Distingue maintenant les
deux cas : une vraie facture soldée garde ce message ; une facture à
0 € dit « Facture à 0 € — remise non applicable ici » à la place.

**v2.20.21 :** Cobey : « on va faire à partir du conteneur du 18
octobre 2026. C'est à partir de ces factures-là que va commencer. Tout
ce qui est avant, ça ne compte pas. » Décale la date de départ du
programme (`DEP_FIDELITE_DATE_DEBUT`), jusque-là le 13 septembre 2026,
au 18 octobre 2026 — même mécanique (rétroactif à partir de cette
date, exclu par prudence sans date fiable, voir v2.20.14), seule la
date elle-même change. Mise à jour aussi le seul texte affiché à
l'écran qui la citait (« Total envoyé (encaissé, depuis le 13/09) » →
« ... depuis le 18/10 »).

### ~~Inscription au dépôt : numéro de place et ordre, comme Départ~~
**Fait le 30/09 (v2.10.33 / v3.94.34).** Cobey, après une première
tentative où j'avais mal compris (visuel des cartes de containers) :
« faut juste reprendre les numéro de position des clients, l'ordre du
plus récent au plus haut de la liste, on garde ce qui est en place dans
dépôt, mais on met un visuel du type de départ. »

La liste des clients d'un départ, vue depuis le carré « Inscription au
dépôt », triait par ordre alphabétique et n'affichait aucun numéro de
place. Elle reprend maintenant exactement le même principe que l'écran
Départ : la pastille « N°X » (place dans le container, celle imprimée
sur l'étiquette) devant chaque nom, et le tri va du plus récemment
inscrit au plus ancien — tout le reste (recherche, boutons Facture/
Photos, bouton d'inscription) reste inchangé.

### ~~Dépenses des tournées : le détail par poste~~
**Fait le 27/09 (v3.94.7 / v2.10.6).** Sur « Dépenses du container »,
capture d'écran du report des tournées à l'appui (« Camion DCT · 70 € »),
Cobey : « il faudrait mettre le détail de la dépense carburant,
déjeuner ou autre, parce que là on a le prix total, mais on ne sait pas
à quoi ça correspond ». Chaque dépense de camion portait déjà son type
(carburant/déjeuner/autre, choisi à la saisie) — jamais additionné par
poste ni montré ensuite. Chaque ligne du report affiche maintenant ce
détail juste en dessous, par exemple « ⛽ Carburant 50 € · 🍴 Déjeuner
20 € », pour un total de 70 €.

**v1.94.8 :** Cobey, sur ce même écran : « faire à cet endroit-là un
total des mêmes items [...] on pourrait savoir pour le conteneur
combien on a dépensé en déjeuner, combien en carburant [...] que ce
soit bien lisible, propre ». Le même détail, mais additionné sur
l'ensemble du container cette fois, juste sous « 🚚 Tournées des
camions » dans l'encart du haut — une ligne par poste, alignée comme
les autres montants. Quand un camion a rempli plusieurs containers le
même jour, chaque poste est réparti dans la même proportion que le
montant déjà affiché, pour que la somme des postes retombe pile sur ce
total.

**v1.94.9 :** Cobey, nouvelle capture d'écran à l'appui — les tournées
s'affichaient dans le désordre (6 septembre, 20, 20, 13, 13…) : « ça
m'a l'air un peu brouillon, je vois pas d'ordre chronologique [...] il
y a un peu trop d'infos. Essaye de me mettre ça bien organisé, avec
une logique ». Deux choses :
- Le tri comparait les dates comme du **texte** (« Dimanche 6 » passait
  après « Dimanche 20 », le "2" étant alphabétiquement avant le "6") —
  jamais un vrai ordre chronologique. Corrigé : tri sur la vraie date.
- Le report des tournées est désormais **regroupé par collecte** : un
  en-tête de date (avec le sous-total du jour), les camions de ce
  jour-là en dessous, sans répéter la date sur chaque carte — moins
  d'infos redondantes, plus facile à parcourir.

**v1.94.10 :** Cobey, sur « X clients de ce container » (le nombre
sous chaque camion) : « ça veut dire quoi [...] je sais pas, il y a
marqué ça ». Vu depuis l'écran du container, « de ce container »
n'apportait rien — la vraie information (sur combien de clients ramassés
ce jour-là seule une partie appartient à ce container) ne comptait que
si le camion avait aussi rempli un autre container. Simplifié : un
camion qui n'a servi que ce container dit juste « X clients ramassés » ;
un camion qui en a aussi ramassé pour un autre dit « X sur Y ramassés ce
jour-là appartiennent à ce container », avec la part d'argent
correspondante juste à côté.

**v1.94.11 :** Cobey, sur l'encart du haut de « Dépenses du
container » : « on va mettre en avant dépenses propres, on va le
remonter au-dessus de tournées des camions [...] c'est vraiment ce
qu'un conteneur va payer tout le temps. Et on va changer son nom, on va
l'appeler dépenses fixes. » Fait : « Dépenses fixes » (loyer,
dédouanement, container, salaires…) passe en premier, avant « Tournées
des camions », dans l'encart du haut et sur l'écran du container.

Deuxième demande, sur le même message : catégoriser la location de
camion et le paiement de chauffeurs externes pendant une tournée, avec
la question « on entre cette donnée pour la collecte ou sur le camion
concerné ? ». Réponse retenue : **sur le camion**, comme carburant et
déjeuner déjà — deux nouvelles catégories dans le même menu, « 🚛
Location camion » et « 🧑 Chauffeur externe ». Ça profite gratuitement de
tout ce qui existe déjà pour carburant/déjeuner : réparti au prorata
quand un camion sert plusieurs containers le même jour, compté dans le
détail par tournée et dans le total du container par poste. Saisir ça
« pour la collecte » (sans camion précis) aurait cassé ce prorata et
n'aurait pas pu s'afficher dans le détail par camion.

**v1.94.12 :** Cobey, sur le nom de la catégorie « Chauffeur externe » :
« il faut préciser que c'est leur paye du jour [...] on paye ces
chauffeurs, ils viennent travailler vos jours et on les paye ». Choix
retenu : **« Paye chauffeur externe »**.

Dans la foulée, deux demandes sur l'affichage : « le détail des
dépenses fixes doit également être au-dessus du report des tournées »,
et « dans la case dépense de ce container, on doit aussi voir le détail
global ». Le détail par poste (🏠 Loyer, 📋 Dédouanement, 📦 Container,
👤 Salaires…) — déjà calculé pour "Tournées des camions" — existe
maintenant aussi pour "Dépenses fixes", et s'affiche sous chacun des
deux totaux : sur l'écran dédié "Dépenses du container" (donc bien
au-dessus de "Report des tournées"), et sur la case résumé "Dépenses de
ce container" de l'écran du container lui-même.

**v1.94.13 :** Cobey, nouvelle capture d'écran — malgré le détail
ajouté en v1.94.12, la LISTE des dépenses fixes (chaque ligne saisie,
avec son bouton Retirer) restait, elle, tout en bas de l'écran, après
le report des tournées : « c tjr en bas ». Toute la section « Dépenses
fixes » — pas seulement son total — est maintenant remontée juste sous
l'encart résumé, avant le report des tournées.

**v1.94.14 :** Cobey, sur le report des tournées : « pour chaque
journée où on voit les dépenses, un bouton [...] quand on clique on
retombe sur la collecte en question, comme ça on peut modifier s'il y a
besoin, au lieu de retourner dans la case des archivages, c'est trop
long ». Chaque en-tête de date porte maintenant un bouton « ✏️
Modifier » qui ouvre directement la collecte de ce jour-là (mêmes
écrans que Dispatch/Clients, pour tout corriger) — et son bouton Retour
ramène pile sur "Dépenses du container", pas sur l'écran Collecte par
défaut ni sur l'Archivage. Même mécanique que le retour à l'Archivage
(v1.92.0), réutilisée pour ce nouveau chemin.

**v1.94.15 :** Cobey : « il faut ajouter pour les dépenses fixes
"chargeur" et le nombre de personnes, car pour les conteneurs on engage
des chargeurs qui viennent travailler [...] des fois il y en a un, des
fois deux, des fois trois. Et on les paye à la journée [...] ou à
l'heure. » Jusque-là saisi en "Autre" avec le nombre écrit à la main
dans la précision (capture d'écran de Cobey à l'appui : « Chargeurs
conteneur 2 personnes »). Nouveau poste dédié « 👷 Chargeur », avec un
champ « Nombre de personnes » qui n'apparaît que pour ce poste-là et
s'affiche juste à côté sur chaque ligne (« 👷 Chargeur · 2 personnes »).
Le tarif jour/heure reste à écrire dans la précision, en texte libre.

**v1.94.16 :** Cobey : « on va rajouter une catégorie course pour tout
ce qui est dépenses de eau, boisson, café, des trucs comme ça. »
Nouveau poste « 🛒 Course » dans le même menu, juste avant « Autre ».

**v1.94.17 :** Cobey, sur la case CONTAINERS du Rapport Financier :
« on va mettre une autre case conteneur Mali et une case conteneur
Sénégal [...] actuellement dans conteneur il y a les deux mélangés
[...] comme on ne gère pas du tout le conteneur Mali, ça va faire des
lignes pour rien. Donc autant tout centraliser dans une case pour le
Mali et bien laisser une bonne visibilité pour le conteneur de
Sénégal. » La case unique "CONTAINERS" devient deux cases, "🇸🇳
CONTAINERS SÉNÉGAL" et "🇲🇱 CONTAINERS MALI", chacune ouvrant la liste
déjà filtrée sur son pays (l'onglet Tous/Dakar/Mali de l'écran reste
disponible pour changer d'avis une fois dedans).

**v1.94.18 :** Cobey : « tu peux enlever le filtre. » Une fois la case
scindée en Sénégal/Mali, l'onglet Tous/Dakar/Mali de l'écran Containers
n'avait plus de raison d'être — retiré. La liste montre toujours ce
que la case cliquée promettait ; le bouton "Voir les containers" du
Bilan (qui n'a pas de case par pays) montre toujours tout.

**v1.94.19 :** Cobey, sur "Course" (v1.94.16, ajoutée aux dépenses
fixes du container) : « il faut la mettre dans la tournée des camions
et pas dans les dépenses fixes, parce que [...] il y en a un camion et
demi via un camion. » Corrigé — Course a été mise au mauvais endroit :
c'est une dépense DU CAMION ce jour-là (comme carburant, déjeuner), pas
une dépense fixe du container. Déplacée dans le menu des dépenses de
camion : elle profite maintenant du même prorata que carburant/déjeuner
quand un camion sert plusieurs containers le même jour ("un camion et
demi" — 1 container entier + une part d'un second), au lieu d'être
comptée en entier sur un seul container.

**v1.94.20 :** Cobey, sur l'écran "Comparer" : « je pouvais pas voir
juste un conteneur seul » — il avait comparé un container avec
lui-même pour contourner ça. Il a demandé un sous-menu dans la case
STATISTIQUES du Rapport Financier : « on va faire deux sous-menus, le
[Comparer] et [...] une autre case qui permette de voir les stats d'un
conteneur [...] les dépenses au fur et à mesure des collectes avec un
graphisme, les dépenses, les gains [...] plusieurs pylônes ».

La case STATISTIQUES ouvre maintenant un sous-menu à deux entrées :
« Comparer » (l'écran existant, inchangé) et « Un container » (nouveau).
Ce dernier propose la liste des containers ; en choisir un affiche un
pylône par collecte qui l'a alimenté, chronologique de gauche à droite,
avec pour chacune deux barres — dépenses de tournée de ce jour-là (même
calcul, même prorata que le report des tournées) et encaissé de ce
jour-là pour les clients de ce container. Les dépenses fixes (loyer,
dédouanement…) n'appartiennent à aucune collecte précise : elles ne
comptent que dans le total du container, pas ici. Rien d'autre pour
l'instant (Cobey : « et après, pas pour l'instant ça »).

**v1.94.31 :** Cobey, même écran, capture à l'appui : « je voudrais
vraiment avoir toutes les dépenses de chaque catégorie [...] les
courses, les loyers, etc. [...] un vrai graphique avec tout ça pour
bien comparer [...] pour faire un vrai bilan. » Finalement, si — une
suite à « et après, pas pour l'instant ça ».

Une nouvelle section « 💸 Dépenses par catégorie » apparaît sous le
graphique par collecte, quand un container est choisi : l'encaissé, les
dépenses totales et le bénéfice réel en résumé, puis deux graphiques en
barres horizontales — un pour les dépenses fixes (loyer, dédouanement,
container, salaires…), un pour les tournées des camions (carburant,
déjeuner, course…) — chacun trié de la plus grosse dépense à la plus
petite, pour repérer le poste qui pèse le plus d'un coup d'œil. Même
détail que "Dépenses de ce container" (Rapport financier), mais en
graphique plutôt qu'en liste, et rapproché de l'encaissé.

**v1.94.32 :** vu telle quelle, Cobey : « je voulais un graphique avec
des pilonne » — les deux graphiques en barres horizontales, refaits en
pylônes verticaux (mêmes valeur au-dessus / barre / icône+libellé en
dessous que le graphique par collecte juste au-dessus), toujours triés
de la plus grosse dépense à la plus petite.

**?** Comparer catégorie par catégorie ENTRE deux containers ou deux
années (pas seulement les regarder un par un) demanderait d'étendre
l'écran "Comparer" existant — pas fait ici, à confirmer avec Cobey si
le besoin se précise à l'usage.

### ~~Audit des exports PDF de toute l'application~~
**Fait le 28/09 (v3.94.21 / v2.10.20).** Cobey : « qui veut me
vérifier dans toute l'application où est-ce qu'il y a des exports PDF.
Voir s'ils sont utiles, s'ils fonctionnent. Et [...] de me faire un
vrai export PDF et ne plus passer par les exports où il faut passer
par imprimer. »

Ce que l'audit a trouvé : Facture, Étiquettes, Devis et Statistiques
étaient déjà de vrais exports directs (html2canvas + jsPDF, faits plus
tôt). Restaient deux exports oubliés dans dct-app.html (un fichier à
part de departs.js, plus ancien) — toujours sur l'ancien
`window.print()` : « Sur iPhone : Partager → Imprimer → Pincer →
Partager → Enregistrer en PDF », et sur PC un simple fichier **.html**
téléchargé, pas même un PDF.
- La **feuille de route** d'un camion (`exportCamionPDF`, écran Vue
  Camion).
- Le **récapitulatif de collecte** complet, tous camions (`exportPDF`,
  bouton "Exporter PDF complet" du sous-onglet Dispatch).

Les deux génèrent maintenant un vrai `.pdf`, via une nouvelle fonction
partagée (`depGenererPDFParBlocs`, dans departs.js, exposée sur
`window` puisque dct-app.html tourne dans un `<script>` séparé). À la
différence d'une facture (toujours courte, réduite pour tenir sur une
page), ces deux documents sont de longueur variable — une tournée de 3
clients ou de 40. Chaque partie (un paquet de quelques clients, un
paquet de lignes de tableau) est donc capturée séparément et empilée
sur autant de pages A4 que nécessaire, sans jamais couper un bloc en
deux.

Trouvé aussi en creusant : le bouton PDF de la feuille de route était
dupliqué sur quatre écrans sans rapport (Nouvelle collecte, Ajouter
client, Fiche client, Administration) — sans effet utile puisqu'il n'a
de sens que sur l'écran d'un camion précis. Retiré de ces quatre
écrans, gardé seulement là où il sert. Et une fonction `genererPDF()`
plus vieille encore, elle aussi sur `window.print()`, n'était appelée
nulle part dans toute l'application — supprimée.

### ~~Planning : la relance ne partait jamais~~
**Fait le 28/09 (v3.94.22 / v2.10.21).** Cobey : « je devais recevoir
une notification push pour les disponibilités du planning [...]
normalement je devais recevoir lundi à 9h, mais j'ai rien reçu ». Le
Worker Cloudflare répondait `rappels: 0` en boucle, même après avoir
rouvert Planning ("c pareil").

Cause : `dct_planning_participants` (le mémo que l'application laisse
à Cloudflare — qui, lui, n'a pas accès à COLLABS) avait été écrit VIDE
une fois, et rien ne le corrigeait plus jamais après. Ça arrivait si
Planning s'affichait avant que COLLABS ait fini de charger depuis
Firebase (course entre les deux) — cette fonction n'écrivant que
lorsque la liste change depuis la dernière fois, un mémo vide écrit une
fois restait vide pour de bon, même une fois COLLABS chargé, tant que
Planning ne se réaffichait pas. Corrigé : elle n'écrit plus jamais un
mémo vide, et les échecs d'écriture (permissions Firebase) sont
maintenant journalisés au lieu de disparaître en silence.

**v1.94.23 :** malgré ce premier correctif, et après avoir vérifié que
"L'équipe" affichait bien tout le monde (Issyaka, Abdoulaye, Samba,
Ibrahima, Boubacar), le Worker répondait toujours `rappels: 0`. Un
deuxième bug, empilé sur le premier : la fonction marquait "déjà
envoyé" **avant** même de savoir si Firebase avait accepté l'écriture
(`set()` est asynchrone) — un échec silencieux (permissions, réseau)
laissait quand même cette marque, et plus rien ne retentait tant que la
page restait ouverte, même une fois la vraie cause corrigée. Elle ne se
marque plus "envoyée" qu'une fois l'écriture confirmée par Firebase ;
un échec redevient visible par un toast au lieu de disparaître.

Diagnostic mené avec Cobey en direct, étape par étape : un test manuel
via "🔔 Relancer" a montré `traites:1` mais `envois/echecs/oublies`
tous à 0 — personne à qui envoyer (Ibrahima et Boubacar n'avaient pas
activé les notifications sur leur propre téléphone). Un test via la
case "Annonce" (qui inclut toujours l'auteur) a confirmé que la
chaîne complète fonctionne bien pour Cobey lui-même. Conclusion :
le système marche, chaque collaborateur doit encore faire l'étape
"Activer" sur son propre téléphone.

**v1.94.24 :** en creusant, Cobey, sur la case Notification (l'écran
qui liste ses messages manuels à toute l'équipe) : « il faudrait
inscrire aussi les rappels automatique[s] envoyés, et à qui ils ont
été envoyés ». Jusqu'ici un rappel automatique de Planning ne laissait
aucune trace consultable dans l'application — seulement une
notification éphémère à Cobey (l'observateur), facile à manquer et
jamais relisible après coup. Le Worker Cloudflare écrit maintenant
chaque rappel automatique (et le résultat final du vendredi) dans la
même liste que les messages manuels, avec les noms des destinataires
en dessous — visuellement distingué par « 🤖 Planning automatique ».
La relance manuelle depuis Planning (le bouton "🔔 Relancer") y est
journalisée elle aussi, pour la même raison.

**Ce fichier fait partie de `cloudflare-worker.js`, pas de
`departs.js` : le correctif ne prend effet qu'après avoir recollé son
contenu dans Cloudflare et cliqué Deploy** (étape 2 de
`CLOUDFLARE-A-FAIRE.md`) — un git push seul ne suffit pas pour ce
fichier-là.

**v1.94.25 :** une fois le rappel automatique visible dans Notification
vérifié, Cobey : « je voulais m'inclure dans les personnes qui
reçoivent, pour vérifier ». Jusqu'ici il n'était jamais destinataire
du VRAI rappel Planning ("Êtes-vous disponible dimanche...") — retiré
des participants dès le début (il n'a pas de disponibilité à donner),
il ne recevait que le résumé texte de l'observateur. Le rappel
automatique (Worker) et la relance manuelle (bouton "🔔 Relancer")
l'ajoutent maintenant toujours en plus des personnes réellement
concernées, pour qu'il constate lui-même l'arrivée de la notification
sur son téléphone — sans jamais déclencher d'envoi quand il n'y a
personne à relancer (pas de fausse alerte "à vérifier" quand tout le
monde a déjà répondu).

**v1.6.0 (cloudflare-worker.js) :** Cobey, capture d'écran du message
« Résultat final envoyé pour dimanche 4 octobre : 2 disponibles, 3
absents » à l'appui : « il ne précise pas qui est là, qui n'est pas là
et qui n'a pas répondu [...] il faut que ce message confirme qui est
là, qui est présent à la collecte, qui n'est pas présent et qui n'a pas
répondu. » Un simple compte ne distinguait pas un "non" assumé d'un
silence auto-marqué absent à jeudi 22h — les deux tombaient dans
"absents" sans dire qui est qui. Le message final (et celui envoyé à
Cobey en observateur) liste maintenant les noms dans trois catégories
séparées : ✅ Présents, ❌ Absents (ont répondu non), 🔇 Sans réponse
(absent d'office, délai dépassé).

**Rappel : ce fichier fait partie de `cloudflare-worker.js`, pas de
`departs.js` — ce correctif ne prend effet qu'après avoir recollé son
contenu dans Cloudflare et cliqué Deploy (étape 2 de
`CLOUDFLARE-A-FAIRE.md`), un git push seul ne suffit pas.**

**v1.6.1 (cloudflare-worker.js), 04/10 :** Eric : « j'ai envoyé une
notif mais j'ai rien reçu » — et Cobey, en vérifiant : « les autres non
plus ». Plus personne ne recevait rien, du jour au lendemain : ouvrir
l'adresse du Worker (voir `CLOUDFLARE-A-FAIRE.md`, étape 5) montrait
`Erreur : connexion Firebase anonyme : 400` — le Worker n'arrivait même
plus à s'identifier auprès de Firebase, donc rien ne pouvait partir
pour personne. L'erreur elle-même ne disait que le code HTTP (« 400 »),
jamais pourquoi — elle fait maintenant remonter la vraie raison donnée
par Google entre parenthèses, pour ne plus avoir à deviner.

**v1.6.2, même jour :** la parenthèse a donné la vraie raison : `API
key not valid. Please pass a valid API key.` Diagnostiqué en direct
avec Cobey, dans la console Google Cloud (pas évidente à trouver : la
clé vit dans le projet Google Cloud **dakar-collecte**, associé au
compte Google de Firebase — pas dans un projet au nom proche
(« dct-collecte ») qui n'a rien à voir, piège dans lequel on est
d'abord tombé). Cause réelle : la clé API utilisée par ce fichier était
la même que celle de l'application (`dct-app.html`/`departs.js`) — une
« Browser key » que Google restreint par défaut aux appels venant d'un
navigateur. Un Worker Cloudflare n'en est pas un (il n'envoie jamais
l'en-tête de site d'origine attendu), donc Google refusait net. Ce
fichier a maintenant sa propre clé, créée exprès dans Google Cloud
Console sans aucune restriction de site (Identity Toolkit API
autorisée, "Restrictions relatives aux applications" sur "Aucun") —
l'application, elle, garde sa clé d'origine, restreinte, inchangée.
Aucune des deux clés n'est un secret (une clé API Firebase identifie
seulement le projet ; toute la sécurité réelle vient des règles
Firebase), mais elles ne jouent plus le même rôle désormais : l'une
pour les navigateurs, l'autre pour tourner sans navigateur.

**Rappel : ce fichier fait partie de `cloudflare-worker.js`, pas de
`departs.js` — ce correctif ne prend effet qu'après avoir recollé son
contenu dans Cloudflare et cliqué Deploy (étape 2 de
`CLOUDFLARE-A-FAIRE.md`), un git push seul ne suffit pas.**

**v1.7.0, même jour — la clé dédiée n'a pas suffi.** Après avoir recollé
la nouvelle clé (deux fois, en vérifiant caractère par caractère), même
erreur. Testée en direct depuis l'extérieur de Cloudflare (requête brute
vers Google) : la clé était en fait parfaitement valide et fonctionnelle
— la cause de la v1.6.2 ne tenait donc pas. La vraie explication :
Google refuse la connexion « anonyme » à Firebase Authentication quand
elle vient d'une infrastructure serveur comme Cloudflare plutôt que d'un
vrai navigateur, quelle que soit la clé utilisée — un garde-fou anti-abus
non documenté clairement, qu'aucun réglage de clé API ne pouvait
contourner.

Correctif définitif : ce fichier n'utilise plus la connexion « anonyme »
(prévue pour un utilisateur humain) mais un **compte de service**
(Service Account) — la méthode que Google prévoit précisément pour un
serveur. Deux nouvelles variables Cloudflare, `FIREBASE_CLIENT_EMAIL` et
`FIREBASE_PRIVATE_KEY`, obtenues depuis Firebase (Paramètres du projet →
Comptes de service → Générer une nouvelle clé privée — voir
`CLOUDFLARE-A-FAIRE.md`). Le fichier signe lui-même un jeton (JWT, en
RS256, avec `crypto.subtle`, sans bibliothèque) échangé contre un vrai
jeton d'accès Google — vérifié avant livraison par un test direct
(signature + échange réel auprès de Google, avec une fausse identité :
la réponse `invalid_grant` confirme que la construction du jeton est
correcte, seule l'identité elle-même n'existait pas).

**Rappel : ce fichier fait partie de `cloudflare-worker.js`, pas de
`departs.js` — ce correctif ne prend effet qu'après avoir recollé son
contenu dans Cloudflare, réglé les deux nouvelles variables et cliqué
Deploy (étapes 2 et 3 de `CLOUDFLARE-A-FAIRE.md`), un git push seul ne
suffit pas.**

**v1.7.1, même jour — dernier réglage.** Après avoir mis les deux
nouvelles variables et redéployé : le Worker arrivait enfin à
s'authentifier (plus d'erreur de connexion), mais la lecture dans
Firebase échouait avec `401`. Cause : le périmètre (scope) demandé pour
le jeton (`firebase.database` seul) était trop étroit — ajouté
`userinfo.email`, comme le fait toujours le SDK Firebase Admin officiel
pour ce même usage. **Confirmé résolu par Eric** : le message envoyé le
matin même (resté coincé dans la file d'attente tout ce temps) est
arrivé dès que ce correctif a été déployé — notifications de nouveau
fonctionnelles pour toute l'équipe.

**Rappel : ce fichier fait partie de `cloudflare-worker.js`, pas de
`departs.js` — tout correctif ici ne prend effet qu'après l'avoir
recollé dans Cloudflare et cliqué Deploy (`CLOUDFLARE-A-FAIRE.md`), un
git push seul ne suffit pas.**

### ~~Statistiques : par conteneur, en plus de par année~~
**Fait le 27/09 (v2.10.0).** Cobey, capture d'écran des Statistiques à
l'appui : « je trouve ça pas trop lisible et pas trop parlant. On va
plutôt faire des stats par rapport à des conteneurs, c'est-à-dire des
statistiques par conteneur et par rapport à chaque collaborateur. On
pourra aussi faire des statistiques à l'année ». Proposition validée
(« Ok ») après description du plan : bandeau **Par année / Par
conteneur** en haut de l'écran, chaque axe garde sa propre place en
mémoire en passant de l'un à l'autre.

- **Par conteneur** (nouveau) : liste des conteneurs (Chargement DKR,
  Chargement BMK…) avec leur nombre de clients ; on en choisit un et le
  classement des collaborateurs ne compte que SES clients — quelle que
  soit la date de leur inscription, de leur versement ou de leur
  validation. Contrairement au filtre par année (qui regarde la date de
  chaque évènement), un conteneur regroupe des clients : tout ce qui les
  concerne compte, un point c'est tout.
- **Par année** (inchangé dans le fond) : mêmes chiffres qu'avant.
- **Les cartes**, dans les deux modes, sont désormais regroupées en 3
  blocs au lieu d'une seule ligne en vrac : 👤 Clients (inscrits, dont
  Mali) · 💰 Argent (apporté vs encaissé) · 🚛 Terrain (colis validés,
  jours de collecte, tournée moyenne).
- **Export PDF** : « faudrait un bouton pour exporter en pdf » — bouton
  📄 PDF dans l'en-tête, exporte le classement affiché à l'écran (même
  mode, même année/mois ou conteneur).

  **v1.94.1 :** Cobey : « ça ne va pas très bien quand j'appuie [...]
  ça ne fait rien. Je veux un bouton qui permet de l'exporter en pdf
  directement sans avoir besoin d'imprimer autre chose ». La première
  version ouvrait une page à imprimer soi-même (Partager → Imprimer →
  Enregistrer en PDF) — déjà abandonné une fois pour les factures pour
  la même raison. Remplacé par html2canvas + jsPDF (comme la facture,
  les étiquettes) : un vrai fichier .pdf se télécharge directement, sans
  étape intermédiaire.

  **v1.94.2 :** Cobey : « il faut revoir le système de classement des
  statistiques [...] c'est le client apporté. Le client encaissé, un
  collaborateur peut avoir un gros chiffre, mais en fait c'est juste de
  la ramasse — il va ramasser l'argent. Le plus important, c'est le
  client qui sont ainsi apportés ». Le classement était trié par argent
  encaissé — ça récompensait celui qui fait la tournée de collecte sur
  le terrain, pas forcément celui qui a démarché le client (le vrai
  travail commercial). Trié désormais par nombre de clients apportés
  d'abord ; à égalité, la valeur de ces clients départage, puis
  l'encaissé en tout dernier recours.

  **v1.94.3 :** en vérifiant ce classement avec Issyaka, Cobey a relevé
  un écart sur « jours de collecte » (Abdoulaye : « a tourné 3 week-ends
  sur 4 », le classement n'en montrait que 2). Fausse piste corrigée en
  route : l'enregistrement d'un client au dépôt direct n'est PAS une
  tournée de collecte (Cobey : « c'est l'enregistrement d'un client, là
  on parle vraiment de tournée de collecte ») — aucun changement de
  code là-dessus, juste un commentaire pour ne pas s'y reprendre deux
  fois.

  **v1.94.4 — la vraie cause :** Cobey : « tu dois aussi vérifier si son
  nom apparaît dans les camions [...] le chauffeur, par exemple, ne
  valide pas le bouton sur l'application, mais si son nom est inscrit
  dans les camions, c'est qu'il a travaillé ». Un camion porte le nom de
  son équipage (« Samba + Issyaka », choisi à la création) — un
  collaborateur qui conduit sans jamais valider lui-même un colis
  restait invisible de « jours de collecte » et « tournée moyenne ».
  Compte désormais aussi cette journée dès que son nom figure dans un
  camion ayant ramené au moins un client du conteneur (ou de la
  période) suivi — sans toucher « colis validés », qui reste les vraies
  validations.

  **v1.94.5 :** Cobey : « comment faire pour vérifier ses collectes du
  container ? [...] ce qu'il faudrait faire, à côté du nombre de
  collectes que chaque collaborateur a fait, mettre la date des jours
  de collecte qui ont été faits ». Les dates elles-mêmes s'affichent
  maintenant entre parenthèses juste après le nombre (« 3 jours de
  collecte (30/08, 06/09, 13/09) ») — sur l'écran comme dans le PDF —
  pour vérifier soi-même quels jours précis sont comptés, sans
  aller-retour.

  **v1.94.6 :** en creusant l'écart sur le Mali, Cobey a compris tout
  seul et demandé la correction : « c'est les stat du container
  Sénégal, ça comprend pas les clients Mali, faut différencier [...]
  enlève du coup client Mali des Stat du container Sénégal, et
  inversement pour les container de Mali ». Dans un conteneur, tous les
  clients partagent le même pays — le sous-compte Mali y est donc
  toujours à 0 ou à 100 %, jamais informatif. Retiré en mode Par
  conteneur (écran + PDF), gardé en mode Par année (qui mélange les
  deux pays sur toute la période, là il a un sens).

### ~~« Collecté » et « ramassé » — deux mots pour deux choses différentes~~
**Fait le 27/09 (v3.94.0 / v2.9.4).** Cobey, capture d'écran de l'écran
Camion à l'appui : « c'est pas trop compréhensible, au niveau des
chiffres. Il y a marqué collecté, mais ramassé, je sais pas, c'est un
peu bizarre » puis « il faudrait un total facturé et un total qu'ils
ont collecté, quoi. Parce que collecter, c'est le vrai argent qu'ils
ont encaissé. Il y a un prix qui sert à rien, j'ai l'impression ».

Le mot « Collecté » servait à deux choses très différentes sur le même
écran : la valeur des colis déjà ramassés (qu'ils soient payés ou non)
d'un côté, l'argent réellement encaissé de l'autre — d'où la confusion.
Corrigé partout (écran Camion, Suivi financier global, listes de
camions, PDF, bouton sur la carte client) :
- **📋 Facturé** = valeur des clients déjà ramassés (ex-« Collecté »,
  ex-« X € collecté » dans les listes) ;
- **⏳ Restant à ramasser** = ce qu'il reste à ramasser, en valeur
  (ex-« Restant ») ;
- **✅ Collecté** = l'argent réellement reçu — c'est maintenant le
  *seul* endroit où ce mot apparaît (ex-« Encaissé auprès des
  clients ») ;
- **✅ Ramassé — X €** sur la carte d'un client déjà passé (ex-« Collecté
  — X € »).

« Encore dû par les clients ramassés » ne change pas, déjà clair.

### ~~« Livraison à Dakar » — trop précis pour rester clair~~
**Fait le 29/09 (v2.10.29 / v3.94.30).** Cobey, capture d'écran de la
fiche client à l'appui : « au niveau de la mention livraison à Dakar,
il faudrait la modifier parce que ça peut paraître flou. Parce que
comme il y a des livraisons un peu partout, ça peut être confondu.
Donc on va juste mettre livraison. »

« Livraison à Dakar » devient « Livraison » partout où la mention
apparaissait : fiche client (section et question), fiche de dépôt et de
France & Europe, caisse du container, facture (interne et lien public
WhatsApp), devis, historique de fiche (« a activé/désactivé la
livraison »). `livraisonDakar` reste le nom du champ en base — seul le
texte affiché change.

### ~~Le nom du collaborateur sur chaque photo~~
**Fait le 27/09 (v2.9.3).** Cobey : « à côté de la photo que les
collaborateurs prennent pour chaque client, c'est possible de mettre le
nom de la personne qui a pris la photo ? ». Le nom était déjà enregistré
à la prise, jamais affiché : il apparaît maintenant sous chaque
vignette (fiche client et accès rapide depuis un container), et dans la
photo agrandie en plein écran. Une photo prise avant cet ajout, sans
nom enregistré, n'affiche que la date, comme avant.

### ~~Le bouton carte, aussi dans Suivi~~
**Fait le 27/09 (v3.93.4 / v2.9.2).** Cobey : « dans le suivi des
collectes par camion, ce serait bien de mettre le même bouton de trajet
de carte [...] puisque là, pour voir la carte, je suis obligé de
ressortir, aller dans la collecte et aller dans le camion ». Le bouton
« 🗺️ Voir le trajet de ce camion », jusque-là seulement dans Dispatch >
Camion, apparaît maintenant aussi dans l'onglet Suivi, sur la fiche de
chaque camion — la même carte, sans repasser par Dispatch.

### ~~Carré Départ~~
**Fait le 24/09, puis déplacé le même jour (v1.56.0 → v1.59.0).**

Le carré Départ est montré aux clients : plus aucun montant total n'y
figure. Ni le « € COLIS » en haut, ni l'encart Caisse, ni les chiffres
sur les cartes de containers (Départ comme Archivage). Restent le prix
de chaque colis sur la ligne du client, et les pastilles Payés / Non
payés, qui n'affichent pas d'euros.

Tout l'argent vit maintenant dans **Rapport financier > Containers**,
réservé à la direction :
- le cumul de tous les containers, colis et livraison séparés ;
- puis container par container, avec bordure rouge s'il reste à
  encaisser, verte si tout est soldé ;
- en ouvrant un container, l'encart Caisse complet, et les deux cases
  RESTE DÛ qui déplient la liste nominative des retardataires, avec leur
  numéro de téléphone. C'est le seul écran où un nom de client côtoie un
  montant restant.

Les deux caisses n'ont jamais été mélangées : la livraison a la sienne
depuis la v1.19.22.

### ~~Lenteur, et les boutons qui ne répondent pas~~
**Fait le 24/09 (v3.78.0 / v1.81.0).** Même cause pour les deux.

L'application écoutait Firebase sur `dct` tout entier — et le fil
d'Activité vit sous `dct`. Chaque geste de chaque collaborateur y écrit
une ligne, et cette écriture réveillait tout le monde : l'appli
recopiait en entier l'annuaire des clients, puis redessinait l'écran de
fond en comble, pour des données rigoureusement identiques.

Trois corrections :

1. **On ne refait le travail que si quelque chose a bougé.** Sur vingt
   lignes d'Activité sans aucun changement de données, l'écran était
   redessiné vingt fois ; il ne l'est plus qu'une. Le fil d'Activité,
   lui, continue de suivre.
2. **Le garde-doigt.** Un redessin qui tombe entre le moment où le doigt
   touche et celui où il se lève détruit le bouton visé : le navigateur
   n'émet aucun clic, et on a l'impression d'appuyer dans le vide
   (retour de Cobey et des collaborateurs du 24/09). La synchronisation
   attend maintenant que l'écran soit libre, puis rattrape son redessin.
3. **La fiche et la facture ouvertes se rafraîchissent seules.** Un prix
   changé depuis un autre téléphone s'affichait seulement après avoir
   refermé puis rouvert la fiche.

### ~~Suivi du colis~~
**Fait le 24/09 (v1.82.0).** La frise « Suivi de votre colis », sur la
facture envoyée au client, ne porte plus une date à chaque étape.

- L'**arrivée estimée au port de Dakar** s'affiche en clair, dans un
  encadré sous le titre de la frise. C'est la question qu'on nous pose :
  elle n'est plus cachée.
- Les deux seules dates qui comptent pour le client — l'arrivée au port
  et l'arrivée au dépôt — sont pliées derrière un petit bouton
  « 📅 Voir la date ». Les autres étapes n'en portent plus du tout.
- La date d'arrivée estimée vient du container (« Arrivée prévue »),
  déjà saisie à sa création.

Répercuté dans `facture.html`, la page publique autonome, qui reprend la
même mise en page.

**v1.94.36 (01/10) :** Cobey, capture d'écran à l'appui : « le statut
de ce conteneur, il est en train de naviguer, il n'est pas encore
arrivé à Dakar. Mais là, étape en cours, il est sur arrivée à Dakar. Il
n'y a pas un souci ? » — oui : « En cours de navigation » est une
phase qui dure, pas un événement ponctuel comme les autres. La cocher
voulait dire « terminée, passons à la suite » : l'étape SUIVANTE
(Arrivée au port) s'affichait alors « Étape en cours » alors que le
bateau est encore en mer.

Corrigé : tant que « En cours de navigation » est la dernière étape
cochée, c'est elle qui porte « Étape en cours » (avec son icône bateau,
pas une coche verte) — « Arrivée au port » ne passe « en cours » que le
jour où Issyaka la coche à son tour. Corrigé aux deux endroits
(departs.js et facture.html).

**v2.20.45 (12/10) — le message de rappel WhatsApp (avant ramasse)
demande maintenant une confirmation.** Un modèle de message proposé sur
le groupe WhatsApp de l'équipe (« un truc du genre par exemple »),
relayé par Cobey : remplace le texte envoyé par les boutons « 💬
WhatsApp » / « 📋 Copier » posés sur chaque carte client d'une tournée
(v1.20.29, `_depTexteMessageRelance`). Une ligne en plus demande au
client de confirmer la bonne réception du message, pour valider sa
ramasse — avant, le message ne demandait qu'une préparation silencieuse
du colis, sans jamais savoir si le client l'avait seulement vu. Le
créneau (matinée/après-midi) continue de varier selon l'heure
programmée pour CE client précis sur la tournée — plusieurs clients du
même camion reçoivent donc toujours des horaires différents, comme
avant.

---

## 2 bis · France & Europe

### ~~Chauffeur externe : la photo du colis ne s'enregistrait pas~~
**Fait le 04/10 (v3.95.3 / departs.js).** Cobey : « quand je vais sur le
camion du chauffeur externe et que je veux valider le colis [...]
j'appuie sur ramasser. Après, il me demande de faire une photo [...] et
quand j'enregistre, elle ne s'ajoute pas [...] à la fiche du client. »

Cause : l'écran "Valider" (`depOuvrirValidation`/`depValiderConfirmer`,
commun à la Collecte Paris et à France & Europe depuis le 19/09) écrivait
toujours la photo du colis sous `dct_photos_colis/<id>` — le nœud Dakar
— quel que soit le client. Or la fiche d'un client France lit ses photos
sous `france_photos/<id>` (voir `_depChargerPhotos`, et `chauffeur.html`
qui fait déjà bien la distinction) : la photo partait donc à chaque fois
au mauvais endroit, invisible ensuite sur la fiche. Même bug sur le
rechargement automatique (une photo déjà prise par le chauffeur externe
via `chauffeur.html` avant que le bureau ouvre "Valider" — v1.20.22 —
cherchait elle aussi au mauvais endroit). Les deux écritures distinguent
maintenant le nœud selon le client, exactement comme le fait déjà
`chauffeur.html` de son côté.

### ~~Chauffeur externe : "Non ramassé" ne libérait jamais le client~~
**Fait le 04/10 (v3.95.2).** Cobey, capture d'écran de l'écran
"Chauffeur externe" (Dispatch → camion) à l'appui : « quand un client
annule, on peut appuyer que sur non ramassé. Et du coup, il faudrait
qu'on ait un bouton annulé et que le client revienne dans la liste des
clients à planifier pour les tourner [...] si je mets non ramassé, il
me dit qu'il reste dans la collecte, mais après, il reste sur
planifier. »

"Non ramassé" reste inchangé — volontaire : le client reste dans CE
camion, pour retenter plus tard le même jour. Un nouveau bouton (voir
v3.95.3 ci-dessous pour sa forme définitive) retire le client de cette
collecte entièrement (camion, affectation) et remet son statut à
"attente" — le même état qu'un client jamais encore planifié, qui le
fait réapparaître dans "Clients disponibles à ajouter" de n'importe
quelle tournée future.

Jamais le statut `annule` : ce nom est déjà pris, côté "poste" interne
(l'autre écran chauffeur, avec ses motifs "Non ramassé"), par un état
qui sort définitivement le client du circuit — l'inverse de ce qui est
demandé ici. Pas touché à ce deuxième écran ni à `chauffeur.html` (la
page du vrai chauffeur externe, par code) : Cobey a montré l'écran de
Dispatch, réservé au bureau/direction — reporter un client à une
future tournée reste une décision du bureau, pas du chauffeur sur le
terrain.

**v3.95.3, même semaine — même interface que la Collecte.** Cobey : « le
parcours France-Europe [...] il faut que ça soit pareil que le parcours
de la collecte. Pareil en termes de photos, en termes de prise de
photos, en termes de prise de ramasse ou non annulée. Il faut que ce
soit exactement pareil parce que là aussi, je ne peux pas modifier
certaines choses, je n'ai pas les mêmes accès au même endroit. » Puis,
précisé : chaque parcours garde sa propre logique, seule l'interface
doit s'aligner sur le modèle de `renderCamion` (Dakar).

La rangée de boutons d'un client en attente reprend exactement la
disposition de Dakar : « 📦 Valider — X € » en large, « ❌ » et « ⋯ » en
icônes (mêmes classes CSS `.route-action-validate/-refuse/-more`, déjà
utilisées côté Dakar). Le lien discret « Le client a annulé » devient
un vrai bouton « ⋯ », avec le même enchaînement en deux temps que
Dakar (menu, puis confirmation) — seule l'exécution reste propre à
France (retour au vivier "attente"), pas celle de Dakar (simple
marqueur réversible dans le camion, voir plus haut) : les deux
parcours gardent chacun leur approche, seule l'interface est commune.

### ~~La fiche du client, différente entre France & Europe et la Collecte~~
**Fait le 07/10 (v2.20.28 / departs.js).** Cobey, deux captures à
l'appui (fiche « Mme Hauck » côté France & Europe, fiche « Masamba
Mbaye » côté Collecte) : « quand je vais dans le conteneur, en cliquant
sur un client que je collecte et un client quand je départ, c'est pas
du tout la même interface. Il faut tout remettre comme [...] le
parcours collecte. » Puis, pour fixer l'ampleur du chantier : « j'ai
besoin qu'elle soit exactement à l'identique que la collecte, le même
parcours, les mêmes interfaces, la même logique, jusqu'à l'arrivée du
client dans le conteneur [...] chacun a son côté [...] la seule chose
qui va changer, c'est que France on inscrit les clients avant la
collecte, et que pour la collecte on inscrit la collecte avant les
clients. »

La fiche d'un client France & Europe vivait sur son propre écran natif
(`s-france-client` / `_renderFicheFrance`) : pas de Versement/Acompte/
Reste à payer, photos et notes seulement accessibles via un bouton qui
changeait d'écran — alors que la fiche Collecte/Dépôt direct
(`depRenderFicheLecture`) a déjà les deux, en cartes directement sur la
fiche. `ouvrirFicheFrance()` ouvre maintenant ce même écran partagé
(déjà commun à la Collecte et au Dépôt direct) avec les données France
& Europe, au lieu de l'écran natif — qui reste en place mais n'est plus
utilisé pour la consultation. Même principe que l'écran « Valider »
(déjà partagé) : chaque parcours garde ses propres données derrière
(`franceData.clients` pour l'un, les collectes Dakar pour l'autre),
seul l'écran et son comportement sont désormais communs — y compris
l'écriture d'une note, l'ajout d'une photo (sous `france_photos/`,
jamais `dct_photos_colis/`) ou d'un versement/acompte depuis cette
fiche, qui vont bien sous `france/clients/<id>`.

Premier chantier d'une revue complète du parcours France & Europe,
écran par écran, pour l'aligner sur celui de la Collecte jusqu'à
l'arrivée du client dans le conteneur — la seule différence qui reste
volontaire étant l'ordre d'inscription (client avant la collecte côté
France, collecte avant le client côté Collecte).

### ~~"Nouvelle collecte" France & Europe, différente de celle de la Collecte~~
**Fait le 07/10 (v3.95.4).** Suite de la revue écran par écran demandée
par Cobey ci-dessus. Confirmé explicitement : « on touche rien à
parcours collecte, on met France Europe comme parcours collecte » —
l'écran natif `s-new`/`creerCollecte` de la Collecte Dakar n'est pas
modifié d'un seul caractère.

« Nouvelle collecte » côté France & Europe n'était qu'une petite
fenêtre avec une date brute à taper et un statut (En cours/À venir) à
choisir soi-même — alors que la Collecte a un vrai écran guidé : les
prochains dimanches en un clic, une case « Jour exceptionnel » avec sa
propre date, et le statut calculé tout seul selon la semaine en cours.
France & Europe a maintenant son propre écran (`s-new-france`), construit
sur le même gabarit (mêmes classes `sunday-grid`/`toggle-wrap`,
`buildSundaysFrance`/`toggleExcepFrance` recopiant exactement la logique
de `buildSundays`/`toggleExcep`), avec la même garde contre les doublons
de date et le même calcul automatique du statut — plus de menu à choisir
à la main. La seule suite propre à France & Europe, gardée telle
qu'avant : une fois la collecte créée, on enchaîne directement sur le
choix des clients à y mettre (le vivier existe déjà, contrairement à la
Collecte où les clients sont inscrits après coup).

### ~~Confirmations France & Europe : popups natifs au lieu des fenêtres habillées~~
**Fait le 07/10 (v3.95.5).** Suite de la même revue. Pour supprimer une
collecte ou valider un dispatch, la Collecte utilise ses fenêtres
habillées (`modal-del-collecte`, `modal-dispatch-invalid`/`-confirm`) —
France & Europe utilisait à la place les popups basiques du navigateur
(`confirm()`/`alert()`) aux mêmes endroits. France & Europe a maintenant
ses propres fenêtres, construites sur le même gabarit
(`modal-del-collecte-fr`, `modal-dispatch-invalid-fr`/`-confirm-fr`) :
même emoji, même titre, mêmes boutons. « Annuler la validation du
dispatch » n'a plus de confirmation du tout, comme côté Collecte
(`annulerValidationDispatch` n'en a jamais eu). Les écrans natifs de la
Collecte n'ont pas été touchés.

### ~~Bouton "📷 Photos" en trop sur les cartes clients France & Europe~~
**Fait le 07/10 (v3.95.5).** Cobey : « la gestion de photo doit être la
même, possibilité de mettre des photos au même moment que dans le
parcours collecte, à l'inscription, à la ramasse, avec les chauffeurs
externe, vraiment pareil. » Vérifié : les 3 moments où une photo se
prend (ramassage, fiche du client, chauffeur externe) sont déjà
identiques des deux côtés. Mais France & Europe avait un 4ᵉ moyen que la
Collecte n'a pas du tout : un bouton « 📷 Photos » directement sur les
cartes clients des listes (vivier, récapitulatif de tournée), utilisable
à tout moment. Confirmé par Cobey : retiré de ces deux listes pour que
ce soit « vraiment pareil » — il ne reste que les 3 moments communs aux
deux parcours.

### ~~L'écran d'une collecte France & Europe sans récap par collaborateur~~
**Fait le 07/10 (v3.95.6).** Suite de la même revue. Côté Collecte,
l'onglet « Clients » d'une collecte ouverte montre d'abord qui a inscrit
combien de clients et pour quel montant (cartes `collab-grid`, une par
collaborateur). France & Europe n'avait rien d'équivalent sur l'écran
d'une collecte ouverte — juste le suivi financier global et les camions.

Cobey a précisé en cours de route que Danny Diop (partenaire ramassage)
n'intervient plus — les ramasses se font désormais par DCT ou par des
chauffeurs externes directement, ce qui simplifie la comparaison : le
système des « tournées » préparées par Danny (écrans à part, pas revus
ici) n'est plus la préoccupation principale.

Plutôt qu'une reconstruction complète de l'écran France en 4 onglets
séparés comme la Collecte (Clients/Dispatch/Finance/Carte) — plus gros
chantier, plus risqué sur un écran qui marche déjà bien — Cobey a choisi
l'option plus ciblée : le même récap par collaborateur (mêmes cartes
`collab-grid`/`collab-card`) ajouté sur l'écran actuel d'une collecte
France & Europe, juste après le suivi financier global. Compte les
clients de CETTE collecte uniquement (pas tout le vivier), groupés par
`creePar` (qui a inscrit la fiche) — l'équivalent du champ `by` côté
Collecte.

### ~~Impossible de supprimer une fiche France & Europe déjà engagée~~
**Fait le 08/10 (v2.20.29 / departs.js).** Cobey : « un client France &
Europe, quand il est placé dans un conteneur, dans la case départ, ou
quand je le détache même après que je le mets dans le dépôt,
contrairement au parcours client, ce client-là je ne peux pas le
supprimer. Par exemple, j'ai fait un client test, je vais le supprimer,
je ne peux pas. »

Deux causes, les deux réglées :
1. Le bouton « 🗑️ Supprimer cette fiche » vivait sur l'ancien écran natif
   France (`_renderFicheFrance`), devenu inaccessible le 07/10 quand la
   fiche s'est mise à partager l'écran de la Collecte
   (`depRenderFicheLecture`, voir plus haut) — le bouton a disparu avec
   lui. Revenu sur ce nouvel écran partagé, avec sa propre fenêtre
   habillée (`modal-delete-fr`) au lieu d'un `confirm()` natif.
2. La fiche France refusait la suppression dès que le colis n'était
   plus « en attente » (« Impossible : le colis est déjà engagé ») —
   un garde-fou qui n'a pas d'équivalent côté Collecte : `confirmDelete`
   y supprime un client sans aucune condition sur son statut, même déjà
   affecté à un camion. Retiré côté France pour que ce soit vraiment
   pareil ; la suppression retire aussi le client du camion/de la
   collecte où il se trouvait, comme le fait `confirmDelete`.

### ~~Frais de ramassage, pour les clients France & Europe hors Île-de-France~~
**Fait le 08/10 (v2.20.30 / v3.95.7).** Cobey : « pour les clients
France-Europe, on voudrait [...] un endroit pour mettre le prix du
ramassage. Parce qu'en fait, le ramassage en Île-de-France est gratuit,
mais le ramassage pour les autres villes en France, c'est payant. » Puis :
« et du coup le mettre additionnellement dans les factures avec tout ce
qui s'ensuit, logique. »

Nouveau champ « Frais de ramassage (€) » sur le formulaire d'inscription
France & Europe (`fa-ramassage`), stocké à part (`c.prixRamassage`) —
jamais fondu dans le prix du colis (`c.prix`), pour ne rien perdre si le
détail des colis est recalculé plus tard. Ajouté partout où ça compte,
comme demandé :
- **Fiche** et **facture** : ligne « Frais de ramassage » dédiée, en plus
  du prix du colis — le libellé du total passe à « Total (colis +
  ramassage) » sur la facture quand il y en a.
- **Reste à payer / déjà encaissé** (`depCalculerPaiement`, utilisé par
  la fiche et la facture) : inclut désormais les frais de ramassage —
  payés en même temps que le colis, par le même client, contrairement à
  la livraison à Dakar qui garde sa propre caisse séparée.
- **Totaux de la collecte** (suivi financier global, récap par
  collaborateur, sélections du vivier) : `_frPrixClient`/`_totalPrix`
  les comptent aussi.
- **Écran "Valider" (ramassage)** : attention particulière ici — le prix
  affiché/modifiable reste volontairement celui du COLIS SEUL ; les
  frais de ramassage ne sont qu'indiqués à côté, à titre d'info. Les
  fondre dans le champ modifiable aurait risqué de les écrire dans
  `c.prix` dès qu'un collaborateur rouvre ce prix sans le changer — et de
  les doubler au calcul suivant. La modale « Confirmer avant la facture »
  montre quand même le vrai total (colis + ramassage).

Île-de-France n'entre jamais dans ce calcul : ces codes postaux sont déjà
exclus de France & Europe à l'inscription (`zoneDepuisCP`, « à créer dans
une collecte Paris ») — c'est déjà là que le ramassage est gratuit.

**Suite, le 09/10 (v2.20.36) — même champ, pour les devis.** Cobey :
« il faudrait rajouter la case frais de ramassage pour les devis. Car il
y a des clients où on peut faire des devis qui habitent [en France].
Pour ceux qui habitent en Île-de-France, on mettra 0. Et pour ceux qui
habitent hors Île-de-France, on pourra mettre un prix. »

Un devis n'a pas encore de parcours fixé (Collecte, Dépôt direct ou
France & Europe — ce choix ne se fait qu'à la validation, voir
`depDevisValiderVers`) : le nouveau champ « Frais de ramassage (€) »
(`devis-f-ramassage`) est donc toujours disponible sur le formulaire du
devis, stocké à part (`prixRamassage`, jamais mélangé au montant colis)
comme pour une fiche France & Europe. Affiché sur le document du devis
(ligne dédiée + inclus dans le « TOTAL À PAYER », même principe que la
livraison) et sur sa carte dans la liste (« + 25 € ramassage »). S'il est
rempli puis que le devis est validé vers **France & Europe**, le montant
suit automatiquement dans `fa-ramassage` ; ignoré sans dégât si validé
vers Collecte ou Dépôt direct (ces parcours n'ont pas ce champ).

**Fait le 09/10 (v2.20.31) — la ligne n'apparaissait pas sur une fiche
déjà engagée.** Cobey : « je crois que le ramassage France-Europe ne
s'inscrit pas sur la facture. Je viens de faire un test avec un client
France-Europe dans le conteneur, dans la case départ. Et en regardant la
facture, je vois un reste à payer à 10 euros que j'ai mis, mais je ne
vois pas la ligne [...] qui détaille le ramassage. »

Cause plus large que le seul ramassage : **modifier** une fiche France &
Europe plus ancienne, jamais passée par le choix du pays de destination
(`_frClientPaysChoisi`), échouait intégralement et silencieusement —
pas seulement les frais de ramassage, tout l'enregistrement restait sans
effet, sans message clair. `modifierClientFrance` dit pourtant lui-même
dans son propre commentaire « pas de modale forcée en modification,
juste le badge » — mais la garde posée sur `saveClientFrance` (« le pays
de destination doit être choisi avant d'enregistrer ») bloquait quand
même, sans distinguer une inscription d'une modification. Désormais
cette garde ne s'applique plus qu'à une vraie nouvelle inscription ; en
modification, le pays déjà enregistré est conservé tel quel (jamais
écrasé par du vide) même s'il n'est pas re-choisi.

**Fait le 09/10 (v2.20.32) — toujours absent sur la facture PUBLIQUE.**
Cobey, capture à l'appui, sur la facture ouverte depuis le lien/QR
public (`facture.html`, pas l'écran interne de l'appli) : « ça marche
toujours pas [...] j'ai bien 15 euros qui reste à facturer, mais je
n'ai pas de ligne qui stipule le frais de ramassage pour France Europe. »

`facture.html` est une page à part, **sans dépendance à departs.js** —
elle duplique volontairement `depRenderFacturePublique()` et
`depCalculerPaiement()` (le fichier le dit lui-même : « tout futur
changement visuel de la facture doit être répercuté aux DEUX
endroits »). Le premier correctif n'avait touché que departs.js (l'écran
interne) ; cette page-ci, elle, continuait d'ignorer `prixRamassage`
dans son propre calcul ET son propre affichage, d'où l'écart entre le
« Reste à payer » (parfois juste) et un « TOTAL »/« Sous-total colis »
resté bloqué sur le seul colis — 0 € sur la capture de Cobey, alors que
15 € étaient dus. Même correctif appliqué aux deux endroits cette fois :
`depCalculerPaiement` (dans `facture.html`) inclut désormais
`prixRamassage`, et `depRenderFacturePublique` (dans `departs.js` ET
`facture.html`) ajoute la ligne « Frais de ramassage » au tableau et au
total — jamais à part comme la livraison, puisque payés par le même
client au même moment que le colis.

### ~~Scanner un QR code de colis ouvrait la facture, pas la fiche~~
**Fait le 09/10 (v2.20.32).** Cobey : « on avait fait un QR code pour
Mamadou Niass, pour qu'il puisse scanner et faire de la facturation
[...] on laisse le QR code de Mamadou Niass comme tel, on ne le touche
pas. Mais le QR code dans la partie des CT, en scannant aujourd'hui, on
ne tombe que sur la facture. Il faudrait plutôt qu'on puisse atterrir
sur la modification du client pour ajouter des photos ou modifier les
informations [...] pour retrouver un client alors qu'on a le colis
devant nous avec le QR code, on est obligé d'aller rechercher [...]
c'est plus long. »

Le scanner interne de l'appli (icône « QR CODE » de l'accueil →
`depOuvrirScanQR`, écran `s-dep-scan`, caméra + décodage `jsQR`) décode
le même jeton opaque que l'étiquette imprime (`DCTQR1:...`, voir
`_depTokenQR`/`_depDecoderTokenQR`) mais ouvrait ensuite
`depOuvrirFacture`/`depOuvrirFactureFrance`. Ouvre désormais la FICHE du
client (`depOuvrirFicheClient`/`depOuvrirFicheDepot`/`ouvrirFicheFrance`
selon la source) — avec « Modifier la fiche » et « Ajouter une photo »
directement accessibles — exactement ce qui était recherché. `mamadou.html` (la page dédiée
du partenaire, avec son propre scanner et son propre décodage du même
format de jeton) n'a pas été touchée, comme demandé : c'est un fichier
entièrement séparé, pas affecté par ce changement.

**Suite, le 09/10 (v2.20.35), après test sur un client France & Europe.**
Cobey : « je tombe bien sur sa modification de fiche. Par contre, quand
j'appuie en retour, je me retrouve dans la case France-Europe. Il
faudrait plutôt que je me retrouve [...] dans la case départ, comme ça
je peux retrouver le client facilement. Et ainsi modifier également la
facture parce que là en fait je peux pas modifier la facture. »

La fiche partagée (`ouvrirFicheFrance`) lit `_depFicheFranceRetour` pour
savoir où renvoyer le bouton « Retour » — jamais posé par le scanner
avant ce correctif, d'où le repli par défaut vers le hub France &
Europe (`s-france`), qui n'a pas de bouton « Facture ». Le scanner pose
désormais `_depFicheFranceRetour` vers le départ (ou le Dépôt) où le
colis est déjà placé, exactement comme un clic normal depuis l'écran
Départ (`depOuvrirFicheFranceDepuisDepart`) — « Retour » y ramène donc
directement, où le bouton « 🥡 Facture » de chaque client est
accessible. Un client encore « en attente » (jamais placé dans un
départ) retombe sur le hub France & Europe comme avant, faute de départ
à montrer. Le même scan pour un client Collecte/Dépôt direct n'était
pas concerné : `depOuvrirFicheDepot` ramenait déjà au bon départ.

### ~~Photos : accès à la pellicule réservé à l'admin~~
**Fait le 09/10 (v2.20.34 / v3.95.8).** Cobey : « uniquement pour moi,
admin, il faut que tu me laisses la possibilité de pouvoir mettre des
photos via ma pellicule. J'ai programmé uniquement la prise de photos
en temps réel avec l'appareil photo, mais uniquement pour moi, dans
tous les parcours et dans tous les endroits où on peut prendre des
photos, me mettre la possibilité juste à moi de mettre des photos qui
viennent de ma pellicule de mon téléphone. »

Chaque bouton photo utilisait `<input type="file" capture="environment">`,
qui force le téléphone à ouvrir directement l'appareil photo sans
proposer la pellicule. Pour l'admin (`currentUser.admin`) seul, cet
attribut est désormais retiré juste avant d'ouvrir le sélecteur — le
téléphone propose alors aussi "Choisir depuis la pellicule" ; tout le
monde garde l'appareil photo imposé, inchangé. Les quatre endroits où
l'appli principale prend des photos sont concernés : la fiche partagée
Collecte/Dépôt/France (« Ajouter une photo »), le dépôt direct, l'écran
Valider, et le bouton rapide « Prendre une photo » des cartes client
France & Europe. Les pages externes sans notion d'admin pour Cobey
(`chauffeur.html`, et `mamadou.html` qui garde son propre système
intact comme demandé le 09/10) ne sont pas concernées.

### ~~Suivi : une collecte du jour restait "À venir"~~
**Fait le 02/10 (v2.20.4).** Cobey : « la collecte France Europe est
prévue pour aujourd'hui. Alors déjà dans le suivi, on ne voit pas qu'il
est en cours, il est à venir. C'est bizarre. »

Le statut d'une collecte France (En cours / À venir) est un choix fait
une fois pour toutes à sa création (menu « Nouvelle collecte ») — rien
ne le faisait jamais passer à « En cours » tout seul le jour venu. Toute
collecte encore « À venir » dont la date est arrivée (aujourd'hui ou
avant, pour rattraper celles jamais démarrées manuellement) passe
maintenant automatiquement « En cours », vérifié à chaque fois que
l'écran France se rafraîchit — sans jamais toucher une collecte déjà
terminée ni une collecte vraiment à venir.

**?** Le deuxième point du même message — le bouton carte (🗺️, en haut à
droite de l'écran France & Europe) qui ne réagirait pas au clic — n'a
pas pu être reproduit : testé en forçant le même chemin de code, la
carte s'ouvre normalement. Pas corrigé en l'absence d'un cas qui
reproduit le problème.

### ~~Suivi : le clic sur un camion renvoyait vers le Dispatch~~
**Fait le 02/10 (v2.20.5).** Cobey, après clarification du point
précédent : « l'interface du suivi live n'est pas du tout le même que
sur France Collecte. Quand je clique sur le camion, au lieu de me faire
un suivi, il me renvoie sur la ramasse. Enfin, sur le camion dispatch.
Moi, je veux le même suivi que sur le parcours collecte. »

Le clic sur une carte de camion, dans l'écran Suivi France & Europe,
ouvrait par erreur l'écran Dispatch (fait pour cocher les colis un par
un) au lieu du détail qu'affiche déjà la collecte Sénégal pour ce même
geste : une chronologie de chaque client (heure de départ, heure de
passage, durée du trajet, statut coloré). Corrigé en réutilisant
telles quelles les fonctions génériques qui dessinent déjà cette
chronologie côté Sénégal — elles ne connaissaient que la forme d'un
camion (ses clients, qui est passé, qui a été refusé…), strictement la
même côté France. Le clic ouvre maintenant ce même détail, avec un
retour propre vers la liste des camions.

**v2.20.7 :** Cobey, capture d'écran de cet écran tout neuf à l'appui :
« le bouton retour revient à l'accueil, on devrait revenir à l'écran
précédent [...] pourquoi c'est écrit en blanc là, c'est illisible. »
Le texte blanc de l'en-tête (nom du camion, flèche de retour) n'était
lisible que sur le fond bleu marine du bandeau natif de la collecte
Sénégal (posé dans son HTML à part) — recopié ici sans son fond, le même
texte blanc se retrouvait sur le gris clair de l'écran, quasiment
invisible, flèche de retour comprise. Faute de la voir, le seul bouton
visible restant était « ← Accueil » (natif, tout en haut), qui ramène
toujours à l'accueil — d'où l'impression que « le bouton retour » ne
revenait jamais en arrière. Fond marine ajouté : le texte redevient
lisible, et la vraie flèche de retour (vers la liste des camions)
redevient visible et utilisable.

### ~~Chauffeur externe : pas de lien à envoyer~~
**Fait le 01/10 (v2.11.3).** Cobey, capture d'écran à l'appui : « dans la
version chauffeur externe de France Europe, on n'a pas le lien de
génération pour envoyer au client [chauffeur]. Il faudrait faire la
même chose que le parcours collecte, la même interface pour qu'on
puisse lui envoyer un lien avec le code. »

Le Dispatch France & Europe proposait bien un camion qu'on pouvait
nommer « Chauffeur externe », mais c'était un nom comme un autre — sans
code d'accès, sans lien à envoyer. Il a maintenant exactement le même
bouton **🚚 Ajouter un chauffeur externe** que la collecte (Sénégal) :
un code à 4 chiffres généré à la création, un bouton **📋 Copier le
lien + code à envoyer**, et un bandeau « CHAUFFEUR EXTERNE » sur la
carte du camion pour le retrouver.

Les deux mondes ne partagent aucun arbre Firebase (une collecte France
range ses camions dans `france/collectes/{id}/trucks`, jamais dans
`dct/dispatch/{id}/trucks` comme une collecte Sénégal) — `chauffeur.html`
(la page que le chauffeur ouvre) sait désormais distinguer les deux
d'après le code reçu, et va chercher la tournée et les clients au bon
endroit (`france/clients`, pas `dct/clients/{collecteId}`). L'arrêt de
Chartres, propre au Sénégal, ne s'affiche pas sur une tournée France.

**Complété le 01/10 (v2.11.4), Cobey :** « y'a pas l'outil suivi en
direct non plus. » Comme la collecte Sénégal (Suivi live), ce que le
chauffeur signale depuis chauffeur.html doit se voir côté DCT avant
même que la facture soit faite :
- le bandeau du Dispatch distingue maintenant **« X/Y signalés en
  direct »** (ce que le chauffeur a rapporté, `chauffeurStatuts`) de
  **« X/Y facturés »** (le travail de DCT, `validated`/`refused`) ;
- sur l'écran du camion, chaque client que le chauffeur a déjà traité
  mais que DCT n'a pas encore facturé affiche une ligne **📡 Signalé
  récupéré par le chauffeur — à facturer** (ou non récupéré, avec le
  motif) — elle disparaît dès que DCT facture ou refuse le client.

**Complété le 01/10 (v2.11.5), Cobey** (nouvelle capture d'écran, le
vrai écran « Suivi live » du Sénégal à l'appui) : « je veux le même
système que je t'envoie sur la photo de suivi, mais pour France,
Europe. C'est ça que je veux en fait. » France & Europe a maintenant
son propre outil de suivi, un 4e sous-onglet **📍 Suivi** dans sa
barre (à côté de Clients / Collectes / Dispatch), scopé sur la
collecte déjà ouverte :
- une bande sombre reprend la date et le statut de la collecte, avec
  le total **CLIENTS traités / assignés** sur l'ensemble des camions ;
- chaque camion apparaît en carte avec sa couleur, son nombre de
  clients traités, et son état (**pas encore commencé** / **en
  route** / **dernier statut** avec l'heure) ;
- pour un camion chauffeur externe, « en route » et l'heure
  proviennent des vrais horodatages posés par chauffeur.html (Waze
  ouvert, clôture faite) — un suivi réellement en direct, pas une
  simple maquette ;
- toucher une carte ouvre l'écran du camion déjà existant (avec son
  détail client par client, enrichi au point précédent).

**Complété le 01/10 (v2.11.6), Cobey :** « le bouton inscrire client ne
doit être que sur la partie où on voit tous les clients [...] et les
onglets, justement, il faut les descendre en bas, comme dans le
parcours client. » Deux retouches à l'écran France & Europe :
- le bouton **+ Inscrire un client** ne s'affiche plus que sur l'onglet
  Clients (il disparaissait auparavant sur Collectes/Dispatch/Suivi,
  où il n'a pas sa place) ;
- la barre d'onglets **Clients / Collectes / Dispatch / Suivi**, qui
  était sous l'en-tête, est descendue tout en bas de l'écran — au même
  endroit que la barre de navigation (Accueil/Clients/Suivi/Activité)
  utilisée partout ailleurs dans l'appli.

**Complété le 01/10 (v2.11.7), Cobey :** « il y a trop d'onglets,
[l'affichage] chevauche, c'est mal proportionné [...] quand je rentre
dans la collecte, je vois la dispatch [...] alors que dans le parcours
client, on a vraiment d'abord l'accueil et le suivi, et quand on rentre
dans une collecte, on a la dispatch. Il faudrait quelque chose d'assez
similaire. » Avec 4 onglets dans une barre du bas, le mot « Collectes »
retombait à la ligne et chevauchait le trait de l'onglet actif.

Comme dans la collecte Sénégal, « Dispatch » n'est jamais un onglet à
part : **Collectes** et **Dispatch** partagent maintenant le même
emplacement — « 📅 Collectes » tant qu'aucune collecte n'est ouverte,
et ce même emplacement devient « 🚛 Dispatch » dès qu'on en ouvre une
(et revient à « 📅 Collectes » en refermant avec « ← Toutes les
collectes »). La barre repasse ainsi à 3 onglets (Clients / Collectes
ou Dispatch / Suivi), plus lisible et sans chevauchement.

**Complété le 01/10 (v2.11.8), Cobey :** « les boutons du bas sont
assez petits quand même. » Texte et zone tactile de la barre du bas
(Clients / Collectes ou Dispatch / Suivi) agrandis — plus faciles à
toucher du doigt — sans toucher aux onglets identiques utilisés
ailleurs dans l'appli (collecte Sénégal, Espace partenaire), qui
gardent leur taille d'origine.

**Complété le 02/10 (v2.20.8), Cobey :** « théoriquement, il prend une
photo [...] je n'arrive pas à retrouver la photo qu'il a faite [...] je
suis allé sur son camion [...] je n'arrive pas à voir la photo qu'il a
faite. » Un chauffeur externe France photographie bien ses colis
(chauffeur.html, déjà en place), mais DCT n'avait ensuite aucun moyen de
les consulter : un bug de fond, plus une vraie case manquante.

- Le bug : la fonction qui charge les photos d'un client (déjà câblée,
  en apparence, pour la Collecte **et** la France & Europe) se fiait à
  un repère (`c.aPhotoColis`) que seule la Collecte pose jamais — côté
  France, c'est `c.nbPhotos` — et lisait toujours le nœud Firebase de la
  Collecte (`dct_photos_colis`), jamais celui de la France
  (`france_photos`). Pour un client France, la porte se refermait donc
  avant même d'interroger Firebase : « Aucune photo » à coup sûr, photos
  ou pas.
- La case manquante : l'écran du camion France (Dispatch) — celui où
  Cobey est allé chercher, comme pour un camion Sénégal — n'avait tout
  simplement aucun bouton photo, contrairement au parcours Collecte. Un
  bouton **📷 [nombre]** apparaît maintenant sur la carte de chaque
  client qui a des photos, ouvrant la même visionneuse que partout
  ailleurs dans l'application.

**Complété le 02/10 (v2.20.9), Cobey**, capture d'écran du camion
externe côté Collecte à l'appui : « voici l'écran du camion externe du
parcours collecte, on a un bouton pour vérifier la photo, sur parcours
France Europe c'est pas du tout pareil. » Le bouton de la v2.20.8 était
bien là, mais coincé dans la rangée Ramassé/Non ramassé existante —
rien à voir avec la vraie rangée dédiée que montre la Collecte, en
pleine largeur, juste au-dessus. Reproduit maintenant à l'identique
(même rangée à part, même couleurs).

Avec une différence assumée : côté Collecte, ce bouton n'apparaît
qu'une fois le client validé (la photo y est prise par DCT lui-même,
au moment de valider). Côté France, c'est le chauffeur externe qui
prend la photo, avant même que DCT touche l'écran — Cobey : « une fois
qu'il a fini de collecter, il doit venir se présenter à l'entrepôt
[...] ils vérifient avec les photos. » Le bouton apparaît donc dès
qu'il y a une photo, pour pouvoir la consulter **avant** de décider
Ramassé ou Non ramassé, pas seulement après.

**Complété le 02/10 (v2.20.10), Cobey**, nouvelle capture d'écran
(Mamadou Loum) : « toujours rien. » La carte affichait pourtant bien
« 📡 Signalé récupéré par le chauffeur » — la preuve qu'une photo
existait — mais toujours aucun bouton. Cause trouvée, plus profonde que
les deux précédentes : `chauffeur.html` (la page que le chauffeur
externe utilise), en clôturant un client, écrit bien le nombre de
photos — mais seulement dans un coin technique propre au camion
(`chauffeurStatuts`, qui sert juste à afficher cette note), **jamais**
sur la fiche du client elle-même. Le bouton (et le chargement de la
photo au clic) ne regardait que la fiche : pour un client passé par un
chauffeur externe, elle n'a jamais le bon chiffre, photo ou pas.

Trois correctifs, pour que ça ne revienne pas sous une autre forme :
- le bouton du camion regarde maintenant les deux endroits (fiche *et*
  `chauffeurStatuts`) ;
- la fonction qui charge une photo n'exige plus ce chiffre avant
  d'interroger Firebase — elle regarde directement s'il y a quelque
  chose, pour ne plus jamais se fier à un champ qui peut mentir ;
- `chauffeur.html` pose désormais ce chiffre sur la fiche du client en
  clôturant (comme le fait déjà l'ajout de photo depuis l'entrepôt),
  pour que tout le reste de l'application (dont le bouton « 📷 Photos
  des colis » de la fiche client elle-même) le voie aussi — et pour un
  chauffeur externe **Sénégal** aussi, qui avait exactement le même
  trou, jamais remarqué jusqu'ici.

### ~~Suivi : l'onglet traînait même sans collecte ouverte~~
**Fait le 02/10 (v2.20.11).** Cobey, trois captures d'écran à l'appui
(l'écran « Clients inscrits », sans collecte ouverte ; puis une
collecte ouverte sur Dispatch ; puis le vrai écran Suivi) : « sur cette
page le bouton suivi ne sert à rien, il ne fonctionne même pas, il faut
d'abord cliquer sur collecte et aller dans la dispatch pour après avoir
la possibilité de cliquer sur suivi et voir le suivi. On le garde
uniquement dans la collecte, sur la première photo le bouton suivi n'a
pas à être là. »

L'onglet **📍 Suivi** restait affiché dans la barre du bas même tant
qu'aucune collecte n'était ouverte — où il n'y a justement rien à
suivre, et où un tap dessus ne faisait que renvoyer silencieusement
vers « Collectes ». Il disparaît maintenant tant qu'aucune collecte
n'est ouverte, et réapparaît en même temps que « 🚛 Dispatch » (même
emplacement, même logique) dès qu'on en ouvre une.

### ~~Chartres, retiré de l'application~~
**Fait le 25/09 (v3.81.0 / v1.93.0).** « C'est fini Chartres, il n'y a
plus rien qui concerne Chartres. » Cet entrepôt appartenait au montage
avec Global Logistique : les colis de province y étaient déposés, puis
repris par un camion vers Mitry-Mory.

Retiré en entier — environ 900 lignes : l'écran « Entrepôt de Chartres »,
la modale « colis non chargé », l'arrêt sur la feuille de route avec son
heure et son adresse, le choix « Déposer à Chartres », le bloc « À
récupérer à Chartres », le filtre, les badges, l'étape du suivi, les
compteurs et le contrôle de photo au ramassage.

Une fiche qui porte encore `lieu='chartres'` n'est plus mise à part :
elle réapparaît dans le flux normal, comme n'importe quel autre client —
vérifié sur une fiche de 70 jours. Rien n'est perdu.


### ~~Les notes de suivi, visibles depuis la liste~~
**Fait le 25/09 (v3.79.0).** Ces clients ne sont pas à Paris : leur
colis attend parfois quarante-quatre jours, et tout ce qu'on sait d'eux
tient dans les notes. Or la carte n'en disait rien — il fallait ouvrir
chaque fiche, une par une, pour savoir si quelqu'un avait écrit quelque
chose.

Chaque carte porte maintenant :
- sa **dernière note** en clair (date, auteur, deux lignes de texte), et
  « Voir les N notes → » s'il y en a plusieurs ;
- ou, s'il n'y en a aucune, **« 📝 Aucune note · en ajouter »** — c'est
  l'information la plus utile sur un colis qui attend depuis un mois.

Dans les deux cas, on touche le bloc et la fenêtre des notes s'ouvre
directement sur ce client, prête à écrire. Toucher ailleurs sur la carte
ouvre la fiche, comme avant.

### ~~Cumul des frais de ramassage pour estimer une tournée, et pastille "Prêt"~~
**Fait le 12/10 (v3.96.0).** Cobey : « on a besoin de savoir le cumul
des frais de ramassage des clients pour pouvoir estimer une tournée et
voir si on rentre dans ses coûts pour amortir le carburant, le péage du
trajet [...] soit au total des clients, soit en sélectionnant des
clients. » Après discussion (sélection libre plutôt qu'un simple total
par région — « il y a des clients qui sont prêts et d'autres non [...]
des fois on part sur une région et on revient sur une autre sur le
chemin ») :

- La sélection de clients qui existait déjà sur l'onglet Clients (cases
  à cocher, utilisées jusqu'ici pour « Mettre dans un camion ») affiche
  maintenant, dans sa barre du bas, le cumul des frais de ramassage à
  part du total colis + ramassage — c'est ce chiffre-là qui dit si le
  détour est rentable. Chaque carte client affiche aussi son propre
  ramassage (« dont X € ramassage »). La sélection continue de résister
  à un changement de filtre région/département (déjà le cas) — on peut
  cocher en Normandie puis repasser en Île-de-France sur le chemin, la
  sélection et son cumul ne se vident pas.

Puis, deuxième besoin découvert en creusant le premier : « il y a des
clients qui sont prêts, d'autres pas [...] des fois on met dans la
note » — une info enterrée dans du texte libre, invisible sans ouvrir
chaque fiche une par une. Une **pastille "Prêt"** apparaît maintenant
directement sur chaque carte client, modifiable en un tap par
n'importe quel collaborateur (celui qui a le client au téléphone),
sans ouvrir la fiche — 3 états en boucle : non renseigné → ✅ Prêt →
❌ Pas prêt → non renseigné. Une puce "Prêts seulement", sous les
filtres région/département déjà en place, permet de ne garder que les
clients confirmés prêts d'une zone avant de passer à la sélection.

**Suite, le 12/10 (v3.96.1) — le ramassage, plus visible.** Cobey,
après avoir testé : « ça fonctionne, mais je trouve c'est assez petit
comme c'est placé, on le voit pas assez, et sur chaque carte de client
on devrait aussi voir le prix de ramassage en évidence. » Deux
retouches : sur chaque carte, le ramassage quitte le petit texte gris
entre parenthèses pour devenir sa propre pastille (même traitement que
les badges de statut) ; dans la barre de sélection, le cumul quitte lui
aussi le texte 12px discret de la ligne récap pour devenir sa propre
bande turquoise, repérable même en scrollant vite pour cocher des
clients — masquée quand la sélection ne porte aucun ramassage, pour ne
jamais annoncer "0 € de ramassage cumulé".

**Suite, le 12/10 (v3.96.2) — une date à côté du statut "Prêt".**
Cobey : « à côté de prêt ou pas prêt, là où on coche, [il faudrait]
mettre une date. On va en plus savoir à quelle date, si on est prêt ou
pas prêt. » Un "pas prêt" d'il y a trois semaines n'a plus la même
valeur qu'un d'hier. La pastille affiche maintenant la date du dernier
passage à Prêt/Pas prêt, posée automatiquement à chaque tap — et
effacée avec le statut au retour au neutre, pour ne jamais laisser une
date sans rien à expliquer.

**Suite, le 12/10 (v2.20.44 / v3.96.3) — le ramassage, sur la carte-
chiffres tout en haut.** Un collaborateur (Ablaye Diallo), relayé par
Cobey ("Vas-y") : « c'est possible de voir le montant de la ramasse
cumulée France Europe ici ??? » — en désignant la carte "X CLIENTS EN
COURS / Y € MONTANT" en haut de l'onglet Clients, visible sans rien
sélectionner. Cette carte est injectée par departs.js par-dessus la
ligne native de dct-app.html (elle lit le texte de son ".slabel" et le
transforme en tuiles chiffrées, voir le patch sur `window.renderFrance`)
— les deux fichiers ont donc été mis à jour ensemble : dct-app.html
calcule désormais aussi le cumul ramassage de la liste visible (tous
les clients affichés, pas seulement une sélection) et le marque pour
que departs.js l'ajoute en 3e tuile turquoise "Ramassage", à côté de
"Clients en cours" et "Montant" — masquée quand ce cumul est nul.

**Nouveau, le 12/10 (v2.20.47 / v3.97.0) — kilométrage estimé d'un
camion.** Cobey : « on a besoin de savoir chaque camion combien de
kilomètres il parcourt [...] pour mesurer [...] avec quel besoin [...]
amortir le carburant, le péage du trajet [...] le parcours en Europe
également. » Après discussion des options (boîtier GPS externe,
compteur saisi à la main, calcul automatique), choix retenu : « j'ai
une estimation, ça nous va [...] c'est d'avoir une estimation du
kilométrage que le camion fait par rapport aux adresses et à sa
tournée. » Confirmé par itinéraire **routier**, pas à vol d'oiseau.

Un bouton « 📏 Estimer le kilométrage » (et désormais aussi « Recalculer ») :
- **Côté France & Europe** (écran du camion, `estimerKmCamionFrance`) —
  géocode chaque arrêt de la tournée (réutilise `_geocodeClientFr`,
  déjà en place pour la carte Suivi — un client déjà géocodé une fois
  ne l'est jamais deux fois), puis demande au service public et
  gratuit OSRM la distance de l'itinéraire routier entre les arrêts,
  dans l'ordre de passage réel (heure fixée d'abord, ordre
  d'affectation sinon).
- **Côté Collecte** (la carte d'un camion, `depEstimerKmCamion`) —
  même principe, à partir du trajet déjà tracé sur cette carte
  (clients + bornes départ/arrivée du dépôt, Emerainville/Mitry-Mory).

En cas d'échec (service indisponible), un message clair plutôt qu'un
chiffre faux.

**Suite, le 12/10 (v2.20.48 / v3.97.1) — point de départ/arrivée du
dépôt, chauffeur externe, calcul automatique.** Trois affinages, dans
la foulée :

1. « Rajouter le même point de départ et le même point d'arrivée [...]
   oui, c'est la même adresse [...] le rendez-vous pour le départ et
   Mitry-Mory pour l'arrivée. » Le kilométrage France & Europe compte
   désormais aussi l'aller/retour au dépôt — mêmes points que la carte
   Collecte (`window.DEP_CARTE_DEPART`/`ARRIVEE`, exposés par departs.js
   et réutilisés tels quels par dct-app.html : une seule adresse à tenir
   à jour pour les deux parcours).
2. « Pour les chauffeurs externes, il n'y a pas de point de départ, car
   eux démarrent de là où ils habitent. Mais [...] on peut toujours
   mettre un point d'arrivée. » Pour un camion marqué `externe` (lien +
   code à 4 chiffres, déjà utilisé ailleurs), le départ ne compte plus
   dans le calcul — l'arrivée à Mitry-Mory, si.
3. « Ça ne peut pas s'afficher automatiquement sur chaque camion par
   rapport aux adresses déjà [là] ? » Le calcul se lance maintenant
   tout seul à l'ouverture du camion — plus besoin de cliquer pour un
   premier résultat. Toujours une seule fois par ouverture (pas à
   chaque rafraîchissement d'écran, ex. une validation d'arrêt) : le
   bouton, renommé « Recalculer » une fois un résultat affiché, reste
   là pour relancer le calcul à la demande.

**Suite, le 12/10 (v2.20.49 / v3.97.2) — un seul et même endroit pour
les deux parcours.** Cobey, après avoir demandé où ça s'affichait :
« il faudrait faire la même chose pour les deux. Parce qu'avoir la
même chose dans deux parcours avec de façon différente, c'est un peu
déroutant. » Le kilométrage vivait sur l'écran du camion côté France &
Europe, mais seulement dans sa carte côté Collecte — deux façons
différentes d'arriver au même renseignement. Déplacé sur l'écran natif
du camion côté Collecte aussi (`estimerKmCamion`, posé dans
`openCamion` comme côté France), retiré de la carte (`depCarteCamion`)
qui redevient uniquement une vue du trajet. Même emplacement, même
présentation, même déclenchement automatique à l'ouverture, des deux
côtés désormais.

**Suite, le 12/10 (v3.97.3) — une mention pour ne pas "appuyer sur
Recalculer dans le vide".** Cobey, en pensant à un cas concret
(ajouter un client à un camion déjà ouvert) : « quand on appuie sur
recalculer, on met une mention avec le nombre total de clients,
l'heure, la date. Comme ça, on est sûr que ça a bien pris en compte
les dernières modifications [...] je ne vais pas appuyer sur
recalculer dans le vide. » Le calcul automatique ne se relance qu'à
l'ouverture du camion (voir l'entrée juste au-dessus) — ajouter un
client ensuite ne met pas le chiffre à jour tout seul, il faut
rappuyer sur "Recalculer". Chaque résultat (France comme Collecte)
porte désormais une ligne « Calculé le JJ/MM/AAAA à HHhMM · N clients
pris en compte » : de quoi voir d'un coup d'œil si le dernier calcul
a bien eu lieu après la dernière modification, sans avoir à deviner.

**Suite, le 13/10 (v3.98.8) — aucune carte sur l'écran du camion
lui-même.** Cobey, juste après avoir créé une tournée France Europe :
« déjà dans le camion créé on ne voit pas la carte ». Exact : le bouton
🗺️ existait déjà sur l'écran du chauffeur (`s-poste-tournee`) et sur la
carte Collecte d'un camion (`depCarteCamion`), mais jamais sur l'écran
du camion vu par DCT (`s-fr-camion`, celui-là même qui affiche le
kilométrage et l'ordre de passage) — un oubli, pas un choix. Même bouton
🗺️ ajouté dans son en-tête, à la même place que les autres écrans
camion : ouvre la carte scopée sur les seuls clients de ce camion, dans
l'ordre de passage, avec le trajet tracé dans la couleur du camion.

Au passage, pour le second point de son message (les points bleu foncé
sur la « Carte des colis ») : la légende en bas de cette carte le dit
déjà — gris = en attente, **bleu foncé = planifié** (affecté à un
camion, pas encore ramassé), vert = ramassé.

**Suite, le 13/10 (v3.98.9) — deux retouches sur ces mêmes cartes.**

1. « Il manque le point de départ, Emerainville, et le point d'arrivée
   à Mitry-Mory, on a besoin de tout le visuel, avec son cheminement. »
   La carte du camion (ajoutée juste au-dessus) ne traçait le trajet
   qu'entre les clients. Elle pose maintenant les deux mêmes repères
   que la carte d'un camion Collecte (🚛 départ, 🏁 arrivée), avec les
   mêmes bornes que celles déjà utilisées pour le kilométrage
   (Emerainville pour un camion interne, la ville du chauffeur pour un
   externe qui l'a renseignée, Mitry-Mory à l'arrivée dans tous les cas)
   — le trajet complet, pas seulement entre les clients.

2. « Les clients dont le ramassage a été effectué, il faut les retirer
   de la carte principale, pour que lors de la prochaine tournée on ne
   se trompe pas. » Un client déjà ramassé (vert) restait affiché sur
   la « Carte des colis » — simplement vert au lieu de bleu. Il
   disparaît maintenant de cette carte (il reste visible partout
   ailleurs — fiche, listes, suivi financier — seule la carte des colis
   à venir ne le montre plus), pour ne pas le confondre avec un colis
   qui attend encore d'être pris lors de la prochaine tournée.

**Suite, le 13/10 (v3.99.0 / v2.20.58) — le comparatif coûts/ramassage
par camion.** Cobey : « est-il possible d'avoir le calcul de temps de
trajet de la tournée, avec une moyenne de 20 min chez le client, avoir
une estimation de l'essence qu'on va utiliser, des péages qu'on va
prendre, et le tout pour chaque camion un comparatif avec le prix de
ramassage, car on veut voir si on rentre dans nos coûts. » Après
discussion, décision retenue : les péages se saisissent à la main
(aucune API gratuite fiable trouvée pour les calculer automatiquement —
Mappy et Google en ont une, mais payante), et cette estimation reste
séparée des vraies dépenses du rapport financier : « la case des
dépenses doit être identique au parcours Collecte, car ça sera des
dépenses réelles [...] mais pour l'estimation avec comparatif du prix
de ramassage, ça doit être à part. »

Premier chantier fait : la case **« 💰 Dépenses du camion »**, qui
n'existait que côté Collecte, posée aussi sur l'écran du camion France
& Europe — le même écran partagé (catégories, saisie, suppression,
calcul du gain net), juste relié aux données France & Europe au lieu de
Collecte. Nouvelle catégorie commune aux deux : **Péage**. Le temps de
trajet + l'essence estimée + le comparatif face au ramassage (l'outil «
à part » demandé) restent à faire.

**Suite, le 13/10 (v3.99.1 / v2.20.59) — le bouton retour de la fiche
client ramenait sur toute la liste, pas sur le camion.** Cobey : « une
fois le client validé avec sa facture, le bouton retour à la tournée
fait revenir dans l'interface avec tout les camions, il devrait faire
revenir dans la tournée du camion lui-même, pour qu'on puisse enchaîner
avec le prochain client rapidement. » La fiche client, ouverte depuis la
tournée d'un camion, ramenait toujours sur la liste générale France &
Europe au lieu de ce camion précis — le même mécanisme qui fait déjà
revenir une fiche ouverte depuis un container (Départ) ou le rapport
financier sur le bon endroit, étendu au cas "ouverte depuis un camion".
Ouverte depuis la liste Suivi, le retour reste inchangé (liste générale).

**Suite, le 13/10 (v3.99.2-v3.99.3 / v2.20.60-v2.20.61) — trois autres
boutons manquants sur le camion France & Europe.** Cobey : « le bouton
whatsapp et copier (pour prévenir de l'arrivée du chauffeur) et
observation n'existe pas également dans les camions de France Europe »,
puis « quand on prend une photo, le raccourci de la photo devrait
apparaître sur chaque cadre du client, pour avoir un aperçu rapide, ça
ne s'affiche pas non plus. » Les trois existaient déjà côté Collecte
(rappel WhatsApp + Copier avant la ramasse, bouton Observation, bouton
📷 Photos sur une carte déjà ramassée), posés directement sur les cartes
natives (`#camion-route`) — jamais branchés sur les cartes France & Europe
(`#frc-route`), bien que la structure des cartes soit identique des deux
côtés. Même généralisation que pour la case Dépenses : les fonctions qui
posent ces boutons lisent maintenant soit la Collecte soit France & Europe
selon leur source, et les écrans de lecture (historique des observations,
grille de photos) qu'ils ouvrent savaient déjà lire une fiche France
(construits pour ça dès l'origine, juste jamais atteints depuis ce camion).
Au passage, le titre de la fenêtre Photos affichait toujours « Client »
pour une fiche France (champ `.name` qui n'existe que côté Collecte) —
corrigé en même temps.

**Suite, le 13/10 (v3.99.4 / v2.20.62) — le comparatif coûts/ramassage,
« à part » du rapport financier, tel que demandé au départ.** Trois
pièces :

1. **Temps de trajet** — le service déjà utilisé pour le kilométrage
   (OSRM) renvoie aussi la durée du trajet, jamais lue jusqu'ici ; il a
   suffi de la récupérer. Affichée sous le kilométrage : « ⏱️ ≈ 3h 10min
   (trajet 2h 30min + 20 min × 2 clients) » — les 20 min par client
   demandées, ajoutées au trajet routier pur.
2. **Essence estimée** — kilométrage × consommation × prix du litre,
   deux champs modifiables (défaut 11 L/100km, 2,35 €/L — « on a pas de
   chiffre pour ce camion », donc une valeur de départ à corriger au
   besoin plutôt qu'une vraie consommation).

   **Correctif du 13/10 :** le prix par défaut (1,75 €/L) datait, pas le
   prix du jour — vérifié : le gazole tournait autour de 2,35 €/L début
   octobre 2026. Valeur par défaut corrigée ; elle reste modifiable à la
   main si le prix réel payé diffère.
3. **Péages** — repris directement des vraies dépenses de ce camion
   (catégorie « Péage », ajoutée avec la case Dépenses) : saisis une
   seule fois, à la main (toujours aucune API gratuite trouvée), ils
   comptent à la fois comme dépense réelle et dans ce comparatif.

Le tout dans une nouvelle case « 📊 Comparatif coûts / ramassage » sur
l'écran du camion, sous Dépenses : essence + péages comparés au
ramassage de ce camion, avec un verdict (rentable ou non) et la marge
en euros. Volontairement séparée de la case Dépenses (données réelles,
rapport financier) — recalcule à la volée si on change la consommation
ou le prix du litre, sans relancer le calcul d'itinéraire.

**Correctif du 14/10 (v3.99.6) — le ramassage affichait 0 € tant que
la tournée n'avait pas commencé.** Cobey, sur une tournée tout juste
créée, aucun client encore validé : « où est le prix total des prix de
ramassage du camion ? » « Ramassage de ce camion » lisait le montant
déjà COLLECTÉ (les clients validés uniquement — 0 € en début de
tournée), alors que le comparatif veut savoir si toute la tournée
PRÉVUE est rentable, pas seulement ce qui est déjà fait. Lit maintenant
la valeur totale de tous les clients affectés à ce camion, qu'ils
soient déjà ramassés ou non.

**Correctif du 14/10 (v3.99.7) — ce total comptait le prix du colis,
pas seulement le ramassage.** Cobey : « il faut le comparer avec les
prix de ramassage uniquement, pas le prix des colis. » Le correctif
précédent (`_frTotalCamion`) additionnait colis + frais de ramassage —
même mélange que `_totalPrix`, déjà écarté pour cette estimation côté «
Caisse de ce container » (v3.96.0 : « seul le ramassage sert à juger si
le trajet s'amortit »). Reprend `_totalRamassage`, construite pour
exactement ce besoin : seuls les frais de ramassage des clients du
camion entrent dans le comparatif.

**Suite, le 14/10 (v3.99.8 / v2.20.63) — le péage change de
fonctionnement.** Cobey : « on va le laisser dans les dépenses, pour
avoir le chiffre réel, et on va mettre la possibilité de rentrer un
montant total dans le comparatif pour avoir une idée directe, l'un
n'impacte pas l'autre, un c'est la dépense réelle, l'autre c'est pour
le comparatif. » Le comparatif reprenait jusqu'ici le péage déjà saisi
dans les vraies Dépenses — désormais un champ de saisie libre, propre
au comparatif, sans aucun lien avec la dépense réelle : ajouter un
péage dans les Dépenses ne change plus le comparatif, et inversement.

**Suite, le 14/10 (v3.99.9) — l'heure d'arrivée estimée, et l'écran du
camion allégé.** Deux demandes dans le même message :

1. « Je voulais aussi mettre le temps de trajet, avec la moyenne de 20
   min chez le client, et pouvoir choisir une heure de départ, comme ça
   on a une estimation d'arrivée au dépôt à Mitry. » Un champ « Heure de
   départ » sous la durée estimée : l'appli calcule automatiquement
   « 🏁 Arrivée estimée au dépôt (Mitry-Mory) : HH h MM » à partir de
   l'heure saisie + la durée déjà calculée (trajet + 20 min/client).
   Remise à zéro en changeant de camion, comme le reste de l'estimation.

2. « Les clients sont tout en bas [...] ça devient trop chargé [...]
   faudra sinon faire des sous-interfaces ? » Kilométrage + heure de
   départ/arrivée + Comparatif coûts/ramassage déménagent sur un écran à
   part, ouvert par une case résumé compacte (« 📊 Trajet & coûts »,
   km/durée/arrivée + le verdict rentable ou non) — même principe que la
   case Dépenses, déjà construite sur ce modèle. L'écran principal du
   camion ne garde que l'essentiel pour la tournée en cours : le résumé
   financier, les Dépenses (laissées en place, non demandées à
   déménager) et la liste des clients.

**Correctif du 14/10 (v3.99.10) — l'heure de départ se perdait en
quittant l'écran du camion.** Cobey : « l'heure d'estimation ne reste
pas quand on sort du camion, laisse la dernière écriture en place, si
on veut revoir. » `ouvrirCamionFrance` vidait l'heure de départ à
CHAQUE ouverture, y compris en rouvrant le même camion après être
passé par le hub général ou un autre camion entretemps. Elle est
maintenant gardée par camion (tant que la page reste ouverte) et
restaurée à la réouverture — seul le passage sur un AUTRE camion
l'efface, puisqu'elle n'a plus de sens là.

### ~~"Nouveau camion" (France & Europe) : conducteur en saisie libre~~
**Fait le 12/10 (v3.97.4).** Cobey, sur la modale "Nouveau camion" :
« il faudrait remettre les noms des collaborateurs en présélection.
Parce que comme ça pourrait être pratique pour les statistiques plus
tard. » Le champ "Conducteur" n'était qu'un texte libre ("Moussa — ou
un chauffeur externe") — un nom mal tapé, ou tapé différemment d'une
fois sur l'autre, rend impossible tout regroupement futur par
collaborateur.

Reprend telle quelle la présélection déjà en place côté Collecte
(`addTruck`) : une pastille par collaborateur actif (admin et
désactivés exclus), cliquable, qui remplit le champ — plusieurs
pastilles se cumulent avec "+" (ex. "Samba + Issyaka", pour un camion à
deux). "+ Autre" ouvre une petite fenêtre à part pour un chauffeur
extérieur, qui vient s'ajouter au champ de la même façon. Le texte
reste modifiable à la main si besoin — la présélection est un raccourci,
pas une obligation.

**Suite, le 12/10 (v3.98.0) — ville de départ manuelle pour un
chauffeur externe.** Cobey, après le test terrain ci-dessus : « pour les
chauffeurs externes, on va changer. On va plutôt voir si on peut avoir
la possibilité de mettre une ville manuellement pour la ville de
départ. Car le chauffeur externe, selon lequel c'est, sa ville
d'habitation est différente. Comme ça, celui-ci nous communiquera sa
ville de départ et on l'intégrera. »

Sur l'écran du camion, un chauffeur externe (et lui seul — un
collaborateur part toujours d'Emerainville, fixe) voit désormais un
champ « 📍 Ville de départ » : vide au départ, renseigné une fois le
chauffeur prévenu, modifiable à tout moment. Une fois enregistrée, le
kilométrage l'utilise comme point de départ à la place du dépôt — le
retour à Mitry-Mory reste compté comme avant. Sans ville renseignée,
comportement inchangé (aucun point de départ compté). Même champ, même
comportement des deux côtés (France & Europe et Collecte), comme pour
le reste du kilométrage.

---

## 3 · Bug

- ~~Des modifications sur une fiche client (montant, information) qui
  avaient l'air d'être enregistrées, mais disparaissaient en revenant
  sur le client — sans aucun message d'erreur.~~ **Réglé le 12/10
  (v2.20.46).** Plusieurs collaborateurs (dont Aminata) ont fait le même
  retour : « on met un montant ou une information sur un client, on
  appuie enregistrer, quand on revient sur le client, il ne s'enregistre
  pas [...] il n'y a pas de message d'erreur. »

  Trouvé en lisant le code plutôt qu'en devinant : `_depEcrireFacture`
  (les branches France et Dépôt direct — versements, fiche, etc.) et
  `_depEcrireClient` (branche Dépôt direct) n'avaient tout simplement
  **aucun `.catch()` visible** sur leur écriture Firebase — contrairement
  à la branche Collecte, déjà correcte. Un échec d'écriture (le cas le
  plus probable sur le terrain : réseau coupé pendant une tournée) ne
  déclenchait donc RIEN — ni erreur dans la console, ni toast. Le champ
  modifié restait juste à l'écran (déjà mis à jour en mémoire par celui
  qui vient de taper), jusqu'à ce que la fiche se recharge depuis
  Firebase — à ce moment-là seulement, la modification avait disparu,
  sans que personne n'ait jamais vu d'erreur pour comprendre pourquoi.
  Correspond exactement au symptôme décrit.

  Corrigé : les 3 branches (France, Dépôt, Collecte) affichent
  désormais le même toast rouge « ❌ Échec de l'enregistrement,
  réessayez. » en cas d'échec. Ça ne rend pas la connexion plus fiable
  sur le terrain, mais ça rend l'échec visible — un collaborateur qui
  voit ce message sait qu'il doit refaire sa saisie, au lieu de croire
  (à tort) que c'est enregistré.

- ~~Un prix confirmé à la validation d'une **collecte du dimanche**
  pouvait s'enregistrer à 0 € malgré lui, et rester ensuite impossible
  à corriger.~~ **Réglé le 02/10 (v2.19.0).** Cobey, après une première
  piste écartée (voir l'entrée Dépôt direct ci-dessous) : « Boubacar est
  parti faire une collecte d'un dimanche [...] ils sont allés chez les
  clients [...] un client avait un prix à 0 euros. Mais du coup, il
  n'avait pas mis... erreur, 100 euros. Après, il a validé, il a voulu
  rectifier, remettre à 0 euros. Mais là, il était bloqué. Il ne pouvait
  plus valider la facture s'il ne mettait pas un montant. Et c'était
  bien dans le parcours collecte. »

  Reproduit précisément : un client sans détail de colis (juste un texte
  libre, prix 0 €) se voit reconstruire automatiquement une ligne
  fantôme dès l'ouverture de l'écran « Valider » (ex. « Carton · 0 € »),
  invisible pour le collaborateur qui ne touche que le prix simple. Deux
  bugs en cascade :
  1. le prix réellement enregistré se recalculait toujours à partir de
     cette ligne fantôme restée à 0 € — la modale « Confirmer avant la
     facture » affichait bien les 100 € tapés et confirmés, mais 0 €
     étaient réellement sauvegardés, sans aucune erreur ;
  2. pour corriger ensuite (en supprimant cette ligne), le champ Prix
     restait bloqué en lecture seule sur l'ancien total — impossible à
     ramener à 0 € depuis la fiche.

  Le prix confirmé a maintenant toujours le dernier mot (il reflète déjà
  le détail en temps réel dès qu'il y en a un) ; supprimer la dernière
  ligne déverrouille désormais le prix au lieu de le laisser figé. Même
  correctif appliqué à France & Europe, qui partage le même écran
  Valider.

- ~~Impossible de remettre un **prix à 0 €** sur une fiche du Dépôt
  direct — « il faut absolument mettre un prix ».~~ **Réglé le 02/10
  (v2.18.0).** Cobey : « la facture n'est pas forcément obligatoire
  d'être payée pour être validée, car le client peut payer maximum
  jusqu'à l'arrivée du colis à Dakar [...] quand un collaborateur va
  chez un client faire une ramasse et que ce client-là a un prix à 0,
  mais que par accident il met 10 euros et qu'il valide, s'il veut
  rectifier et enlever les 10 euros, une fois qu'il remet 0 euros, on a
  un message d'erreur [...] ça contredit le fait qu'une facture peut
  être validée à 0. »

  Le formulaire « Inscrire un client au dépôt » refusait tout prix
  inférieur OU ÉGAL à 0 — un 0 € volontaire (envoi gratuit, geste
  commercial) tombait dans le même filet qu'un champ resté vide par
  erreur. Seul un prix négatif est désormais bloqué ; 0 € s'enregistre
  normalement, comme partout ailleurs dans l'application.

- ~~Le **regroupement de factures** ne fonctionne pas pour tout le monde.~~
  **Réglé le 24/09 (v1.54.0).** Le bouton « Regrouper avec une autre
  facture » n'existait que sur les fiches de la Collecte. Le carré Départ,
  lui, comptait les doublons des trois parcours : il annonçait « 4 factures »
  puis ne proposait rien sur la fiche du Dépôt direct ni sur celle de
  France & Europe. Les trois parcours partagent désormais le même
  regroupement, dans les deux sens (regrouper et séparer).

- ~~**Lenteur** — après modification d'une facture, le prix met trop de temps
  à apparaître sur la fiche client.~~ **Réglé le 24/09** — voir « Lenteur,
  et les boutons qui ne répondent pas » plus haut.

- ~~Sur la **facture envoyée par WhatsApp**, deux articles achetés
  séparément se retrouvaient **fusionnés en une seule ligne** — alors
  que le PDF interne les affichait bien chacun sur sa ligne.~~
  **Réglé le 28/09 (v2.10.25 / v3.94.26).** Signalé par Cobey avec deux
  photos de la même facture (client Uny, C-SN-130926-82) prises à trois
  minutes d'intervalle : « Carton IKEA » (220 €) et « Achat lit IKEA »
  (404 €) devenaient « Carton IKEA, Achat lit IKEA » à 624 € sur le lien
  envoyé au client.

  Le lien WhatsApp ne pointe pas vers l'application mais vers une page à
  part, `facture.html`, qui reconstruit tout l'affichage de la facture
  de son côté (pour rester consultable sans connexion, sans charger toute
  l'appli). Cette page n'avait jamais été mise à jour pour le détail
  ligne par ligne des colis (ajouté depuis) : elle affichait toujours
  tout le texte résumé sur une seule ligne, avec le prix total dessus.
  Elle reprend désormais le même détail article par article que la
  facture interne.

---

## 4 · Factures et étiquettes

- ~~Pas de **conditions générales** sur la facture.~~ **Fait le 01/10
  (v2.12.0).** Cobey : « je voudrais mettre des conditions générales en
  troisième page sur les factures, après le suivi des colis [...] une
  mention légale comme quoi, au bout d'un certain temps, si les colis
  ne sont pas récupérés, ils sont détruits [...] pour protéger et
  anticiper les problèmes à venir. »

  La facture a maintenant une 3e page, « Conditions générales de
  transport » (7 articles : objet, délais de livraison, retrait des
  colis, contenu/emballage, réclamations, paiement, données
  personnelles) — toujours présente, après la page 1 (prix) et la
  page 2 (suivi des colis, quand il y en a un). Cette page est
  capturée comme une page A4 à part à l'impression comme à l'export
  PDF, exactement comme la page 2.

  **Article 3 (retrait des colis) révisé le 04/10 (v2.20.25).** Cobey,
  capture d'écran de l'article à l'appui : « il faut changer. Alors, à
  l'arrivée du colis à Dakar, les personnes ont 48 heures ouvrées pour
  venir chercher leur colis. Au-delà de ça, Dakar City Transport se
  donne le droit de facturer 5 euros par jour de gardiennage. Et c'est
  au bout de 60 jours qu'ils se gardent le droit aussi d'enlever le
  colis de leur dépôt. » Remplace l'ancienne clause (60 jours puis
  rappel puis 15 jours avant destruction/don/mise en vente, sans frais
  de gardiennage — décision inversée depuis par Cobey) : désormais
  48h ouvrées pour venir chercher le colis, puis 5 €/jour de
  gardiennage, et à 60 jours DCT peut retirer le colis de son dépôt.
  Texte uniquement (mention légale) : aucun calcul de frais n'est
  automatisé dans l'application.

  **Article 5 (« Emballage et casse ») ajouté le 09/10 (v2.20.33).**
  Cobey : « il y a beaucoup de clients qui donnent des colis non
  emballés, non filmés, non protégés. Donc on veut se décharger de
  toute responsabilité, car la société de transport, eux, des fois,
  filment, mais il y a de la casse, parce qu'il y a des objets
  fragiles. La dernière fois, il y a un [objet] qui s'est cassé, et le
  client n'a même pas emballé. Donc on veut se décharger de ça. »

  Nouvel article, inséré juste après « Contenu et emballage » (devenu
  l'article 8 au total) : l'emballage/la protection du colis — en
  particulier tout objet fragile ou cassable — reste la responsabilité
  du client avant la prise en charge. Si Dakar City Transport emballe
  ou filme ponctuellement un colis, c'est un geste commercial sans
  obligation de résultat, qui ne crée aucune responsabilité
  supplémentaire. Dakar City Transport décline toute responsabilité en
  cas de casse ou de détérioration d'un colis remis non emballé, non
  filmé ou insuffisamment protégé — même si Dakar City Transport est
  intervenu sur son emballage.

  ⚠️ Ce texte n'a pas été relu par un juriste — à faire valider avant
  diffusion à grande échelle, en particulier pour la partie France/UE
  (droit de la consommation, RGPD).

- ~~Sur la facture publique (lien client), **"Imprimer / PDF" ouvrait
  la boîte d'impression du navigateur**, pas un vrai PDF.~~ **Fait le
  01/10 (v2.12.1).** Cobey, en vérifiant la page 3 : « quand le client
  appuie sur imprimer/pdf ça va directement dans le menu d'impression,
  faut que ça génère un PDF avant. »

  Un audit précédent (28/09/2026) avait déjà fait remplacer ce
  window.print() par un vrai export PDF (html2canvas + jsPDF) partout
  ailleurs dans l'appli — sauf sur cette page publique autonome
  (facture.html), qui n'était pas concernée à l'époque puisqu'elle n'a
  pas le cadre .app du reste de l'appli. Reprend la même mécanique :
  le bouton génère et télécharge directement un vrai fichier PDF (les
  3 pages — prix, suivi s'il y en a, conditions générales), sans passer
  par la boîte d'impression du navigateur.

  **Complété le 01/10 (v2.12.2), Cobey**, capture du PDF généré à
  l'appui : « adapte bien le texte à la page. » La page 3 n'a que du
  texte (pas de tableau ni de frise comme les pages 1 et 2) : elle
  ressortait bien plus courte que la page A4 une fois mise à l'échelle,
  laissant un grand vide sous le texte. Texte agrandi et plus espacé
  (titre, articles) pour occuper correctement la page — plus lisible
  aussi, un vrai texte de conditions générales imprimé n'est jamais en
  tout petit.

  **Complété le 01/10 (v2.12.3), Cobey :** « supprime l'article 5 et
  pour l'article 6, passe le délai à 24 heures au lieu de 7 jours et
  supprime l'article 9. » L'article « Responsabilité et valeur
  déclarée » et l'article « Litiges » ont été retirés ; l'article
  « Réclamations » passe de 7 jours à 24 heures pour signaler un colis
  endommagé, manquant ou mal livré. 7 articles au lieu de 9,
  renumérotés automatiquement.

- ~~Pouvoir créer des **factures manuelles** rattachées à un container,
  pour le suivi.~~ **Fait le 02/10 (v2.13.0), Cobey :** « il faudrait
  créer une case facture manuelle qui permette d'éditer des factures à
  la main, on pourra les relier à des containers pour qu'ils aient un
  suivi, mais ces factures ne seraient pas comptées dans le container
  et dans les chiffres globaux, c'est des factures fictives pour des
  partenaires, pour direction admin et moi » — puis « Bureau aussi
  doit avoir cette case. »

  Nouvelle case **🧾 Facture manuelle** sur l'écran Départ, à côté de
  Devis — visible pour la Direction, l'admin et Aminata (Bureau), pas
  pour les collaborateurs de terrain. Même éditeur de lignes et même
  mise en page de document que Devis (export PDF compris), mais le
  document dit « FACTURE » (ces factures sont destinées à être remises
  telles quelles à un partenaire). Chaque facture peut être reliée à un
  container (facultatif) pour le suivi ; le détail du container affiche
  alors un petit encart « N facture(s) manuelle(s) liée(s) » avec leur
  montant, marqué « ne compte pas dans ce container ni dans les
  chiffres globaux ».

  Ces factures sont rangées dans un nœud Firebase à part
  (`dct_factures_manuelles`), jamais mêlées aux vrais clients (ni
  `dct/clients`, ni `dct_depot`, ni `france/clients`) : aucun calcul
  de total existant (bilan financier, bénéfice d'un container,
  statistiques) ne lit ce nœud — l'isolement vient de là où c'est
  rangé, pas d'un filtre ajouté à chaque endroit qui somme de l'argent.
- ~~Les **devis** utilisaient encore l'ancienne saisie (texte libre +
  un seul montant), et leur présentation différait de la facture.~~
  **Fait le 30/09 (v2.10.32 / v3.94.33).** Cobey : « pour les devis,
  l'édition de facture est sur l'ancienne version, il faut la mettre
  comme l'édition de facture des clients dans les collectes,
  identique. Ainsi que la présentation du devis doit être similaire à
  celle des factures. »

  Le formulaire Devis a maintenant le même éditeur de lignes que la
  fiche client en Collecte, Dépôt ou France & Europe (catalogue Prix
  articles, quantité/prix par article, lots) — le montant se calcule
  tout seul dès qu'une ligne existe, comme partout ailleurs. Le
  document du devis affiche désormais un vrai tableau ligne par ligne
  (N°/Description/Qté/Unité/Prix unitaire/Montant), identique à celui
  de la facture, au lieu d'une seule ligne "Transport ... — texte
  libre". Le détail suit aussi quand un devis est transformé en client
  réel (Collecte, Dépôt, France & Europe) : il ne se perd plus au
  passage.
- ~~Sur la facture, le **payé / reste à payer** ne se voit pas assez
  d'un coup d'œil.~~ **Fait le 28/09 (v2.10.26 / v3.94.27).** « Il
  faudrait des codes couleurs. Pareil pour la livraison. » Montant payé
  et reste à payer, pour le colis comme pour la livraison, prennent
  désormais les mêmes couleurs que le badge de statut en haut de la
  facture : vert quand c'est réglé, rouge quand il reste quelque chose
  à payer.
- ~~**Agrandir le QR code** de l'étiquette.~~ **Fait le 24/09 (v1.82.0).**
  De 100 à 168 px à l'écran, et le dessin passe de 180 à 300 px pour
  rester net à l'impression. Une étiquette se scanne sur un colis posé au
  sol, souvent de biais et à bout de bras : 100 px, c'était trop juste.
- ~~Remplacer « Scanner en secours » par le **numéro de client**.~~
  **Déplacé le 24/09 vers l'espace Mamadou (§5).** Précision de Cobey :
  il ne s'agissait pas de l'étiquette. C'est la saisie de secours du
  livreur, pour les fois où le QR refuse de se scanner. Rien à faire ici
  tant que son espace n'existe pas.

---

## 5 · Espace Mamadou — livreur à Dakar (lien externe)

**Fait le 01/10 (v2.11.1 / v3.95.1)**, sauf les totaux de livraison
chiffrés (voir plus bas — une question reste en suspens). Nouvelle page
`mamadou.html`, à part comme `chauffeur.html`/`facture.html` (ne charge
pas departs.js, relit ses propres données en direct).

Deux accès bien distincts : Mamadou se connecte avec **son propre mot de
passe**, choisi par lui-même à la première ouverture (écran à son nom,
avec le logo DCT) ; la Direction dispose d'un **accès de test sans
code**, généré et régénérable depuis **Réglages > Livreur**, qui ouvre
littéralement le lien de Mamadou dans un nouvel onglet — pas une
réimplémentation séparée à maintenir en double (leçon tirée du chantier
facture.html/departs.js, qui a déjà demandé plusieurs rattrapages cette
session pour rester synchronisé). La Direction peut aussi réinitialiser
son mot de passe s'il l'oublie.

Construit : les 3 cases d'accueil (scanner, saisie de secours,
containers), le scan QR (même jeton `DCTQR1:` que l'appli interne — les
étiquettes déjà imprimées fonctionnent telles quelles), la saisie de
secours par numéro de client dans le container choisi (containers
affichés avec drapeau, date et nombre de clients pour s'y retrouver), la
liste des clients d'un container — **limitée aux containers du
Sénégal, le Mali est hors de son périmètre** — avec filtres (payé/reste
à payer, avec livraison, par région de livraison) et tri par numéro de
place comme Départ, la fiche client (photos de la collecte cliquables en
plein écran pour bien identifier le colis, description, nombre de
colis, statut payé/reste visible immédiatement), l'encaissement du
colis et de la livraison (deux caisses séparées, comme partout ailleurs
dans l'appli), ses propres photos de remise (1 à 5, obligatoires) et la
validation de la livraison — verrouillée tant qu'il reste un montant à
encaisser ou qu'aucune photo de remise n'a été prise. Il peut aussi
valider lui-même l'étape **« Arrivée au dépôt »** dans le suivi du
container, visible uniquement quand c'est la prochaine étape attendue —
il est sur place avant tout le monde. Chacune de ses actions (mot de
passe, encaissement, validation, arrivée au dépôt) est notifiée dans
l'Activité DCT.

**v2.20.20 (01/10) :** Cobey, après avoir cherché puis testé en
conditions réelles : « je n'ai pas trouvé l'endroit où il valide
l'arrivée du container » (répondu : Accueil > Containers > le container
> le bouton apparaît quand « Arrivée au port de Dakar » a déjà été
validée côté appli), puis : « j'ai vu aussi quand j'ai testé, quand je
valide l'arrivée au dépôt de Dakar par Mamadou Niass, ça ne le mettait
pas à jour sur le suivi transport de DCT. » L'écran Suivi transport
(`s-dep-etapes`) ne se redessinait que sur un clic fait DEDANS — pas
quand la mise à jour venait d'ailleurs (ici, mamadou.html, par le même
chemin Firebase `departs/{id}/etapesTransport`) pendant que l'écran
était déjà ouvert côté DCT. Corrigé : cet écran se met maintenant à
jour tout seul, comme les autres déjà couverts (liste des départs,
Espaces, Nouvelle collecte), dès que la donnée change — où que ce soit.

**v1.6.0 (mamadou.html, 02/10) :** Cobey, capture d'écran de l'espace de
Mamadou Niass à l'appui, trois points dans le même message :

1. « Le statut de livraison affiche toujours une étape en avance par
   rapport au suivi de transport de la case départ de DCT. » Cette page
   affichait `etapeSuivante()` (la PROCHAINE étape à valider) sous le
   libellé « Étape en cours » — alors que « En cours de navigation » est
   une phase qui dure, pas un événement ponctuel : la cocher ne veut pas
   dire que l'étape suivante (Arrivée au port) a déjà commencé. Reprend
   ici l'exception déjà posée côté DCT pour la même raison (facture
   publique, v1.94.36) : tant que « navigation » est la dernière étape
   cochée, c'est elle qui est « en cours », pas celle d'après. Le reste
   (ce qu'il a le droit de valider lui-même) ne change pas.
2. « Niass a besoin de savoir le total facturé en livraison du
   container, le total encaissé et le total restant [...] comme dans
   les containers de bilan financier, mais adapté à la livraison ! »
   Nouveau bandeau en haut du container (visible seulement s'il contient
   au moins un client avec livraison), qui somme la caisse livraison
   (jamais le colis) de tous ses clients.
3. « Pour chaque client on doit avoir le montant du prix de la
   livraison sur sa case. » Chaque carte affiche maintenant son prix de
   livraison et, s'il en reste, ce qu'il reste à payer dessus — même
   principe que le colis juste au-dessus (jamais l'encaissé, règle
   v1.0.0 inchangée pour le colis ET pour ce nouvel ajout livraison).

**v1.6.1 :** Cobey, sur ce même badge livraison : « c'est bon mais ça
manque de couleur pour distinguer ce qui a été payé et ce qui reste. »
Le badge était toujours orange, soldé ou pas. Reprend maintenant le
même code couleur que le colis juste au-dessus : orange tant qu'il
reste à payer, vert une fois soldée.

**v1.6.2 :** Cobey : « est-ce qu'on peut avoir le détail de ce qui a
été encaissé par DCT et le détail de ce qui sera encaissé par Mamadou
Niass. Comme ça, il verra, lui, ce qu'il a récolté et il verra aussi ce
que Dakar a récolté. » Chaque versement livraison porte déjà qui l'a
encaissé (`par` — posé aussi bien côté DCT que depuis cette page) : pas
de nouvelle donnée à ajouter, juste une addition supplémentaire. Le
bandeau « Encaissé » du container se décompose maintenant en 2
sous-lignes : « dont par DCT » et « dont par Mamadou », qui se
partagent ce même total.

**v1.6.3 :** Cobey : « dans activité, on doit voir tout ce que fait
Mamadou Niass quand il se connecte et quand il valide. Et... Enfin,
tout ce qu'il fait sur l'application doit être sur activité. » Trois
trous dans la couverture déjà en place (encaissement, validation de
livraison, arrivée au dépôt, mot de passe choisi/changé) :
- **la connexion elle-même** n'était jamais notifiée (seul un
  changement de mot de passe l'était) — ajoutée au point unique où
  l'accueil s'affiche réellement (une fois par ouverture de l'app,
  quel que soit le chemin : mot de passe saisi, déjà connecté,
  mot de passe tout juste créé) ; jamais pour le lien de test
  Direction, qui n'est pas Mamadou ;
- **l'ajout** d'une photo de remise n'était pas notifié ;
- **la suppression** d'une photo de remise non plus.

Ce qui reste **non construit** : ce que Mamadou touche lui-même par
livraison (commission/forfait) — **question toujours en suspens pour
Cobey**, sur quelle base il est rémunéré ; sans cette règle, impossible
de calculer « ce qu'il va toucher » séparément de ce que DCT encaisse.

Un accès séparé, sur le modèle du lien des chauffeurs externes.

**Confirmé le 01/10 :** c'est bien le livreur à Dakar, avec son **propre
lien permanent** (contrairement au code des chauffeurs externes, qui est
à usage unique par collecte — il faut un nouveau système de code/lien
durable, pas `dct_codes_externe`).

### Ses écrans
- une **case QR code**, pour scanner une étiquette ;
- une **saisie de secours**, juste à côté : quand le QR refuse de se
  scanner (étiquette abîmée, mal imprimée, colis mal éclairé), Mamadou
  tape un numéro à la main et arrive sur la même fiche client. C'est ce
  que Cobey appelait « scanner en secours » (précisé le 24/09) ;
- une **case container**, pour accéder aux clients comme le carré Départ,
  mais **sans aucun total d'argent du container**.

**Confirmé le 01/10 :** il tape le **numéro de client** (`CL-0001`),
selon le container déjà sélectionné à l'écran précédent — pas la grande
ligne complète de l'étiquette.

### Au scan d'une étiquette
- si le client a payé → l'information **en vert** ;
- les photos des colis, la description et le nombre de colis ;
- un bouton pour **valider la livraison** ;
- si le client n'a pas payé, ou partiellement : le **montant restant**,
  qu'il encaisse avant de pouvoir valider ;
- la **livraison** suit le même principe, affichée à part sur le même
  écran.

### Filtres
payé / non payé · avec / sans livraison · par région

### Totaux de livraison, dans sa case container
- ce qu'il va toucher
- ce qui a été encaissé par DCT
- ce qu'il encaisse sur place
- le total des deux, et le total global des livraisons

**Précision du 01/10, Cobey :** « sa case container, lui ne doit voir
uniquement que ce qu'il reste à payer pour les clients, il ne doit voir
aucun prix encaissé ! » — dans la liste des clients d'un container (pas
les totaux de livraison ci-dessus, qui restent), chaque client **n'affiche
que le reste à payer** s'il y en a un ; jamais un montant déjà encaissé.
Un client soldé n'affiche aucun chiffre (juste le vert déjà prévu
ci-dessus).

### Case miroir pour la Direction
**Demandé le 01/10, Cobey :** « il faudra aussi mettre une case miroire
pour la direction et moi, pour qu'on puisse voir son interface, faire des
tests éventuellement aussi. » Un accès (depuis l'espace Direction, pas le
lien externe) qui affiche exactement l'interface de Mamadou — mêmes
écrans, mêmes règles d'affichage — pour qu'Eric et la direction puissent
voir ce qu'il voit et tester sans passer par le lien externe.

**Fait le 01/10 — complété par Cobey dans la foulée :**
> « alors il faudrait un mot de passe qu'il pourra choisir avec une
> interface d'accueil pour lui avec son nom Mamadou Niass et le logo de
> DCT, il ne doit avoir accès qu'aux containers du Sénégal pas du Mali,
> nous pour accéder à son espace on n'aura pas besoin de code, et tout ce
> qu'il fera devra être notifié dans les notifications. Pour la saisie de
> secours, les containers ne sont pas détaillés assez, difficile pour lui
> de se repérer. Il doit pouvoir cliquer sur les photos pour bien
> identifier les colis, et lui doit prendre également maximum 5 photos
> pour valider le paiement [la livraison]. »
>
> « il doit également pouvoir valider dans le suivi des containers
> l'arrivée au dépôt à Dakar, car il sera là-bas en premier lieu ! »

Tout est construit (détail technique ci-dessus, dans le résumé de tête
de section) : mot de passe choisi par Mamadou (écran à son nom + logo
DCT), accès Direction sans code, périmètre Sénégal uniquement, zoom des
photos colis, photos de remise obligatoires (max 5), notifications sur
chaque action, containers détaillés dans la saisie de secours, et
validation de l'arrivée au dépôt.

**01/10 — deux corrections, capture à l'appui :**
- « le logo ne s'affiche pas pour lui » → le fichier image avait été
  tronqué en le recopiant ; puis « reprends le même logo que celui de
  l'écran d'accueil de DCT » → corrigé une seconde fois avec les octets
  exacts du vrai logo de l'écran de connexion (`#dct-logo`),
  au lieu de celui, différent, de facture.html.
- « le système de filtre est plutôt chaotique, il y a trop
  d'informations [...] il faudrait [...] des menus déroulants, pour les
  régions ou quelque chose de plus facile » — la case Container listait
  une pastille par région (jusqu'à 16 sur un seul container). Seul
  payé/reste à payer/soldé reste en pastilles (3 choix) ; livraison et
  région passent en deux menus déroulants.
- « j'ai remarqué aussi que le bouton retour quand on clique sur des
  clients nous revient à l'interface première. Le bouton retour doit
  faire revenir à chaque fois sur l'écran précédent. » — la fiche
  client renvoyait toujours à l'accueil, quel que soit l'écran d'où on
  l'avait ouverte (container, saisie de secours, scan). Elle revient
  maintenant à cet écran précis.

**01/10 — trois autres demandes :**
- « Mamadou Niass devrait avoir aussi les coordonnées du destinataire
  pour chaque client, car c'est avec eux qu'il va être en contact le
  plus souvent ! » — un bloc Destinataire (nom, téléphone, 2e numéro),
  séparé de l'expéditeur, apparaît en tête de la fiche client quand ces
  informations existent.
- « il doit pouvoir entrer les prix soit en euros soit en FCFA aussi »
  — l'encaissement (colis et livraison) propose désormais les deux
  devises, avec conversion en direct, au même taux fixe que le reste de
  l'application (1 € = 655,957 FCFA). Le montant est toujours stocké en
  euros ; le FCFA saisi et le taux du jour sont conservés à part pour
  l'historique.
- « les boutons retour sont mal placés, il faut à chaque fois descendre
  tout en bas de la page pour revenir en arrière, et je n'ai pas trouvé
  l'endroit où il valide l'arrivée du container à Dakar » — le bouton
  retour est désormais en haut de chaque écran (plus besoin de
  descendre toute une liste de clients pour le retrouver). Dans la case
  Container, une ligne reste affichée en permanence avec l'étape en
  cours du suivi transport (« Départ de Mitry », « En cours de
  navigation »…) — avant, seul le bouton « Valider l'arrivée au dépôt »
  apparaissait, et seulement à son tour, sans rien qui explique où en
  est le container en attendant.

**Fait le 01/10 (v1.5.0), Cobey**, capture d'écran de la fiche client
à l'appui : « sur l'interface de Mamadou, sur les photos, il ne voit
pas l'heure et qui a pris la photo. Il faut le mettre. » Chaque photo
de remise (preuve de livraison) enregistrait déjà l'heure exacte et
l'auteur (`ts`/`par`, au moment de la prise) — juste jamais affichés.
Une petite légende apparaît maintenant sous chaque vignette : l'heure
(HH:MM) et le nom de la personne qui l'a prise.

« Et aussi, moi, en tant qu'admin et avec la direction, il faut pouvoir
réinitialiser son mot de passe en cas de problème » — déjà en place
depuis le 01/10 (voir plus haut, "Réglages > Livreur" : bouton
**🔄 Réinitialiser son mot de passe**), Mamadou doit alors en choisir un
nouveau à sa prochaine connexion.

**Complété le 01/10 (v1.5.1), Cobey**, capture d'écran à l'appui :
la légende n'était sous la vignette que dans la petite liste de
photos — pas dans la vue **zoomée en plein écran** (en appuyant sur la
photo), là où Cobey regarde vraiment. L'heure et l'auteur apparaissent
maintenant aussi dans cette vue agrandie, pour une photo de remise.

**Complété le 01/10 (v1.5.2), Cobey :** « pour la photo de Mamadou qui
prend la photo, oui, on voit, mais pas pour les photos qui ont été
prises par les collaborateurs de DCT. » Les photos de colis (prises à
la collecte, affichées juste après "Nombre de colis" sur la fiche)
ont elles aussi une heure et un auteur enregistrés (posés par
l'appli principale au moment de la photo) — jamais montrés ici non
plus jusque-là. Même légende désormais que les photos de remise,
vignette et zoom compris.

**Complété le 01/10 (v1.5.3), Cobey :** « c'est bon, mais il manque la
date. » Les légendes (photos de remise et de colis) n'affichaient que
l'heure — la date (jj/mm) est ajoutée devant, utile pour une photo
qui ne daterait pas du jour même.

**Complété le 01/10 (v1.5.4), Cobey :** « pour son code faut mettre
l'interface sur des chiffres comme pour celui de DCT. » Le mot de
passe de Mamadou (création, connexion, changement) utilise maintenant
le même clavier numérique et la même présentation que le code PIN des
collaborateurs dans l'appli principale (4 chiffres, gros, centrés,
espacés) — un nouveau mot de passe doit désormais être composé de
4 chiffres exactement, comme le PIN. La connexion avec un mot de passe
déjà choisi avant ce changement continue de fonctionner telle quelle
(aucun verrou de format à la saisie, seulement à la création/au
changement), pour ne pas bloquer Mamadou s'il en avait choisi un
différent.

### ~~Visibilité des livraisons à Dakar + nouveau "Dépôt Dakar"~~
**Fait le 09/10 (v2.20.38 / v1.7.0 mamadou.html).** Longue discussion
avec Cobey (maquettes à l'appui, voir le fichier envoyé en PDF), en
plusieurs temps :

« Quand Mamadou Niass va délivrer les colis au client à Dakar [...] il
faudrait [...] sur chaque client une mention "délivré au client" avec
date et heure, comme ça on peut voir en un coup d'œil si un colis a été
livré, et voir ce qui n'a pas été donné. » Mamadou enregistre déjà
`c.livraisonValidee = {fait, ts, par}` depuis sa propre page en
validant une livraison — jamais affiché côté DCT jusqu'ici.
`_depBadgeLivraison(c)` (departs.js) comble ce manque, réutilisé sur
`depDetail`, le carré Dépôt et `depRenderFicheLecture` : badge vert
« Délivré au client · date/heure » + qui l'a fait, ou orange « En
attente de livraison » sinon.

« On va créer un autre stock "dépôt Dakar" [...] » — revu en cours de
discussion : « une fois qu'on met en statut arrivé au dépôt à Dakar,
tous les colis devraient être au dépôt à Dakar [...] c'est Mamadou
Niass qui les délivre [...] ceux qui ne délivrent pas, c'est ceux qui
restent. » Pas de déplacement manuel au final : nouvel écran « Dépôt
Dakar » (case d'accueil ouverte à tout le monde) listant automatiquement
tous les clients (Collecte/Dépôt direct/France confondus) dont le
départ est en statut **Arrivé** et qui ont une livraison à Dakar.

Décompte aligné sur l'article « Retrait des colis » des CGV (48h
ouvrées, puis 5 €/jour de gardiennage, alerte à 60 jours), calculé
depuis l'horodatage de l'étape « Arrivée au dépôt » du départ — déjà
enregistré aujourd'hui (validation par Mamadou lui-même ou côté DCT),
rien de neuf à saisir pour ça. Trois états avec code couleur : gris
dans les 48h, orange avec le montant de gardiennage qui s'additionne
jour après jour, rouge (fond de carte compris) passé 60 jours. Comme
pour les frais de ramassage : le montant de gardiennage est calculé et
affiché, jamais ajouté tout seul à la facture — c'est l'équipe qui
décide de l'appliquer ou non au moment de régler.

« Peut-être mettre un modal de confirmation quand il délivre au
client ? » Fait : même principe que le reste de l'appli (jamais de
`confirm()` natif pour une action qui ne se refait pas) — une fenêtre
habillée « Confirmer la livraison à [nom] ? » avec la dernière photo de
remise en aperçu, avant d'écrire définitivement la date et l'heure.

« Une fois qu'il valide la livraison, l'écran revient dans le container
[...] si il passe par le QR code, il revient dans l'espace QR code pour
scanner un autre client [...] pareil si il passe par le scan de
secours. » `fermerFiche()` (mamadou.html) lisait déjà `_ficheProvenance`
pour savoir où revenir, mais la validation d'une livraison rouvrait la
même fiche au lieu d'y renvoyer — corrigé. Au passage, la provenance du
scan QR pointait vers l'accueil plutôt que vers le scanner lui-même : un
client scanné puis délivré ramenait donc à l'accueil, pas prêt à
scanner le suivant — `fermerFiche()` relance maintenant la caméra
(`ouvrirScan()`) quand on revient sur l'écran de scan, que ce soit après
une validation ou un simple retour.

« Il aurait une case du dépôt de Dakar, la même que pour DCT, mais il
reste dans son appli. » Nouvelle 4ᵉ case sur l'accueil de Mamadou
(« Dépôt Dakar »), menant à une vue consolidée — dans le style propre à
sa page, pas celui de DCT — de tous ses colis encore à livrer, tous
containers arrivés confondus (hors Mali, comme partout ailleurs sur
cette page) ; mêmes clients, même fiche, même bouton de livraison que
depuis l'écran Containers, juste un autre chemin pour y arriver.

**Suite, le 09/10 (v2.20.40 / v3.95.10) — réorganisation côté DCT.**
Cobey, après avoir testé : « je vois pas le dépôt de Dakar côté DCT »
— corrigé d'abord (v3.95.9) : un oubli bumpait `DEP_VERSION` sans
`APP_VERSION`, qui seul force le rechargement de `departs.js` (règle
déjà documentée dans `dct-app.html` depuis un incident similaire le
27/09, récidive). Puis, une fois le Dépôt Dakar bien visible, nouvelle
demande : « on va plutôt faire une case "Stockage" à côté de la case
"Départ" [...] y mettre celui de Mitry, celui de Dakar, pour moi,
Bureau et direction, comme ça dans la case Départ on laisse que les
containers. »

Le Dépôt Dakar quitte donc sa case dédiée sur l'accueil, et le Dépôt
(Mitry) — qui vivait mélangé aux pays Sénégal/Mali dans l'écran
Départs, sans jamais être un vrai container — quitte cet écran aussi.
Les deux rejoignent une nouvelle case unique **STOCKAGE**, réservée au
Bureau et à la direction (jamais ouverte au terrain, contrairement à
« Inscription au dépôt », qui reste un outil opérationnel séparé pour
tous) : un écran de choix (Mitry / Dépôt Dakar), chacun menant à son
écran habituel inchangé, avec un bouton retour qui ramène maintenant à
ce choix plutôt qu'à l'ancien emplacement. L'écran Départs > choix du
pays ne montre plus que Sénégal et Mali.

**Suite, le 09/10 (v2.20.41 / v3.95.11) — compteurs des cases d'accueil
corrigés.** Cobey, sur la nouvelle case STOCKAGE : « C'est quoi 14
Mitry ? Sa sort d'où ? » puis, en comparant : « Même inscription au
dépôt il dise ça ». Les deux sous-titres (case STOCKAGE → "X Mitry" et
case INSCRIPTION AU DÉPÔT → "X clients au dépôt") recopiaient
`Object.keys(depotClients).length` : le nombre TOTAL de clients jamais
inscrits en "Dépôt direct", toutes périodes et tous départs confondus
(y compris des containers archivés depuis longtemps) — un nombre qui ne
correspond à rien de ce que montrent les écrans une fois ouverts.
Corrigé : la case STOCKAGE annonce maintenant le vrai compte de clients
en attente à Mitry (`compteursDepart(DEP_ID_DEPOT).clients`, déjà
utilisé correctement dans l'écran de choix lui-même) ; la case
INSCRIPTION AU DÉPÔT annonce la somme des clients des départs
actuellement ouverts à l'inscription — le même total que l'écran
affiche une fois ouvert.

**Suite, le 09/10 (v2.20.42 / v3.95.12) — filtre "Livraison" de l'écran
Départ, en menu déroulant.** Cobey, sur l'écran "Chargement DKR" :
« Les filtre son mal présenté, je voudrai un truc plus propre [...] Les
filtre de la partie de Mamadou Niass on l'a pas mal. » Même principe
déjà appliqué chez Mamadou (`_cdRenderFiltres`, v1.2.0) : le filtre le
plus consulté (Payé/Non payé) reste en pastilles, une seule ligne ; le
filtre secondaire (Livraison) passe en petit menu déroulant au lieu
d'une deuxième rangée de pastilles qui se chevauchait sur petit écran.

**Suite, le 09/10 (v2.20.43 / v3.95.13) — badge "en attente de
livraison" retiré avant l'arrivée du container.** Cobey, sur un
container encore en préparation (pas même parti) : « Ya des client en
attende de livraison j'ai pas compris pk, aucun container n'est arrivé
au dépôt de Dakar, c'est pas logique. » Le badge orange "⏳ En attente
de livraison" (`_depBadgeLivraison`) s'affichait pour tout client avec
livraison à Dakar, dès son inscription — y compris sur un départ encore
en préparation ou en route, bien avant que Mamadou n'ait quoi que ce
soit à livrer. Corrigé : ce badge n'apparaît plus que si le départ est
réellement arrivé au dépôt (`statut === 'arrive'`, même condition que
_depListeDepotDakar/l'écran Dépôt Dakar) ; avant l'arrivée, l'étiquette
"🚚 livraison" déjà affichée sur la ligne du client suffit à annoncer
l'intention, sans faux sentiment d'urgence. Le badge vert "Délivré au
client" reste affiché normalement dès qu'une livraison est validée.

**Suite, le 14/10 (v1.13.0 Mamadou) — un container reste invisible tant
que DCT n'a pas validé son départ.** Cobey : « il ne doit avoir accès
qu'aux gros conteneurs qui font partie de Mitry-Mory. C'est-à-dire que
tant que DCT n'a pas validé au niveau du suivi de transport l'étape 1,
Mamadou Niass ne peut pas avoir accès aux conteneurs. Par souci de
confidentialité de nos clients. » Puis, précisé : « il ne doit même pas
voir le conteneur. Le conteneur et ses informations n'apparaissent que
quand DCT valide l'étape du transport. »

Jusqu'ici seul le pays (Sénégal/Mali) filtrait ce que Mamadou voit
(`containerAutorise`, déjà le seul passage obligé pour la liste des
containers, le Dépôt Dakar, le scan et la saisie de secours). La même
fonction exige maintenant en plus que la 1ère étape du suivi de
transport (« Départ de Mitry ») soit cochée côté DCT — sinon le
container n'apparaît nulle part, comme s'il n'existait pas encore.

---

## 6 · Rapport financier

### ~~La taxe du partenaire, sur les conteneurs du Mali~~
**Fait le 02/10 (v2.14.0 → v2.17.0).** Cobey : « pour les clients Mali,
en fait, avec le partenaire avec lequel on envoie, il y a des taxes.
[...] si on facture un baril à 150 euros à une cliente, comme ce n'est
pas nous qui gérons le conteneur, c'est le prestataire [...] il va nous
prendre 120 euros, par exemple. Et le reste, ça sera pour nous. [...]
le client, lui, sera facturé de la totalité. [...] on ne veut pas
fausser les résultats. »

DCT ne gère pas les conteneurs du Mali : c'est un partenaire qui prend
en charge l'envoi, et il prélève sa part sur chaque client — le client,
lui, règle bien la totalité facturée, sur sa facture comme avant.

**Revu le même jour (v2.15.0)** : la première version posait le champ
sur la fiche de chaque client (Collecte, Dépôt direct, France &
Europe), comme Cobey l'avait d'abord demandé — mais il manquait de
visibilité (« j'ai pas bien compris où est-ce que j'en rentre le
montant »), puis Cobey a reconsidéré l'emplacement : « je voulais
plutôt pouvoir gérer ça dans le rapport financier, dans la carte
container Mali [...] on ne fait aucune dépense, on ne gère rien [...]
cette étape-là se fait en amont, après avoir enregistré les clients
[...] la taxe prestataire ne concerne que de l'interne [...] il ne faut
pas qu'on le fasse depuis chaque case de Collecte/France &
Europe/Dépôt direct, mais qu'on le fasse directement dans le bilan
financier, dans le container, en interne. »

Le champ a donc été retiré des trois fiches client. La saisie se fait
désormais **uniquement** depuis **Rapport financier > Containers >
[un container du Mali]**, qui liste tous ses clients (Collecte, Dépôt
direct et France & Europe confondus) — rien sur la fiche du client,
rien sur sa facture.

**Ajusté le même jour (v2.16.0)**, encore sur ce même écran. D'abord :
« il faudrait retirer tout ce qui est dépenses et autre gestion du
conteneur similaire à Sénégal, car on n'a pas besoin » — DCT ne gérant
ni le container ni ses dépenses côté Mali, toute la carte « Dépenses de
ce container » (fixes, tournées de camions, bouton « Gérer les
dépenses ») a disparu pour ces containers-là ; elle reste exactement
telle quelle pour le Sénégal. À la place, une carte plus légère :
Total encaissé, Taxe prestataire, Résultat réel.

Ensuite : « il faudrait aussi avoir le détail de la fiche client [...]
les prix, la soustraction pour chaque client [...] une interface qui
reprenne les informations de la facture et qu'on puisse enlever la
taxe et avoir le prix réel pour chaque client [...] sans être dans la
facture réelle, pour pas que ça change la facture du client [...] on
clique sur le client et on tombe sur une interface. » Chaque client de
la liste s'ouvre donc maintenant en tapant dessus, sur un écran dédié
qui reprend son détail de colis **en lecture seule** (jamais l'écran
de la vraie facture), avec la taxe à saisir juste en dessous et le
« Prix réel pour DCT » (facturé − taxe) recalculé automatiquement.

Le bilan financier montre **les deux chiffres** (confirmé par Cobey :
les deux, pas l'un à la place de l'autre) :
- dans le détail d'un container du Mali, sous le « Total encaissé »,
  une ligne « 🤝 Taxe prestataire » et un « Résultat réel après
  taxes » ;
- dans le Bilan global (Rapport financier > Bilan), sous le
  « Bénéfice » habituel, une ligne « Taxes prestataire » (tous
  conteneurs Mali confondus) et un « Bénéfice réel » — n'apparaît que si
  au moins une taxe a été renseignée.

**Corrigé le même jour (v2.17.0)** : Cobey a repéré que la taxe ne se
retirait que dans l'écran du container, pas partout où un « Bénéfice
réel » s'affiche — « les bénéfices réels ne tiennent pas compte de la
soustraction de la taxe du prestataire ». Le calcul central
(`_depResultatColis`, utilisé par le détail du container, les cartes de
la liste Containers et le détail « Dépenses par catégorie ») retire
désormais la taxe prestataire partout où il est utilisé ; le sous-titre
de la carte d'un container Mali dans la liste Containers dit maintenant
« encaissé − taxe prestataire » au lieu de « encaissé − dépenses », qui
n'avait pas de sens pour un container que DCT ne gère pas.

Rien ne change pour les conteneurs du Sénégal.

### ~~Le carburant, absent des dépenses fixes~~
**Fait le 30/09 (v2.10.32 / v3.94.33).** Cobey : « rajoute le carburant
dans les dépenses fixes, dans le bilan financier. »

Le carburant n'existait jusqu'ici que côté tournée des camions (par
jour de collecte). Un achat de carburant qui ne se rattache à aucune
collecte précise (une réserve, un plein pour le générateur…) a
maintenant sa place aussi dans les dépenses fixes d'un container — le
poste « ⛽ Carburant » apparaît dans le menu de "Dépenses du
container", et remonte comme les autres dans le total du Bilan
financier.

### ~~Chauffeur France, absent des dépenses fixes~~
**Fait le 02/10 (v2.20.6).** Cobey : « dans Rapport financier, dans les
dépenses fixes, tu peux ajouter "Chauffeur France". » Nouveau poste
« 🚗 Chauffeur France » dans le menu de "Dépenses du container", pour
la paye du chauffeur des tournées France & Europe — jusqu'ici sans
case dédiée, noyée dans "Autre" ou "Salaires".

### ~~L'en-tête de jour du "Report des tournées", qui se chevauchait~~
**Fait le 29/09 (v2.10.28 / v3.94.29).** Cobey, capture d'écran à
l'appui : « l'affichage des prix total par jour n'est pas optimal.
Elle se chevauche sur d'autres écritures. » La date du jour (« DIMANCHE
13 SEPTEMBRE 2026 ») et le total + bouton Modifier partageaient une
seule ligne, et une date longue poussait le total par-dessus. La date
est maintenant sur sa propre ligne, le total et le bouton juste en
dessous, alignés à droite — plus aucun chevauchement possible, quelle
que soit la longueur de la date.

### ~~Le bénéfice réel, container par container~~
**Fait le 28/09 (v2.10.27 / v3.94.28).** Cobey, capture d'écran de la
liste « Containers » à l'appui : « on devrait voir pour chaque
conteneur les bénéfices réels obtenus, c'est-à-dire les bénéfices
payés, pas facturés. Comme ça on sait directement combien on a touché
par conteneur. »

Chaque carte de la liste affiche désormais une ligne « 💰 Bénéfice réel
(encaissé − dépenses) », en vert ou en rouge selon le signe — le même
chiffre que le « Résultat colis » déjà calculé dans le détail d'un
container (colis réellement encaissés, moins dépenses fixes et
tournées ; la livraison, caisse à part, n'y entre pas), mais visible
sans avoir à ouvrir la carte.

### ~~Salaires : savoir à qui, et combien~~
**Fait le 28/09 (v2.10.27 / v3.94.28).** Cobey, sur l'écran « Dépenses
du container », poste « Salaires » : « on devrait avoir une autre case
avec tous les noms, où on peut choisir les noms de chaque
collaborateur, moi y compris. Et pour savoir le montant versé. C'est-
à-dire tous les collaborateurs à part Aminata. »

Une case « Choisir… » apparaît maintenant sous le poste et le montant,
uniquement pour « Salaires » — tous les collaborateurs sauf Aminata
(Eric compris), reconstruite à chaque bascule vers ce poste pour ne
jamais garder un nom choisi pour une autre dépense. Le choix est
obligatoire pour enregistrer une dépense « Salaires », et le nom
retenu s'affiche ensuite sur sa ligne dans la liste des dépenses du
container.

### ~~Dépenses par camion~~
**Fait le 24/09 (v1.61.0).** Case « 💰 Dépenses du camion » juste sous
l'impression des étiquettes, avec le total sur le bouton. Trois natures :
carburant, déjeuner, autre. Chaque ligne est horodatée et signée.

Le collecteur saisit lui-même (question tranchée par Cobey : « chaque
camion entre les dépenses qu'ils ont fait lors de la collecte »). Il peut
se corriger dans les 30 minutes, comme pour un versement ; passé ce
délai, seule la direction retire une ligne.

L'écran camion affiche désormais **💰 Dépenses de la tournée** et
**✅ Gain net du camion** sous le bloc finance existant. Stocké dans
`dct_depenses/<collecte>/<camion>`, prêt pour l'écran recettes /
dépenses / bénéfice.

### ~~Écran recettes / dépenses / bénéfice~~
**Fait le 24/09 (v1.63.0).** Rapport financier > **Bilan**. Recettes,
dépenses, bénéfice en tête, puis le détail de chaque côté. Le bénéfice
suit tout seul.

Les recettes sont l'argent **réellement encaissé sur les colis**, tous
containers. Ce qui reste dû est rappelé à part, en orange, et ne compte
pas tant qu'il n'est pas versé.

**La livraison ne rejoint jamais le bénéfice** (v1.70.0 / v1.71.0). Elle
a son propre bloc sur le Bilan — encaissé, reste dû — et le résultat
d'un container s'appelle « Résultat colis ». Cet argent se partage avec
le livreur : son décompte viendra dans l'espace Mamadou.

### ~~Dépenses fixes, saisies à la main~~
**Fait le 24/09 (v1.63.0), rattachées au container le même jour
(v1.66.0).** Elles ne vivent plus au niveau du bilan mais **dans chaque
container** : on ouvre le container depuis Rapport financier, puis
« Gérer les dépenses de ce container ». Six motifs dans une case à
choisir, le montant juste à côté : loyer · dédouanement · container ·
salaires · location · autres. Chaque ligne est datée et signée.

Le même écran **reporte les dépenses des camions** qui ont rempli ce
container, collecte par collecte. Quand un camion a rempli deux
containers sénégalais, ses frais se répartissent au prorata de ses
clients : rien n'est compté deux fois, et la somme des containers
redonne le total du bilan.

**Le Mali ne porte aucun frais de tournée** (v1.67.0) : ces containers
sont affrétés par un prestataire, Dakar City ne fait que lui confier des
clients. Le camion a bien roulé pour ces colis, mais la dépense revient
au container Sénégal du même camion. Un container malien n'affiche donc
que ses dépenses propres, avec l'explication à l'écran.

Le container affiche alors son **résultat** : encaissé − dépenses.

### ~~Le doublon du Bilan~~
**Réglé le 24/09 (v1.83.0).** Le bloc « Recettes des colis », en bas du
Bilan, n'avait qu'une ligne — et cette ligne affichait exactement le même
chiffre que « Recettes » en tête d'écran (repéré par Cobey). Le bénéfice,
lui, n'a jamais compté cet argent deux fois : c'était l'affichage qui se
répétait.

Le bloc est retiré. Sa seule information utile, « hors livraison » et le
nombre de containers, est remontée sous la ligne Recettes. Le bloc
Dépenses reste : lui a bien deux sources à détailler, camions et
dépenses fixes, dont la somme fait le total affiché plus haut.

### ~~L'argent enregistré en trop~~
**Fait le 24/09 (v1.84.0).** Cobey, en vérifiant un container à la
main : « je soustrais le montant facturé au montant reçu, le chiffre en
rouge ne correspond pas à l'écart, pourquoi ? » Puis, quand j'ai parlé de
trop-perçu : « un client paye ce qu'il doit, il n'y a pas de surplus ».

Il a raison, et c'est tout le problème. Le « reste dû » se calcule fiche
par fiche et ne descend jamais sous zéro : le trop-versé d'un client
n'annule pas la dette d'un autre — heureusement. Mais du coup il
n'apparaissait nulle part, et ne se devinait qu'en comparant deux totaux
à la main.

Chaque caisse d'un container affiche maintenant, **et seulement s'il y a
lieu**, un bandeau orange : « ⚠️ 534 € enregistrés en trop sur 3 fiches
— le versé dépasse le prix ». On le touche, on obtient les noms, le
détail (facturé / versé / écart) et l'accès direct à la facture pour
corriger. Un container sain n'affiche rien.

C'est presque toujours une erreur de saisie : un versement livraison tapé
dans la case colis, un acompte pris avant que le prix soit fixé, un prix
baissé après un paiement.

### ~~Les fiches sans prix fixé~~
**Fait le 25/09 (v1.89.0).** Repéré par Cobey sur le container du
13/09 : des clients dont le prix n'est pas encore convenu s'affichent
« 0 € ». Ils ne devaient donc rien, et disparaissaient de la liste des
clients à relancer — alors qu'il y a bien de l'argent à encaisser
derrière, on ignore simplement combien.

Ils ne peuvent pas rejoindre le RESTE DÛ : inventer un montant
fausserait la caisse. Ils ont donc leur propre ligne, qui compte des
fiches et non des euros :
- dans chaque container, sous les deux caisses : « ❓ 3 fiches sans prix
  fixé », qui se déplie et donne les noms, avec le bouton
  « Facture · fixer le prix » et la mention de ce qui a déjà été versé ;
- dans le Bilan, un rappel qu'elles ne sont comptées dans aucun des
  chiffres du dessus.

N'apparaît que s'il y en a. Deux cas traités pareil : la fiche marquée
« prix à définir » à l'inscription, et celle dont le prix est resté vide.

### ~~Container~~
**Fait le 24/09 (v1.56.0).** Total payé et total dû, séparément pour les
colis et pour la livraison, sur chaque container et en cumul.

### ~~Anciennes données~~
**Abandonné le 24/09 (v1.73.0).** Pas de reprise du tout : la nouvelle
application repart de zéro en septembre 2026 et ne compte que ce qui
passe par elle. Le bloc « Bénéfice repris de 360 » a été retiré.

### Statistiques

#### ~~Comparer~~
**Fait le 25/09 (v1.86.0), déplacé et renommé le même jour
(v1.87.0 / v1.88.0).** Rapport financier > **Statistiques**, la
troisième case après Bilan et Containers, dans cet ordre voulu par
Cobey : d'abord où on en est, ensuite d'où ça vient, enfin comment ça
évolue. C'est de l'argent et des containers qu'on compare, pas le
travail des collaborateurs — le carré Statistiques de l'accueil, lui,
garde son classement. On choisit d'abord
**quoi** — 📆 Année, 📅 Mois ou 📦 Container — puis **lequel**, de chaque
côté. Le type vaut pour les deux : on compare une année à une année, un
mois à un mois, un container à un container.

Le choix ne dépasse jamais douze cases à la fois : une rangée d'années,
puis la grille des douze mois (les mois sans container sont grisés).
Pour un container, on descend d'un cran de plus — année, mois, puis le
ou les containers de ce mois-là : vingt-quatre containers dans l'année
se réduisent à deux cases. Chaque case porte sa date en gros et son nom
dessous, parce qu'ils s'appellent presque tous « Chargement DKR ». Chaque côté garde son année à lui —
c'est ce qui permet septembre 2026 contre septembre 2027. Un bouton ⇆
intervertit les deux côtés, années comprises.

*(v1.90.0 — la première version empilait mois, années et containers dans
un seul menu déroulant, qui allongeait de quelques lignes chaque mois :
« imaginons qu'on a six mois ou un an de containers, la liste sera
interminable ».)*

Un **graphique en colonnes** en haut — deux colonnes, hauteur
proportionnelle au chiffre, le montant écrit au-dessus. Une rangée de
cases choisit ce qu'on regarde : chiffre d'affaires, encaissé, reste dû,
dépenses, bénéfice, clients, colis. Dessiné en HTML, sans librairie :
marche hors connexion et à l'impression.

Sous le graphique, les sept lignes avec l'écart en euros et en
pourcentage. Vert quand c'est une bonne nouvelle — donc rouge quand les
dépenses ou le reste dû montent. La livraison a son bloc à part, comme
partout ailleurs.

Tout se recalcule à la volée depuis les containers : rien n'est stocké.

**?** Reste à faire : des graphiques par poste (au-delà de la
comparaison), si le besoin se confirme à l'usage.

#### Notes d'origine
**Comparer les containers entre eux** (note de Cobey, 24/09/2026) :
- comparer **au mois** ou **à l'année**, au choix ;
- et surtout **choisir soi-même** les mois ou les années à mettre côte à
  côte — pas seulement le mois en cours contre le précédent. Par
  exemple septembre 2026 contre septembre 2027, ou toute l'année 2026
  contre toute l'année 2027.

Ce qu'on a déjà, container par container, et qui peut donc se comparer
sans rien stocker de nouveau : le total facturé, l'encaissé, le reste
dû, les dépenses (tournées + fixes), le résultat colis, le nombre de
clients et le nombre de colis. La livraison reste à part, comme partout
ailleurs.

**?** Sur quoi porte la comparaison en priorité — le chiffre d'affaires,
le bénéfice, le nombre de clients ? À préciser avec Cobey avant de
dessiner les graphiques : c'est ce qui décide de ce qu'on met en avant.

---

### ~~« Total prévu » retiré de la carte « Suivi financier »~~
**Fait le 14/10 (v3.99.11).** Cobey : « enlève le "total prévu" car ce
qui importe c'est les total facturé, c'est ce prix qu'on facture au
client ! » Cette ligne comptait tous les clients assignés au camion,
pas seulement ceux déjà validés — donc un montant qui ne correspond à
aucune vraie facture. Retirée aux 4 endroits où la carte existe : écran
d'un camion (Collecte et France & Europe) et bandeau « Suivi financier
global » d'une collecte entière (Sénégal et France & Europe). Le calcul
de « Restant à ramasser » continue de tourner pareil en interne (total
des clients assignés moins facturé) — seule la ligne d'affichage
disparaît.

**Suite, le 14/10 (v3.99.12) — « Restant à ramasser » aussi retiré.**
Cobey : « il sert plus à rien du coup, cette ligne est restée. » Une
fois « Total prévu » parti, cette ligne n'avait plus de repère pour se
situer — retirée aux mêmes 4 endroits. Seules ces deux lignes
d'affichage disparaissent ; les calculs internes (dont la barre de
progression « % facturé ») restent inchangés.

---

### Un client supprimé de force décalait la numérotation du camion
**Fait le 14/10 (v3.99.13 / v2.20.64).** Cobey, écran d'un camion
France & Europe : « un client a été retiré, mais le premier client de
la liste reste au numéro 2, bizarre » puis « le client 3 n'a pas de
bouton WhatsApp et le 2 n'a pas le bouton observation. »

Cause réelle : la suppression forcée d'une fiche France & Europe déjà
engagée dans un camion (réservée à la direction, pour nettoyer une
fiche de test allée jusqu'au bout — voir plus haut, "suppression d'une
fiche") effaçait bien la fiche, mais ne retirait pas son id du camion
(`tk.clients`/`tk.hours`/`tk.validated`/`tk.refused`). Ce client
"fantôme" ne produisait plus de carte à l'écran (sa fiche n'existe
plus), mais décalait quand même le numéro de tous les clients suivants
dans l'« Ordre de passage », et désalignait les boutons WhatsApp/
Observation (qui recollent chaque bouton à la bonne carte par
position).

Corrigé à la source : la suppression forcée nettoie maintenant aussi
le camion. Et pour les camions déjà abîmés par l'ancien bug, l'écran
d'un camion France & Europe se répare tout seul à l'ouverture (retire
discrètement tout id sans fiche derrière) — rien à refaire à la main.

---

### Bouton "🧾 Facture" manquant sur un client déjà validé (camion France & Europe)
**Fait le 14/10 (v3.99.14 / v2.20.65).** Cobey : « il manque le bouton
pour accéder à la facture, une fois la facture validée, il manque
aussi le bouton retour pour revenir directement dans le camion lui-
même, pas dans l'espace où on voit tous les camions avec le nom du
chauffeur. »

Côté Collecte, un client déjà validé a toujours eu un petit bouton
"🧾" sur sa carte pour rouvrir sa facture, avec un bouton retour qui
dit "← Camion" et ramène directement sur l'écran de ce camion — jamais
porté côté France & Europe (même angle mort que WhatsApp/Observation/
Photos, corrigés le 13/10). Généralisé aux deux parcours.

---

### Heure de départ et péage du comparatif : perdus en rechargeant l'appli
**Fait le 14/10 (v3.99.15).** Cobey : « dans trajet et coût, quand
j'entre une heure de départ et le montant de péage, ça ne se
sauvegarde pas, ça disparaît quand on quitte. »

Les deux ne vivaient que dans la mémoire du navigateur (l'heure de
départ dans une variable JS, le péage nulle part du tout) — perdus au
moindre vrai rechargement de l'appli, exactement ce qui venait d'être
demandé pour corriger le problème d'affichage en cache (fermer et
rouvrir l'appli). Posés maintenant sur le camion lui-même, comme la
ville de départ déjà sauvegardée juste au-dessus : survivent
désormais à un vrai rechargement, pas seulement à une navigation dans
l'appli.

---

### Bouton pour supprimer un client directement depuis la liste France & Europe
**Fait le 14/10 (v3.99.16).** Cobey : « j'ai pas de bouton pour
supprimer le client de France Europe, je veux supprimer le client de
la liste, pas contact en lui-même. »

Seule la fiche ouverte avait « 🗑️ Supprimer cette fiche » — rien
directement sur la liste « Clients inscrits ». Un bouton 🗑️ apparaît
maintenant sur chaque carte **encore en attente** (même garde que la
fiche : une fois le colis engagé, le bouton disparaît, comme avant).
Il supprime l'inscription — jamais le contact, qui reste dans le
carnet d'adresses pour une prochaine fois, exactement comme la
suppression depuis la fiche le fait déjà.

---

### Le Suivi en direct ne s'enclenchait jamais côté France & Europe
**Fait le 14/10 (v3.99.17).** Cobey : « on a démarré la collecte mais
le suivi ne s'est pas enclenché » puis, après vérification : « le
bouton Waze a été cliqué. »

Cause réelle : la ligne adresse du camion France ouvrait Waze
directement, sans jamais passer par la fonction qui enregistre le
départ (`ouvrirModalWaze`) — contrairement à la Collecte, qui, elle,
passe toujours par cette confirmation avant d'ouvrir Waze. Le Suivi en
direct ne passe "En route" que si cette heure de départ existe :
resté bloqué sur "À venir" quel que soit le nombre de clics, même la
collecte bien démarrée. Même angle mort "construit pour la Collecte
seulement" que WhatsApp/Observation/Photos/Facture avant lui — la
ligne adresse du camion France passe maintenant par la même
confirmation, avec la même écriture d'heure de départ.

---

### Ordre des clients inversé dans le Suivi en direct
**Fait le 14/10 (v3.99.18 / v2.20.66).** Cobey, après une vraie
tournée France & Europe : « j'ai l'impression que l'ordre d'affichage
des clients est pas bon dans le suivi. » Exact, et pas que côté
France : le Suivi en direct listait les clients dans l'ordre
d'affectation au camion (tel quel), alors que « Ordre de passage »
les trie par heure fixée — un client à 9h pouvait apparaître après un
autre à 11h, alors qu'il passe en réalité en premier. Même tri
qu'ailleurs (`_suiviClientsTries`, mis en commun), appliqué au Suivi
Collecte et France & Europe, pour que les deux écrans s'accordent
toujours.

### Dépenses du camion France & Europe absentes du rapport financier du container
**Fait le 14/10 (v3.99.19 / v2.20.67).** Cobey, devant le rapport
financier d'un container : « les dépenses de la tournée du camion
n'apparaissent pas dans le rapport financier du container [...] dans
parcours client ça s'ajoute » puis, après explication de la logique :
« Donc tu vas corriger ça ? Pour France ? »

Cause réelle : `_depCamionsParContainer` (le calcul de « Tournées des
camions » dans le rapport d'un container) ne regardait que les
collectes et camions côté Sénégal (`collectes`/`clientsParCollecte`/
`dispatchParCollecte`) — un camion France & Europe enregistre ses
dépenses exactement au même endroit (`dct_depenses/<collecteId>/
<camion>`), mais n'était jamais pris en compte dans le rapport d'un
container. Même angle mort "construit pour la Collecte seulement".
Généralisé : la même logique de répartition (proportionnelle entre
plusieurs containers servis le même jour par un camion, avec le repli
Mali si le camion n'a validé que des clients Mali) s'applique
maintenant aussi aux collectes France & Europe.

### Ligne « ✅ Collecté » cassée dans le Suivi financier (camion France ET Collecte)
**Fait le 14/10 (v3.99.20 / v2.20.68).** Effet de bord du retrait de
« Restant à ramasser » plus haut le même jour : la ligne « ✅ Collecté »
(l'argent réellement encaissé) s'ancrait sur cet élément pour trouver
où s'insérer dans la carte « Suivi financier » — supprimé, elle
s'accrochait dans le vide et ne s'affichait plus nulle part, ni côté
camion France & Europe, ni côté camion Collecte (même ancrage cassé
aux deux endroits). Réancrée sur la ligne « Facturé », restée en
place.

### Suivi financier du camion France & Europe : dépenses et résultat manquants
**Fait le 14/10 (v3.99.20 / v2.20.68).** Cobey : « je veux le tout
dans le suivi financier [...] le total facturé, le total encaissé,
les dépenses du camion et le résultat total après dépenses. » Déjà le
cas côté Collecte (Facturé/Encaissé/Dépenses/Gain net, posés dans la
carte depuis la v1.62.0) mais jamais porté côté France & Europe, qui
n'affichait que Facturé et Encaissé. Même carte, mêmes lignes,
complétées pour France & Europe : Dépenses de la tournée et Résultat
total après dépenses s'y ajoutent maintenant.

### Dépenses du camion : la case retenue ne garde que « Gain net »
**Fait le 14/10 (v3.99.20 / v2.20.68).** Cobey, sur l'écran « Dépenses
du camion » : « dans ici (sur la photo) uniquement le total de frais
de ramassage moins les dépenses » — la ligne « 💵 Encaissé auprès des
clients − dépenses » faisait doublon avec le « Gain net » déjà affiché
juste au-dessus (Collecté/Dépensé/Gain net), et n'avait plus sa place
une fois celui-ci remonté dans le Suivi financier (voir ci-dessus).
Retirée ; l'écran ne garde que le bloc Collecté/Dépensé/Gain net.

### Bouton « imprimer toutes les étiquettes » absent du camion France & Europe
**Fait le 14/10 (v3.99.20 / v2.20.68).** Existait côté Collecte
(`depOuvrirImpressionToutesEtiquettesCamion`) depuis la v1.21.0,
jamais porté côté France & Europe — même angle mort que les
précédents cette session. Généralisé (src/colId optionnels, même
convention que `depOuvrirDepenses`) et ajouté sur l'écran du camion
France & Europe, juste avant « Ordre de passage », comme côté
Collecte.

### Valider un client France & Europe ne clôturait pas son entrée dans le Suivi en direct
**Fait le 14/10 (v3.99.20 / v2.20.68).** Cobey : « le bouton de
ramasse doit clôturer le ramassé dans le suivi client [...] mais là
y'a rien. » Piste initialement suivie (`validerArretFrance`,
dct-app.html) : fausse piste — cette fonction est en réalité
remplacée depuis la v1.45.0 par un correctif de departs.js qui route
le bouton « Valider » vers le même écran que la Collecte Paris
(`depOuvrirValidation`/`depValiderConfirmer` : photo, container,
facture), exactement comme prévu à l'époque (« on fait désormais comme
à Paris »). Le vrai point où le camion France & Europe marque un
client ramassé est `_depMarquerRamasseCamionFrance` (departs.js) — il
posait `tk.validated` mais jamais `tk.finTs`, dont dépend le Suivi en
direct pour afficher « Collecté à HH:MM ». Corrigé à la bonne
fonction, avec la même écriture que `confirmValider` côté Collecte.

### Écran Dépenses : « Collecté » oublié dans la case à 3 chiffres
**Fait le 14/10 (v3.99.21 / v2.20.69).** Cobey, sur un deuxième
retour écran à l'appui : « ici je t'ai demandé de ne mettre que le
total des frais de ramassage − les dépenses et le total. » Le premier
passage (v3.99.20) avait bien retiré la ligne en double « Encaissé
auprès des clients − dépenses », mais avait laissé la case du dessus
à 3 chiffres (Collecté / Dépensé / Gain net) — oubliée, alors qu'elle
fait exactement le même doublon que la ligne déjà retirée : « Collecté »
est désormais dans le Suivi financier du camion (voir plus haut).
Retirée à son tour : la case ne montre plus que Dépensé et Gain net
(ramassage − dépenses), sur 2 colonnes.

### « Modifier » (Report des tournées du container) ouvrait la mauvaise collecte pour France & Europe
**Fait le 14/10 (v3.99.22 / v2.20.70).** Cobey, 2 captures à l'appui :
« quand on clique sur modifier, dans la tournée de Abdoulaye Eric on
tombe sur la collecte du parcours Collecte, il devrait tomber sur
celle de France Europe, c'est une erreur. Et précise que c'est une
collecte de France Europe dans le carré, comme ça on différencie
direct. »

Rapport financier d'un container → Dépenses du container → Report des
tournées : le bouton « ✏️ Modifier » de chaque groupe (par collecte)
appelait toujours `ouvrirCollecte(colId)` (Sénégal), quel que soit le
vrai parcours du camion listé — conséquence directe du correctif
« dépenses des camions France & Europe dans le rapport du container »
du 14/10 (voir plus haut), qui a fait apparaître pour la première fois
des colId France & Europe dans cette liste. Pour un tel colId,
`ouvrirCollecte` créait même une collecte Sénégal fantôme VIDE sous
cet id (0 client, tous les camions à 0 €) au lieu d'ouvrir la vraie
collecte. Corrigé : le bouton détecte maintenant le parcours du colId
et route vers `ouvrirCollecteFrance` quand il s'agit de France &
Europe. Ajouté en plus, comme demandé : un badge « 🇪🇺 France & Europe »
sur l'en-tête de chaque groupe qui en vient, pour distinguer les deux
parcours d'un coup d'œil dans la liste.

### Total des frais de ramassage manquant à deux endroits
**Fait le 14/10 (v3.99.23 / v2.20.71).** Cobey, 2 captures à l'appui :
« sur l'une [la mini-case Dépenses du camion] je veux une affirmation
[réelle, pas une estimation] ! Voir le gain réel après dépense, mais
uniquement sur le frais de ramassage, et là tu n'as même pas mis le
total des frais de ramassage. » (L'autre capture, « Comparatif
coûts/ramassage », est bien une estimation avant tournée — confirmée
correcte telle quelle, aucun changement là.)

Deux cas :
1. La mini-case « Dépenses du camion » sur l'écran du camion France &
   Europe (`_frMajBlocDepenses`) ne montrait que Dépensé et Gain net,
   jamais le total brut des frais de ramassage dont ce gain net est la
   soustraction. Ajouté — `_depResumeDepenses` (departs.js) expose
   maintenant aussi ce total.
2. L'écran Dépenses (`s-dep-depenses`) avait vu sa case « COLLECTÉ »
   retirée au passage précédent (v3.99.21) en pensant qu'elle faisait
   doublon avec l'encaissé réel du Suivi financier — en réalité elle
   montrait depuis toujours le total FACTURÉ/ramassage (pas
   l'encaissé), exactement ce qui manque ici. Mauvaise ligne retirée,
   bon nom cette fois : remise sous « FRAIS DE RAMASSAGE », à côté de
   Dépensé et Gain net.

### « Frais de ramassage » confondait prix du colis et frais de ramassage (France & Europe)
**Fait le 14/10 (v3.99.24 / v2.20.72).** Suite immédiate du point
précédent : Cobey a demandé confirmation — « tu as bien compris que
les frais de ramassage c'est pas le prix total facturé ? [...] Ces
clients on facture le ramassage de leurs colis pour Dakar [séparément
du colis]. » Vérification faite : `_frCollecteCamion` (utilisé pour
« FRAIS DE RAMASSAGE » dans le point précédent) additionne `prix` (le
colis/transport) ET `prixRamassage` (le vrai frais de ramassage —
gratuit en Île-de-France, payant ailleurs, champ « fa-ramassage » de
la fiche) : c'était donc le total facturé, pas le frais de ramassage
seul.

Cobey a précisé où chaque calcul est juste : « le Suivi financier est
bon, car là on parle du total des colis + le prix du ramassage » —
resté inchangé, `_frInjecterEncaisseCamion` continue d'appeler
`_frCollecteCamion` directement. Mais « dans ce que je t'ai demandé
après, c'est d'avoir uniquement le prix des frais de ramassage et en
déduire les dépenses » — l'écran Dépenses et la mini-case « Dépenses
du camion » isolent maintenant `prixRamassage` seul (nouvelle fonction
`_frFraisRamassageCamion`), moins les dépenses. Côté Collecte
(Sénégal), aucun changement : pas de distinction colis/ramassage,
`c.prix` EST déjà le frais de ramassage.

### Onglet Dispatch (France & Europe) trop chargé : le récap par collaborateur déménage sur Clients
**Fait le 14/10 (v3.99.25).** Cobey, capture à l'appui : « les
montants des collaborateurs sont dans la même interface que les
camions [...] ici je trouve que ça fait trop chargé. » Après
discussion (déplacer sans réduire l'info n'aurait fait que charger
l'autre écran), Cobey a précisé avec 2 captures du parcours Collecte :
« faudra faire comme le parcours collecte, quand on clique sur une
collecte, on tombe sur une interface à deux onglets, l'un des deux
[Clients] c'est les clients sélectionnés pour la collecte, et l'autre
c'est le côté dispatch. »

Vérifié dans le code : côté Collecte, le récap par collaborateur
(`collab-grid`) vit dans l'onglet **Clients** (`renderClientsTab`),
jamais dans Dispatch (`renderDispatchTab`, camions seuls). Côté
France & Europe, il était câblé à l'envers : posé directement dans
`_frDispatchDetail` (l'onglet **Dispatch**), juste au-dessus des
camions — d'où l'écran surchargé. Aligné sur Collecte :
- le récap par collaborateur déménage sur l'onglet Clients de France &
  Europe, scopé à la collecte ouverte (via `_frClientsDeCollecte`) ;
- l'onglet Dispatch ne garde plus que Suivi financier global + camions ;
- `ouvrirCollecteFrance` atterrit maintenant sur l'onglet Clients (pas
  Dispatch), comme `ouvrirCollecte` côté Sénégal.

Noté au passage (pas un bug, juste observé en testant) : contrairement
à la Collecte Sénégal, la liste des clients de l'onglet Clients
France & Europe n'est pas filtrée par collecte ouverte — c'est un
inbox global (tous les clients en cours, toutes collectes confondues).
Seul le nouveau récap par collaborateur est scopé à la collecte
ouverte ; la liste elle-même ne l'était pas avant ce correctif et ne
l'est toujours pas (hors sujet de cette demande, mais à garder en tête
si un jour ça surprend).

### Barre d'onglets France & Europe redescendue en haut, comme la Collecte
**Fait le 14/10 (v3.99.26 / v2.20.73).** Suite du point précédent :
« replace les onglets en haut comme dans le parcours Collecte,
reprendre la même interface, à gauche onglet Clients à droite onglet
Dispatch. »

Cause : `_frDeplacerOngletsEnBas` (v2.11.6, une ancienne demande de
Cobey) déplaçait délibérément la barre d'onglets de France & Europe
tout en bas de l'écran, au même endroit que la barre de navigation
principale — jamais le cas côté Collecte, dont la barre reste en haut,
juste sous l'en-tête. Cobey revient sur cette décision : il veut la
même position qu'à Dakar.

Remplacée par `_frPreparerBarreInscrire`, qui ne garde que l'autre
moitié de la demande d'origine — toujours valable, jamais remise en
cause — à savoir le bouton « + Inscrire un client » limité à l'onglet
Clients. La barre d'onglets n'est plus déplacée ni restylée : elle
reste à sa position native, en haut, déjà structurellement identique
à la Collecte (même agencement `.header` → `.subtabs` → contenu). La
fusion Collectes/Dispatch en un seul onglet (demande séparée, toujours
en place) n'est pas touchée.

### Résultat du Suivi financier basé sur le facturé, pas le collecté — et ventilation espèces/virement
**Fait le 14/10 (v3.99.27 / v2.20.74).** Cobey, capture à l'appui :
« dans suivi financier le prix du résultat doit être soustrait du
prix collecté et non facturé ! Et en dessous du résultat, faut mettre
le total des encaissés en espèce et en virement de la tournée. »

« Résultat total après dépenses » se calculait sur le FACTURÉ
(`_frCollecteCamion`, prix + ramassage de tous les clients ramassés)
moins les dépenses — un chiffre trop optimiste dès qu'un client n'a
pas encore payé (« Encore dû » le montre juste au-dessus). Corrigé :
le résultat part maintenant du COLLECTÉ (l'argent réellement rentré),
moins les dépenses — la vraie situation de caisse de la tournée.

Ajouté juste en dessous, comme demandé : deux nouvelles lignes
« 💵 Encaissé en espèces » et « 🏦 Encaissé en virement », la somme des
versements de la tournée ventilée par méthode (nouvelle fonction
`_frEncaisseParMethodeCamion`) — visibles dès qu'il y a de l'encaissé,
même sans dépense enregistrée (indépendantes de « Dépenses »/
« Résultat », qui restent masquées tant qu'aucune dépense n'existe).
Un versement sans méthode enregistrée (saisi avant l'ajout de ce
champ) n'est compté dans aucun des deux plutôt que deviné.

### Suivi transport : date estimée d'arrivée au dépôt (fusion d'un fichier fourni)
**Fait le 14/10 (v3.99.28 / v2.20.75).** Cobey a fourni directement
`facture.html` et `departs.js` modifiés et demandé « pousse ça
également. » Le fichier fourni datait d'un point légèrement antérieur
à cette session (avant le dernier correctif « Résultat basé sur le
collecté » et avant la remise en haut de la barre d'onglets France) —
fusionné à la main plutôt que copié tel quel, pour ne perdre ni ce
travail-là ni les deux correctifs plus récents.

La feature elle-même (authentifiée par ses propres commentaires
v2.20.73/v1.19.72, datés et signés Cobey) : « l'étape "Arrivée au
dépôt" ne doit jamais s'afficher "Étape en cours" [...] le passage du
port au dépôt n'est pas instantané (douane/déchargement/route) [...]
on remplace par la date estimée saisie par l'administration. » Un
nouveau champ « Date d'arrivée prévue au dépôt » (facultatif) sur le
formulaire d'un départ ; une fois « Arrivée au port » validée, le
suivi transport (facture interne ET page publique de suivi — les deux
copies, « commentaires jumeaux », partagent la même logique) affiche
cette date estimée à la place du badge « Étape en cours », qui n'avait
pas de sens pour une transition qui dure plusieurs jours. Le numéro
de Mamadou Niass (contact du dépôt), pas encore communiqué jusqu'ici,
est maintenant renseigné : +221 78 432 36 17.

### Suivi financier du camion Collecte aligné sur France & Europe
**Fait le 15/10 (v3.99.29 / v2.20.76).** Cobey, après discussion sur
la case « Dépenses du camion » de France & Europe (capture à
l'appui) : « ventilation espèces/virement aussi on le met dans le
parcours Collecte / mais je veux que la présentation du suivi
financier soit comme celle de France Europe, sans les notions de
frais de ramassage qui n'ont pas de sens là. »

Avant : le Suivi financier du camion Collecte montrait DEUX lignes
« Gain net » côte à côte — « sur le ramassé » (facturé − dépenses) et
« sur l'encaissé » (collecté − dépenses), depuis la v1.62.1. Ce
dédoublement reflétait la distinction colis/ramassage propre à France
& Europe (prix du colis vs frais de ramassage, parfois gratuit en
Île-de-France) — sans équivalent côté Collecte, où `c.prix` EST déjà
le frais de ramassage, sans part à part. Remplacé par une seule ligne
« Résultat total après dépenses » basée sur le collecté, exactement
comme côté France & Europe (voir plus haut, v3.99.27). Ajoutée aussi,
comme demandé : la ventilation « Encaissé en espèces »/« Encaissé en
virement » (nouvelle fonction `_depEncaisseParMethodeCamion`, miroir
de `_frEncaisseParMethodeCamion`), jusque-là absente côté Collecte.

### Collectes France & Europe : date libre + possibilité de la changer
**Fait le 15/10 (v3.99.30).** Cobey : « pour les dates de collecte de
France Europe, actuellement ils sont sélectionnables pour les
dimanches [...] il faudrait changer ça parce qu'en fait, France
Europe, on peut aller faire des collectes n'importe quel jour [...]
un lundi, un mardi, un mercredi. Et il faudrait aussi mettre la
possibilité, une fois qu'on a fait une tournée, de changer la date
[...] on programme une tournée pour un lundi, mais pour X raisons, la
tournée va changer, elle sera pour un mercredi. »

Deux correctifs, tous deux propres à France & Europe (la Collecte
Sénégal reste au dimanche, inchangée — sa restriction a un vrai sens
là-bas) :
1. **Création d'une collecte** — la grille des 6 prochains dimanches +
   le mode « jour exceptionnel » (détour pour saisir une autre date)
   sont retirés, remplacés par un simple sélecteur de date libre,
   pré-rempli sur le prochain dimanche à titre de repère mais modifiable
   vers n'importe quel jour.
2. **Changer la date d'une collecte déjà créée** — n'existait pas
   (seul le statut se changeait, via le « ✏️ » sur chaque carte de
   collecte). La même fenêtre porte maintenant aussi un champ date ;
   l'enregistrer recalcule le libellé et, sauf collecte déjà « Terminé »,
   le statut En cours/À venir selon la semaine — avec le même garde-fou
   qu'à la création contre deux collectes à la même date.

### Estimation de temps France & Europe : 30 min/client + 2h de battement
**Fait le 15/10 (v3.99.31).** Cobey : « tu peux rajouter 30 minutes
par client et également un battement de 2 heures. Ces 2 heures
correspondraient aux pauses, déjeuner, aux pauses café sur la route,
heure de repos [...] par tournée [...] pour être large. »

Avant : durée totale = trajet routier (calcul OSRM, voir
`estimerKmCamionFrance`) + 20 min par client. Changé : 20 min devient
30 min par client, et un battement fixe de 2h (120 min) s'ajoute une
seule fois par tournée (pas par client) — pauses, déjeuner, café,
repos. Le détail affiché sous le kilométrage estimé reflète les trois
parts séparément : « trajet Xh + 30 min × N clients + 2h de
battement ».

### Bug réel de lenteur en France & Europe pendant une tournée active
**Fait le 15/10 (v3.99.32 + départs v2.20.77).** Cobey, après la
tournée du Nord : « quand je rentrais dans l'espace France-Europe,
l'application buguait, les boutons ne répondaient pas forcément [...]
il y avait trop de latence, j'étais obligé de sortir de l'application,
la fermer, la réouvrir [...] il y avait un réel bug. »

Cause trouvée dans le code : l'écoute Firebase `db.ref('france')
.on('value', ...)` (fonction `ecouterFrance`) porte sur TOUT le
sous-arbre France — clients, collectes, tournées, postes, lots.
N'importe quelle écriture là-dedans (une validation de colis, un
versement enregistré, un horodatage Waze...), faite par n'importe quel
collaborateur, sur n'importe quelle collecte, redéclenchait un rendu
complet de l'écran (liste des clients, grille des collaborateurs,
cartes...) sur CHAQUE appareil connecté à l'espace France & Europe.
Pendant une tournée active, avec plusieurs collaborateurs qui
écrivaient à quelques secondes d'intervalle les uns des autres, ces
rendus s'enchaînaient et bloquaient l'interface (boutons qui ne
répondent plus, latence).

Un deuxième mécanisme aggravait ça : à chaque rendu de l'écran France,
une fonction vérifie si une collecte « À venir » doit démarrer
automatiquement (passer en « En cours ») et, si oui, réécrit ce statut
sur Firebase — ce qui redéclenchait l'écoute ci-dessus, qui redéclenchait
un rendu, qui pouvait retenter la même écriture avant que l'écho du
premier envoi ne soit redescendu.

Deux correctifs, tous deux sans rien changer au comportement visible :
1. Les événements Firebase proches (moins de 400ms d'écart, typiques
   d'une rafale d'écritures pendant une tournée) sont désormais
   regroupés en un seul rendu, au lieu d'un rendu par événement.
2. Le démarrage automatique d'une collecte n'écrit plus qu'une seule
   fois par collecte (garde-fou en mémoire), au lieu de pouvoir
   réécrire à chaque rendu tant que l'écho Firebase n'était pas encore
   redescendu.

### Un client ramassé restait affiché "Planifié" (carte + fiche)
**Fait le 15/10 (v3.99.33 + départs v2.20.78).** Cobey, cas réel : Mme
Haby Diallo, ramassée lors de la tournée du 14/10 (l'écran du camion
affichait bien « ✅ Ramassé — 790 € »), restait visible sur la carte
des colis avec le badge « Planifié », alors qu'un client ramassé doit
en disparaître (voir le correctif du 13/10 à ce sujet).

Cause : le bouton « Valider » de l'écran camion déclenchait DEUX
écritures Firebase séparées et indépendantes pour le même geste —
`tk.validated` (qui pilote l'affichage « Ramassé » sur l'écran du
camion) d'un côté, `c.statut` (qui pilote la carte et la fiche client)
de l'autre. En tournée, avec une coupure réseau ou un aléa de
synchronisation, l'une pouvait passer sans l'autre : le camion
affichait « Ramassé » mais la fiche du client restait bloquée sur
« Planifié », sans que personne ne s'en rende compte.

Correctif : les deux écritures sont désormais regroupées dans un seul
appel Firebase atomique — soit les deux passent ensemble, soit aucune
des deux, jamais l'une sans l'autre. (Reprend le même principe que la
correction du 15/10 sur la lenteur en tournée : des écritures qui se
marchent dessus pendant une tournée active.)

Pour corriger la fiche déjà bloquée de Mme Haby Diallo : rouvrir la
collecte du 14/10, cocher sa carte dans l'onglet Clients et utiliser
« ✅ Marquer comme ramassés » (qui, lui, écrivait déjà correctement
les deux en même temps).

### Correction automatique des fiches déjà bloquées (sans rien cocher)
**Fait le 15/10 (v3.99.34 + départs v2.20.79).** Cobey, juste après le
correctif ci-dessus : « je veux pas cocher [...] dès que c'est
collecté, les clients partent de la liste. On va pas toujours appuyer
sur ceux qui sont partis. »

Plutôt que de demander à Cobey de cocher manuellement chaque fiche
restée bloquée (comme celle de Mme Haby Diallo), l'application se
corrige maintenant toute seule : à chaque rendu de l'écran France, si
un client apparaît déjà validé dans un camion (ce qui fait afficher
« ✅ Ramassé » côté camion) mais que sa fiche n'a jamais basculé sur
« ramassé » — vieille divergence d'avant le correctif précédent —,
elle est corrigée automatiquement, sans aucune action de personne. La
fiche disparaît alors d'elle-même de la carte et de la liste des
clients, exactement comme pour un ramassage normal.

### Lenteur persistante en France & Europe : archivage des clients "Parti"
**Fait le 15/10 (v3.99.35 + départs v2.20.80).** Cobey, après les deux
correctifs précédents : « l'appli a encore des lenteurs [...] dans
France Europe c'est là que je galère beaucoup, chargement de page
lent, bouton non clicable. »

Cause, différente des deux précédentes : rien ne retirait jamais un
client de `franceData.clients`, même son colis expédié depuis des
mois — l'écoute Firebase télécharge donc l'historique COMPLET de
l'activité France & Europe à chaque ouverture de l'appli, y compris
sur un réseau faible en tournée. Plus l'activité s'accumule, plus ce
téléchargement grossit.

Cobey a confirmé que les clients « En attente »/« Planifié », même
très anciens, sont un vrai travail en cours (« c'est des client qui
attente car on est pas encore passé chez eux, ramasse France ça peut
être long, faut le temps de s'organiser ») — ils ne doivent JAMAIS
être touchés, quel que soit leur âge. Seuls les clients « Parti »
(colis déjà expédié, dossier clos) sont concernés par ce correctif.

Pour ne rien casser des rapports financiers par container ni des
factures déjà envoyées (qui listent tous les clients d'un départ en
filtrant `franceData.clients` par `departId`), le client n'est pas
supprimé de la liste — seuls les deux champs qui grossissent le plus
avec le temps (`colisDetail`, le détail colis par colis, et `hist`,
l'historique complet des modifications) partent dans une archive à
part (`france_archive/clients/<id>`), retirés de la copie téléchargée
par défaut. Tout le reste (prix, versements, dates, container, statut)
reste en place : les rapports, listes et comptages fonctionnent sans
aucun changement. Seule l'ouverture de LA fiche ou LA facture d'un
client déjà archivé va rechercher son détail complet à la demande —
invisible en usage normal, un peu plus long une seule fois sur une
vieille fiche (y compris sur la facture publique que le client
consulte via son lien WhatsApp, `facture.html`, corrigée à l'identique).

### Le vrai responsable : le "garde-doigt" jamais branché sur France & Europe
**Fait le 16/10 (v3.99.36).** Les trois correctifs précédents n'ont pas
réglé le problème. Cobey a précisé le symptôme exact : « je clique au
moins 5-6 fois avant que le bouton se valide » — pas un écran vide, pas
figé en permanence, juste des taps qui ne passent pas.

C'est très exactement un bug déjà rencontré et réglé côté Collecte
Sénégal en v3.78.0 (voir son commentaire, `_dctRedessinerEcranActif`) :
quand une synchronisation Firebase redessine l'écran PENDANT qu'un
doigt est posé dessus, l'élément touché est détruit avant que le
navigateur n'émette le clic — « l'impression d'appuyer dans le vide, et
le réflexe d'appuyer plusieurs fois ». Exactement les mots de Cobey,
un an plus tard, pour France & Europe cette fois.

Ce garde-doigt (`_dctDoigtPose`, qui suit si un doigt est posé sur
l'écran + une petite marge après le relâchement) est déjà GLOBAL à
toute l'application — il n'avait simplement jamais été branché sur
l'écoute Firebase de France & Europe (`ecouterFrance`), qui redessinait
l'écran sans jamais vérifier si quelqu'un était en train de taper
dessus. Corrigé en reprenant le même mécanisme : le redessin attend
que l'écran soit libre avant de reconstruire quoi que ce soit.

### La même lenteur, côté Collecte Sénégal cette fois
**Fait le 16/10 (v3.99.37).** Cobey, juste après le correctif
précédent : « je retrouve ses lenteur et blocage également dans le
parcours collecte, quand j'ouvre une collecte, ça répond pas ou ça
met du temps ! » Précisé ensuite : ça arrive même en wifi (pas un
souci réseau), pas à chaque fois mais souvent (« des fois ça redonne
une fluidité mais pas tout le temps »), et très probablement avec
plusieurs collaborateurs actifs en même temps sur la collecte "en
cours" testée.

Le garde-doigt de Collecte (v3.78.0) protège déjà le clic lui-même
(vérifié par test), et l'empreinte déjà en place évite bien les
redessins quand rien n'a changé. Mais quand PLUSIEURS collaborateurs
écrivent vraiment coup sur coup (un client ajouté, un versement
encaissé...), chaque écriture redessinait encore l'écran actif tout de
suite, une fois par écriture — même défaut que celui corrigé pour
France & Europe. Corrigé en regroupant aussi les écritures rapprochées
(300ms) en un seul redessin, avant d'appliquer le garde-doigt.

### France & Europe vide chez Aminata : erreur Firebase rendue visible
**Fait le 16/10 (v3.99.38).** Cobey : chez Aminata, France & Europe
affiche 0 clients et 0 collectes — y compris le compteur sur le bouton
d'accueil, avant même d'entrer dans l'espace. Ça n'a jamais fonctionné
pour elle depuis qu'elle a l'appli, alors que le reste (Collecte)
marche normalement sur le même appareil, même après un vrai vidage de
cache. Elle est bien inscrite comme collaboratrice normale (profil
"AM", case France incluse) — vérifié dans le code, rien d'anormal sur
sa fiche.

Cause trouvée : l'écoute Firebase de France & Europe
(`db.ref('france').on('value', ...)`) n'avait jamais de callback
d'erreur. Si Firebase refuse la lecture (permission refusée, règles de
sécurité...), ça échouait en silence TOTAL — aucun message, aucune
trace, strictement indiscernable d'un simple "elle n'a pas encore de
client". Impossible à diagnostiquer à distance jusqu'ici.

Un message d'erreur visible (avec le code exact renvoyé par Firebase)
s'affiche désormais si cette écoute est refusée. La prochaine fois
qu'Aminata ouvre l'appli, soit le problème a disparu, soit elle verra
enfin un message précis à transmettre — ce qui dira si c'est un souci
de règles Firebase (à corriger côté console) ou autre chose.

### Alerte Firebase « règles non sécurisées » — connexion staff étendue
**Fait le 17/10 (chauffeur v1.6.2, mamadou v1.13.1).** Cobey a reçu (à
nouveau) l'alerte automatique de Firebase : « N'importe quel utilisateur
connecté peut lire l'intégralité de votre base » / « ... peut écrire sur
votre base ». Vérification faite : règle actuelle `auth != null`,
identique pour tous les chemins (donc pas la cause du problème
d'Aminata, qui reste non résolu — voir plus haut).

Le vrai souci : `chauffeur.html` et `mamadou.html` se connectaient en
anonyme pur (`signInAnonymously`, sans aucun identifiant) — avec la
règle `auth != null`, n'IMPORTE QUI sur Internet qui trouve la
configuration Firebase de l'une de ces pages (visible dans leur code,
ce n'est pas secret pour Firebase mais ça l'est pour des règles aussi
larges) peut s'authentifier sans rien connaître et obtenir un accès
en lecture ET écriture à TOUTE la base, pas seulement à son propre
espace.

Les deux pages utilisent désormais le même compte "service" que
l'appli interne (`staff@dakarcitytransport.app`, voir
`_depConnexionStaff`), avec repli sur l'anonyme UNIQUEMENT si cette
connexion échoue — jamais de coupure d'accès pour un vrai chauffeur ou
pour Mamadou. Leur contrôle d'accès réel (code tournée / mot de passe
dédié) ne change pas.

`facture.html` reste volontairement en connexion anonyme (de vrais
clients externes y accèdent sans aucun compte, juste un lien
WhatsApp) — son accès doit plutôt être restreint par des règles
Firebase précises par chemin (lecture seule, sur les chemins dont elle
a réellement besoin), pas par un identifiant partagé. Reste à faire,
nécessite d'écrire et de tester ces règles avec Cobey (simulateur de
la console Firebase) avant de les publier — changement sensible, pas
fait à l'aveugle.

**Suite (même jour)** : règles testées et publiées par Cobey lui-même
via le simulateur de la console Firebase (lecture refusée sans le bon
compte, autorisée pour une facture via lien externe — conforme). La
connexion staff de `chauffeur.html`/`mamadou.html` (ci-dessus) est donc
maintenant le vrai mécanisme utilisé en production, plus un simple
filet de sécurité en option.

### Profil de secours "Aminata 2"
**Fait le 17/10 (v3.99.39 + départs v2.20.81).** Le problème France &
Europe sur le profil "AM" n'étant toujours pas expliqué (voir plus
haut), Cobey a demandé un second profil, mêmes accès que "AM", en
attendant de retrouver la vraie cause — pas un remplacement définitif.

Nouveau profil `A2` ("Aminata 2") dans `COLLABS`, avec exactement les
mêmes cases Bureau que "AM" (`DEP_CASES_PAR_ID`), et les mêmes règles
annexes déjà spécifiques à "AM" reprises à l'identique (exclu du
calcul de salaire terrain, inclus dans les organisateurs du planning
— `DEP_IDS_PLANNING`). Première connexion : comme pour tout nouveau
profil, l'appli demandera de créer un code PIN.

**Correctif (même jour, v2.20.82)** : Cobey — « le profil Aminata 2 doit
être dans l'espace bureau. » Un oubli dans la liste qui place chaque
profil dans son espace de connexion (`DEP_ESPACE_PAR_ID`) : "A2"
n'y figurait pas, donc retombait par défaut sur l'espace Terrain au
lieu de Bureau. Ajouté, "A2" apparaît maintenant au bon endroit, comme
"AM".

### La vraie cause, enfin trouvée : l'ordre de connexion au démarrage
**Fait le 17/10 (v3.99.41 + départs v2.20.83).** Le message d'erreur
ajouté plus tôt (v3.99.38) a payé : Cobey, test décisif sur son 2e
téléphone, profil Aminata → « France & Europe : connexion refusée
(PERMISSION_DENIED) » ; même téléphone, même session, un autre profil
→ aucun souci. Confirmé ensuite : ça arrive à CHAQUE fermeture/
réouverture de l'appli, sur n'importe quel espace.

Cause réelle : `ecouterFrance()` (et toutes les autres écoutes
Firebase de l'appli, `ecouterChangements()` comprise) s'attachaient
AVANT que la connexion sécurisée (`_depConnexionStaff`, compte
interne) ne soit établie — dans `initFirebase()`, la connexion était
lancée en DERNIER, après que toutes les écoutes aient déjà démarré.
Avec les anciennes règles souples (`auth != null`), ce décalage ne se
voyait jamais : n'importe quel état d'authentification passait. Avec
les nouvelles règles strictes (compte précis exigé, voir plus haut),
une écoute qui démarre une fraction de seconde trop tôt — avant que la
connexion n'aboutisse — se fait refuser, et Firebase RTDB ne revient
JAMAIS tout seul sur un refus une fois la connexion aboutie : il
faudrait rappeler `.on()` pour de bon, ce que rien ne faisait. D'où un
échec qui semblait aléatoire (lié au profil, au téléphone...) alors
qu'il s'agissait d'une course gagnée ou perdue à chaque démarrage.

Corrigé en réordonnant : `initFirebase()` reste synchrone (elle doit
rester ainsi — c'est elle qui initialise l'application Firebase,
sans quoi la connexion n'a encore rien à authentifier), mais
l'attachement des écoutes elles-mêmes est sorti dans une nouvelle
fonction `_demarrerEcoutesFirebase()`, qui attend désormais la fin
réelle de la connexion avant de poser la moindre écoute — France &
Europe, Collecte, et tout le reste.

C'est probablement aussi la vraie explication du problème persistant
d'Aminata depuis le début (son appareil perdait systématiquement
cette course), mais l'ancienne version des règles (plus souple) ne le
révélait jamais par un échec franc — à confirmer la prochaine fois
qu'elle se connecte.

**Confirmé (même jour)** : Cobey a appelé Aminata, ça fonctionne.
Profil "Aminata 2" (A2, voir plus haut) retiré — n'était qu'un
filet de secours temporaire, plus nécessaire (v3.99.42 + départs
v2.20.84).

**17/10, v3.99.43 — deux retours de Cobey sur France & Europe, après le
correctif ci-dessus.**

1. Capture d'écran à l'appui : « après plus de 20 secondes où j'ai
   appuyé sur le bouton collect, la page collect arrive, mais elle est
   comme ça » — un écran totalement vide (ni liste, ni "Aucune
   collecte", ni bouton "+ Créer"). Le délai de 20s+ lui-même reste
   l'attente de connexion/réseau déjà identifiée (téléphone à 9% de
   batterie et réseau très faible sur la capture) ; mais le VIDE total
   qui suit était un vrai bug séparé : la moindre exception JS pendant
   la construction de l'écran Collectes coupait `renderFrance()` avant
   le `box.innerHTML=...`, sans jamais rien afficher ni journaliser —
   invisible exactement comme l'était PERMISSION_DENIED avant le
   correctif sur `ecouterFrance()`. Même remède appliqué : la
   construction réelle de l'écran est encadrée d'un try/catch — une
   erreur affiche désormais un message explicite + bouton "Réessayer"
   au lieu d'un écran mort, et la journalise pour de bon (`renderFrance`
   / `_frRenderFranceCorps`, dct-app.html).

2. Trois captures d'écran : en ouvrant une collecte précise, l'onglet
   "Clients" montrait TOUS les clients France & Europe (l'inbox global,
   22 dans son cas) au lieu des seuls clients DE cette collecte, plus
   le récap par collaborateur (ajouté en v3.99.25 à sa demande) que
   Cobey juge maintenant de trop à cet endroit : « je pense pas que ça
   devrait être là, ça ». Corrigé : l'onglet Clients d'une collecte
   ouverte ne montre plus que ses propres clients (recherche et filtres
   compris), et le récap par collaborateur a été retiré — ne reste que
   le fil d'Ariane "← Toutes les collectes" + la date. L'inbox global
   (aucune collecte ouverte) n'est pas touché.

**17/10, v3.99.45 — RIB sur les factures et les relances de paiement.**

Cobey, capture d'écran du RIB Revolut à l'appui : « à ajouter sur les
factures, juste en dessous des montants totaux, et aussi sur les
messages de relance WhatsApp pour les clients qui ont des retards de
paiement. » Convenu avec lui : IBAN + BIC + titulaire seulement (pas
le RIB détaillé — code banque/agence/compte/clé est redondant avec
l'IBAN, qui le contient déjà, et alourdit inutilement un message
WhatsApp) ; rien sur le devis, qui n'est qu'indicatif, jamais une
demande de paiement ; couvre à la fois la relance paiement colis ET
la relance paiement livraison (même fonction pour les deux).

Nouvelle constante `DEP_RIB` (departs.js, dupliquée à l'identique
dans facture.html comme `DEP_ADRESSE_DEPOT` juste au-dessus) +
`_depBlocRibFacture()` (bloc HTML, inséré juste sous "Reste à payer"
sur la facture publique/interne ET la facture manuelle) et
`_depTexteRib()` (même info en texte brut, ajoutée à la fin de
`_depTexteRelancePaiement`, juste avant la formule de politesse).

**17/10, v3.99.46 — correctif de placement du RIB (même jour).** Cobey,
captures d'écran à l'appui : « le RIB est mal placé [...] il devrait
être en dessous des chiffres total. Pas sur le côté ni au-dessus. »
Cause : `.fac-bas` est en `flex-wrap:wrap-reverse` (pour que sur
mobile le bloc "Arrêtée à la somme de", moins important, passe sous
les totaux) — le RIB, ajouté comme un 3e enfant FRÈRE du bloc
`.fac-totaux`, se faisait remonter AU-DESSUS des totaux par ce même
mécanisme sur mobile, et apparaissait comme une colonne à part sur
l'aperçu PDF large. Corrigé en mettant le RIB DANS `.fac-totaux`
(son dernier élément, pas un frère) sur les 3 emplacements (facture
publique/interne, facture manuelle) : il reste groupé avec les
chiffres, toujours juste en dessous, quelle que soit la largeur
d'écran.

**17/10, v3.99.47 — Planning : onglet "Mes disponibilités" retiré pour
Eric et Aminata.** Cobey : « pour Aminata et moi, tu peux enlever
l'onglet "Mes disponibilités". Au final, il ne sert à rien, vu que
nous, on ne participe pas aux collectes. » `_depGensPlanning()`
excluait déjà Eric (admin) et Aminata (Bureau) de la liste des
participants depuis la v2.6.3 — eux seuls organisent/relancent
(`_depPeutOrganiserPlanning`) sans jamais donner de disponibilité —
et l'onglet "Mes disponibilités" affichait déjà pour eux un message
("vous n'avez pas de disponibilité à donner ici [...] ouvrez
L'équipe") au lieu du vrai formulaire. Mais l'onglet restait affiché
quand même, les obligeant à cliquer "L'équipe" à chaque ouverture.
Corrigé (`depRenderPlanning`) : pour qui n'est pas dans
`_depGensPlanning`, l'onglet disparaît carrément — "L'équipe"
s'affiche d'office, sans bascule à montrer pour un seul choix
possible. Aucun changement pour les vrais participants terrain.

**17/10, v3.99.48 — lenteur générale, nouvelle piste trouvée et
corrigée.** Cobey : « il y a vraiment, vraiment des lenteurs qu'il
n'y avait pas avant [...] cherche-moi le problème. »

Trouvé : `_dctMajActivite(data)` (appelée par `ecouterChangements()`,
l'écoute Collecte Sénégal, à CHAQUE écho Firebase sur `dct` — y
compris la voie "rien n'a changé", délibérément, pour la laisser
tourner même là) reparse et reconstruit tout `#activity-list` à
partir de `data.activite`. Or plus aucun code n'écrit ce champ
Firebase depuis le passage au "SYSTÈME ACTIVITÉ v2" (`addActivity`
écrit désormais sur `activite_items`, un nœud à part ; le commentaire
disant "géré séparément via addActivity" ne correspond plus à la
réalité du code). `data.activite` est donc une valeur FIGÉE, toujours
identique — et pourtant ce travail (reconstruire un bloc HTML
temporaire, reparser, refiltrer, réécrire tout `#activity-list`) se
refaisait en entier à CHAQUE geste de N'IMPORTE QUEL collaborateur
sur Collecte Sénégal, tout au long de la session, qu'on soit sur
l'écran Activité ou non.

Exactement le profil décrit par Cobey : plus l'équipe est active
(donc plus on reste connecté longtemps dans la journée), plus ces
échos s'enchaînent et plus ce travail inutile s'accumule — « ça va
mieux à l'ouverture, pire après un moment ».

Corrigé en mémorisant la dernière valeur de `data.activite` traitée :
le travail est sauté tant qu'elle n'a pas réellement changé (en
pratique : toujours, aujourd'hui). Testé : 40 échos coup sur coup à
valeur identique ne déclenchent plus qu'UNE seule reconstruction (la
toute première), et le mécanisme continue de fonctionner si la valeur
change un jour pour de vrai.

**Important : cette piste est confirmée et corrigée, mais peut-être
pas la seule.** À vérifier avec Cobey si la lenteur persiste malgré
ce correctif.

**Suite (même jour) : Cobey a testé sur son 2e téléphone, fluide
aussi.** La lenteur vient donc de son téléphone précis (batterie/
stockage/mode basse consommation), pas de l'application — conseils
donnés (redémarrer, vérifier le stockage et la batterie, fermer les
apps en arrière-plan), rien à corriger côté code pour ça.

**17/10, v3.99.49 — libellé « Frais de ramassage » renommé en « Frais
de déplacement ».** Cobey : « c'est plus adéquat ». Renommé partout
où ce libellé apparaît à l'écran (formulaire d'inscription France &
Europe, formulaire Devis, facture publique/interne, facture manuelle,
fiche client, carte-chiffres de l'en-tête France, comparatif coûts/
ramassage du camion, case "Dépenses du camion") — dans dct-app.html,
departs.js ET facture.html (copie à l'identique, comme pour le RIB).
Seul le texte affiché change : le nom interne du champ (`prixRamassage`,
`fa-ramassage`, `devis-f-ramassage`) reste inchangé, pour ne rien
casser côté Firebase.

**18/10, v3.99.50 — correctif : "Frais de déplacement" ne devait PAS
s'appliquer à l'écran Dépenses du parcours Collecte Sénégal.** Cobey,
capture d'écran à l'appui (Dépenses du camion d'Abdoulaye, Collecte
Sénégal) : « il y a marqué frais de déplacement [...] c'est pas ça,
c'est les frais réels après facturation. » Cause : l'écran Dépenses
(`depRenderDepenses`) est PARTAGÉ entre France & Europe et Collecte
Sénégal via `_depDepenseCollecteMontant(ctx, tk)` — côté France, ce
chiffre est bien un vrai frais de déplacement payé par client
(`_frFraisRamassageCamion`) ; côté Collecte Sénégal, c'est le total
FACTURÉ/collecté par ce camion (`_depCollecteDuCamion`), une notion
différente. Le renommage de la veille (v3.99.49) avait rendu le
libellé universel par erreur sur cette case précise. Corrigé : le
libellé redevient conditionnel selon `ctx.src` — "FRAIS DE
DÉPLACEMENT" pour France, "FACTURÉ" pour Collecte Sénégal (comme
l'écran s'appelait avant le v3.99.23, cohérent avec ce que ce chiffre
représente réellement). Testé sur les deux contextes du même écran
partagé.

**18/10, v3.99.51 — même écran, Cobey va plus loin : "FACTURÉ" devient
"COLLECTÉ" (le vrai encaissé).** « Au lieu de mettre le prix facturé,
faudrait mettre le prix réellement collecté, moins la dépense [...]
facturer c'est le prix total, mais les gens ne paient pas forcément
tout de suite. » `_depDepenseCollecteMontant` utilisait
`_depCollecteDuCamion` (le prix plein de chaque client ramassé, payé
ou non) côté Collecte Sénégal — remplacé par `_depEncaisseDuCamion`
(l'argent VRAIMENT versé, `depCalculerPaiement(c).paye`), déjà utilisé
ailleurs dans l'appli sous le même nom "✅ Collecté". Le Gain net
(collecte − dépenses) reflète donc maintenant ce qui reste vraiment en
poche pour ce camion, pas un chiffre qui suppose à tort que tout le
monde a déjà payé. France & Europe inchangé (le frais de déplacement
reste un forfait, pas un montant encaissé progressivement). Testé
avec un client facturé 1670 € mais seulement 600 € réellement versés
: l'écran affiche bien 600 € / "COLLECTÉ", pas 1670 € / "FACTURÉ".

**20/10, v3.99.52 — collectes France & Europe : possibilité de leur
donner un nom.** Cobey : « mets la possibilité de mettre un nom pour
les collectes France Europe type (Marseille, Bordeaux, région du
nord), comme ça on peut savoir et préparer des camions à l'avance. »
Un champ "Nom" facultatif, à la création (écran "Nouvelle collecte")
et modifiable après coup (même modale "Modifier la collecte" que la
date, nouveau bouton "🏷️ Enregistrer ce nom") — nouveau champ Firebase
`nom` sur la collecte, vide par défaut.

Affiché partout où la collecte apparaît : en titre de la carte (le
nom passe devant, la date en sous-titre) sur la liste "Collectes" ;
dans le fil d'Ariane "← Toutes les collectes" une fois la collecte
ouverte ; dans l'en-tête de l'écran Dispatch ; dans le sous-titre de
l'écran d'un camion ; dans le titre de "Choisir des clients pour
cette collecte" — un seul format partagé (`_frTitreCollecte`) :
"Nom — date" si un nom est renseigné, sinon juste la date comme
avant (aucun changement visuel pour une collecte sans nom).

**20/10, v3.99.53 — root cause trouvée : les boutons "Prévenir" du
container n'apparaissaient jamais côté appli principale.** Cobey,
capture d'écran à l'appui (container "Chargement DKR" affichant
"Parti" alors que "Suivi transport : Arrivée au dépôt · 4/4") : « le
container est arrivé au dépôt, Mamadou Niass a bien validé, par
contre j'avais demandé d'avoir des boutons [...] pour prévenir les
clients [...] mais là je ne vois rien [...] je veux aussi un statut
pour qu'on voie quel client a été délivré par Mamadou Niass. »

**Cause réelle** : les boutons "Prévenir (arrivé)" de l'écran Départ
(appli principale, `depDetail`) dépendent de `departs/<id>/statut
=== 'arrive'` — jamais de l'étape elle-même. Dans l'appli principale,
valider une étape fait passer ce statut automatiquement
(`_depMajStatutDepuisEtapes`) — mais `mamadou.html` est une page à
part, sans cette synchronisation : `validerArriveeDepot()` n'écrivait
QUE `etapesTransport/arrivee_depot`, jamais `statut`. Résultat : le
container restait affiché "Parti" indéfiniment côté appli principale
même une fois l'arrivée bien validée par Mamadou — alors que SA
propre page affichait déjà ses boutons WhatsApp "Prévenir le
destinataire" correctement (elle se base directement sur l'étape, pas
sur `statut`). D'où la confusion : Mamadou voyait ses boutons, Cobey
non. Corrigé : `validerArriveeDepot()` écrit maintenant aussi
`statut: 'arrive'` (sauf si déjà clôturé administrativement, même
règle que `_depStatutSelonEtapes`). **Le container "Chargement DKR"
déjà bloqué doit être corrigé à la main cette fois** (bouton
"Modifier" en haut de son écran Départ, changer le statut en
"Arrivé") — le correctif ne s'applique qu'aux prochaines validations.

**Statut "remis au client", étendu à tout le monde.** Jusqu'ici,
`livraisonValidee` (remis/pas remis) ne couvrait que les clients en
livraison à domicile (`livraisonDakar`) — un client qui vient chercher
son colis en personne au dépôt n'avait aucun statut du tout, ni côté
Mamadou ni côté appli principale. Nouveau champ `remisAuClient`
(posé par Mamadou, nouveau bouton "📦 Marquer remis au client" sur son
écran container, sans exigence de photo contrairement à
`livraisonValidee` — la remise se fait en personne, devant lui, pas à
distance) ; affiché comme badge "✅ Remis au client" / "⏳ En attente
de retrait" aussi bien sur l'écran container de Mamadou que sur
l'écran Départ de l'appli principale (`_depBadgeLivraison`, étendue
pour couvrir ce cas en plus de la livraison à domicile).

**20/10, v3.99.54 — "Chargement DKR" toujours bloqué : auto-réparation
ajoutée, aucune case pour corriger à la main.** Cobey est allé
vérifier : les 4 étapes de suivi sont bien toutes validées (capture à
l'appui), mais "Modifier le départ" n'a AUCUNE case "statut" (« ya
rien ») — logique, le statut n'a jamais été qu'une déduction
automatique des étapes (`_depStatutSelonEtapes`), jamais un champ
choisi à la main. Un container resté désynchronisé à cause de
l'ancien bug (mamadou.html, voir plus haut) n'avait donc strictement
AUCUN moyen de se corriger, ni automatique ni manuel.

Corrigé : `depDetail` (ouverture de l'écran Départ d'un container)
appelle désormais `_depMajStatutDepuisEtapes` à chaque ouverture —
sans coût pour un container déjà synchronisé (ne réécrit rien si le
statut visé est déjà le bon), elle rattrape silencieusement tout
container resté bloqué par l'ancien bug, "Chargement DKR" compris,
dès la prochaine fois que quelqu'un l'ouvre — plus besoin d'y
toucher à la main.

**20/10, v3.99.55 — le bouton "Marquer remis au client" (mamadou.html)
devient une bascule.** Cobey, capture d'écran à l'appui : « il faut un
autre bouton pour annuler ! ou alors faire en sorte que si on réappuie
ça annule. » Un tap par erreur (mauvais client, faux clic) doit
pouvoir se rattraper. `mnMarquerRemisAuClient` bascule désormais : un
second tap sur le même bouton annule la remise (`remisAuClient` repasse
à `null`, qui supprime bien le champ côté Firebase via `.update()`) au
lieu d'ajouter un bouton "Annuler" séparé — même esprit que les autres
boutons à bascule de l'appli. Rien à changer côté affichage du badge
(mamadou.html et `_depBadgeLivraison` côté appli principale) : les deux
se basent déjà sur la simple présence du champ, absent = "en attente
de retrait" comme avant la remise.

**20/10, v3.99.55 — "container" remplacé par "colis" dans les messages
envoyés aux clients.** Cobey, message collé en exemple : « voici le
message que les clients reçoivent pour être prévenus, remplace "votre
container" par "vos colis". » "Container" est le mot interne de
l'équipe pour désigner le chargement groupé — un client ne sait pas ce
que c'est, lui pense en "colis". Corrigé dans les deux messages
WhatsApp/copier concernés (`_depTexteMessageArriveeExpediteur`, le
message "Prévenir (arrivé)" que Cobey a cité, et `_depTexteRelancePaiement`,
qui avait exactement la même tournure) : "Votre container est/arrive"
→ "Vos colis sont/arrivent". Le message équivalent de mamadou.html
(`_mnTexteArriveeDestinataire`, "Prévenir le destinataire") disait déjà
"colis", rien à y changer.

**20/10, mamadou.html v1.14.2 — "Valider la livraison" pose aussi
"remis au client".** Cobey, après avoir vu le nouveau bouton
"Marquer remis au client" (retrait au dépôt) à côté du bouton existant
"Valider la livraison" (livraison à domicile) sur la fiche d'un client
en livraison : « on va plutôt faire comme ça, quand il appuie sur le
bouton valider ça valide également le bouton remis au client et nous
aussi de notre côté. » Plutôt que deux statuts à suivre séparément
selon le type de client, `mnExecuterValidationLivraison` pose
désormais `remisAuClient` EN PLUS de `livraisonValidee` au moment de
la validation — un seul champ "remis au client", vrai pour tout le
monde une fois le colis effectivement remis, quel que soit le chemin
(livraison à domicile ou retrait au dépôt). Rien ne change côté
affichage (le badge "Délivré au client" en livraison à domicile reste
celui qui s'affiche, `_depBadgeLivraison` côté appli principale) —
seule la donnée devient cohérente pour un usage futur (rapport,
filtre...) qui voudrait compter "remis" sans distinguer le type.

**20/10, mamadou.html v1.14.3 — statut "remis" visible sur la carte
pour les clients en livraison à domicile aussi.** Cobey, capture
d'écran à l'appui : « pk il a rien le client 43 » — N°43 est en
livraison à domicile (badge "🚚 Livraison ... soldée" visible), mais
rien sur sa carte ne disait s'il avait déjà été remis ou pas,
contrairement aux clients du retrait au dépôt (N°46, N°36, un bouton
dédié juste sous leur carte). Il fallait ouvrir la fiche pour le
savoir. Ajouté : un badge en lecture seule (pas un bouton — valider
exige une photo, qui ne se fait que depuis la fiche) juste sous la
ligne "Livraison" : "✅ Remis au client — date" ou "⏳ Pas encore remis
— ouvrir la fiche", visible dès que le container est arrivé — même
langage visuel (vert/orange) que le statut du retrait au dépôt.

**20/10, v3.99.56/v2.20.94 — les photos de remise de Mamadou Niass
apparaissent enfin dans l'appli principale.** Cobey, 3 captures
d'écran à l'appui : « Mamadou Niass a validé une photo pour une
cliente mais nous de notre côté on ne la voit pas. » La cliente (Anita
Ly, retrait sur place) avait une photo dans son bloc "VOS PHOTOS DE
REMISE" sur mamadou.html, mais l'accès rapide "Photos" de l'appli
principale (`_depChargerPhotosFiche`, utilisé par le bouton photo sur
la fiche et sur la liste des clients d'un container) ne lisait que
`france_photos/`/`dct_photos_colis/` — jamais `dct_photos_livraison/`,
le nœud où `mnPhotoLivraisonChoisie` (mamadou.html) écrit ces photos
de preuve de remise. Un nœud entier, jamais lu côté appli, pour
n'importe quel client, pas seulement Anita Ly. Corrigé : ces photos
sont désormais fusionnées avec les photos du colis (triées par date),
marquées pour qu'on les distingue (nom de Mamadou affiché comme
auteur, comme pour les photos classiques).

**20/10, même lot — horodatage "heure de Dakar" pour tout ce que
Mamadou Niass écrit.** Cobey : « l'horodatage, tu peux la faire à
l'heure et à la date de Dakar et le préciser s'il te plaît pour les
infos de Mamadou Niass, que ça soit sur les activités ou sur les
photos qu'il prend. » Les horaires affichés étaient recalculés dans le
fuseau de l'appareil qui regarde l'écran, sans jamais préciser lequel
— un horaire posé par Mamadou à Dakar pouvait s'afficher décalé et
sans étiquette pour quelqu'un qui consulte depuis la France. Corrigé à
deux endroits : à la source, dans `activiteExterne` (mamadou.html,
désormais figée sur le fuseau Africa/Dakar au moment de l'écriture,
pour les entrées du fil d'activité) et à l'affichage, avec une nouvelle
fonction `_depDateHeureDakar` (departs.js, fuseau Africa/Dakar figé via
`Intl.DateTimeFormat`, toujours suivie de "(heure de Dakar)") utilisée
pour les photos de remise ci-dessus et pour les deux badges
exclusivement posés par lui ("Remis au client", "Délivré au client").
Les horodatages posés par d'autres collaborateurs (ex. "Prévenir le
destinataire" depuis l'appli) restent inchangés — les forcer à Dakar
aurait faussé l'origine réelle de l'action.

**20/10, mamadou.html v1.14.5 — un bouton "Annuler" pour une livraison
validée par erreur.** Cobey, après un test sur un vrai client
(Boubacar DIOP, fiche) : « je voudrais revenir en arrière, mais je
vois que je n'ai pas de bouton. » Validation volontairement sans
retour en arrière jusqu'ici (le modal de confirmation le dit
explicitement : « elle ne se défait pas ») — mais un test fait par
erreur sur un vrai client doit pouvoir se rattraper, comme pour
"Marquer remis au client" (v3.99.55). Ajouté un lien "Annuler" sous le
message "✅ Livraison validée" sur la fiche, avec sa propre fenêtre de
confirmation (même style que les autres, pas de confirm() natif) :
`mnExecuterAnnulationLivraison` remet `livraisonValidee` et
`remisAuClient` à vide ensemble (les deux posés ensemble par
`mnExecuterValidationLivraison`, v3.99.56), pour rester cohérent entre
les deux champs.

**20/10, v3.99.57 — le message d'arrivée distingue retrait au dépôt et
livraison à domicile.** Cobey, message collé en exemple : « tu peux
également ajouter les coordonnées de la personne gérante là-bas,
Mamadou Niass, avec son numéro ainsi que l'adresse du dépôt, et aussi
pour les clients qui ont une livraison, mettre un message différent. »
Puis, sur mon premier brouillon ("vos colis sont prévus en livraison à
votre adresse") : « l'adresse est souvent différente car le
destinataire n'est pas l'expéditeur pour les livraisons » — ce message
part à l'expéditeur (souvent en France), jamais à l'adresse du
destinataire qui réceptionne à Dakar ; "votre adresse" laissait croire
le contraire. Corrigé en "chez votre destinataire" (sa suggestion).
`_depTexteMessageArriveeExpediteur` distingue désormais les deux cas
(`c.livraisonDakar`) : retrait au dépôt → adresse (`DEP_ADRESSE_DEPOT`)
+ contact sur place (`DEP_CONTACT_DEPOT`, déjà utilisés sur l'écran de
suivi public, repris ici pour rester cohérent) ; livraison à domicile →
"Ils sont prévus en livraison chez votre destinataire. Notre équipe le
contactera prochainement pour l'organiser.", sans aucune adresse.

**21/10, v3.99.58 — retirer un client "Planifié" d'une tournée France
& Europe.** Cobey, capture d'écran à l'appui (écran Clients d'une
collecte ouverte, un client coché par erreur) : « je peux pas retirer
des clients que je veux plus de la tournée. » Un client déjà
"Planifié" sur une collecte n'avait aucun moyen de ressortir
entièrement de celle-ci (repartir au vivier, "attente") depuis cette
liste : la case à cocher ne sert qu'à EN ajouter à un camion (voir
`toggleSelAdmin`/`dannySel`), et `retirerClientCamionFrance` (existant)
ne fait que sortir du camion sans quitter la collecte. Seule la modale
"Clients de la collecte" (`_frValiderPick`, ouverte autrement, pas
depuis cet écran) permettait de décocher un client pour l'en faire
sortir complètement. Ajouté un bouton "✕" directement sur la carte de
chaque client "Planifié" de la collecte ouverte (verrouillé, comme
`_frPickVerrouille`, si déjà ramassé) : `retirerClientCollecteFrance`
sort le client de son camion ET de la collecte elle-même (y compris
`collectes/.../clients`, le tableau que lit `_frClientsDeCollecte` —
sans ça le client restait visible malgré `collecteId` vidé), avec
confirmation avant d'agir.

**21/10, mamadou.html v1.14.6 / v3.99.59 — retrait du bouton "Marquer
remis au client" + code couleur plus visible (Mamadou et DCT).**
Cobey : « on a vu qu'il appuyait sur ce bouton sans passer par l'étape
photo et validation avant de remettre le colis » — le bouton ajouté en
v3.99.53/55 pour le retrait au dépôt (un tap, aucune preuve) permettait
de sauter exactement la vérification que la fiche impose déjà à tout
le monde (photo + "Valider la livraison"). Retiré (et
`mnMarquerRemisAuClient`, devenu mort, supprimé avec lui) : la fiche
reste désormais l'UNIQUE chemin pour marquer "remis", pour un client
retrait comme pour un client livraison. Remplacé sur la liste par un
badge en lecture seule (déjà utilisé pour la livraison depuis v3.99.57,
étendu ici au retrait) — et, suite à « on va plutôt mettre un code
couleur [...] un visuel plus fort » : une bordure de carte (vert si
remis, orange sinon, dès que le container est arrivé), plus facile à
repérer en défilant vite que le texte du badge seul. Même code couleur
ajouté côté DCT (`depDetail`, l'écran Départ où l'équipe voit la liste
des clients d'un container) : la bordure de chaque carte reflète
désormais aussi remisAuClient une fois le container arrivé, en
priorité sur la bordure "facture regroupée/double" déjà en place
(celle-ci reste affichée avant l'arrivée, le statut remis n'ayant pas
encore de sens).

**21/10, v3.99.60 / mamadou.html v1.14.7 — couleur plus voyante : toute
la carte, pas juste le bord.** Cobey, sur la bordure ci-dessus : « c'est
pas assez voyant les couleurs, sinon tu remplis la case de la couleur
entièrement. » Puis, confirmant le choix de teinte : « oui pastel c'est
bien » et rappelant la règle déjà en place : « ces couleurs ne
s'affichent que à la validation de l'étape où le container est arrivé
au dépôt de Dakar, avant tu peux laisser blanc » (déjà le cas,
inchangé). La bordure de 4-5px devient un fond pastel sur toute la
carte (vert si remis, orange sinon), côté Mamadou (mêmes teintes que
les badges .cli-liv-soldee/.cli-liv-reste existants) et côté DCT (écran
Départ, mêmes teintes que les badges existants de `_depBadgeLivraison`
et la pastille "facture regroupée"). Pour rester lisibles sur une carte
désormais colorée, le badge de statut et le bouton "Facture" (mêmes
teintes de base que les deux cartes) passent en fond blanc — nouveau
3ᵉ paramètre `fondBlanc` sur `_depBadgeLivraison`, optionnel, les 3
autres appels (facture, kv) restent inchangés en fond blanc de toute
façon.

**21/10, v3.99.61 — délai de 48h + frais de gardiennage dans le
message d'arrivée.** Cobey, sur le message WhatsApp d'arrivée (retrait
au dépôt) : « ajoute le fait qu'ils ont 48h pour venir chercher leurs
colis, sinon des frais de gardiennage seront appliqués. » Puis, sur le
choix du mot (l'écran de suivi public utilisait déjà "frais de
stationnement" pour le même avertissement) : « gardiennage c'est
mieux. » `_depTexteMessageArriveeExpediteur` ajoute la phrase (retrait
uniquement — un client en livraison ne vient pas chercher son colis),
avec le même délai "48h ouvrées" déjà en vigueur sur le suivi public.
Et "stationnement" → "gardiennage" aligné aux 2 endroits qui
l'utilisaient (`fac-suivi-alerte`, departs.js ET sa copie dans
facture.html).

**21/10, v3.99.62 — demander un avis client une fois le colis remis.**
Cobey : « pour chaque client dont le statut est passé en délivré, on
voudrait un système de message WhatsApp ou copier [...] ce message lui
demandera de donner un avis sur son expérience avec Dakar City
Transport. » Discuté avant de coder (message sans tirets, plus
humain ; parti à l'expéditeur, pas au destinataire ; juste une réponse
WhatsApp, pas de lien Google pour l'instant — pas encore de page).
Puis, sa propre remarque : « le bouton prévenir peut disparaître une
fois que le colis est remis, nan ? » — effectivement, une fois
remisAuClient posé, prévenir que le container est arrivé n'a plus
d'objet. Ajouté `depDemanderAvisExpediteur`/`depCopierAvisExpediteur`
(même mécanique que "Prévenir (arrivé)" : champ dédié `avisDemande`,
historique, bouton qui change une fois fait) : sur la carte client de
l'écran Départ, "💬 Prévenir (arrivé)" / "📋 Copier" restent affichés
tant que le client n'est pas remis, remplacés par "⭐ Demander un
avis" / "📋 Copier" une fois qu'il l'est.

**22/10, v3.99.63 — trouvé la vraie cause de la lenteur persistante
en France & Europe (et parfois en Collecte).** Cobey : « t'as toujours
de grosses lenteurs quand je vais dans la partie France Europe, et même
dans la partie Collecte aussi par moment, recherche bien la raison. »
Cause trouvée : `_franceRedessinerSiLibre` (la fonction qui redessine
l'écran après chaque écriture sur le nœud `france/` Firebase)
appelait `renderFrance()` SANS AUCUNE garde d'écran actif —
contrairement aux 3 autres blocs juste à côté dans la même fonction
(s-partenaire/s-collecte/s-camion, eux bien gardés) et au même principe
déjà appliqué côté Collecte depuis la v3.78.0
(`_dctRedessinerEcranActif`, qui ne redessine que l'écran réellement
affiché). Résultat concret : CHAQUE écriture n'importe où dans `france/`
par N'IMPORTE QUEL collaborateur (un versement, une validation, un
horodatage Waze...) reconstruisait tout l'écran France & Europe — liste
de clients comprise, potentiellement longue — sur CHAQUE appareil
connecté, même ceux restés sur un tout autre écran. Ce travail bloque
le fil principal de l'appli le temps de tourner, ce qui explique le
ralentissement ressenti même en pleine utilisation de Collecte, "par
moment" (au hasard des écritures des autres). Corrigé : `renderFrance()`
ne tourne plus désormais que si `s-france` est vraiment l'écran affiché
— exactement la même garde que les 3 blocs voisins.

**22/10, v3.99.64 (departs.js v2.21.0) — Bilan d'un container.**
Cobey : « je veux un bilan par container [...] dans les départs [...]
visible uniquement par Issyaka, Abdoulaye et moi », avec « qui a ramené
combien, qui a travaillé, quand, qui a été absent, les dépenses », puis
« les montants encaissés en virement et en espèces, pareil pour les
livraisons, le détail des frais de déplacement [...] des graphiques
(camembert, courbe, barres) » et un export PDF. Maquette validée avant
de coder. Nouveau bouton "📊 Bilan de ce container" sur l'écran Départ
(même règle d'accès que Rapport financier : `estDirection()` — IS, AB,
AD), qui ouvre l'écran `s-dep-bilan` : caisse colis et caisse livraison
avec camembert espèces / virement / non précisé, courbe de l'encaissé
cumulé, dépenses par poste (Mali : taxe prestataire), frais de
déplacement par collecte France & Europe, résultat (même calcul que
`_depResultatColis`), qui a travaillé dessus (clients apportés,
encaissé par mode, durée de tournée et jours de collecte repris de
`_depStatsCalculer` en mode conteneur — Mamadou Niass compris, il
encaisse à Dakar), présences collecte par collecte croisées avec le
Planning (présent / absent / absent d'office / pas de réponse), clients
soldés et relances, délai moyen collecte → remis, avis demandés,
répartition géographique, durée de chaque étape du trajet, comparaison
avec le container précédent du même pays. Export PDF via
`depGenererPDFParBlocs` (un bloc jamais coupé entre deux pages).
"Photos manquantes", prévu dans la maquette, n'a PAS été ajouté : le
repère des photos sur la fiche peut mentir (voir v2.20.10,
`_depChargerPhotosFiche`), et le compter juste demanderait de lire
toutes les photos de chaque client dans Firebase — trop lourd.

**22/10, v3.99.65 (departs.js v2.21.1) — Planning : jours exceptionnels et
disponibilités d'Eric.** Cobey : « ajoute-moi aussi pour mettre mes
disponibilités, parce que maintenant je vais essayer de les aider [...]
tu rajoutes une case jour exceptionnel [...] pour les ramassages
France-Europe, un jour exceptionnel pour demander qui est disponible à
Bordeaux ou à Lyon », puis « pas de délai automatique » et « oui, les
jours exceptionnels doivent compter » (bilan d'un container), « Aminata
doit l'avoir aussi » (le bouton). **Jour exceptionnel** : bouton
« + Jour exceptionnel » en haut du Planning (Direction + Aminata, comme
la relance), avec une date (n'importe quel jour sauf un dimanche déjà au
planning), un motif (« Tournée Bordeaux ») et les personnes à qui on
demande (équipe fixe cochée d'office, Eric/Aminata cochables). Méta dans
`dct_planning_jours/<date>`, réponses dans `dct_planning/<date>/<id>` comme
un dimanche — donc relance, corrections par l'admin et intervenants
ponctuels marchent tels quels. Jamais de verrou du jeudi 22h ni d'absence
d'office (le Worker Cloudflare ne parcourt que les dimanches). Les
personnes cochées reçoivent la notification Planning ; un jour passé
quitte la liste mais reste en base (le bilan en a besoin) ; suppression
possible depuis « Modifier ce jour ». **Eric** retrouve l'onglet « Mes
disponibilités » (`DEP_IDS_PLANNING_VOLONTAIRES`) sans entrer dans
`_depGensPlanning` — sinon il serait relancé et marqué absent d'office
chaque dimanche ; ses réponses apparaissent dans « L'équipe ». Aminata a
l'onglet dès qu'un jour exceptionnel la vise. **Bilan d'un container** :
le tableau des présences ajoute les tournées France & Europe tombant un
jour exceptionnel (colonne marquée « except. »), « – » pour qui n'est
pas concerné ce jour-là. À noter : la nouvelle branche Firebase
`dct_planning_jours` doit être autorisée en écriture par les règles de la
base (comme `dct_planning`) — sinon « Échec, réessayez ».

**22/10, v3.99.66 (departs.js v2.21.2) — Planning : jour de chargement et
collectes France & Europe lus automatiquement.** Cobey : « dimanche 25,
c'est la collecte mais c'est aussi le jour de chargement [...] le planning
lira automatiquement quels jours sont les chargements », précisé : « le
jour de chargement, c'est le jour de départ, c'est exactement la même
chose ». Puis : « la même chose avec les collectes France-Europe [...]
quand on crée une collecte, le planning lit qu'il y a une collecte et met
un planning en adéquation » — « tout le monde peut répondre, comme
maintenant » et « pas besoin de notif » (la collecte bouge parfois
avant de se valider). `_depPlanningJours` relit à chaque affichage
`franceData.collectes` (jour de plus si la date n'est pas déjà au
Planning, pastille « 🇪🇺 COLLECTE FRANCE & EUROPE » + nom sinon) et
`departsData` (pastille « 📦 CHARGEMENT » + nom du container sur sa date
de départ, containers clos exclus ; plusieurs containers le même jour =
plusieurs noms). Aucune donnée stockée : changer une date, renommer ou
supprimer une collecte suit tout seul. Mêmes règles qu'un dimanche pour
les réponses (équipe fixe + volontaires), mais jamais de verrou du jeudi
22h hors dimanche (`_depPlEstDimanche`). Bilan d'un container : une
tournée France & Europe hors dimanche compte dans les présences si le
Planning a au moins une réponse ce jour-là (les anciennes collectes,
sans réponse, n'afficheraient que des « ? »).

**22/10, v3.99.67 — créer une tournée France & Europe sans date.** Cobey :
« pour les tournées France-Europe, il faudrait avoir la possibilité de
créer la tournée sans forcément mettre de date au début. Et une fois
qu'on a bien organisé la tournée, là on met une date. Les tournées
France-Europe, c'est complexe à organiser. » Le formulaire « Nouvelle
collecte » accepte désormais une date vide (bouton « Pas encore de date »),
à condition de donner un nom — sans nom, la tournée serait introuvable
dans la liste. Une tournée sans date (`dateIso` vide, `dateLib` = « date à
fixer ») apparaît dans une section « À organiser · date à fixer » de la
liste des collectes, badge « À organiser », avec « 📅 Date à fixer » ; on
enchaîne comme d'habitude sur le choix des clients et des camions. La
date se renseigne plus tard par le ✏️ de la carte (déjà existant) : la
tournée passe alors dans « En cours »/« À venir » selon sa semaine, et
entre toute seule au Planning (qui ignore les collectes sans date). Le
refus d'une deuxième collecte à la même date est inchangé.

**22/10, v3.99.68 (departs.js v2.21.3) — Planning : bandeau de chargement, plus
de « Jour exceptionnel », retrait de la date d'une collecte France.**
Cobey, captures d'écran à l'appui : « j'ai essayé de retirer la date, ça
ne marche pas » — `changerDateCollecteFr` refusait un champ vide
(« Veuillez sélectionner une date ») ; vide veut maintenant dire « retirer
la date » : la tournée repasse en « À organiser » (statut « À venir », sauf
si elle est terminée) et quitte le Planning. « Pour jour exceptionnel [...]
tu peux retirer, vu que c'est en adéquation avec les collectes » :
bouton, formulaire, notification, suppression, branche Firebase
`dct_planning_jours` et tout le code associé retirés — les collectes
France & Europe font déjà entrer leurs jours au Planning. « La mention de
chargement, c'est pas assez lisible [...] mettre la mention jour de
chargement vers Dakar en majuscule » : la petite pastille devient un
bandeau jaune pleine largeur « 📦 JOUR DE CHARGEMENT VERS DAKAR » avec le
nom du container dessous (« VERS BAMAKO » pour un container du Mali).
Corrigé au passage : une collecte France hors dimanche affichait à tort
« Dernier délai : jeudi 22h » (le verrou, lui, était bien désactivé).
Si un jour exceptionnel avait été créé en base pendant l'essai, il est
simplement ignoré.

**22/10, v3.99.69 (departs.js v2.21.4) — « retour » depuis le Dépôt Dakar
(case Stockage).** Cobey : « quand je vais dans la case Stockage et que je
regarde le stock de Dakar, quand je clique sur un client, je vois ces
infos, mais quand j'appuie sur retour, je me retrouve dans le conteneur de
la case Départ. Je t'avais dit pour chaque bouton retour de revenir à la
page précédente de son interface. » Cause : la liste du Dépôt Dakar
ouvrait la fiche, la facture et le formulaire du client avec les mêmes
fonctions que l'écran Départ, dont le « retour » est figé sur
`depDetail(_depDetailId)` — le dernier container ouvert dans Départs, sans
rapport avec cette liste. Nouveau paramètre `viaDakar` (fiche collecte,
fiche et formulaire dépôt direct, fiche France via `_depFicheFranceRetour`
type « dakar », facture, facture France, écran Documents, bouton
« Enregistrer » de la fiche native) : tous ramènent à « ← Dépôt Dakar ».
Mitry (Stockage > Mitry) revenait déjà à sa propre liste (vérifié) ; seul
son libellé « ← Départ » sur la facture devient « ← Mitry ».

**22/10, v3.99.70 (departs.js v2.21.5) — Dépôt Dakar : seulement les colis
encore au dépôt.** Cobey : « il ne doit rester que les colis qui sont
présents dans le stock. Le but de cette case est de savoir quel colis est
encore dans le dépôt. Ceux qui ne sont plus là, ça ne sert à rien de les
laisser dedans. » Un colis dont la livraison est validée
(`livraisonValidee.fait`) disparaît de la liste Stockage > Dépôt Dakar ;
le compteur « À livrer » ne compte plus que ce qui reste (il est
désormais égal à < 48H + Gardiennage + 60J+, et à celui de l'écran
Stockage). Le client reste évidemment consultable depuis son container.

**22/10, v3.99.71 (departs.js v2.21.6) — Dépôt Dakar : tous les clients non
remis + tarif et paiement.** Cobey : « il reste 70 clients qui n'ont pas
encore récupéré leur colis, mais dans le stockage je vois 12 colis [...]
théoriquement ça ne devrait pas être le même chiffre » puis « tu peux
également mettre le tarif, voir s'ils ont payé ou pas, si ça a été soldé ou
pas, comme ça on a une visio rapide ». Cause : `_depListeDepotDakar` ne
retenait que les clients avec livraison à Dakar (`livraisonDakar`) ; les
clients qui viennent chercher leur colis (retrait) n'y étaient pas, alors
que ce sont eux que concerne le gardiennage 48h. Désormais tous les clients
d'un container « Arrivé » y figurent jusqu'à ce qu'ils soient remis
(`_depColisRemis` : `livraisonValidee.fait` ou `remisAuClient`), avec une
pastille « 🚚 Livraison » / « 🏪 Retrait » et l'état de paiement (soldé /
reste X € sur Y € / non payé, colis + livraison, comme le badge de la
facture). Récap : « au dépôt », « X soldés sur N », total encore à
encaisser. Les cartes orange du container utilisent la même règle, donc
même chiffre des deux côtés. Écran Stockage : « N clients encore au dépôt ».

**22/10, v3.99.72 (departs.js v2.21.7) — Planning : Eric listé sur tous les
jours.** Cobey : « pourquoi j'apparais pas sur les autres dates ? Je suis
que sur les premières dates. » Cause : Eric n'est pas dans l'équipe fixe, il
n'était donc listé dans « L'équipe » que les jours où il avait déjà
répondu (`_depGensPourJour`). L'onglet « L'équipe » ajoute maintenant les
volontaires (`DEP_IDS_PLANNING_VOLONTAIRES`) sur chaque jour, en « rien
mis » tant qu'il n'a pas répondu. Il reste hors des compteurs « sans
réponse », des relances et du Bilan (`_depGensPourJour` n'est pas modifiée).

**22/10, mamadou.html v1.14.9 — Dépôt Dakar de Mamadou + retour vers DCT.**
Cobey : « côté Mamadou Niass, on a le même problème que côté DCT pour le
stockage : il ne montre que les personnes qui restent livrées, et tout en
bas ceux qui ont récupéré leur colis sont affichés. Il faut refaire la
même chose. » Même correction que v3.99.70/71 : tous les clients d'un
container arrivé (livraison + retrait, pastille 🚚/🏪), ceux déjà remis ou
livrés (`livraisonValidee.fait` ou `remisAuClient`) disparaissent. Compteur
« N clients encore au dépôt » (il affichait « &agrave; » en toutes lettres :
`textContent` → `innerHTML`). Paiement, d'après Cobey : « soldé, pas besoin
de mettre le prix ; pour ceux qui restent à payer, le prix » et, avec
livraison, « le détail, manque colis et manque livraison » : ✅ Soldé /
« Reste 60 € » (retrait) / « Reste colis : 40 € · Reste livraison : 15 € » /
« Non payé · colis X € · livraison Y € » si rien n'est payé.
Retour : « quand DCT va dans l'interface de Mamadou on ne peut pas revenir
[...] seulement l'accueil ça suffit » → bouton « ← Retour à DCT » en haut
de l'accueil de Mamadou, visible uniquement avec l'accès Direction
(`?direction=`) ; il ferme l'onglet, sinon renvoie vers dct-app.html.
Non testé sur iPhone (fermeture d'onglet dépend du navigateur).

**22/10, mamadou.html v1.14.10 — fiches regroupées comptées en double chez
Mamadou.** Cobey : « pourquoi Mamadou a 60 clients au dépôt et nous on en a
58 ? » Côté DCT, une fiche absorbée par une autre (`fusionneeDans`, bouton
Regrouper) ne compte plus nulle part ; mamadou.html n'en tenait pas compte
et la listait en plus (2 fiches regroupées = l'écart de 2). Désormais
`clientsDuContainer` ignore ces fiches : Dépôt Dakar, liste des containers,
compteurs et totaux livraison de Mamadou suivent la même règle que DCT.

**22/10, mamadou.html v1.14.11 — date d'arrivée sur chaque client du Dépôt
Dakar de Mamadou.** Cobey : « il faudrait qu'il ait la date pour chaque
client du conteneur auquel il est arrivé. Là on voit Chargement DKR, mais
pas plus d'infos [...] on sait depuis quand il est là. » Chaque carte
affiche « 📦 Arrivé au dépôt le 20/10 à 14h46 » (étape « Arrivée au dépôt »
du container, `_mnDateHeureCourte`), « date inconnue » si l'étape n'a pas
d'horodatage.

**22/10, v3.99.73 (departs.js v2.21.8) — latence au retour dans l'appli :
redessins regroupés.** Cobey : « l'appli a beaucoup de latence [...] je suis
allé sur Mamadou, je suis revenu sur l'appli, je clique sur des cases, ça
ne répond pas ou ça met du temps. » Constat (profil sur un jeu de ~720
clients, CPU ralenti) : au retour, ~15 écoutes Firebase répondent coup sur
coup et chacune redessinait aussitôt l'écran affiché (accueil des espaces,
liste des départs, Planning, container ouvert) — redessins complets
enchaînés, et un redessin sous le doigt détruit le bouton touché. Nouveau
`_depRedessinerDiffere(cle, idEcran, fn)` : un seul redessin par écran,
250 ms après la dernière réponse, jamais pendant qu'un doigt est posé
(`_dctDoigtPose`, même garde que Collecte et France & Europe), et rien si
l'écran n'est plus affiché. 12 réponses de suite → 1 redessin (testé).
Appliqué à : accueil des espaces (5 écoutes), Planning (2), liste des
départs, détail d'un container (écoute dépôt). Non prouvé sur le vrai
téléphone : si la latence revient, il faudra un relevé réel (voir échange).

**22/10, v3.99.74 (departs.js v2.21.9) — Relevé de lenteur (Réglages >
Outils).** Cobey : « oui fais ça » (après « l'appli a beaucoup de latence [...]
tu n'arrives pas à trouver le problème »). La latence ne se reproduit pas
hors du téléphone ; l'appli note désormais elle-même, dans le téléphone
(rien n'est envoyé), les 80 derniers événements : réponses d'écoute
Firebase de plus de 40 ms (nom de la donnée, nombre d'éléments, écran),
« pauses » de plus de 300 ms avec l'écran et les écoutes qui venaient de
répondre, appuis de plus de 150 ms (bouton touché), passages en
arrière-plan / retours, et chaque démarrage de page avec son type
(`navigate` / `reload` / `back_forward` : permet de voir si l'appli est
rechargée en entier au retour de la page de Mamadou). Lecture, copie et
effacement dans Réglages > Outils > « Relevé de lenteur ». Le chronométrage
enveloppe `Query.prototype.on` sans toucher aux données (callback d'origine
inchangé). Non vérifié avec le vrai SDK Firebase (indisponible ici : testé
avec un faux).

**22/10, v3.99.75 (departs.js v2.21.10) — Relevé de lenteur : minuteurs,
affichages et gros JSON chronométrés.** Premier relevé réel de Cobey
(v3.99.74) : toutes les pauses (de 1,5 s à 13,5 s) et appuis lents (jusqu'à
21 s) tombent sur l'écran **France & Europe** (onglet Collectes, filtre
région, ouverture d'une fiche, bouton « Prêt »), alors qu'aucune écoute
Firebase n'est en cause (toutes ≤ 28 ms, /france : 4 ms). Le blocage vient
donc de code déclenché après coup (minuteur, redessin) ou d'un traitement
lourd, pas de la réception des données. Le relevé note maintenant aussi :
les minuteurs (`setTimeout`) de plus de 100 ms, les fonctions d'affichage
principales (France, Collecte, fiches, container) de plus de 80 ms, les
`JSON.parse` / `JSON.stringify` de plus de 40 ms avec leur taille en Ko.
Prochaine étape : nouveau relevé à la prochaine lenteur en France & Europe.

**22/10, v3.99.76 (departs.js v2.21.11) — Relevé de lenteur : poids de la
page et des données.** 2e relevé de Cobey (v3.99.75) : toujours des pauses de
~1,8 s en boucle (jusqu'à 13 s) sur France & Europe, mais AUCUN minuteur
> 100 ms, AUCUNE fonction d'affichage > 80 ms, AUCUN JSON > 40 ms, aucune
écoute lente. Le blocage ne vient donc pas du JavaScript de l'appli
mesurable ici : il est dans le rendu natif (mise en page / dessin d'une page
trop lourde) ou dans le traitement interne du SDK Firebase. Le relevé donne
maintenant, à l'ouverture : nombre d'éléments de la page et des 5 plus gros
écrans, images intégrées (nombre, Ko), poids en Ko de chaque jeu de données
(franceData, clientsParCollecte…), fiche France la plus lourde et médiane ;
chaque « pause » note aussi le nombre d'éléments de la page.

**22/10, v3.99.77 (departs.js v2.21.12) — Relevé : stockage du raccourci.**
Cobey : « quand je vais sur le site depuis Safari ou depuis mon ordinateur,
il n'y a pas de lenteur. C'est que sur le raccourci. J'avais supprimé le
raccourci, ça avait été réglé, mais c'est revenu. » Indice décisif : seul le
raccourci de l'écran d'accueil rame. Il a son propre stockage (séparé de
Safari) et seul lui exécute le code des notifications (service worker,
abonnement push). `sauvegarder()` y recopie en synchrone les collectes, tous
les clients, le dispatch, l'activité et les contacts dans localStorage
(`dct_v3_*`). Le relevé chronomètre désormais chaque lecture/écriture du
stockage local de plus de 30 ms (clé et taille) et affiche : taille totale
du stockage local et des 5 plus grosses clés (quota iOS ≈ 5 Mo), mode
(raccourci / navigateur), espace utilisé par l'appli, caches du navigateur,
services en arrière-plan, bases locales. Pas de correctif tant que la cause
n'est pas confirmée par un relevé pris dans le raccourci.

**22/10, v3.99.78 — Fil d'Activité plafonné à 150 lignes (piste n°1 de la
lenteur du raccourci).** Relevé de lenteur de Cobey (v3.99.77, raccourci
écran d'accueil) : page de **18 950 éléments** dont **16 170 dans le seul
écran Activité**, et `dct_v3_activite` = **1 681 Ko** dans le stockage du
téléphone (sur ~2 480 Ko au total) ; données métier, elles, minuscules
(clients France 36 Ko, 28 fiches). Aucune écoute, minuteur, fonction ou
JSON lent. Cause probable : le fil d'Activité accumulait des milliers de
lignes — `_chargerEtAfficherActivite` relisait TOUT `activite_items`,
`afficherConnexionsAdmin` TOUTES les connexions, `sauvegarder()` recopiait
tout le fil (`innerHTML`) dans localStorage et le restaurait au login. Le
raccourci ayant son stockage propre (qui se remplit avec le temps), ça
explique « seulement sur le raccourci » et « supprimer le raccourci avait
réglé, puis c'est revenu ». Correctif : plafond `ACTIVITE_MAX_AFFICHEE =
150` (affichage, ajout, connexions admin, vieux bloc `data.activite`),
requêtes en `limitToLast` (300 événements, 100 connexions), 40 lignes
seulement dans le stockage du téléphone, et un ancien fil > 120 Ko est jeté
au login (Firebase redonne les récents). Testé : 4 000 événements → 150
affichés, stockage 8 Ko. Non prouvé comme cause unique : un test Chrome avec
16 000 éléments cachés ne ralentit pas France ; WebKit iPhone peut réagir
différemment. À confirmer par un nouveau relevé depuis le raccourci.

**22/10, v3.99.79 (departs.js v2.21.13) — France seulement + outil « Clients
proches ».** Cobey : « pour France-Europe, on va enlever Europe et tout ce
qui concerne les autres pays, on se concentre sur la France » puis « je
veux que tu nous aides à voir les clients proches [...] ça peut être 1
heure, voire 1h30 maximum de trajet [...] il faut aussi prendre en compte
les kilomètres [...] fais l'estimation en kilomètres par rapport au temps
[...] prêt ou pas prêt, non, ça c'est à part [...] minimum 3 clients par
tournée [...] les heures, on ne prend pas en compte, ça sera à part. »
1) Libellés : « France & Europe » devient « France » (cases, en-têtes,
badges, toasts), drapeau 🇫🇷 ; le choix du pays disparaît du formulaire
d'inscription (il ne reste que pour modifier une ancienne fiche déjà
enregistrée dans un autre pays — aucune donnée supprimée). Le texte des
CGV (« entre le Sénégal, la France et l'Europe ») est volontairement
inchangé (texte contractuel). 2) Nouvel écran `s-fr-proches` (bouton « 🧭
Clients proches » en haut de la liste France > Clients) : prend les
clients « En attente » (pas les planifiés), les localise (cache lat/lng sur
la fiche), forme des groupes autour d'un centre : un client est dans le
groupe s'il est à ≤ N minutes de route du centre (curseur 30 min – 1h30,
1h par défaut). Première passe à vol d'oiseau (×1,1 min/km), puis OSRM
`table` pour le vrai temps ET les vrais km de chaque client depuis le
centre (« ≈ » si OSRM indisponible). Chaque groupe : « Autour de <ville du
centre> », nb clients/colis/montant, jusqu'à X min · Y km du centre, ✅ à
partir de 3 clients, 🟠 « il en manque N » sinon ; clients isolés listés à
part ; clients sans adresse localisable signalés. Bouton « Créer la
tournée avec ces N clients » : sélectionne les clients dans la liste France
(même parcours que « Mettre dans un camion »). « Prêt / pas prêt » et les
horaires ne sont pas pris en compte. Testé avec faux OSRM (pas de réseau
ici) : à vérifier en vrai avec les adresses réelles.

**22/10, v3.99.80 — « Clients proches » refait en CARTE.** Cobey : « c'est
une interface pas facile à comprendre. Moi je voulais une interface avec
une carte où les pôles sont visibles via des couleurs différentes, où on
verrait les clients sur la carte proches les uns des autres, que les
régions où les pôles soient distinctes. » La liste de v3.99.79 est
remplacée : carte France (Leaflet/OSM) en haut, un pôle = une couleur
(cercle teinté dont le rayon couvre ses clients, pastille avec le nombre de
clients et le nom de la ville, points de la même couleur pour ses clients) ;
plein = au moins 3 clients (✅), vide en pointillés = il en manque (🟠),
points gris = clients isolés. Dessous, une ligne de pastilles de couleur
(une par pôle) : toucher un pôle (carte ou pastille) zoome dessus et ouvre
le détail (clients, minutes, km depuis le centre, colis, montant, bouton
« Créer la tournée »). Le curseur 30 min – 1h30 reste en haut, tout se
recalcule. Calcul inchangé (OSRM, 3 clients minimum, clients « En
attente »). Testé avec faux OSRM et Leaflet local ; rendu vérifié par
capture. À valider avec les vraies adresses.

**22/10, v3.99.81 (departs.js v2.21.14) — dernier « Europe » visible.** Cobey :
« il y a toujours le titre France et Europe dans la case. » Le titre de la
case sur l'écran d'accueil des espaces (« FRANCE &amp; EUROPE », en
majuscules, donc raté par le remplacement de la v3.99.79 qui cherchait
« Europe » avec la casse) et la pastille « COLLECTE FRANCE & EUROPE » du
Planning deviennent « FRANCE » / « COLLECTE FRANCE ». Contrôle fait sur
toute la page (texte, titres, placeholders) : plus aucun « Europe » visible.
Texte des CGV inchangé volontairement.

**23/10, v3.99.82 (departs.js v2.21.15) — Jours exceptionnels dans le
Planning + prénoms des personnes disponibles sur les cartes de collecte.**
Cobey : « est-ce que c'est possible qu'à côté de chaque collecte, on puisse
voir les personnes qui ont répondu présent dans le planning [...] je veux
plutôt les vrais prénoms » ; « rajoute les jours exceptionnels dans le
planning : si quelqu'un fait un jour exceptionnel, il y a un endroit pour
répondre si on est présent ou pas » ; « pour France Europe, tu mets pareil,
la ligne avec les prénoms » ; « ok » (toute l'équipe terrain peut répondre).
1) `_depIsoDeCollecte` lit le libellé d'une collecte de Dakar (« Samedi 24
octobre 2026 ») ; `_depPlanningJours` ajoute tout seul chaque collecte à
venir non terminée absente des dimanches (pastille « 📦 COLLECTE » sur les
jours hors dimanche) : on y répond comme un dimanche (« Mes disponibilités »
et « L'équipe »), jamais de verrou du jeudi 22 h ni d'absence d'office
(dimanches seulement), pas de notification. Le Planning se redessine quand
les collectes changent. 2) `window._depLigneDisposJour(iso)` : ligne « 🟢
Issyaka · Samba · Ibrahima » (prénoms des « Disponible »), « Personne de
disponible pour l'instant » si tous ont répondu non, « Pas encore de
réponses » sinon ; rien pour un jour passé, une collecte terminée ou une
collecte France sans date. Affichée sous chaque carte de la Collecte et de
France > Collectes ; les cartes se mettent à jour quand le Planning change.
Les « Pas dispo » ne sont pas montrés.

**23/10, v3.99.83 (departs.js v2.21.16) — ligne des disponibles plus soignée.**
Cobey : « l'affichage n'est pas très esthétique » (la ligne de prénoms
collée au bord de la carte, sans marge, avec un gros rond vert). Elle devient
un bandeau en bas de la carte, séparé par un filet, aligné sur les marges de
la carte (14 px) : libellé « DISPONIBLES » en petit gris, puis un prénom par
pastille verte ; « personne pour l'instant » en pastille rouge pâle, « pas
encore de réponses » en pastille grise. Même rendu en Collecte et en France.

**24/10, v3.99.84 — Dispatch allégé (Collecte et France).** Cobey : « ici
aussi, je trouve que c'est trop surchargé de boutons [...] le bouton valider
le dispatch, je crois qu'il sert à rien » puis, après l'aperçu, « vas-y
fait ». Vérifié : « Valider le dispatch » ne posait qu'un drapeau
`dispatchValide` (badge « ✅ Dispatch validé » sur la carte + ligne
d'Activité), rien n'en dépendait. Retiré, avec le badge. Nouvel écran :
une seule carte en haut (Facturé / Collecté / barre + bloc « Affectés à un
camion x / n » avec avertissement « N clients sans camion · M sans heure »,
vert « ✅ Tout le monde est affecté, avec une heure » ; en France
l'avertissement ouvre toujours la liste pour affecter), un seul gros bouton
« 🗺️ Organiser sur la carte » (France : + « 👥 Choisir les clients de la
collecte »), puis « CAMIONS » avec un bouton « ＋ Ajouter ▾ » qui ouvre une
fenêtre : 🚛 Un camion DCT / 🚚 Un chauffeur externe (mêmes fonctions
qu'avant : addTruck, depOuvrirNouveauCamionExterne, et leurs équivalents
France). Les trois compteurs Total/Affectés/Restants et les boutons du bas
(Ajouter un camion, Chauffeur externe, Valider, Carte) disparaissent ; les
bandeaux « chauffeur externe » au-dessus des camions restent. Fonctions
`validerDispatch*` laissées en place, devenues inutilisées.

**24/10, v3.99.85 (departs.js v2.21.17) — France : le Suivi passe sur la page
d'avant.** Cobey : « le bouton Suivi doit être dans la page d'avant, comme
dans le parcours Collecte. » Dans la Collecte, Suivi est à l'accueil (à côté
d'Accueil) et, dans une collecte, il n'y a que Clients et Dispatch. France
faisait l'inverse (v2.20.11 : Suivi seulement dans une collecte ouverte).
Désormais : page des collectes = Clients | Collectes | Suivi ; collecte
ouverte = Clients | Dispatch. Le Suivi n'exige plus de collecte ouverte : il
montre la collecte en cours (`_frCollecteActive`, comme avant quand rien
n'est ouvert) ; sans collecte en cours : « Aucune collecte en cours ».
Limite connue : si deux collectes France sont « en cours » en même temps,
le Suivi montre la première (pas encore de sélecteur de collecte comme côté
Collecte).

**24/10, mamadou.html v1.15.1 + v3.99.86 (departs.js v2.21.18) — colis
encaissés par Mamadou, en FCFA et en euros.** Cobey : « Mamadou nous a dit
qu'il ne voyait pas le montant total de ce qu'il avait récupéré en espèces
pour les colis [...] on a pas le récap pour les colis que les clients n'ont
pas payé avant et qui ont payé là-bas » ; « il prend aucun paiement en
virement, que des espèces » ; « il faut vraiment toujours séparer livraison
et colis » (donc pas de total mélangé sur son accueil) ; « 2 ok » (même
récap côté DCT) ; « le montant en francs CFA et en euros, je crois qu'il
encaisse que en francs CFA, mais je suis pas sûr ». Mamadou : nouveau bloc
« 📦 Colis — encaissé à Dakar » sous le bloc livraison de chaque container :
encaissé par Mamadou (espèces) = somme des `versements` dont `par` est
« Mamadou Niass », nombre de clients concernés, restant à payer (colis) ; les
montants en FCFA (arrondi au millier, comme partout) puis en €. Le bouton
« Virement » disparaît de son écran d'encaissement. DCT : sous « COLIS » de la
caisse du container (Rapport financier) : « dont encaissé à Dakar par
Mamadou : X FCFA · Y € (N clients, espèces) » (`compteursDepart`:
colisMamadou / colisMamadouNb). Le bloc livraison n'est pas modifié (pas de
CFA ajouté : à voir si utile).

**24/10, mamadou.html v1.16.0 + v3.99.87 (departs.js v2.21.19) — prix en
FCFA et en € côte à côte.** Cobey : « il faudrait mettre à côté du prix en
euros le prix en CFA, et en total aussi, parce que lui là-bas il aura des
francs CFA » ; « CFA pour lui d'abord » ; « pareil côté DCT, mais euros
d'abord ». Mamadou : `mnMontantHtml(eur)` → « <b>98 000 FCFA</b> · 150 € »
(arrondi au millier, comme partout) sur les cartes client du container
(reste à payer, livraison), les pastilles du Dépôt Dakar (reste colis /
reste livraison / non payé, gardiennage), la fiche client (statuts,
« reste à payer », « Encaisser — reste ») et les totaux des deux blocs
(livraison : facturé, encaissé, dont DCT, dont Mamadou, restant ; colis :
encaissé, restant). Pour « Encaissé par Mamadou (colis) », le FCFA est le
montant EXACT tapé quand il a payé en FCFA (`v.montantFCFA`), sinon la
conversion du montant en euros au taux fixe. Livraison et colis restent
séparés, aucun total mélangé. DCT : `_depEurCfa(eur)` → « 150 € · ≈ 98 000
FCFA » sur les cartes client du container (Départ), sous PAYÉ / RESTE DÛ de
la caisse du container, dans le Dépôt Dakar (pastilles et « encore à
encaisser ») et sur la ligne « encaissé à Dakar par Mamadou ».

**24/10, mamadou.html v1.16.1 + v3.99.88 (departs.js v2.21.20) — bloc colis
sans « restant », montants lisibles, une couleur par monnaie.** Cobey : « pour
les colis (pas les livraisons), on va enlever les restants à payer : les
clients vont peut-être payer en virement ou en espèces, ce n'est pas dit que
ce total soit ce qu'il va récupérer » ; « fais une distinction, une couleur
entre le montant en francs CFA et le montant en euros ». 1) Bloc « Colis —
encaissé à Dakar » : ligne « Restant à payer (colis) » retirée (reste :
encaissé par Mamadou en espèces + clients concernés) ; le bloc livraison
garde son restant. 2) Totaux des blocs sur deux lignes alignées à droite
(`mnMontantBloc` : CFA au-dessus, euros dessous) au lieu de se couper sur
trois lignes. 3) Couleurs — Mamadou : CFA vert foncé gras, euros bleu marine
plus petit ; pour un reste à payer : CFA rouge foncé, euros rouge clair
(classes `.m-cfa`, `.m-eur`, `.rouge`). DCT (`_depEurCfa`) : euros bleu marine
gras, CFA vert plus petit ; en rouge : euros rouge foncé, CFA rouge clair ;
tuiles PAYÉ / RESTE DÛ de la caisse du container idem.

**24/10, mamadou.html v1.16.2 — le montant ne déborde plus.** Cobey : « ça
déborde les prix » (bloc « Colis — encaissé à Dakar » : « 1 878 005 FCFA »
sortait du cadre). Cause : le libellé « Encaissé par Mamadou (espèces) »
ne pouvait pas rétrécir (`.kv .k{flex-shrink:0}`) et poussait le montant
hors de la boîte. Le libellé passe sur deux lignes (« Encaissé par
Mamadou » / « (espèces) ») et peut rétrécir ; `.kv .v` reçoit `min-width:0`
et `max-width:100%`. Vérifié à 390 px de large avec 3 756 010 FCFA.

**24/10, chauffeur.html v1.7.0 — observations visibles chez le chauffeur
externe.** Issyaka (message relayé par Cobey, avec capture de la page
chauffeur) : « dernière petite chose, si on peut voir les observations chez
le chauffeur externe ». La page chauffeur charge déjà toute la fiche client
(`france/clients/<id>` ou `dct/clients/<collecte>/<id>`) : on affiche sous
la ligne du colis un encart ambre « ⚠️ <observation> » — une ligne par
observation de `c.observations[]` (texte libre noté sur la fiche : accès,
étage, horaire...), ou l'ancien champ unique `observationCollecte`. Rien
n'est affiché si le client n'a pas d'observation. Les fiches n'ont pas été
modifiées. Non couvert : l'arrêt « Chartres » (écran à part).

**24/10, chauffeur.html v1.7.2 — Observation en bouton, plus en encart.**
Cobey : « tu as mis l'observation direct. Tu aurais dû mettre un bouton
observation où il clique dessus et il voit, comme dans DCT, parce que s'il y
a beaucoup d'observations, il aura un écran trop long. » L'encart de la
v1.7.0 est retiré. Sur chaque client qui a des observations : une ligne
ambre pleine largeur « ⚠️ Observation (N) — voir » (sa propre ligne, au-dessus
d'Appeler / Waze : à trois côte à côte les libellés se coupaient). Un appui
ouvre une fenêtre en bas d'écran : une carte par observation (texte complet,
date et auteur quand ils existent), bouton « Fermer » ; fermeture aussi en
touchant le fond. Rien pour un client sans observation. Écran de tournée
inchangé en longueur, quel que soit le nombre d'observations.

**24/10, mamadou.html v1.17.0 — page « Mes encaissements ».** Cobey : « Mamadou
aimerait avoir le détail de ce qu'il a encaissé en colis, on voit six clients,
on voudrait savoir qui sont ces clients-là [...] ça va charger la page et les
clients seront tout en bas. Est-ce possible de mettre tout ce qui est
tarification dans un bouton qui amènera à une autre interface ? » ; « pour
Mamadou, pas besoin de voir tous les containers pour l'instant ». Les deux
blocs (livraison, colis) quittent l'écran du container, qui ne garde qu'un
bouton « 💰 Mes encaissements » (résumé : Colis X FCFA / Livraison Y FCFA,
toujours séparés) — la recherche, les filtres et les clients remontent. Le
bouton ouvre `ecran-encaissements` (retour « ← Retour au container ») avec
deux onglets : Colis (encaissé par Mamadou en espèces, nombre de clients, puis
liste des paiements : client, montant CFA exact + €, date/heure, plus récent
d'abord) et Livraison (bloc facturé / encaissé / dont DCT / dont Mamadou /
restant, puis liste des livraisons qu'il a encaissées). Un appui sur un
paiement ouvre la fiche du client ; « retour » revient sur cette page, mise à
jour. Limité au container ouvert. Rien côté DCT.

**24/10, mamadou.html v1.17.1 — lignes de « Mes encaissements » clairement
cliquables.** Cobey : « il faut que quand il clique sur le client, il puisse
se retrouver sur la page du client [...] j'avais pas vu vrai, ajoute ta
proposition ». Le clic ouvrait déjà la fiche (`ouvrirFiche`, retour vers
« Mes encaissements »), mais rien n'indiquait que les lignes se touchent. Ajout
d'une flèche « › », du texte « Voir la fiche » sous la date, et d'un fond vert
pâle à l'appui, dans les onglets Colis et Livraison ; montant et flèche
regroupés à droite.

**24/10, v3.99.89 (departs.js v2.21.21) — côté DCT, les prix repassent en
euros seulement.** Cobey : « tu peux remettre les prix comme avant ? Les CFA
côté DCT c'est pas la peine. » Retirés : le CFA sur les cartes client du
container (Départ), sous PAYÉ / RESTE DÛ de la caisse du container, dans le
Dépôt Dakar (pastilles, « encore à encaisser ») et sur la ligne « dont
encaissé à Dakar par Mamadou » ; helper `_depEurCfa` supprimé. Inchangé :
tout le CFA + € de mamadou.html (cartes, fiche, Dépôt Dakar, page Mes
encaissements).

**24/10, dct-app.html v3.99.90 / departs.js v2.21.22 — ligne de paiement sur
les cartes client du container.** Cobey : « il me semble avant on avait le prix
genre 100 euros payé sur 200 » puis « Ok fait ». Sous le prix et le téléphone
de chaque carte client d'un container (côté DCT, euros uniquement), une pastille
blanche à bord coloré : « ✅ Colis soldé » (vert), « 🟠 Colis : 100 € payés sur
200 € » (orange) ou « ❌ Colis : rien payé (300 €) » (rouge). La livraison a sa
propre pastille séparée (même trois états) quand le client a une livraison à
Dakar. Rien pour les colis « prix à définir ». Aucun CFA côté DCT.

**24/10, mamadou.html v1.17.2 — encaissement : FCFA d'abord, plus de bouton
« Espèces ».** Cobey, devant la fiche d'un client chez Mamadou (1500 € dus,
984 000 FCFA) : « il faudrait peut-être qu'on change » puis « Ok » sur ma
proposition. Dans le bloc « Encaisser » (colis et livraison) : le bouton FCFA
passe en premier et est sélectionné par défaut (champ « Montant en FCFA »),
« € Euros » reste en second ; le bouton « Espèces » (seule méthode possible,
donc inutile) est retiré, l'encaissement reste enregistré en espèces. Le
choix revient sur FCFA à chaque changement de client. Arrondi du FCFA
(taux 655,957, au millier) inchangé.

**25/10, dct-app.html v3.99.91 / departs.js v2.21.23 / chauffeur.html v1.8.0 —
annuler un départ « Waze » (et alerte à 3 h).** Cobey : « quand on appuie sur
Waze, ça lance le chrono. On ne peut pas annuler, corriger. Trouve-moi une
solution » puis « 1 et 2 » sur ma proposition. Le premier appui sur Waze
écrit `wazeTs[client]` (« le premier clic fait foi ») et rien ne l'effaçait :
le chrono tournait jusqu'à la clôture du client (38 h vues dans le Suivi
France).
1. **Annuler le départ** : bouton « ↩ Annuler le départ » sur chaque client
   « en route » dans le Suivi (Collecte et France) et sur la carte du client
   chez le chauffeur externe (« Parti à 17:44 · ↩ Annuler le départ »). Le
   client repasse à « À venir », le chrono disparaît ; un nouvel appui sur
   Waze en relance un neuf. Écrit `wazeTs/<id>` = null ET une « pierre
   tombale » `wazeAnnules/<id>` = heure d'annulation : un départ plus ancien
   que sa pierre tombale est ignoré (`_suiviWaze`, `_fusionnerTs(…, annules)`),
   sinon la règle « on garde l'heure la plus ancienne » et la copie locale
   d'un autre téléphone ressuscitaient l'ancien départ.
2. **Alerte à 3 h** : au-delà de 3 h le chrono n'est plus compté (« En route
   depuis plus de 3 h », `_chronoSuivi`) avec « ⚠️ Départ oublié ? » et un
   second bouton « 🧭 Repartir maintenant » (annule puis redémarre un chrono
   neuf). Sur la carte du camion (liste du Suivi) : seulement l'alerte.
Non testé contre le vrai Firebase (sandbox sans réseau) : si les règles
Firebase refusent l'écriture de `wazeAnnules`, le bouton affichera « Échec ».
Aussi : retrait de trois captures de test (enc_*.png) commises par erreur.

**26/10, dct-app.html v3.99.92 / departs.js v2.21.24 — collectes France
terminées dans l'Archivage ; vider l'historique d'activité d'un profil.**
1. Cobey : « dans le parcours France, les collectes finies doivent aller dans
   l'archivage, dans une propre catégorie à eux France. » L'onglet Collectes
   de France n'a plus d'« Historique » : il ne montre que En cours / À venir,
   plus une ligne « 📦 N collectes terminées · Archivage › » qui ouvre le
   dossier. Archivage a un 3e dossier « 🇫🇷 Collectes France terminées »
   (Année > Mois > Semaine comme les autres, `_depArchiveItemsBruts
   ('collectesFr')`), avec crayon (date/nom/statut) et corbeille pour la
   direction ; une carte ouvre la collecte dans France (bouton « ← Archivage »
   pour y revenir, remis à « ← Accueil » ensuite). Le compteur de la case
   Archivage de l'accueil compte aussi ces collectes. Rafraîchissement de
   l'archive quand `france/` change.
2. Cobey : « Tu peux supprimer pour Samba, Boubacar et Ibrahim les
   notifications. Ils n'ont pas le réflexe de supprimer l'historique et ça va
   ralentir l'application pour eux. » Le fil d'Activité est un seul nœud
   partagé ; « Effacer » pose la date de coupure du profil dans
   `dct_config/activite_deleted/<id>`. Nouveaux boutons dans Réglages >
   Outils : « Vider l'historique : Samba / Boubacar / Ibrahima » et « Vider
   pour les trois » (confirmation, écrit ces dates, les autres profils gardent
   leur fil). Pas exécutable depuis ici (pas d'accès à Firebase) : à appuyer
   une fois par Cobey.

**26/10, departs.js v2.21.25 — Dépenses du container, poste « Salaires » :
Aminata et « Autre » ajoutés.** Cobey : « Ajoute Aminata et Autre » (liste des
noms du poste Salaires). `_depCollabsPourSalaire` ne retire plus Aminata (AM)
et ajoute l'entrée « Autre » (id `AUTRE`). Nouvelle liste : Issyaka,
Abdoulaye, Samba, Ibrahima, Boubacar, Aminata, Eric, Autre.

**26/10, departs.js v2.21.26 — « Inscription au dépôt » : uniquement les
inscriptions au dépôt.** Cobey : « Pourquoi inscription au dépôt marque 82
clients ? » puis « ici, on doit parler que de clients qui sont inscrits au
dépôt. J'avais mis le récap du conteneur pour les autres collaborateurs [...]
mais ici il faut vraiment qu'on soit ciblé sur les inscriptions au dépôt. »
Le 82 était la somme des clients de tous les containers ouverts à
l'inscription (collecte + France + dépôt, `compteursDepart`), choix de
v1.19.69 (29/08). Maintenant, `_depNbInscritsDepot(departId)` ne compte que les
clients inscrits directement au dépôt (`depotClients`) : la case de l'accueil
des espaces (« N clients inscrits au dépôt »), les cartes de départ de la
liste (« N inscrits au dépôt ») et l'écran détail d'un départ, qui ne liste
plus que ces clients (titre « Clients inscrits au dépôt »). Le récap complet
du container reste dans Départs.

**26/10, dct-app.html v3.99.93 / departs.js v2.21.27 — plus de bouton
Notification/Activité pour Samba, Ibrahima et Boubacar.** Cobey : « enlève
carrément le bouton notification. Je veux plus qu'ils aient des
notifications. Ils n'en ont pas besoin » puis « Je parle de Samba, Ibrahima et
Boubacar. » Pour les profils SA, IB, BO (`PROFILS_SANS_ACTIVITE`) : le bouton
🕒 de l'accueil des espaces et l'onglet « Activité » de la barre du bas sont
masqués (`_appliquerSansActivite`, rappelé à la connexion et à chaque
`depRenderEspaces`), `setNav('activite')` est bloqué pour eux, et
`_ecouterNotifs` ne pose plus l'écoute du fil (`activite_items`,
`dct_connexions`) — plus de pastille ni de travail pour rien. Les autres
profils ne changent pas. Leurs propres actions continuent d'alimenter le fil
vu par la direction. Le vidage d'historique fait la veille reste en place.

**26/10, departs.js v2.21.28 — Historique d'envoi d'un contact : retrouve les
anciens envois.** Cobey : « je sais que ce client a déjà fait plusieurs envois
[...] mais quand je regarde l'historique, je ne trouve rien. Pourquoi ? » puis
« Ok » sur ma proposition. Causes dans `_depTousEnvoisContact` : (1) les
collectes terminées étaient écartées (choix de v1.19.5) — or les anciens
envois y sont ; (2) les clients France n'étaient jamais cherchés ; (3) le
numéro devait être identique au caractère près. Maintenant : collectes
terminées incluses (mention « (terminée) »), clients France inclus (« Ramassage
France », bouton Facture France), et comparaison par les 9 derniers chiffres du
numéro (`_depTelNorm` : +33 6 52…, 06 52…, 06.52… = même numéro, tel2 compris).
La Fidélité garde son propre compte des envois (`_depFideliteEnvoisContact`),
non modifié.

**26/10, dct-app.html v3.99.94 / departs.js v2.21.29 — Historique d'envoi,
suite : toujours vide.** Cobey : « Il n'y a toujours rien sur son historique
et j'ai vu que c'est surtout des clients qu'il n'y a rien du tout. »
Deux causes. (a) **Mon oubli de version** : departs.js est chargé avec
`?v=APP_VERSION` ; le correctif v2.21.28 était sorti SANS changer APP_VERSION
(resté v3.99.93), donc les téléphones ayant déjà chargé `departs.js?v=v3.99.93`
gardaient l'ancien fichier en cache. Règle : tout changement de departs.js
exige un bump d'APP_VERSION. (b) Rapprochement trop strict : les fiches sans
numéro (ou contact sans numéro) ne se retrouvaient jamais, et une collecte
retirée de la liste faisait écarter ses fiches. Maintenant : sans vrai numéro
d'un côté ou de l'autre, on rapproche par le nom (`_depNomNorm` : mots dans
n'importe quel ordre, sans accents/majuscules, 2 mots minimum) ; un numéro
différent écarte les homonymes ; les fiches d'une collecte supprimée sont
gardées.

**26/10, dct-app.html v3.99.95 / departs.js v2.21.30 — Historique d'envoi :
seulement à partir du container de septembre.** Cobey : « on avait dit que tu
recherches uniquement l'historique à partir du conteneur de septembre. »
`_depTousEnvoisContact` ne garde que les envois dont le container part à
partir du 1er septembre 2026 (`DEP_HISTO_DEPUIS`) ; sans container, date de la
collecte, sinon date de création de la fiche ; sans aucune date, écarté.
Si la limite doit être un container précis plutôt que le 1er septembre, changer
cette constante.

**26/10, dct-app.html v3.99.96 / departs.js v2.21.31 — « Voir le départ » de
l'Historique d'envoi : « Départ introuvable ».** Cobey (capture, 09:11) : le
bouton « Voir le départ » d'un envoi (Chargement DKR) affichait « ⚠️ Départ
introuvable ». Le bouton passait `d._id`, or `d` vient de `departsData[...]`
brut, sans `_id` : l'appel partait avec « undefined ». Bug présent depuis
v1.19.x, invisible tant que l'historique restait vide. Il passe maintenant
`c.departId`.

**26/10, dct-app.html v3.99.97 / departs.js v2.21.32 — onglet « Activité »
revenu par erreur ; liste des collectes blindée.** Cobey (capture, écran
Collecte, 09:31) : « l'onglet activité, là, je sais pas pourquoi elle est là,
mais elle n'était pas là à la base » et « il me semble qu'il y avait des
collectes pour les dimanches à venir. Mais là, il n'y a plus rien. »
1. **Onglet Activité** : bug de ma v3.99.93 (`_appliquerSansActivite`) : pour
   les profils autorisés, je vidais le style `display` des onglets « Activité »,
   ce qui effaçait le `display:none` posé par `cacherOngletActiviteAccueil`
   (departs.js, Activité cachée depuis l'ajout du bouton 🕒 des espaces). Corrigé :
   on ne touche plus qu'aux profils sans activité, et on rappelle
   `cacherOngletActiviteAccueil` (désormais exposée sur window).
2. **Liste vide** : cause non établie (aucun accès à Firebase depuis ici). Le
   code de liste (`renderCollectesList`) ne cachait pas de collecte, mais une
   erreur dans la liste (date non texte → `parseDate` plantait) laissait
   l'écran blanc sans message. `parseDate` accepte maintenant n'importe quel
   type, et `renderCollectesList` affiche un message d'erreur lisible au lieu
   d'un écran vide. À vérifier avec Cobey : la case COLLECTE des espaces,
   l'Archivage > Collectes terminées, et si les collectes réapparaissent après
   réouverture.

**26/10, dct-app.html v3.99.98 / departs.js v2.21.33 — « Collectes disparues » :
retrouver une collecte effacée de la liste.** Cobey (captures, 09:34) : plus
aucune collecte à venir sur l'écran Collecte alors que la case des espaces
annonçait « Dimanche 1 novembre 2026, 4 clients » (08:44) ; l'Archivage ne
montre que des collectes d'octobre. Hypothèse : `sauvegarderFirebase`
réécrit en bloc `dct/collectes`, `dct/clients`, `dct/dispatch` avec ce que
l'appareil a en mémoire — un téléphone resté sur une vieille liste (ou passé
au changement de statuts du lundi, `_mettreAJourStatuts`) peut donc écraser une
collecte créée entre-temps. Les fiches clients restent en revanche rangées
sous l'identifiant de la collecte (le listener ne fait qu'`Object.assign`).
Nouveau panneau Réglages > Outils : `_depCollectesOrphelines` repère les
groupes de clients sans collecte, avec noms/camions ; `depRecreerCollecte(id)`
recrée la collecte (même id, date choisie) et sauvegarde, ce qui rebranche
clients et camions. À faire si Cobey le valide : empêcher qu'un appareil
écrase les listes entières (écriture par collecte plutôt qu'en bloc).

**26/10, dct-app.html v3.99.99 / departs.js v2.21.34 — « Collectes disparues » :
trop de lignes.** Cobey (captures 09:39, des dizaines de blocs « N clients ») :
« Ya trop ». Les anciennes collectes supprimées laissent leurs fiches dans la
mémoire du téléphone, donc elles apparaissaient toutes. L'identifiant d'une
collecte est `col_` + l'heure de création : le panneau trie de la plus récente
à la plus ancienne, indique « Créée le JJ/MM · N clients · X € · N camions »,
n'affiche d'abord que les 45 derniers jours, le reste derrière « Voir les plus
anciennes (N) ».

**26/10, dct-app.html v3.99.100 / departs.js v2.21.35 — Outils : « Collectes
en mémoire » + recalcul des statuts.** Cobey (capture 09:43) : le panneau
« Collectes disparues » ne propose que de vieilles fiches test (« M. Eric Un »,
« Berth »), pas les 3 clients à 333 € du 1er novembre. Hypothèse : la collecte
n'a pas disparu, elle est restée dans la liste avec un statut qui la cache de
l'écran Collecte (ex. « Terminée » à tort). Nouveau bloc en tête du panneau :
liste les collectes que l'appli a en mémoire (date, clients, €, statut) et un
bouton « Recalculer les statuts selon les dates » (`_mettreAJourStatuts` +
sauvegarde) qui remet « En cours / À venir » selon la date.

**26/10, dct-app.html v3.99.101 / departs.js v2.21.36 — Outils : retrouver une
collecte par l'Activité.** Cobey : « Je veux retrouver la collecte du premier !
Comment on fait. » La collecte du 1er novembre (3 clients, 333 €) n'est plus
dans la base ni dans les fiches orphelines du téléphone (écrasée par une
sauvegarde en bloc d'un appareil à jour obsolète, hypothèse non prouvée). Le
fil d'Activité (`activite_items`, partagé) garde « X a ajouté Prénom Nom —
colis — prix € · collecte du 1 novembre ». Nouveau bloc Réglages > Outils
« Retrouver une collecte par l'Activité » : `depActiviteChercher` lit les 4000
derniers événements, garde ceux de la date saisie, retranche les « a supprimé »
ultérieurs ; `depActiviteRecreer` recrée la collecte (nouvel id) et ses
clients cochés, avec tel/adresse repris du carnet `dctContacts` quand le nom
correspond ; statut recalculé, sauvegarde. Les camions/affectations et les
modifications de prix faites après l'ajout ne sont pas reconstitués.

**26/10, dct-app.html v3.99.102 / departs.js v2.21.37 — Retrouver une collecte
par l'Activité : clients cités sans « a ajouté ».** Cobey (capture 09:53) :
l'outil ne trouvait qu'un client (Alpha DIALLO, 260 €) sur les 3 de la
collecte du 1er novembre (333 €). Les deux autres ne sont pas passés par
« a ajouté » (fiche déplacée d'une autre collecte, par ex.). La recherche
garde maintenant aussi les clients cités par une modification, une affectation,
un planning, une ramasse... de cette collecte (hors lignes de camion/dispatch),
avec « prix non noté », et chaque client a un champ prix modifiable avant la
recréation.

**26/10, dct-app.html v3.99.103 / departs.js v2.21.38 — « Relire la base » pour
retrouver la collecte du 1er novembre.** Cobey a ouvert la console Firebase :
`dct/collectes` n'a plus la ligne du 1er novembre, mais `dct/clients` garde un
groupe `col_1791646344916` (créé le 10/10, 9 s après la collecte du 25/10),
avec les fiches (ex. colis « 2 Fût 270L », Aminata, creeLe 12/10). Seule la
ligne de la collecte dans la liste a été écrasée. Le téléphone n'avait pas ce
groupe en mémoire. Nouveau bouton en tête du panneau Outils : « Relire la base
(clients et camions) » (`depRelireBaseCollectes` : lit `dct/clients` et
`dct/dispatch`, ajoute à la mémoire les groupes absents) ; le panneau
« Collectes disparues » propose alors la collecte (« Créée le 10/10 · 3 clients
· 333 € »), à recréer avec la date du 1er novembre (même identifiant, donc
fiches, camions et affectations reviennent).

**26/10, dct-app.html v3.99.104 — PROTECTION 1 : une collecte ne peut plus
disparaître « par oubli ».** Cobey : « comment faire pour que ça n'arrive plus ? »
puis « Ok » sur le plan (protection 1, protection 2, sauvegarde quotidienne de
15 jours). Cause : `sauvegarderFirebase` remplaçait `dct/collectes` par la
liste de l'appareil ; un téléphone en retard effaçait les collectes ajoutées
par d'autres (la ligne du 1er novembre avait disparu alors que ses clients
étaient restés dans `dct/clients`).
Maintenant : `sauvegarderFirebase` écrit clients/dispatch/contacts comme avant
mais FUSIONNE la liste des collectes dans la base par transaction
(`_fusionnerListeCollectes` : tout ce qui est dans la base OU sur le téléphone
reste ; le téléphone l'emporte pour une même collecte). Une suppression
volontaire (`_effacerCollecte`, corbeille) retire UNIQUEMENT cette collecte de
la base (transaction) et laisse une trace `dct/collectes_supprimees/<id>` pour
qu'un téléphone en retard ne la ressuscite pas. Testé avec une fausse base :
téléphone en retard (N conservée), suppression volontaire (B retirée + trace),
téléphone en retard après suppression (B ne revient pas), ajout normal.
Reste à faire : protection 2 (n'écrire que les groupes de clients/camions
modifiés), puis sauvegarde quotidienne gardée 15 jours + bouton Restaurer.

**26/10, dct-app.html v3.99.105 — PROTECTION 2 : n'écrire que ce que CE
téléphone a modifié.** Suite du plan validé par Cobey. `sauvegarderFirebase`
n'envoie plus `clients`, `dispatch` et `contacts` en bloc : il compare, groupe
par groupe (une collecte = un groupe de clients, un groupe de camions) et
contact par contact, avec ce que le téléphone avait vu à sa dernière
synchronisation (`_baseSync`, renseigné par `_noterBaseSync` aux trois
chargements : démarrage, connexion, écoute temps réel) et n'écrit que
les différences. Rien n'est supprimé par omission (un contact supprimé ici est
retiré explicitement ; une collecte supprimée passe par `_effacerCollecte`).
Les groupes dont la collecte n'existe plus sur le téléphone ou qui sont dans
`dct/collectes_supprimees` ne sont jamais réécrits. Testé avec une fausse base :
un téléphone en retard modifie G1, supprime k1, ajoute k3 pendant que d'autres
ont ajouté la collecte N, un client dans G2 et le contact k4 : seuls
`clients/G1` et les contacts k1/k3 sont écrits, N, le client de G2 et k4
restent ; une 2e sauvegarde sans changement n'écrit rien.

**26/10, dct-app.html v3.99.106 / departs.js v2.21.39 — SAUVEGARDE QUOTIDIENNE
(15 jours) + restauration par collecte.** Fin du plan validé par Cobey (pas de
sauvegarde Firebase automatique : payante). `depSauvegardeQuotidienne` (lancée
6 s après l'ouverture de l'écran des espaces par la direction, une fois par
jour) copie tout `dct` (sauf `activite`) dans `dct_sauvegardes/<AAAA-MM-JJ>` et
écrit un index léger `dct_sauvegardes_index/<jour>` {ts, collectes, clients,
par}; ne copie jamais une base vide ; purge au-delà de 15 jours
(`DEP_SAUV_JOURS`). Réglages > Outils > « Sauvegardes » : liste des copies
(date, nb collectes/clients), « Faire une copie maintenant », ouverture d'une
copie (collectes, clients, €, « absente de l'appli ») et « Restaurer cette
collecte » (réinsère la collecte, ses clients et ses camions, lève la trace de
suppression, sauvegarde). Pas de restauration globale (trop risquée).
Testé avec une fausse base : copie, purge à 15, restauration d'une collecte
absente avec ses clients et son camion. Les règles Firebase doivent autoriser
l'écriture de `dct_sauvegardes*` : sinon un message d'échec s'affiche à la copie manuelle.

**26/10, dct-app.html v3.99.107 / departs.js v2.21.40 — Réglages > Outils
allégé.** Cobey : « dans le réglage outils, il y a trop de menus. Il faut
alléger ça. Garder le plus simple et le plus utile. » Une longue page de huit
blocs remplacée par QUATRE blocs repliés (`<details>`, `_depAccordeon`, état
ouvert/fermé retenu dans `_depOutilsOuverts`) : 💾 Sauvegardes ; 🛡️ Retrouver
une collecte (Relire la base + collectes disparues, avec le nombre à
récupérer sur la ligne) ; 🗑️ Vider l'historique d'un profil ; 🔧 Avancé
(recherche par l'Activité, collectes en mémoire + recalcul des statuts,
diagnostic, civilités, relevé de lenteur). Aucune fonction retirée : tout est
rangé, plus rien n'est supprimé.

**26/10, dct-app.html v3.99.108 / departs.js v2.21.41 — Outils : bloc « Vider
l'historique d'un profil » retiré.** Cobey : « Le 3 ne sert à rien vu qu'on a
supprimé pour ces collaborateurs-là l'onglet des activités. » Samba, Ibrahima
et Boubacar n'ont plus de bouton Activité (v3.99.93) : plus rien à vider pour
eux. Bloc et code supprimés (`_depHtmlViderActivite`, `depViderActiviteProfil`,
`DEP_PROFILS_ACTIVITE`). Outils = Sauvegardes, Retrouver une collecte, Avancé.

**26/10, dct-app.html v3.99.109 / departs.js v2.21.42 — Outils : une seule
façon de retrouver une collecte.** Cobey : « pour la recherche des collectes,
j'ai l'impression qu'il y a plusieurs fonctions qui font la même chose, vu
qu'on a fait plusieurs tests. » Retirés : « Retrouver par l'Activité »
(`depActiviteChercher/Recreer`, `_depNormNom`), « Collectes en mémoire » et
« Recalculer les statuts » (`_depHtmlToutesCollectes`,
`depRecalculerStatutsCollectes`) : outils de dépannage du 26/10, remplacés par
les sauvegardes quotidiennes et la relecture de la base. Reste, dans
« Retrouver une collecte » : un bouton « Chercher les collectes manquantes »
(relit la base) qui liste les collectes disparues à recréer (`depRecreerCollecte`).
Outils = 💾 Sauvegardes, 🛡️ Retrouver une collecte, 🔧 Avancé (diagnostic,
civilités, lenteur).

**26/10, dct-app.html v3.99.110 / departs.js v2.21.43 — Case PLANNING : les
disponibilités au lieu des compteurs.** Cobey (capture des espaces) : « dans le
sous-titre de planning, c'est possible de mettre les disponibilités des gens
au lieu de mettre ce qu'il y a actuellement ? » Le sous-titre « 14 sans réponse
à venir » (ou « N jours à renseigner », « Disponibilités à jour » selon le
profil) est remplacé, pour tout le monde, par le prochain jour du Planning et
les prénoms de ceux qui sont disponibles : « Dimanche 1 novembre / Issyaka,
Samba, Boubacar » (4 prénoms au plus, puis « +N »), « personne pour
l'instant » si tous ont répondu non, « pas encore de réponses » sinon. Mêmes
règles que la ligne « DISPONIBLES » des cartes de collecte (`_depGensPourJour`,
`_depDispoDe`).

**26/10, mamadou.html v1.18.0 — Containers de Mamadou : couleur selon l'état.**
Cobey (capture de la liste, deux « Chargement DKR » indiscernables) : « fais bien
une distinction des conteneurs pour Mamadou [...] s'ils sont arrivés ou pas »,
puis « plutôt que des pastilles, des couleurs directement dans les espaces,
couleur pastel », « Mamadou ne voit que les conteneurs à partir du statut
parti » et « les containers clos on les retire pour lui ». Liste
(`ouvrirContainers`) : carte VERTE pastel = « ✅ Arrivé à Dakar · le <date> »
avec « N à remettre sur M clients · part le … » ; carte BLEUE pastel = « 🚢 En
route · pas encore arrivé » (reste cliquable : c'est de là qu'il valide
l'arrivée au dépôt). Dates en français. Arrivés d'abord (récents en tête), puis
en route. Containers clôturés retirés de la liste (le Dépôt reste, neutre).
`_cdEtat(d)` : « arrivé » = étape « Arrivée au dépôt » faite ou statut
« arrivé » ; « clôturé » = statut cloture. En tête de la fiche d'un container,
la ligne de suivi prend la même couleur avec l'état. `containerAutorise` n'est
pas modifié (scan, Dépôt Dakar et saisie de secours fonctionnent comme avant).

**26/10, dct-app.html v3.99.111 / departs.js v2.21.44 — Activité : une seule
ligne claire par modification de fiche.** Cobey (capture de l'Activité) :
« quand on voit ces notifications-là, on ne sait pas trop à quoi ça
correspond » puis « Ok fait tout ». Constats : (1) chaque modification
écrivait deux lignes (« a modifié X · collecte du 25 octobre » de
`saveClientEdit` + « a modifié la facture de X — prix » de
`_depTracerModifsFacture`) ; (2) on ne voyait pas de combien à combien ; (3)
« livraison activ&eacute;e » s'affichait avec son code (étiquette déjà en HTML
échappée une 2e fois par `esc()`) ; (4) les retouches rapprochées donnaient
des lignes quasi identiques.
Maintenant : `_depActiviteFacture` écrit UNE ligne : « Issyaka a modifié la
facture de <client> · collecte du 25 octobre » puis le détail avant → après
(« prix : 100 € → 130 € · adresse : … → … ») ; la ligne générique de
`saveClientEdit` est supprimée quand la confirmation détaillée est utilisée
(`window._depActiviteDetaillee`) ; les retouches de la même personne sur la
même fiche en moins de 3 minutes mettent à jour la même ligne
(`_depDerniereActFacture`) ; le code « &eacute; » n'est plus échappé. S'applique
aux fiches collecte (écran de confirmation, validation de collecte) et au
formulaire dépôt direct (sans mention de collecte).

**26/10, dct-app.html v3.99.112 / departs.js v2.21.45 — Activité : du détail
pour TOUTES les notifications.** Cobey (capture « Eric a modifié le départ
Chargement DKR » ×2) : « le détail des notifications doit être pour tout type
de notification, pas que les changements [...] j'ai changé le statut du
conteneur, mais il ne me met rien. Alors que j'ai ouvert l'inscription, il
aurait dû le marquer » puis « Ok fait ». Audit des ~70 messages (departs.js,
dct-app.html) : la plupart avaient déjà leur détail (versements avec montant,
affectations, ramasses...). Corrigés :
- **Container** (`depEnregistrer`) : un message unique avec les différences
  avant → après : date de départ, arrivée prévue (port / dépôt), inscriptions
  OUVERTES/FERMÉES, statut ; rien n'est écrit s'il n'y a aucun changement.
  Création : pays, date de départ, inscriptions. Suppression : date.
  Étape de transport validée et passage de statut : « a fait passer le
  container X (départ du …) de Parti à Arrivé » (l'ancienne phrase « Eric le
  container X passe en … » était mal construite). Déplacement d'un client :
  « de A vers B ».
- **Collecte** : `changerStatut` → « a changé le statut de la collecte du
  <date> : En cours → Terminée » (avant : « a modifié le statut d'une collecte »,
  sans dire laquelle) ; renommage de camion « <ancien> en <nouveau> » avec la
  collecte ; clôture « a clôturé la collecte du <date> ». France : changement de
  date (ancienne → nouvelle) et de statut avec avant → après.
- **Doublons** : une même ligne de la même personne répétée en moins d'une
  minute n'est écrite qu'une fois (`addActivity` et `depActivite`).

**27/10, dct-app.html v3.99.113 / departs.js v2.21.46 — Salaires : Mamadou
Niass ajouté.** Cobey : « J'ai oublié de mettre Mamadou Niass dans les
salaires. » Liste du poste « Salaires » (Dépenses du container,
`_depCollabsPourSalaire`) : Issyaka, Abdoulaye, Samba, Ibrahima, Boubacar,
Aminata, Eric, **Mamadou Niass** (id `MN`), Autre.

**27/10, dct-app.html v3.99.114 / departs.js v2.21.47 — Statistiques > Comparer :
résultat refait, avec le détail par poste.** Cobey (capture de l'écran, « rien
d'esthétique, c'est pas facile à lire ») puis : « je veux pouvoir comparer les
différents détails par items, précis comme les différentes dépenses [...] le but
est d'analyser pour les prochains containers » et « fais l'interface pour la
comparaison des deux containers » (après aperçu validé en artifact). Le choix
des deux côtés (Année / Mois / Container, grilles de cases) est conservé ; ce
qui était en dessous est refait : plus de sept boutons de mesure, un seul
écran lisible : (1) deux cartes A (bleu pastel) et B (vert pastel) avec nom,
date, nombre de containers et de clients ; (2) le BÉNÉFICE en tête, avec une
phrase d'explication de l'écart (encaissé en plus/moins, reste dû, dépenses) et
le bénéfice « une fois tout encaissé » (CA − dépenses) ; (3) une ligne par
chiffre (chiffre d'affaires, encaissé, reste dû, dépenses, clients, colis) avec
deux barres à la même échelle et une pastille verte/rouge selon le sens des
affaires (dépenses et reste dû : une baisse est verte) ; (4) dépliable, le
détail poste par poste : ENCAISSÉ (DCT / Mamadou Niass en espèces) et DÉPENSES
(frais du container : dédouanement, loyer, container, chargeur...; salaires par
personne grâce à `collabNom`; tournées des camions : carburant, déjeuner...).
Fonctions : `_depCmpDetails`, `_depCmpGroupe`, `_depCmpLigne`, `_depCmpHero`.
Montants arrondis à l'euro. La carte « Livraison, caisse séparée » est gardée.
Non fait (à voir) : vue Évolution sur plusieurs containers (graphique) et détail
du chiffre d'affaires, dont la donnée par type de colis n'existe pas.

**27/10, dct-app.html v3.99.116 / departs.js v2.21.49 — Comparer : choix des
dates simplifié.** Cobey (capture 21:43) : « les dates aussi c'est trop
fouilli » (trois onglets Année/Mois/Container + deux grilles de douze mois,
libellés coupés « S… », « N… »). Remplacés par UN menu dans chaque carte A et B
(`_depCmpSelecteurs`) : containers d'abord (récents en haut, « 20/09/2026 ·
Chargement DKR », la date en premier car c'est elle qui les distingue), puis
mois, puis années ; un lien « Intervertir A et B » ; au premier passage, les
deux derniers containers sont proposés. Sous-titre : « Deux containers, deux
mois ou deux années ». Plus d'onglet de type ni de grille.

**27/10, dct-app.html v3.99.117 / departs.js v2.21.50 — Statistiques :
nouvel écran « Évolution » (graphique sur plusieurs containers).** Cobey, après
avoir vu la démo : « Il est où cette interphase ? » (il avait demandé : « Et on
pourra comparer sur une période donnée ? Voir un graphique sur plusieurs
containers ? », et « trop fouilli » pour les boutons). Statistiques > ÉVOLUTION
(carte verte, au-dessus de « Un container »). Seulement deux menus : *Période*
(3 / 6 derniers containers, 3 / 6 derniers mois, cette année, tous, ou dates à
choisir) et *Ce qu'on suit* (dépenses, bénéfice, chiffre d'affaires, encaissé,
dépenses par client, ou un poste précis : dédouanement, salaire d'une personne,
carburant d'une tournée…). Un graphique en barres (ligne pointillée = moyenne,
deux derniers containers en bleu/vert, négatif en rouge) puis la liste avec la
variation vs le précédent (vert = bonne nouvelle, rouge = mauvaise). Toucher un
container l'ouvre dans Comparer avec le précédent. Fonctions : `depOuvrirStatsEvo`,
`depRenderEvo`, `_depEvoValeur`, `_depEvoPostes`, `depEvoComparer`.

**29/10, dct-app.html v3.99.118 / departs.js v2.21.51 / mamadou.html v1.18.1 —
Clôturer un container ne retire plus ses colis du Dépôt Dakar.** Cobey : « quand
je clôturais un conteneur dans départ, ça retirait les colis qui étaient dans le
dépôt à Dakar [...] le conteneur est déjà parti, tout est dans le dépôt à Dakar,
c'est juste que dans l'application on classe les colis par conteneur [...]
Mamadou ne voit plus le conteneur clôturé mais il peut toujours voir les colis
du dépôt. » Cause : `_depListeDepotDakar` (DCT) et `_mnListeDepotDakar`
(Mamadou) ne prenaient que les départs `statut === 'arrive'`. Maintenant :
`_depDepartAuDepotDakar(d)` / `_mnAuDepotDakar(d)` = « Arrivé » OU « Clôturé »
avec l'étape « Arrivée au dépôt » validée (un container clôturé encore en mer
n'est pas compté). Un colis ne sort du dépôt que quand il est remis. Compteur
Stockage idem ; badges « en attente de livraison / remis » et couleurs de la
liste des clients d'un container clôturé aussi. La liste « Containers » de
Mamadou cache toujours les clôturés (inchangé).

**30/10, dct-app.html v3.99.119 / departs.js v2.21.52 — Planning : le nom de
l'admin apparaît dans les notifications.** Cobey : « dans les notifications pour
les plannings, il n'y a pas mon nom. Je me suis noté pas dispo, mais il n'y a pas
marqué mon nom [...] Eric, mon nom. » Cause : `addActivity` n'écrit rien dans le
fil quand l'utilisateur est admin (« Admin invisible »), donc ses actions de
Planning n'y étaient jamais. Ajout d'un 5e paramètre `memeAdmin` (dct-app.html,
et dans l'enrobage « passe-partout » de departs.js) passé à `true` pour les 6
lignes du Planning : dispo / pas dispo, réponse retirée, correction de la réponse
d'un autre, intervenant ponctuel, relance. Le reste de ce que fait un admin
reste invisible dans le fil (comportement d'origine inchangé).

**01/11, dct-app.html v3.99.120 / departs.js v2.21.53 — Clients France supprimés :
corbeille + outil « Retrouver un client France ».** Cobey : des clients France
« déjà ramassés par un chauffeur externe » (donc rangés dans un container mais
encore « en attente » dans la liste) ont été supprimés par Aminata : la fiche,
son container, son prix et ses photos ont disparu (Masamba Mbaye, Aliou Mansaly,
et sans doute d'autres de la même tournée). « Ok, vas-y, fais ça. »
- Toute suppression de fiche France (poubelle de la liste, bouton de la fiche,
  suppression forcée direction, « vider l'historique ») copie d'abord la fiche
  complète dans `france_corbeille/<id>` (`_frMettreCorbeille`, dct-app.html) ;
  les photos ne sont plus effacées (même id, elles reviennent avec la fiche).
  Corbeille et photos purgées après 30 jours.
- Défaut corrigé : le bouton « Supprimer cette fiche » de la fiche ouverte
  (`depConfirmerSuppressionFrance`) ne copiait PAS la personne dans le carnet
  (dct/contacts), contrairement à la poubelle de la liste — d'où Aliou absent
  du carnet.
- Les deux écrans de confirmation disent maintenant « ce client est rangé dans
  le container X et en sera retiré ».
- Outils > « Retrouver un client France » : (1) « Supprimés récemment » =
  corbeille, bouton Rétablir (tout revient tel quel, container compris) ;
  (2) « Retrouvés dans le carnet » = contacts sans fiche, bouton Recréer : refait
  une fiche (nom/tél/adresse du carnet) et demande container, colis, nombre, prix.
  Pour les suppressions faites AVANT la corbeille, seul (2) est possible.
Non fait : sauvegarde quotidienne des clients France (comme pour la Collecte).

**01/11, dct-app.html v3.99.121 / departs.js v2.21.54 — « Retrouver un client
France » : plus de clients d'Île-de-France.** Cobey : « il m'a retrouvé des
clients d'Île-de-France. Il n'y a aucun client du carnet de France. » Le carnet
(dct/contacts) contient aussi les clients de la Collecte (Paris, départements
75/77/78/91-95) ; `_depCarnetARecreer` les écarte, ainsi que tout contact déjà
client d'une collecte (`clientsParCollecte`) ou du dépôt. Le code postal est
affiché sur chaque ligne.

**01/11, dct-app.html v3.99.122 / departs.js v2.21.55 — Outils : « Chercher dans
l'historique ».** Cobey, pour retrouver le 3e client rangé par le chauffeur
externe le 02/10 (n° 38-39-40 manquants dans le container, tournée absente de
Firebase) : « Activité j'ai plus, j'ai effacé l'historique depuis. » « Effacer »
ne cache les lignes que sur le téléphone ; elles restent dans `activite_items`.
Nouveau panneau (mot à chercher + dates du/au, lecture seule, 200 lignes max,
sans accents ni majuscules) : `_depHtmlHistorique`, `depHistoChercher`.

**01/11, chauffeur.html v1.8.1 — le nom du client manquait dans les lignes
d'Activité du chauffeur externe.** Trouvé grâce à « Chercher dans l'historique »
(Cobey) : « Le chauffeur Chauffeur excterne a récupéré le colis de » — rien après.
`_activiteExterne` (récupéré / colis mis à jour / non récupéré) écrivait
`c.name`, qui n'existe pas sur une fiche France (champs `nom`/`prenom`). Remplacé
par `nomChartres(c)`. Les anciennes lignes restent sans nom (le 02/10 : 3 colis
récupérés à 15:11, 18:42 et 21:11 ; Issyaka a mis 5 clients dans le camion le
01/10 à 15:43).

**01/11, dct-app.html v3.99.123 / departs.js v2.21.56 — « Chercher dans
l'historique » : émojis lisibles.** Cobey a trouvé le 3e client (Mamadou Loum :
« Eric a ramassé / déclaré parti pour Dakar — Chargement DKR » le 04/10 à 15:52,
puis Aliou 15:54 et Masamba 17:06 = n° 38-39-40). Les lignes affichaient
« &#9999;&#65039; » en toutes lettres : certaines gardent leur émoji en entité HTML ;
décodé dans `depHistoChercher`.
Trou noté : `depConfirmerSuppressionFrance` (fiche ouverte) n'a aucune garde sur
le statut (« parti » inclus) — seul l'avertissement « rangé dans le container X »
et la corbeille 30 jours (v3.99.120) protègent maintenant.

**01/11, dct-app.html v3.99.124 / departs.js v2.21.57 — « Retrouver un client
France » : ligne de diagnostic.** Cobey (capture) : « Aucun contact sans fiche »
alors que Masamba devrait y être. Ajout sous la liste : « Carnet : N contacts · X
ont déjà une fiche · Y d'Île-de-France » (`_depCarnetStats`), pour voir pourquoi
un contact est écarté (fiche France recréée entre-temps, client d'une collecte,
Île-de-France).

**01/11, dct-app.html v3.99.125 / departs.js v2.21.58 — « Retrouver un client
France » lit le carnet directement dans Firebase.** Cobey : « il n'y a aucun
contact trouvé » alors que Masamba est bien dans dct/contacts (console Firebase).
La liste s'appuyait sur `window.dctContacts` (copie en mémoire, vide ou périmée
sur ce navigateur). Elle relit maintenant `dct/contacts` (`_depContactsFb`) en
plus de la mémoire.

**01/11, dct-app.html v3.99.126 / departs.js v2.22.0 — CORBEILLE DE 30 JOURS,
classée.** Cobey, après les clients France supprimés : « une sauvegarde des
suppressions des 30 derniers jours, même si on supprime un client, une collecte
ou autre, on puisse la retrouver [...] mais on garde un classement : par
container, par collecte, par client. » Chaque suppression écrit d'abord une
copie dans `dct_corbeille/<clé>` (`_depCorbeille`, departs.js) : { ts, par,
type, titre, sous, conteneur, ecritures:[{p,v}], apres, extra, photos }.
Couvert : client France (`_frMettreCorbeille`, dct-app), client de Collecte
(patch de `confirmDelete`, + trace `dct_supprimes` effacée au rétablissement),
client du dépôt direct (`depSupprimerDepot`, photos conservées), collecte Dakar
entière (patch de `_effacerCollecte` : collecte, clients, camions, dépenses),
collecte France (clients remis à leur état), container (`depSupprimer`),
facture manuelle, dépenses (fixes et tournées), contact du carnet + toutes ses
fiches de collecte (`confirmerSupprimerContact`). Écran : Outils > « Corbeille ·
30 jours », classé en Containers / Collectes / Clients (sous-titres par
container) / Contacts / Factures / Dépenses, avec recherche et « Rétablir »
(`depCorbRetablir`). Purge au-delà de 30 jours (avec photos). Les anciennes
entrées `france_corbeille` (v3.99.120) sont relues. Sauvegarde quotidienne :
15 → 30 jours (`DEP_SAUV_JOURS`). Le bloc « Retrouvés dans le carnet » reste
dessous. Non couvert : suppressions faites avant le 01/11 (sauf via le carnet).

**01/11, dct-app.html v3.99.127 / departs.js v2.22.1 — La corbeille a sa propre
case dans Réglages.** Cobey (capture de Administration) : « ajoute plutôt une
case Corbeille ici, avec à l'intérieur l'espace où on voit tout ce qui a été
supprimé, classé par objet : le container, les collectes, les clients, chacun a
sa place. » Nouvelle tuile « CORBEILLE » (rouge pâle, entre Outils et Message ;
sous-titre « N à retrouver ») dans `DEP_REGLAGES_ITEMS`, section
`admin-section-corbeille` (`renderAdminCorbeille`) : la liste classée de la
v3.99.126 + « Retrouvés dans le carnet ». Retirée d'Outils (où ne reste que
« Chercher dans l'historique »).

**03/11, dct-app.html v3.99.128 / departs.js v2.22.2 — Les containers clôturés
quittent la liste des départs.** Cobey : « les containers clôturés doivent aller
dans les archives. » `depRenderListe` n'affiche plus les départs au statut
« clôturé » : une ligne en bas dit « N départ(s) clôturé(s) dans Archives ».
Les compteurs (case Départs des Espaces, choix du pays) disent « N en cours »
au lieu de « N au total ». Les clôturés restent dans Archives > Départs
clôturés (existant) et dans les rapports financiers / statistiques.

**03/11, dct-app.html v3.99.129 / departs.js v2.22.3 / mamadou.html v1.18.2 —
Bouton « Visible par Mamadou » sur le container.** Cobey : « le container parti
a son statut en cours de navigation, du coup Mamadou a la visibilité du
container [...] le problème, c'est qu'il a accès aux clients qui n'ont pas
forcément tout payé, trop de vue. On va mettre un bouton en dessous de "ouvert à
l'inscription" et "clôturer le container" qui va donner la visibilité du
container à Mamadou au moment où on le décidera. » Interrupteur dans Modifier le
départ (Sénégal seulement), champ `departs/<id>/visibleMamadou` ; les nouveaux
containers sont créés cachés. `containerAutorise` (mamadou.html) : true/false
explicite prime ; sans décision (anciens containers), l'ancienne règle (étape
« Départ de Mitry » cochée) continue de s'appliquer, jusqu'à ce qu'on enregistre
le container. Le Dépôt Dakar de Mamadou passe par la même fonction : les colis
d'un container caché n'y figurent pas non plus. Changement tracé dans l'Activité.

**03/11, dct-app.html v3.99.130 / departs.js v2.22.4 / mamadou.html v1.18.3 —
« Visible par Mamadou » devient automatique à l'arrivée à Dakar.** Cobey :
« bien sûr la visibilité sera automatique pour Mamadou Niass une fois le statut
du container arrivé à Dakar, au cas où on oublie d'appuyer sur le bouton. »
`containerAutorise` (mamadou.html) et `_depVisibleMamadou` (departs.js) :
statut « arrivé » ou étape « Arrivée au dépôt » validée => visible, quoi que dise
le bouton ; sinon le bouton (true/false) décide ; sans décision, l'ancienne règle
(« Départ de Mitry » cochée).

**03/11, dct-app.html v3.99.131 / departs.js v2.22.5 — Planning : jour « chauffeur
externe, personne à solliciter ».** Cobey : « on a créé une collecte France pour
le 5 novembre, prise en charge par un chauffeur externe, or dans le planning le
prochain jour de disponibilité qu'on voit est ce jeudi : aucun collaborateur ne
sera sollicité. » Puis : « on n'a pas encore fait le dispatch [...] le planning
reste au même statut pendant ce temps » -> choix MANUEL immédiat, pas seulement
la détection du camion. `dct_planning_ext/<date>` = { externe, par, ts }
(listener + `window.planningExt`). `_depPlSansEquipe(iso)` : externe:true => jour
grisé (« Chauffeur externe — personne à solliciter », ni boutons, ni relance, ni
pastille : `_depDimanchesSansMaReponse` l'ignore) ; externe:false => forcé normal ;
rien => automatique si une collecte France ce jour-là n'a que des camions
externes et qu'il n'y a pas de collecte Dakar le même jour. Où le décider : case
« Faite par un chauffeur externe » à la création d'une collecte France
(dct-app.html), ou bouton « Chauffeur externe — personne à solliciter » dans
« Modifier ce jour » du Planning (direction + Aminata) ; « Remettre à l'équipe »
sur la carte grisée. Tracé dans l'Activité. La date de la collecte n'est pas
suivie si on la change après coup (le drapeau reste sur l'ancienne date).
À reprendre : la réponse obligatoire à la connexion (pas encore faite) devra
ignorer ces jours.

**03/11, dct-app.html v3.99.132 / departs.js v2.22.6 — « Faite par un chauffeur
externe » se change aussi sur une collecte France déjà créée.** Cobey : « pour la
collecte en cours je ne peux pas modifier. » La case n'existait qu'à la création.
Ajoutée dans la fenêtre « Modifier la collecte » (`ouvrirStatutCollecteFr`, bouton
🚚 Enregistrer → `changerExterneCollecteFr` → `depPlanningExterneBasculer`) ; cochée
d'office si le jour est déjà grisé au Planning. Si on change la date de la
collecte (`changerDateCollecteFr`), le choix la suit à la nouvelle date.

**03/11, dct-app.html v3.99.133 / departs.js v2.22.7 — Case Planning : le prochain
jour à pourvoir.** Cobey (capture des Espaces) : après avoir grisé le jeudi 5
novembre (chauffeur externe), « ici on devrait voir la collecte du dimanche qui
suit pour voir qui sera dispo. » Le sous-titre de la tuile Planning sautait pas
le jour « sans équipe » : il prend le premier jour à venir qui n'est pas grisé
(`_depPlSansEquipe`), ici le dimanche 8 novembre avec les prénoms des dispos.

**03/11, dct-app.html v3.99.134 / departs.js v2.22.8 — Carte de collecte : mention
« Chauffeur externe ».** Cobey (capture France > Collectes, « Tournée sud ») :
« chauffeur externe bien coché pour la tournée, mais zéro indication ici. » La
ligne sous la carte (`_depLigneDisposJour`) affichait « DISPONIBLES · pas encore
de réponses ». Pour un jour « chauffeur externe » (`_depPlSansEquipe`), elle dit
maintenant « 🚚 Chauffeur externe · personne à solliciter ». Les cartes (Collecte
et France) se redessinent dès que le choix change (listener `dct_planning_ext`).

**03/11 — Sauvegarde des règles Firebase (Realtime Database) avant d'ajouter un
compte lecteur.** Cobey a collé les règles en vigueur ; copie dans
`firebase-rules-sauvegarde-2026-11-03.json` (à recoller telles quelles dans
Console Firebase > Realtime Database > Règles pour revenir en arrière). Projet
Dakar Collecte (forfait Spark). Compte `lecteur@dakarcitytransport.app` créé par
Cobey dans Authentication ; la modification prévue des règles ne touche que la
ligne `.read` racine (ajout du lecteur, écriture inchangée). À traiter à part :
le mot de passe du compte staff est écrit en clair dans departs.js (dépôt
public ?) — changer le mot de passe et revoir la connexion.

---

## 7 · Sécurité — sortir le mot de passe `staff@` du code public

### 03/11/2026 — Étape 1/4 : le Worker remet des laissez-passer (cloudflare-worker.js v1.8.0)
> Cobey : « on peut le faire maintenant » (changer le mot de passe / ne plus l'avoir dans le code public).

Constat : le dépôt est public ; le mot de passe de `staff@` est écrit en clair dans `departs.js`, `mamadou.html`
et `chauffeur.html`. De plus le PIN admin « 1010 » est écrit en clair dans `dct-app.html` (`validerPinAdmin`).

Fait (rien ne change encore pour l'équipe) : `POST /auth` sur le Worker. Il vérifie PIN équipe
(`dct_config/pins`, passe-partout, blocage au 5e échec), mot de passe/lien de Mamadou (`dct_acces_mamadou`) ou code
chauffeur (`dct_codes_externe`), puis renvoie un jeton Firebase personnalisé (`staff:true`, `role`). Limite : 10
échecs / 15 min par adresse. Testé avec un faux Firebase (signature, blocage, limites, origine refusée).
À faire par Cobey : coller le nouveau `cloudflare-worker.js` dans Cloudflare (Deploy). Aucune nouvelle variable.

Suite : 2) règles Firebase (`|| auth.token.staff == true`) + brancher l'appli équipe (avec repli sur l'ancien
mot de passe) ; 3) Mamadou puis chauffeurs ; 4) retirer le mot de passe du code, Cobey change le mot de passe
dans la console. Point ouvert : le PIN admin 1010 à déplacer dans la base.

### 03/11/2026 — Étape 3a : page chauffeur externe (chauffeur.html v1.9.0)
> Cobey : « les chauffeurs ont un code à entrer pour se connecter via leurs liens » ; les « postes » (P1…P4, DD) :
> « je n'utilise plus, c'était une interface pour une personne qui travaille plus avec nous » (rien à faire pour eux).

Le code saisi est d'abord vérifié par le Worker (`POST /auth`, mode `chauffeur`) ; la page se connecte avec le
laissez-passer reçu. Si le Worker ne répond pas, ou si Firebase refuse le laissez-passer (règles pas encore à
jour), repli automatique sur l'ancienne connexion : rien ne change pour le chauffeur. Testé (Playwright, faux
Firebase) : laissez-passer accepté / refusé / Worker coupé. **Pas encore testé avec le vrai Firebase.**
Constat : rendre le dépôt privé ne cacherait PAS le mot de passe (le site publie `departs.js` tel quel).
Reste : règles Firebase (`|| auth.token.staff == true`), Mamadou, appli équipe (démarrage à couper en deux :
avant/après PIN ; Face ID à rattacher à un code d'appareil), puis retrait de l'ancien mot de passe.

### 03/11/2026 — Étape 3b : page Mamadou (mamadou.html v1.19.0)
> Cobey : « ok la suite c'est du coup ? » (après chauffeur.html).

Le mot de passe de Mamadou et le lien Direction sont d'abord vérifiés par le Worker (`POST /auth`, mode
`mamadou`). Trois résultats : accepté (connexion avec le laissez-passer), refusé (« mot de passe incorrect »),
ou indisponible (Worker coupé, ou Firebase refuse encore le laissez-passer) → ancienne méthode, rien ne change
pour Mamadou. Testé (Playwright, faux Firebase) : 8 cas, dont règles pas à jour et Worker coupé. **Pas encore
testé avec le vrai Firebase.** À noter : son mot de passe n'a que 4 chiffres (le Worker limite à 10 essais par
15 min et par adresse) ; au retrait de l'ancien mot de passe, la réouverture « déjà connecté » devra s'appuyer
sur la session Firebase conservée par le navigateur.

### 03/11/2026 — Étape 4a : appli de l'équipe, PIN vérifié par le Worker (dct-app.html v3.99.135, Worker v1.8.1)
> Cobey : « ok » (après l'explication de ce que Face ID et PIN changent pour l'équipe).

Le PIN (profils et admins) est d'abord vérifié par le Worker ; l'appli se reconnecte avec le laissez-passer seulement
si une connexion à part (sonde) prouve que les règles Firebase l'acceptent — sinon la connexion actuelle reste
(changer pour une connexion refusée couperait les écoutes ouvertes pour de bon). Repli sur l'ancienne vérification si
le Worker est coupé ou ne connaît pas de PIN pour ce profil. Admins : le code posé dans `dct_config/pins/AD` et `/AI`
remplace « 1010 » ; tant qu'il n'y en a pas, « 1010 » marche encore (à retirer à la dernière étape). Worker v1.8.1 :
les profils AD/AI ne se bloquent jamais. Testé (12 cas, faux Firebase). Pas encore fait : démarrage en deux temps
(avant/après PIN), Face ID, passe-partout/PIN créé via Worker, règles Firebase, retrait de l'ancien mot de passe.
- 03/11 : dct-app v3.99.135 mis en ligne (main) après « collé » de Cobey (Worker v1.8.1).

### 03/11/2026 — Étape 4b : l'appli ne lit plus la base avant le PIN (dct-app.html v3.99.136, departs.js v2.22.9)
> Cobey : « ok » (après l'explication du démarrage en deux temps).

Avant le PIN, l'appli ne lit plus que la liste des profils, le message d'accueil et le passe-partout. Les ~25 autres
écoutes (clients, France, finances, planning, départs…) démarrent au début de `finalisLogin` via
`_demarrerEcoutesApresPin` (dct-app.html) et `window._depEcouterApresPin` (departs.js). Le mot de passe de l'ancien
compte sert encore en coulisses : aucun changement visible. Testé : faux Firebase en mémoire + vraies données de la
base (lecture seule), 74 écrans comparés avant/après, même contenu, aucune erreur.
Reste avant de retirer l'ancien mot de passe : lecture avant PIN sans compte (profils, « PIN existe ? », « profil
bloqué ? ») et écritures faites au démarrage (`dct_config/collabs`, `profils_poses`) à déplacer après le PIN ; passe-partout
et création de PIN via le Worker ; Face ID ; règles Firebase.

### 03/11/2026 — Étape 4c : profils, PIN et Face ID sans lire la base (dct-app.html v3.99.137, departs.js v2.22.10, Worker v1.9.0)
> Cobey : « Issyaka a son propre code PIN » (réponse sur le profil admin AI : son code est dans la base, pas 1010).

- Worker v1.9.0 : `public` (profils, message, « a un PIN ? », « bloqué ? » — jamais un PIN), `creer_pin`, `debloquer`
  (code de maintenance), `appareil_creer` / `appareil` (code secret par téléphone pour Face ID, haché dans
  `dct_config/appareils/<id>` ; supprimer ce nœud coupe les téléphones), passe-partout accepté même sans PIN.
- Appli : la liste des profils, le message et le statut d'un profil viennent du Worker (repli sur la base s'il est
  coupé). Écritures de démarrage (`_completerEquipe`) et passe-partout déplacés après le PIN. Face ID : le code secret du
  téléphone se crée tout seul à la prochaine saisie du PIN ; tant que l'ancien mot de passe vit (`DCT_ANCIEN_MDP`),
  un téléphone sans code secret entre comme avant.
- **Correctif important** : `_dctSeReconnecter` (v3.99.135-136) testait le laissez-passer avec une « 2e appli Firebase »,
  mais departs.js renvoie toujours l'appli existante (`firebase.initializeApp` enveloppé) : le test touchait la connexion
  principale et pouvait supprimer l'appli Firebase. Le test se fait maintenant par l'API REST (échange du jeton + lecture),
  sans toucher à la connexion de l'appli.
- Testé : faux Firebase + vraies données, 12 scénarios (Worker ok / coupé, règles ok / refusées, PIN créé, passe-partout,
  Face ID avec/sans code secret/refusé) et 74 écrans identiques à la v3.99.136.

### 03/11/2026 — Étape 5 : l'ancien mot de passe est retiré du code (dct-app v3.99.138, departs v2.22.11, mamadou v1.20.0, chauffeur v1.10.0, Worker v1.10.0)
> Cobey : « c'est fait » (Worker v1.10.0 collé), après avoir publié les règles Firebase (`|| auth.token.staff == true`, lecteur gardé en lecture).

Vérifié en réel avant le retrait : un laissez-passer du Worker lit la base (200), sans rien 401, le compte lecteur lit mais
ne peut pas écrire. Retiré : `DEP_STAFF_PASSWORD` (departs.js), les 2 copies dans mamadou.html et chauffeur.html, le PIN admin
« 1010 » (les admins utilisent leur code dans `dct_config/pins`). Mamadou : « a-t-il un mot de passe ? » et création via le
Worker (modes `mamadou_public`, `mamadou_creer`) ; une ancienne session « compte staff » sur son téléphone est refusée.
Plus de repli : Worker coupé = « Connexion impossible ». Testé (faux Firebase + vraies données) : 74 écrans, 12 scénarios appli,
12 scénarios Mamadou/chauffeur. **À faire par Cobey** : désactiver le compte `staff@` dans Firebase après quelques jours.

### 03/11/2026 — Bouton « Relancer le paiement » dans la fiche d'un container (dct-app v3.99.139, departs v2.22.12)
> Cobey : « il faudrait qu'on puisse mettre un bouton de relance des paiements dans la case des départs, par container, pour chaque client qui a un manquement de paiement, colis ou livraison » — puis : « un bouton par client, c'est pour Aminata, comme elle n'a pas accès au bilan financier, on veut rajouter ce bouton-là » et « ce bouton doit être visible par tout ce qui a la case départ ».

Dans Départs > un container, chaque client qui doit encore quelque chose (colis ou livraison) a « 💬 Relancer le paiement »
(+ « 📋 Copier » s'il ne doit qu'une des deux caisses). S'il doit le colis ET la livraison, le bouton ouvre un petit choix (une ligne
par caisse, WhatsApp / Copier). Même message, même marquage « relancé » (vert + date, historique du client) que « Qui doit »
du Rapport financier (`depRelancerPaiement`, qui accepte maintenant le départ en 5e paramètre). Aucun total de container n'est
affiché ; visible par toute personne qui a la case Départs (Aminata incluse). Testé avec les vraies données (en lecture) : boutons
= clients qui doivent, message WhatsApp correct, bouton vert après relance, choix colis/livraison.

### 03/11/2026 — Message de relance de paiement : « en cours d'acheminement » puis « arrivés à Dakar… dépôt » (dct-app v3.99.140, departs v2.22.13)
> Cobey : « il faut changer le message et mettre "vos colis sont en cours d'acheminement", et il doit se changer automatiquement avec le message actuel uniquement quand le statut du container est arrivé à Dakar, et ça doit être pareil pour les boutons dans le bilan financier » ; puis : « on garde "Vos colis France-Sénégal sont bien arrivés à Dakar" et on ajoute à la suite : ils vont arriver prochainement dans notre dépôt aux Parcelles Assainies ».

`_depTexteRelancePaiement` (une seule fonction pour la fiche du container et le Rapport financier) : tant que le container n'est pas
« arrivé » → « Vos colis France-Sénégal sont en cours d'acheminement. » ; une fois « arrivé » → « …sont bien arrivés à Dakar. Ils vont
arriver prochainement dans notre dépôt aux Parcelles Assainies. » (phrase du dépôt seulement pour le Sénégal ; Mali : « arrivés à
Bamako »). Le reste (montant, RIB, « avant l'arrivée ») est inchangé. Pas encore fait : version « colis déjà au dépôt » (étape
« Arrivée au dépôt » validée), proposée à Cobey, pas demandée.

### 03/11/2026 — Message de relance de paiement en 3 moments pour le Sénégal (dct-app v3.99.141, departs v2.22.14)
> Cobey : « il faut avoir arrivé au port de Dakar, après ça l'arrivée au dépôt de DCT, entre les deux il y a souvent 2 ou 3 jours d'attente, pour tout ce qui est administratif » ; « pour le 2 il faut quand même mettre Veuillez régler votre facture avant l'arrivée [...] et pour le 3 veuillez régler vos factures avant de récupérer vos colis » ; « pour le Mali, fais rien » ; « vas-y code » (après validation par Issyaka).

`_depTexteRelancePaiement`, selon les étapes du container (Sénégal) : (1) avant « Arrivée au port de Dakar » : « …sont en cours
d'acheminement. Veuillez régler votre facture avant l'arrivée. » ; (2) port fait, dépôt pas fait : « …sont bien arrivés à Dakar. Ils vont
arriver prochainement dans notre dépôt aux Parcelles Assainies. Veuillez régler votre facture avant l'arrivée. » ; (3) dépôt fait :
« …sont bien arrivés dans notre dépôt aux Parcelles Assainies. Veuillez régler vos factures avant de récupérer vos colis. » La phrase
du solde ne finit plus par « avant l'arrivée » (Sénégal). Mali : texte d'origine remis (« arrivent bientôt à Bamako » / « sont bien
arrivés à Bamako », « avant l'arrivée »). Même fonction pour la fiche du container et le Rapport financier. Testé : 7 cas (3 phases
colis, 2 livraison, 2 Mali), IBAN présent.

### 03/11/2026 — Relance de paiement : message 1 sans « Pour récupérer votre colis » (dct-app v3.99.142, departs v2.22.15)
> Cobey : « supprime "pour récupérer vos colis" du 1, pour le 2 et le 3 tu peux laisser ».

Sénégal, avant « Arrivée au port de Dakar » (colis) : la phrase du solde commence par « Merci de bien vouloir régler le solde restant de X € (sur un
total de Y €). » Moments 2 et 3 inchangés. La phrase de livraison (« Pour que nous puissions vous livrer votre colis… ») n'a pas été touchée.

### 03/11/2026 — Relance de paiement : message 1 livraison sans « Pour que nous puissions vous livrer » (dct-app v3.99.143, departs v2.22.16)
> Cobey : « Oui retire aussi pour le 1 ».

Sénégal, avant « Arrivée au port de Dakar », livraison : « Merci de bien vouloir régler le solde restant de X € (sur un total de Y €) pour la livraison. »
Moments 2 et 3 inchangés.

### 04/11/2026 — France : la liste des clients ne montre plus ceux déjà dans une tournée (dct-app v3.99.144)
> Cobey : « dans la case France, on a fait une collecte, la collecte de Sud, où il y a 7 clients [...] quand je reviens sur la liste des clients, je retrouve toujours cette Béatrice Colli là [...] marquée planifiée, mais ça porte à confusion. Il faudrait la retirer de la liste des clients une fois qu'elle est sélectionnée dans une tournée. Mais si de cette même tournée elle est supprimée, on la remettrait dedans. » Puis, sur les ramassés : « ils vont être validés par un collaborateur de DCT qui va le mettre dans un colis, dans un container » (déjà hors de la liste depuis v3.98.9).

`_frRenderFranceCorps` : sans collecte ouverte, la liste générale exclut les clients `statut === 'planifie'` (elle ne garde que « en attente »,
titre « Clients à planifier »). Un client retiré / annulé d'une tournée redevient « en attente » (code existant) et revient. L'intérieur d'une
collecte ouverte garde ses clients planifiés ; la recherche trouve toujours tout le monde (avec l'étiquette « Planifié »). Testé avec les vraies
données : 8 en attente visibles, 7 planifiés cachés ; Tournée sud : 7 clients ; retrait d'un client de sa tournée → il revient (9).
Constat non traité : la recherche France ne trouve pas un nom à plusieurs mots si on tape l'espace (« Diouldé DIA » → rien, « Diouldé » → trouvé).

### 04/11/2026 — France : la recherche trouve les noms à plusieurs mots (dct-app v3.99.145)
> Cobey : « oui corrige la recherche ».

`_frMatch` (recherche France, aussi dans le choix des clients d'une tournée et d'un camion) : le texte tapé ET les champs sont comparés sans espaces,
sans accents, sans majuscules ni ponctuation, et on cherche aussi dans prénom + nom et dans le nom d'affichage. « Diouldé DIA », « dioulde dia »,
« Béatrice Colli », « Colli Béatrice » trouvent maintenant. Non traité : un numéro tapé au format 06… ne trouve pas un numéro enregistré en +33 6….

### 04/11/2026 — « Retour » ramène à l'écran d'avant, partout (dct-app v3.99.146, departs v2.22.17)
> Cobey : « dans France, je clique sur les trucs d'archivage, en retour ça me laisse dans l'archive, alors qu'à la base j'étais rentré dans France » ; « je veux qu'en fait, dans tout, ce soit la même logique. Chaque fois qu'on appuie sur retour, on vient sur l'interface d'avant. »

Cause : ~80 boutons Retour avec une destination écrite en dur (liste des Départs, Espaces…). Ici : `goTo()` (dct-app.html) retient l'écran quitté
(`_navPile`, remise à zéro à l'accueil / aux Espaces / à la connexion). Un clic sur un bouton `.btn-back` exécute son ancien comportement (mises à jour,
remontée d'un niveau dans un dossier d'archive) mais, s'il veut quitter l'écran, on va à l'écran d'avant, retrouvé tel qu'on l'a laissé (`_navCapturer` :
France + onglet/collecte, Collecte + sous-onglet, container, Qui doit, Archive + niveau ; `_navRafraichir` : Départs, Espaces, liste des containers,
Clients). Sans historique, l'ancienne destination s'applique. La déconnexion (`s-login`) n'est jamais détournée. Cas de Cobey : le raccourci « N collectes
terminées » de France ouvre l'Archive (`depOuvrirArchiveDepuisFrance`) ; Retour revient à France.
Testé (vraies données, clics réels) : France > archive > Retour ; Départs > container > fiche > Retour x3 ; Rapport financier > container > fiche > Retour x3 ; Archive
imbriquée ; 74 écrans dont 68 avec bouton Retour, aucun écran blanc ; connexion, Mamadou, chauffeur inchangés.
Non couvert : un écran retrouvé qui n'est pas dans la liste ci-dessus est montré comme on l'a laissé (non redessiné).

---

## 8 · Nouveau look (V2) — chantier

### 04/11/2026 — Étape 1 : la base, l'écran de connexion et l'accueil (dct-app v3.99.147, departs v2.22.18, look.js v0.1.0)
> Cobey : « on va appeler le look actuel V1 et le look prochain V2, comme ça au cas où si un jour je voudrais rechanger on aura des versions » ;
> « je veux que moi je puisse, si je veux, décider de revenir à l'ancienne » ; « quand on va faire le changement, elle sera mise à jour pour
> tout le monde » ; « il faut aussi modifier l'écran d'accueil [...] l'écran où on choisit notre espace, notre profil avant le code. »

Posé : `look.js` + `look-v2.css` (V2 = couche activée par `html.look-v2`), réglage `dct_config/look` (V1/V2) pour toute l'équipe, bouton
Eric dans Réglages > APPARENCE (+ essai V2 sur son téléphone seulement), bouton soleil/lune et choix Automatique/Clair/Sombre (personnel, V2).
V2 déjà dessinée : écran de connexion (choix de l'espace, puis du profil), accueil « Où souhaitez-vous travailler ? » avec carte « Prochain
départ » et icônes à la place des emojis. **L'équipe reste en V1** (`LOOK_DEFAUT='v1'`) : rien ne change pour elle, hormis la case APPARENCE
visible d'Eric seul. Testé : V1 identique (74 écrans, 0 erreur), V2 clair et sombre, écriture et retour V1 dans Firebase.
Reste : redessiner les ~70 autres écrans + remappage des couleurs en dur pour le mode sombre ; puis passer `LOOK_DEFAUT` à `'v2'`.

### 04/11/2026 — V2 : carrousel des départs sur l'accueil (dct-app v3.99.148, departs v2.22.19)
> Cobey : « ce conteneur-là, il est déjà parti [...] celui en préparation, c'est sur celui-là qu'on travaille [...] pas possible de faire un truc du genre on swipe vers la gauche et on voit le conteneur suivant, et vers la droite le conteneur d'avant ? » ; « les clôturés, on les prend pas en compte, que ceux qui sont en cours ou en préparation, et éventuellement les suivants, peut-être pour Bamako. »

La grande carte de l'accueil V2 est un carrousel (`depDepartsCarte`, departs.js ; `carteDepart`, look.js) : tous les départs non clôturés, du plus ancien au plus
récent, qui s'ouvre sur celui où l'on travaille (le premier « en préparation », sinon le dernier parti). Glisser à droite = le départ d'avant, à gauche = le suivant ;
points de position ; un appui ouvre le container ; la position est gardée quand l'écran se redessine. Testé avec les vraies données (4 cartes : 2 BMK, DKR 25/10, DKR 22/11 ouvert). V1 inchangée.

### 04/11/2026 — V2 : cartes du carrousel colorées selon le statut (dct-app v3.99.149)
> Cobey : « ils ont tous la même couleur. Ça serait bien de les différencier selon leur statut, non ? » — « ok vas-y ».

Orange = en préparation, bleu = en route / parti, vert = arrivé (versions plus profondes en mode sombre). V1 inchangée.

### 04/11/2026 — Pastille MALI / SÉNÉGAL sur les cartes + correction Stockage (dct-app v3.99.150, departs v2.22.20)
> Cobey : « il faut différencier les chargements Mali et chargements Sénégal » ; « dans le stockage du dépôt à Dakar, tu as mis des clients qui étaient dans des chargements BMK [...] Isaka a passé le conteneur BMK arrivé à Bamako [...] le suivi des conteneurs Mali ne doit pas être mélangé avec ceux de Dakar » — « ok vas-y pour les deux ».

- Carrousel V2 : pastille 🇲🇱 MALI / 🇸🇳 SÉNÉGAL en haut à droite de chaque carte.
- Bug (ancien, pas lié à V2) : `_depDepartAuDepotDakar` prenait tout départ « arrivé », même Mali → ses clients apparaissaient au Dépôt Dakar (liste, compteur Stockage, étiquettes de livraison). Un container Mali est maintenant exclu. Aucune donnée touchée.

### 04/11/2026 — V2 : barre du bas Accueil · Clients · Suivi · Activité (dct-app v3.99.151)
> Cobey : « dans la maquette, il y avait des lignes en dessous avec client, accueil. Et là, il n'y a pas » ; « continue de faire les changements dans la suite que tu avais déjà programmée ».

Barre flottante en verre, V2 seulement (`#lk-dock`, look.js) : visible sur les écrans de liste (accueil, clients, suivi, activité, départs, stockage, France, collecte, planning…), cachée sur les formulaires et documents ; onglet actif en vert ; « Activité » masquée pour les profils sans activité. L'ancienne barre V1 est masquée en V2. V1 inchangée.

### 04/11/2026 — V2 : Départs, Container et mode sombre partout (dct-app v3.99.156)
> Cobey : « ok vas-y » (écrans Départs et Container).

- Cartes des départs, cartes clients, boutons, pastilles, alertes : surfaces en verre, boutons arrondis (V2 seulement).
- Mode sombre : `tools/gen_dark_remap.py` génère (depuis les sources) les versions sombres des couleurs écrites en dur (fonds pastel, textes foncés, règles CSS de departs.js / dct-app.html). `look-v2.css` passe à ~245 Ko (à alléger plus tard si besoin). Les teintes en ligne (ex. client livré) restent visibles. Écran « facture manuelle liée » et tuiles de l'accueil / Réglages corrigés.
- Pas encore fait : bouton d'action principal unique par client (maquette K), balayage des ~70 autres écrans en sombre. V1 inchangée (74 écrans identiques).

### 04/11/2026 — V2 : une action principale par client dans le container (dct-app v3.99.157)
> Cobey : « ok vas-y » (le gros bouton par client, comme dans la maquette).

Dans le détail d'un container (V2 seulement), chaque client a un grand bouton (Relancer le paiement / Prévenir / Avis demandé, sinon Facture) et les autres actions (Facture, Photos, Copier, Déplacer, Détacher) en petites icônes. Les boutons gardent leur code et leur clic ; `look.js` (`actionsClients`) ne change que la présentation, et la remet comme avant en V1.

### 04/11/2026 — V2 : France, Collecte, Planning, Suivi, Activité en sombre (dct-app v3.99.159)
> Cobey : « continue avec France et Collecte ».

Le remappage sombre couvre aussi les styles réécrits par le navigateur (`background: rgb(...)`, `white`) : carte de chiffres et barre de recherche de France, etc. Vérifiés en clair et en sombre : France, Collecte, Planning, Suivi, Activité. `look-v2.css` ~270 Ko. V1 inchangée (74 écrans identiques).

### 04/11/2026 — V2 : la barre du bas seulement sur les écrans principaux (dct-app v3.99.160)
> Cobey : « il y a des boutons qui n'ont pas forcément l'utilité d'être là tout le temps [...] la barre reste toujours là, mais elle sert à rien par moment » — « ok vas-y ».

Barre visible uniquement sur Accueil, Clients, Suivi, Activité ; cachée ailleurs (Départs, container, Stockage, France, Collecte, Planning…). V1 inchangée (74 écrans identiques).

### 04/11/2026 — V2 sombre : fil d'activité et traits de séparation (dct-app v3.99.162)
> Cobey : « en mode sombre, il y a des écrans pas du tout esthétiques, des fonds blancs, par exemple dans l'activité, la notification d'une personne qui s'est connectée, le fond est blanc et c'est très moche ».

Les lignes de connexion de l'Activité ont un fond bleu sombre ; les traits de séparation clairs (bordures écrites en dur) deviennent discrets en sombre dans toute l'appli. V1 inchangée.

### 04/11/2026 — V2 : couleurs pastel par case et par espace (dct-app v3.99.163)
> Cobey : « ce qu'on a perdu, que je trouvais pas mal : pour chaque espace une couleur en version pastel, et dans l'accueil pour chaque case des couleurs. Quelle est ton opinion ? » — « ok vas-y ».

Chaque case de l'accueil reprend la couleur pastel de V1 (teinte sur le verre ; version profonde en sombre) ; les 4 cartes d'espace de la connexion sont teintées (indigo, rose, cyan, rouge). Générées par `tools/gen_look_css.py` depuis les couleurs de departs.js. V1 inchangée.

### 04/11/2026 — V2 : teintes de l'écran de choix d'espace (dct-app v3.99.164)
> Cobey : « t'as pas mis pour l'écran de choix d'espace, celui où on rentre avant le code ».

Les teintes des 4 espaces (Direction, Bureau, Terrain, Administration) étaient écrasées par une règle plus prioritaire : corrigé, vérifié en clair et en sombre. V1 inchangée.

### 04/11/2026 — V2 : le fichier de style n'était pas rafraîchi sur les téléphones (dct-app v3.99.165)
> Cobey : « je suis passé à la 164, mais il n'y a aucune couleur qui apparaît ».

Cause : `<link href="look-v2.css?v=…">` était resté à 3.99.149 (mon `sed` ne reconnaissait pas ce numéro sans « v »), donc les téléphones gardaient l'ancienne copie du style. Remis à jour. **Penser à monter ce `?v=` à chaque commit** (voir CLAUDE.md) : `sed -i "s#look-v2.css?v=[0-9.]*#look-v2.css?v=NOUVEAU#"`.

### 04/11/2026 — Correction : « Modifier » du détail d'un départ (dct-app v3.99.166)
> Cobey : « quand je clique sur un conteneur et que je veux aller dans modifier en haut à droite, il me revient en arrière sur le choix d'un conteneur Sénégal ou Mali ».

Cause : le bouton Modifier porte la classe `btn-back` (style), et la navigation « Retour = écran d'avant » (v3.99.13x) le prenait pour un retour. Exclu par son id `dep-d-btn-modifier`. Testé : Modifier ouvre le formulaire, retour → détail → liste (V1 et V2). Aucun autre bouton `btn-back` sans flèche dans le code.

### 04/11/2026 — V2 : bouton flottant « Créer un départ » (dct-app v3.99.167)
> Cobey : « tu avais créé un petit bouton en bas à droite qui était créer un départ [...] dans l'application c'est toujours le même système que d'avant ».

Maquette I/J : en V2 le grand bouton vert du haut de la liste des départs devient une pastille flottante en bas à droite (même action, `depNouveau()`). CSS seulement. V1 inchangée.

### 04/11/2026 — V2 : rapprochement de la maquette (dct-app v3.99.168)
> Cobey : « l'application ressemble à la V1, il n'y a pas forcément de changement à part les couleurs [...] les nouveautés que tu m'avais montrées en maquette et en PDF, il n'y a rien » — « ok ».

Accueil : barre de recherche (Entrée → liste Clients déjà filtrée). Titres plus gros. Cartes de départ plus grandes. Container : grands chiffres (clients, arrivée) ; filtres Tous / Payés / Non payés en une seule barre. V1 inchangée.

### 04/11/2026 — V2 sombre : palette adoucie (dct-app v3.99.169)
> Cobey : « en mode sombre les couleurs ne matchent pas entre elles, le vert est assez fluo [...] des incohérences » — « ok vas-y ».

Mode sombre seulement : vert émeraude plus profond (#2E9E68, texte clair dessus) au lieu du vert fluo ; teintes des pastilles, boutons et liens adoucies ; cases de l'accueil moins saturées ; textes remappés moins brillants. Mode clair et V1 inchangés.

### 04/11/2026 — Rapport financier : nouvel ordre des cases (dct-app v3.99.170, departs v2.22.21)
> Cobey : « Pour le bilan financier, on va changer l'ordre : d'abord Bilan, Statistiques, Container Sénégal, puis Container Mali ».

Ordre : BILAN, STATISTIQUES, CONTAINERS SÉNÉGAL, CONTAINERS MALI. Chaque case ouvre toujours le même écran (testé).

### 04/11/2026 — MISE EN LIGNE DE V2 POUR TOUTE L'ÉQUIPE (dct-app v3.99.171)
> Cobey : « on déploie ça pour tout le monde, du coup, let's go. »

`LOOK_DEFAUT` passé de `'v1'` à `'v2'` (look.js). `dct_config/look` est vide dans Firebase (null), donc tout le monde prend V2 ; clair / sombre / automatique reste un choix personnel (bouton soleil/lune). **Pour revenir en arrière : Eric, Réglages > Apparence > V1 > Appliquer** (écrit `dct_config/look='v1'`, toute l'équipe repasse en V1 sans mise à jour). Testé : téléphone vierge → V2 dès l'écran de choix d'espace ; connexion ; carrousel et barre du bas ; retour V1 par Eric.
À savoir : une partie des ~70 écrans n'a que les couleurs / le mode sombre de V2, pas encore la nouvelle mise en page.

### 04/11/2026 — V2 : les cartes de l'accueil ne s'ouvrent que pour la case Départs (dct-app v3.99.173, departs v2.22.22)
> Cobey : « est-ce que l'équipe terrain voit les cartes que j'ai mises en gros ? En cliquant dessus ça amène à la case départ qu'ils n'ont pas [...] Ou alors ils voient les cartes, mais ils ne peuvent pas cliquer dessus. Juste, ils voient. »

Tout le monde voit les cartes (et peut les faire défiler). Seuls les profils qui ont la case Départs (`_depPeutCase('departs')` : direction, Aminata…) peuvent les ouvrir ; pour les autres elles ne sont pas cliquables (`lk-fixe`). Testé : Eric → clic ouvre le détail ; Samba (terrain) → 4 cartes visibles, clic sans effet, défilement OK.

### 04/11/2026 — Règle : on ne clôture un container que s'il est soldé (dct-app v3.99.174, departs v2.22.23)
> Cobey : « un conteneur clôturé doit être clôturé uniquement quand il est soldé. S'il reste du paiement, il ne doit pas être clôturé. J'ai clôturé un conteneur, mais en vrai il reste des gens qui n'ont pas payé. »

`_depNbImpayesDepart(id)` compte les clients du départ avec un reste à payer (colis + livraison, fiches fusionnées exclues). Dans Modifier, cocher « Clôturé » est refusé (message : « Impossible de clôturer : N clients n'ont pas tout payé ») ; l'enregistrement le refuse aussi. Testé : BMK et DKR avec impayés refusés ; départs sans impayé acceptés. **Les containers déjà clôturés ne sont pas touchés** : pour en rouvrir un, Modifier > décocher « Clôturé ».

### 04/11/2026 — Cartes de l'accueil : date réelle d'arrivée (dct-app v3.99.175, departs v2.22.24)
> Cobey : « dans les cartes où les conteneurs sont arrivés, il y a toujours marqué arrivée prévue. Or ils sont déjà arrivés. Je pense qu'il faudrait mettre la date où ils sont arrivés. »

Pour un container « arrivé », la carte affiche « Arrivé le JJ/MM » (horodatage de l'étape « Arrivée au dépôt », sinon du passage au statut arrivé) ; sans cette date, elle garde « Arrivée prévue ». Les autres statuts ne changent pas. Testé avec deux cas (étape validée / historique de statut).

### 05/11/2026 — Carte « En préparation » : décompte J-n avant le départ (dct-app v3.99.176)
> Cobey : « sur la carte en préparation, tu peux mettre un décompte jusqu'au prochain départ, par exemple J-17 ou J-16 » ; « pas besoin de la date d'arrivée [...] il faut toujours se baser sur la date de départ » ; « quand on change la date, il faut recalculer » — « ok vas-y ».

Pastille « J-n » sur la carte « En préparation » de l'accueil V2 (look.js `decompte`), calculée à chaque affichage depuis la date de départ prévue (jours calendaires, fuseau Paris) : J-17, J-1, « Départ aujourd'hui » le jour même ; date dépassée ou absente → rien. Aucun décompte sur les cartes « en route » / « arrivé ». Testé : +17, +1, 0, -1, +24 jours.

### 05/11/2026 — Cartes de l'accueil : date de départ sous le nom (dct-app v3.99.177)
> Cobey : « pour les conteneurs arrivés, on ne sait pas de quel conteneur on parle, de quel départ [...] également pour les conteneurs en route » — « oui ».

Sous le nom, « départ du JJ/MM » sur les cartes « en route » et « arrivé » (deux « Chargement BMK » se distinguent : 13/09 et 27/09). Pas sur « En préparation » : la date de départ est déjà en bas de la carte, avec le J-n. V1 inchangée.

### 05/11/2026 — Accueil : plus de bénéfice sous « Rapport financier » (dct-app v3.99.178, departs v2.22.25)
> Cobey : « dans la case rapport financier on voit le montant des bénéfices en sous-titre. Je veux retirer ça, c'est trop visible. On va le laisser à l'intérieur. »

La case de l'accueil affiche « Bilan, statistiques, containers » au lieu du bénéfice. Le bénéfice reste visible dans Rapport financier > case Bilan. Valable en V1 et V2.

### 05/11/2026 — Pastille de statut : l'étape réelle au lieu de « Parti » (dct-app v3.99.179, departs v2.22.26)
> Cobey : « il y a un conteneur de Dakar, son statut est parti [...] ça devrait être en cours de navigation plutôt » — « ok vas-y ».

`depStatutLabel` : pour un départ « parti », la pastille affiche l'étape du suivi transport — « En cours de navigation » (après Départ de Mitry), « Arrivé au port de Dakar » (après navigation / port), « En route vers Bamako » (Mali, après le port). Le statut enregistré reste « parti » (aucune donnée modifiée) ; sans étapes, la pastille reste « Parti ». Testé sur les listes Sénégal et Mali.

### 05/11/2026 — V2 : icônes des cases Départs (cargo) et Mamadou Niass (colis remis) (dct-app v3.99.180)
> Cobey : « l'icône de Mamadou Niass ne correspond pas à lui, on a mis un camion, mais c'est l'opérateur qui donne les colis aux clients à Dakar » ; « même l'icône de départ, c'est un colis, alors que le départ concerne les conteneurs » — « Choix A ».

Départs : cargo (Lucide « ship »). Mamadou Niass : colis avec coche (Lucide « package-check »). Collecte garde le camion. Dans `tools/gen_look_css.py`, une icône peut maintenant avoir plusieurs tracés. V2 seulement (V1 garde ses emojis).

### 05/11/2026 — Activité : la ligne « s'est connecté » n'a plus de fond (dct-app v3.99.181)
> Cobey : « dans les notifications de l'activité, quand quelqu'un se connecte, sa notification est entourée d'un fond, alors que pas les autres. C'est pas trop beau au final. »

Les lignes de connexion (visibles par Eric) n'ont plus de fond ni de trait bleu : elles ressemblent aux autres lignes. V1 et V2. Barre du bas : inchangée (essai de retrait annulé à la demande de Cobey).

### 05/11/2026 — Facture : boutons toujours visibles + fin de la boucle « Facture ↔ PDF » (dct-app v3.99.182, departs v2.22.27)
> Cobey : « quand on consulte une facture, les boutons sont tout en bas après les conditions générales [...] pas trop pratique » — « ok, parfait » ; « je appuie sur PDF, ça ouvre la facture en PDF, je descends pour appuyer retour, et quand j'appuie sur le bouton facture en haut à gauche, ça me renvoie la facture en PDF. J'arrive pas à revenir sur l'application. Peux-tu vérifier ? »

1. Facture (écran `s-facture-publique`) : « Retour » collé en haut (pastille) ; « Imprimer / PDF », « Envoyer par WhatsApp » et « Copier le message » collés en bas de l'écran. Ils n'ont plus besoin du défilement jusqu'aux conditions générales.
2. Bug de navigation (introduit par « Retour = écran d'avant », v3.99.13x) : la pile était Facture → Facture PDF → Documents ; « ← Facture » sur Documents reculait d'un cran (retour à la Facture PDF), en boucle. `goTo` : si le bouton vise un écran présent plus bas dans la pile, on y va directement et on vide la pile jusque-là. Testé en rejouant ce parcours : Retour → Documents, « ← Facture » → Facture.

### 05/11/2026 — Facture : barre de titre avec icônes (dct-app v3.99.183, departs v2.22.28)
> Cobey : « les boutons que tu as mis [...] c'est pas très beau, on dirait des boutons collés sur la page. Faut changer l'approche. » — choix « B ».

Les gros boutons collés (v3.99.182) sont remplacés par une barre de titre collée en haut de la facture : « ‹ Facture » à gauche, et à droite les icônes Imprimer/PDF, WhatsApp, Copier. Pour un visiteur non connecté (lien client) : titre + Imprimer/PDF seulement. Plus aucun bouton en bas. Correction au passage : la v3.99.182 avait par erreur redéfini la classe `.fac-topbar` (le liseré vert du haut des documents) ; rétabli. La navigation Retour → Documents → « ← Facture » reste corrigée.

### 05/11/2026 — Écran Documents : liste d'actions (dct-app v3.99.184, departs v2.22.29)
> Cobey : « la page de consultation des documents, là où on peut imprimer, consulter la facture, imprimer les étiquettes, copier le message WhatsApp. Je trouve cette page vraiment moche. Peut-on trouver autre chose ? » — choix « B ».

Les 4 gros boutons de couleur empilés sont remplacés par un bandeau « Collecte validée » (avec nom du client et n° de facture) et une liste : Facture en PDF, Étiquette du colis, Envoyer par WhatsApp, Copier le message (icône, titre, explication, flèche). « Retour à la tournée » devient un lien discret, toujours masqué hors tournée. Mêmes fonctions qu'avant ; clair / sombre / V1.

### 05/11/2026 — Cartes de l'accueil : clients restant à solder (dct-app v3.99.185, departs v2.22.30)
> Cobey : « sur les cartes, le nombre de clients qui restent à solder, parce qu'un conteneur ne se clôture que quand tout le monde a payé, voir les clients manquants justifierait pourquoi la carte est encore affichée » — « ok vas-y pour les deux ».

Cartes « en route » et « arrivé » : pastille « N clients à solder » (clients avec un reste à payer, colis + livraison) ou « Tout est soldé ✓ » (signal qu'on peut clôturer). Rien sur « En préparation ». Nombre de clients seulement, jamais de montant ; visible par tous ceux qui voient les cartes (terrain compris). Calcul : `_depNbImpayesDepart` (departs.js), exposé par `depDepartsCarte` (`impayes`).

### 05/11/2026 — Cartes de l'accueil : « N impayés » en rouge (dct-app v3.99.186)
> Cobey : « je pense que la couleur des clients qui restent à solder devrait être rouge » ; « trouve une autre phrase que client non soldé, c'est pas très explicatif » — choix « 1 » : « 31 impayés ».

La pastille « N clients à solder » devient « N impayés » (« 1 impayé » au singulier), en rouge. « Tout est soldé ✓ » reste blanc / vert.

### 05/11/2026 — Cartes de l'accueil : « Tout est soldé ✓ » en vert plein (dct-app v3.99.187)
> Cobey : « les couleurs ne sont pas cohérentes, l'un est en full rouge, l'autre blanc avec écriture verte [...] c'est bizarre » — « ok vas-y ».

Les deux pastilles ont maintenant le même modèle : « N impayés » rouge plein, « Tout est soldé ✓ » vert plein, texte blanc.

### 05/11/2026 — Photos de profil (dct-app v3.99.188, nouveau fichier `photos.js`)
> Cobey : « c'est possible de mettre des photos de profil au lieu des icônes ? Moi j'ai AD, au lieu de voir AD, une photo de profil » ; « tout le monde peut changer sa photo de profil, tu la mets dans l'accueil, dans la connexion et dans l'activité aussi ».

- Toucher sa pastille en haut à droite de l'accueil ouvre un menu : Ajouter/Changer ma photo, Retirer ma photo, Se déconnecter (la pastille déconnectait directement avant : un geste de plus pour se déconnecter).
- Photo recadrée en carré 192 px, JPEG (~10 Ko), écrite dans Firebase `dct_profils_photos/<ID>` ; copie dans le téléphone (`dct_profils_photos_cache`) pour l'écran de connexion (avant le code, donc : la photo n'y apparaît qu'après une première connexion sur ce téléphone).
- Affichée : accueil (pastille), cartes de profil à la connexion, Activité (photo de l'auteur, l'emoji de l'action devient un petit badge). Pas de photo : initiales comme avant. V1 et V2.
- Limite : l'Activité retrouve l'auteur par son prénom (liste COLLABS) ; Mamadou Niass (appli à part) n'a pas de photo ici. Écriture réelle dans Firebase non testée (comptes lecture seule) : à vérifier au premier essai.

### 05/11/2026 — Photos de profil : correction de la lenteur (dct-app v3.99.189)
> Cobey : « Je viens de valider ma photo de profil. Juste après, j'essaye de naviguer dans l'application. Je vois des grosses lenteurs. » puis « Une fois que j'ai retiré ma photo de profil, l'application est redevenue fluide. »

Cause : la v3.99.188 recopiait la photo (18 Ko) dans le style de chaque ligne de l'Activité (150 lignes) : 1,6 Mo de DOM, un passage mesuré à 24 s (contre 28 ms sans photo). Correctif (`photos.js`) : la photo n'est écrite qu'une fois dans une feuille de style (`[data-ph="ID"]`), les éléments portent seulement l'attribut `data-ph`. Mesuré après : 30 ms avec photos, DOM 45 Ko. À retenir : ne jamais recopier une image en base64 dans plusieurs éléments.

### 05/11/2026 — Photos de profil : cadrage dans le rond (dct-app v3.99.190)
> Cobey : « j'ai mis une photo de profil mais elle n'est pas bien cadrée, c'est possible que je puisse bien la cadrer dans le rond ? »

Après le choix de la photo, un écran « Cadre ta photo » : on déplace la photo avec le doigt, on zoome au pincement ou au curseur (jusqu'à ×4), puis « Valider » (ou « Annuler », la photo actuelle reste). Résultat : carré 192 px, JPEG, comme avant. Pour re-cadrer une photo déjà posée, il faut la rechoisir (l'original n'est pas gardé, seulement la version réduite). Testé : glisser, zoomer, valider, annuler (souris ; le tactile utilise les mêmes évènements « pointer »).

### 05/11/2026 — Activité / notifications : actions de l'admin visibles + filtre par case (dct-app v3.99.191)
> Cobey : « rends visibles mes actions pour tout le monde (ceux qui ont les notifications) » ; « les notifications s'affichent pour ceux qui ont les outils concernés : le rapport financier, uniquement ceux qui ont cette case [...] cette logique s'applique à toutes les cases » ; lignes non reconnues : direction seulement « ok » ; connexions : « tout ceux qui ont activité » ; annonces (case Notification) : « que à moi » (compris : rien ne change, la case reste réservée à la direction, envoi à toute l'équipe).

- `addActivity` n'ignore plus l'admin ; chaque ligne reçoit sa/ses cases (`cle`, ex. `departs,collecte`) ; les anciennes lignes sont classées d'après leur texte (`_activiteCases`, 150/150 reconnues sur l'historique réel). Une ligne n'est vue que par ceux qui ont l'une de ces cases (`_depPeutCase`). Non reconnue → direction seulement. La pastille (nombre de nouveautés) suit le même filtre.
- Les lignes « untel s'est connecté » (dct_connexions) sont visibles de tous ceux qui ont l'Activité ; « Effacer » vide les connexions pour soi seulement (`dct_config/activite_deleted/<ID>_connexions`). La connexion d'Eric lui-même n'est toujours pas enregistrée.
- Samba, Ibrahima, Boubacar : toujours pas d'Activité.
- Testé : l'admin écrit dans le fil ; sur 4 lignes (dépense, départ, planning, connexion) Eric voit 4, Aminata 3 (pas la dépense), Samba 2.

### 05/11/2026 — Activité : la connexion d'Eric apparaît aussi (dct-app v3.99.192)
> Cobey : « Oui, ma connexion peut être affichée dans le fil. »

La connexion de l'admin est maintenant enregistrée (`dct_connexions`) comme celle des autres et affichée dans le fil (« Eric s'est connecté(e) »). Sa propre pastille ne la compte pas. Testé : après connexion, 1 entrée « Eric / AD » et la ligne s'affiche.

### 05/11/2026 — Activité : actions qui n'écrivaient rien dans le fil, maintenant tracées (dct-app v3.99.194, departs v2.22.31)
> Cobey : « il faut que tu vérifies toutes les nouveautés qu'il y a sur l'application pour les remettre dans les activités, parce qu'on a dû ajouter de nouveaux outils qui ne sont peut-être pas référencés. » (exemple : une dépense de carburant ajoutée dans le Rapport financier)

Inventaire par script (toutes les fonctions qui écrivent dans Firebase, avec/sans trace dans le fil), puis ajout des traces manquantes (chacune classée dans sa case pour le filtre) :
- Rapport financier : dépense fixe ajoutée / retirée ; dépense de tournée ajoutée / retirée → case Rapport financier.
- Devis : créé, modifié, refusé et supprimé → Devis. Facture manuelle supprimée → Facture manuelle.
- Prix articles : article ajouté / modifié / supprimé, thème renommé / supprimé → Prix articles.
- Départs : étape de suivi annulée → Départs.
- Réglages (direction) : code PIN réinitialisé ou modifié, passe-partout défini / supprimé, code d'accès d'un espace défini / supprimé, profil ajouté / retiré de l'équipe, message de l'écran de connexion publié / retiré, collecte restaurée depuis une sauvegarde. Jamais de code ni de mot de passe dans le texte.
- Classement : « chauffeur externe » (ajout d'un camion) passe de Planning à Collecte / France ; « sauvegarde » → Réglages.
Volontairement non tracé : tâches techniques (références clients, rangs, nettoyages, sauvegarde quotidienne, corbeille automatique, photos de fiche). Testé : une dépense fixe ajoutée écrit bien une ligne classée Rapport financier ; 13 textes types classés dans la bonne case.
Non audité en profondeur : mamadou.html et chauffeur.html (une trace chacun via `activiteExterne`).

### 05/11/2026 — Photos de profil : rond parfait et cadrage plus sûr (dct-app v3.99.195)
> Cobey (capture à l'appui) : « ma photo dans la notification n'a pas l'air d'être arrondie, on dirait un octogone ».

Forme non reproduite en test (rayon 50 % bien appliqué sur ordinateur) ; durcissements : `border-radius:50% !important` sur toutes les photos de profil ; cadrage (`photos.js`) : la photo est lue avec son orientation (`createImageBitmap … from-image`, sinon `Image`) au lieu de `naturalWidth/Height` seuls (les photos d'iPhone portent une rotation dans le fichier : le rectangle découpé pouvait sortir de l'image et laisser des bandes noires) ; fond blanc sous l'image ; plus de bords noirs possibles. Les photos déjà enregistrées ne sont pas modifiées : à remettre si le défaut persiste.

### 05/11/2026 — Photos de profil : vraie cause de « l'octogone » (dct-app v3.99.196)
> Cobey (2e capture) : la photo dans l'Activité garde des bords plats.

Cause trouvée en rendant le rond à fort grossissement : le rond de l'Activité a une bordure de 1,5 px (presque transparente) ; l'image de fond (`no-repeat`) ne couvrait que l'intérieur de la bordure (carré de 35 px) alors que le rond s'étend sur 38 px → l'image carrée coupait le rond (flancs plats, coins arrondis = « octogone »). Correctif : `background-origin` et `background-clip` en `border-box` pour toutes les photos. Les photos enregistrées n'ont pas à être remises (le défaut n'était que dans l'affichage ; le correctif de v3.99.195 sur l'orientation reste utile pour les nouvelles).

### 05/11/2026 — Fenêtre « Nouveauté » : photo de profil (dct-app v3.99.197)
> Cobey : « à leur prochaine connexion, un pop-up pour leur indiquer la nouveauté qu'ils peuvent maintenant mettre une photo de profil, et expliquer comment [...] comme dans une application, on le voit à la première connexion, après ça disparaît » — « ok vas-y » ; même texte pour Samba, Ibrahima, Boubacar ; pas prévu pour Mamadou ni les chauffeurs (autres applis).

`photos.js` : système de nouveautés (liste `NOUVEAUTES`, une entrée pour l'instant : `photo_profil`). À l'arrivée sur l'accueil (≈1,5 s), si la personne n'a pas de photo et n'a jamais vu la nouveauté : fenêtre avec les 3 étapes ; « Ajouter ma photo maintenant » ouvre le choix de photo, « Plus tard » ferme. Mémorisé par personne dans Firebase `dct_nouveautes_vues/<ID>/<nouveauté>` (+ copie locale) : ne revient plus, sur aucun téléphone. Qui a déjà une photo : rien affiché, marqué comme vu. Testé : 1re connexion, « Plus tard », retour accueil, autre téléphone, autre personne, « Ajouter », personne avec photo. Pour une future nouveauté : ajouter une entrée à `NOUVEAUTES`.

### 05/11/2026 — Accueil : titre et recherche retirés (dct-app v3.99.198, departs v2.22.32)
> Cobey : « le "Où souhaitez-vous travailler" et la recherche client, je sais pas si c'est nécessaire » ; la recherche fait doublon avec la case et l'onglet Clients ; rien à mettre à la place — « ok vas-y ».

Le titre « Où souhaitez-vous travailler ? » (V1 et V2) et la barre de recherche de l'accueil (V2) sont retirés : l'accueil commence par « Bonjour Eric ! », puis les cartes et les cases. Le code de la recherche reste dans `look.js`, désactivé.

### 05/11/2026 — Bandeau animé de l'accueil + réglage BANDEAU (dct-app v3.99.199, departs v2.22.33, nouveau `bandeau.js`)
> Cobey : « on pourrait mettre un bandeau animé où je pourrais leur envoyer des messages [...] un bandeau pour tout le monde peut le voir, je veux quelque chose d'animé, dynamique » ; « d'autres couleurs, puisque ça se mélangerait aux couleurs des cartes » ; « maintenant que les messages sont là, c'est plus la peine de mettre les messages dans l'écran des espaces avant de se connecter. Et fais-moi une case spéciale dans les réglages » (choix B : messages qui alternent, recommandé).

- Accueil (toute l'équipe, V1 et V2) : bandeau sous « Bonjour … » ; un message = fixe, plusieurs = alternent toutes les 5 s (glissement, barre de progression, lueur, icône qui pulse). Couleurs : Info violet, Attention rose, Urgent rouge profond (aucune ne ressemble aux cartes). Croix : ferme pour la personne ; revient pour un message nouveau ou modifié (`dct_bandeau_ferme`, local). Date de fin facultative (le message disparaît tout seul).
- Réglages : la case MESSAGE est remplacée par **BANDEAU** (réservée à Eric) : liste des messages (modifier / supprimer), formulaire titre (60 car.) + détail (90) + couleur + date de fin, aperçu en direct. Chaque publication / modification / suppression est tracée dans l'Activité (case Réglages).
- Écran de connexion : le message n'est plus affiché (`chargerMessageAdmin` masque la zone). L'ancien message `dct_config/message` reste en base, inutilisé.
- Testé : création de 3 messages (1 expiré → non affiché), rotation à 5 s avec changement de couleur, croix, réapparition pour un nouveau message, zone de connexion masquée.

### 05/11/2026 — Bandeau : les textes longs défilent (dct-app v3.99.200)
> Cobey : « le texte est très long, il ne défile pas de gauche à droite, il reste immobile. Moi je voulais que le texte défile » — seuls les textes trop longs défilent (recommandé) — « ok vas-y ».

`bandeau.js` : une ligne (titre ou détail) plus large que le bandeau défile doucement (≈55 px/s, pause de 1,6 s au début et 1,4 s à la fin) ; le message reste affiché le temps du défilement, la barre de progression suit ; un message court reste fixe. Un message long seul se rejoue en boucle. Limites de saisie élargies (titre 300, détail 500 caractères). Testé : texte de 1122 px dans 266 px → pause, défilement, décalage −140 puis −473 px ; message court : fixe, aucune animation.

### 05/11/2026 — Bandeau : le défilement marche aussi avec « Réduire les animations » (dct-app v3.99.201)
> Cobey : « je viens de vérifier, mais ça ne défile toujours pas. Pourtant je suis sur la bonne mise à jour. »

Cause probable : le défilement de v3.99.200 était coupé quand le téléphone a « Réduire les animations » (Réglages iPhone > Accessibilité > Mouvement) — le texte restait coupé par « … ». Défilement refait à la main (`requestAnimationFrame`), qui ne dépend ni de ce réglage ni de `Element.animate()`. Testé avec le mode « mouvement réduit » forcé : le texte avance (0 → −141 → −475 px). Les effets décoratifs (lueur, icône qui pulse) restent coupés dans ce mode.

### 05/11/2026 — Bandeau : plus de croix (dct-app v3.99.202)
> Cobey : « je vois également une croix. Il faut la retirer. Le message disparaîtra que quand moi je déciderai. »

La croix de fermeture est retirée : un message du bandeau ne disparaît que quand Eric le supprime (Réglages > BANDEAU) ou que sa date de fin est passée. Le texte de l'aide dans Réglages est mis à jour.

### 05/11/2026 — Bandeau : le texte défile enfin à la connexion (dct-app v3.99.203)
> Cobey : « ça ne bouge toujours pas. La seule chose qui bouge, c'est un genre de reflet. Mais le texte en lui-même ne défile pas. » (donc le mode « Réduire les animations » n'était pas en cause)

Vraie cause (reproduite) : à la connexion, le bandeau est construit avant que l'écran d'accueil soit affiché ; sa largeur est alors nulle, donc le texte ne peut pas être mesuré et ne défile pas (cas d'un seul message : aucun nouvel essai). Correctif (`bandeau.js`) : si le bandeau n'est pas encore à l'écran, on réessaie toutes les 0,3 s jusqu'à ce qu'il le soit, puis on mesure et on lance le défilement ; et on recalcule si la fenêtre change de taille. Testé : bandeau construit pendant que l'accueil est caché → 0 puis −104 px après 3 s ; cas normal inchangé.

### 05/11/2026 — Activité : les actions d'administration ne sont vues que par Eric (dct-app v3.99.204)
> Cobey : « j'ai mis le message [du bandeau]. Dans la logique, il n'y a que moi qui le vois, vu qu'il n'y a que moi qui ai la case ? » → non : la direction a toutes les cases (Réglages compris). — « ok vas-y » (ces lignes seulement pour moi).

Nouvelle catégorie `admin` dans le filtre de l'Activité (`_activiteCases` / `_activiteVisibleCles`) : bandeau, bascule V1/V2, codes PIN, passe-partout, codes d'espace, équipe (ajout / retrait de profils), message de connexion → visibles d'Eric seul. Les autres actions de Réglages (ex. restauration d'une sauvegarde) restent visibles de la direction. Les lignes déjà écrites avec la case « reglages » sont reclassées d'après leur texte. Testé : bandeau / look / PIN / passe-partout / équipe → Eric seul ; sauvegarde et dépense fixe → Eric, Issyaka, Abdoulaye ; départ → + Aminata.

### 05/11/2026 — Bandeau : pastille « NOUVEAU » (dct-app v3.99.205)
> Cobey : « une mention nouveau message pour une personne qui vient de se connecter et qui voit le message ; si elle se déconnecte et se reconnecte, elle ne voit plus la mention vu qu'elle avait déjà lu ; quand il y aura un autre message nouveau, la mention reviendra pour lui » — « ok vas-y ».

`bandeau.js` : pastille jaune « NOUVEAU » (qui pulse) devant le titre d'un message que la personne n'a pas vu lors d'une connexion précédente. Mémoire par personne dans Firebase `dct_bandeau_lus/<ID>/<message> = horodatage`. La liste est lue une fois par connexion et ne bouge pas pendant la session (la pastille reste jusqu'à la connexion suivante) ; ce qui a été affiché est enregistré comme vu. Un message modifié redevient nouveau. L'auteur ne voit pas « NOUVEAU » sur son propre message. Déconnexion (`goTo('s-login')`) = nouvelle session. Testé : 1re connexion (A, B nouveaux) → 2e (aucun) → C publié (seul C) → A modifié (seul A) → autre personne (tous nouveaux), puis plus rien à sa 2e connexion.

### 05/11/2026 — Bandeau : l'auteur voit aussi « NOUVEAU » (dct-app v3.99.206)
> Cobey : « si c'est moi qui le mets, il devrait avoir la pastille nouveau aussi, tant que je ne l'ai pas lu. »

Plus d'exception pour l'auteur : le message qu'Eric publie porte « NOUVEAU » chez lui comme chez les autres, jusqu'à sa connexion suivante. Testé : publié via Réglages → « NOUVEAU » à l'accueil ; reconnexion → plus de pastille.

### 05/11/2026 — Planning : photos de profil à côté des prénoms (dct-app v3.99.207, departs v2.22.34)
> Cobey : « dans le planning, à côté des noms, j'aimerais avoir la photo de profil de chaque personne, et aussi dans le petit carré de planning, à côté du prénom. »

`photos.js` : `photosProfil.avatar(id, px)` = petit rond (photo, sinon initiales aux couleurs du profil). Écran Planning > L'équipe : un rond devant chaque nom ; case Planning de l'accueil : un rond devant chaque prénom disponible. Les deux se redessinent quand une photo change (écoute Firebase). Testé : case avec la photo d'Issyaka ; écran : 30 ronds dont 5 photos (reste = initiales).

### 05/11/2026 — Photo mise d'office pour Abdoulaye (dct-app v3.99.208)
> Cobey : « en attendant que chacun mette sa photo, on va en mettre une d'office pour certains » ; (photo envoyée) « celle-là pour Abdoulaye, tu centres sur sa tête et tu la mets ».

Mon accès à la base est en lecture seule : la photo est donc livrée avec l'appli. Recadrée sur le visage (carré 192 px, `photos-defaut/AB.jpg`) et déclarée dans `DEFAUT` (photos.js). Elle s'affiche partout où une photo s'affiche (pastille d'accueil, connexion, Activité, Planning) et la fenêtre « Nouveauté » ne s'affiche pas pour lui. Dès qu'Abdoulaye enregistre sa propre photo, la sienne remplace celle-ci. Pour ajouter d'autres photos d'office : déposer `photos-defaut/<ID>.jpg` et ajouter l'ID dans `DEFAUT`. Le bouton « Photo » par personne dans Réglages > Équipe (proposé) n'est pas fait : en attente de la réponse de Cobey.

### 05/11/2026 — Photo d'office d'Abdoulaye : annulée (dct-app v3.99.209)
> Cobey : « ANNULE, il en a déjà une. »

Abdoulaye a déjà mis sa propre photo : la photo d'office (v3.99.208) est retirée (`photos-defaut/AB.jpg` supprimé, `DEFAUT` vidé dans photos.js). Le mécanisme reste prêt pour d'autres personnes. La nouvelle image reçue (« voilà pour Abdoulaye ») n'a pas été utilisée.

### 05/11/2026 — Photo d'office pour Ibrahima (dct-app v3.99.210)
> Cobey : « mets celle-là pour Ibrahima » (photo de face, crâne rasé, barbe grise).

`photos-defaut/IB.jpg` (recadrée sur le visage, 192 px) ; `DEFAUT = { IB: … }` dans photos.js. S'affiche partout où une photo s'affiche ; remplacée par la sienne dès qu'il en enregistre une ; pas de fenêtre « Nouveauté » pour lui. Testé : rond photo dans Planning, fichier servi (200).

### 05/11/2026 — Photos d'office : Boubacar, Samba, Aminata (dct-app v3.99.211)
> Cobey : « photo 1 pour Boubacar, photo 2 pour Samba, photo 3 Aminata. »

`photos-defaut/BO.jpg`, `SA.jpg`, `AM.jpg` (recadrées sur le visage, 192 px) + entrées dans `DEFAUT` (photos.js), comme Ibrahima. Aminata n'apparaît pas dans le Planning (elle n'y participe pas) mais a sa photo à l'accueil, à la connexion et dans l'Activité. Les images sources sont petites et la photo d'Aminata est sombre : à remplacer par de meilleures si Cobey en a.

### 05/11/2026 — Photo d'office pour Issyaka (dct-app v3.99.212)
> Cobey : « ajoute pour Issyaka » (photo : casquette noire, barbe, sourire).

`photos-defaut/IS.jpg` (recadrée sur le visage, 192 px) + entrée `IS` dans `DEFAUT` (photos.js).

### 05/11/2026 — Carnet clients : fin des doublons de numéro (dct-app v3.99.213, departs v2.22.35)
> Cobey (capture : « M. Mamadou Loum » et « Mamadou Loum » en double) : « à la base c'était pas possible d'avoir le même client en doublon, c'était bloqué via son numéro. Tu peux vérifier ? » — « ok » aux 3 propositions.

Cause : la clé d'une fiche du carnet (`dct/contacts/<clé>`) = numéro sans espaces ; mais seuls les espaces ordinaires étaient retirés. Un numéro copié depuis les contacts iPhone contient des espaces insécables et des marques invisibles (U+202A/U+202C) → « +33 7 73… » ≠ « +33773… » → deuxième fiche (cas typique : inscription France & Europe par Issyaka après une fiche d'Eric). 11 clés sur 41 en contenaient ; 2 vrais doublons (Mamadou Loum, Masamba Mbaye).
1. `_telNet` (nettoyage) et `_telCmp` (chiffres seulement, 0773… = +33773…) ; `_cleCarnet` réutilise la clé d'une fiche qui a déjà ce numéro. Tous les endroits qui fabriquaient une clé ou comparaient des numéros (dct-app.html, departs.js : inscription, modification de fiche, France, import CSV, suppression, recherche) passent par là.
2. Nettoyage une seule fois, lancé par Eric à sa première connexion (marqueur `dct_config/nettoyage_carnet_v1`, ~9 s après la connexion) : fusion des fiches de même numéro (la plus complète sert de base, les autres comblent ses trous ; l'ancienne va à la corbeille 30 jours, type « contact ») et clés remises à plat. Une ligne dans l'Activité (Eric seul n'est PAS appliqué : visible par ceux qui ont Client) et un message à l'écran.
3. Testé avec la copie réelle des 41 contacts : 41 → 39 fiches, 0 clé spéciale, Loum et Mbaye fusionnés (fiche d'Eric gardée), 2e passage sans effet, base de test identique à la mémoire.
Non traité : doublons éventuels côté fiches France (`france/clients`) ou clients d'une collecte — seul le carnet l'était. Ne touche pas aux fiches de clients des collectes.

### 05/11/2026 — Carnet : le nettoyage de la v3.99.213 n'avait rien écrit dans la base → corrigé (dct-app v3.99.214)
> Cobey (capture : recherche « LOUM » → « Aucun résultat ») : « maintenant il n'y a plus de Mamadou Loum ».

Constat dans la base (lecture seule) : les 2 fiches Loum et les 11 clés à caractères invisibles étaient toujours là, aucune entrée de corbeille, marqueur posé ; la v1 du nettoyage avait modifié la MÉMOIRE du navigateur d'Eric et marqué « fait » sans que l'écriture dans Firebase soit confirmée. Résultat : sur son écran, Loum avait disparu alors que la base était intacte (rien n'a été perdu).
v2 : le nettoyage lit le carnet dans Firebase (pas la mémoire), écrit directement (`update` en un bloc), n'annonce et ne pose le marqueur (`dct_config/nettoyage_carnet_v2`) qu'une fois l'écriture confirmée, sinon message d'erreur visible et nouvel essai à la connexion suivante ; fiches de corbeille écrites après succès. Il relancera donc à la prochaine connexion d'Eric (≈9 s) et rétablira Loum (fiche fusionnée, clé propre).
Testé : base de test à l'état réel (58 fiches, Loum absent de la mémoire) → base 55 fiches, 0 clé spéciale, Loum et Mbaye fusionnés, recherche « LOUM » trouve la fiche, 2e passage sans effet.

### 05/11/2026 — Case Client : tous les clients de toutes les branches, même supprimés (dct-app v3.99.215, departs v2.22.36)
> Cobey : « dans la case client, il doit y avoir tous les clients inscrits par n'importe quelle branche de l'application. Comme ça, même si on les supprime d'une collecte ou d'une tournée France, on a toujours leurs coordonnées pour les appeler plus tard. »

1. Liste de la case Client (`getAllContacts`) : carnet + clients des collectes + **clients France** + **dépôt direct** (avant : France seulement s'ils avaient été copiés au carnet ; 7 clients France nommés manquaient).
2. Plus de perte à la suppression : `_garderDansCarnet(fiche)` copie les coordonnées au carnet (si absentes) avant la suppression d'un client de collecte (`confirmDelete`), d'une collecte entière (`_effacerCollecte`) et d'un client du dépôt (`depSupprimerDepot`). Le côté France le faisait déjà (`_versCarnet`).
3. Rattrapage (une fois, par Eric, marqueur `dct_config/nettoyage_carnet_v3`, ~9 s après sa connexion) : tous les clients des collectes (50 collectes en base, y compris celles qui ne s'affichent plus), de France et du dépôt qui ne sont pas dans le carnet y sont ajoutés (comparaison par numéro, un seul contact par personne, doublons déjà fusionnés). Testé sur la copie réelle : carnet 55 → 334 fiches, 0 doublon de numéro, tous les clients France nommés dans la liste, 2e passage sans effet.
Note : 334 fiches contre ~75 visibles avant → la liste de la case Client sera nettement plus longue (c'est voulu : annuaire de tous les clients passés).

### 05/11/2026 — Case Client : les devis aussi (dct-app v3.99.216, departs v2.22.37)
> Cobey : « y a aussi le passage par un devis. »

Les clients passés par un devis (`devis/`, 1 en base) rejoignent la case Client : affichés en direct (`getAllContacts`), copiés au carnet quand le devis est créé, modifié, refusé/supprimé (`_garderDansCarnet`), et ajoutés par le rattrapage (marqueur passé à `dct_config/nettoyage_carnet_v4`, il relancera à la prochaine connexion d'Eric ; le v3 n'avait pas encore tourné). Testé : carnet 55 → 335, 0 doublon, 2e passage sans effet.

### 05/11/2026 — Fiche client refaite (dct-app v3.99.217, departs v2.22.38)
> Cobey (capture de la fiche + menu « Actions ») : « cette page aussi je voudrais la refaire, il y a des boutons qui servent à rien » → aperçu validé « ok let's go » ; « on y voit aussi ses collectes, au client ? ».

Fiche (`s-client-fiche`, departs.js `depOuvrirFicheContact`) : nom + ville + nombre d'envois ; 3 gros boutons ronds **Appeler**, **WhatsApp** (wa.me, numéro international via `_telCmp`) et **Modifier** ; carte coordonnées (téléphone, 2e numéro, adresse + bouton **Itinéraire** Google Maps, infos) ; **« Ses envois »** affichés directement (container + date de départ + colis + étape, ou « Collecte du … » pour un envoi pas encore rattaché ; pastille « N € dus » rouge ou « Payé » vert ; un appui ouvre la facture) — collectes, France, dépôt direct, via `_depTousEnvoisContact` ; ligne **Fidélité** seulement s'il y a une remise disponible. Menu « ⋯ » : Fidélité (détail), Historique détaillé / Factures, Supprimer ce client. Retirés : bouton « Actions », « Bordereau d'envoi (à venir) ». Fonctionne aussi pour les fiches pas encore dans le carnet (France, dépôt, devis). Testé : fiche d'un client à 4 envois (clair / sombre), menu, suppression (confirmation).

### 05/11/2026 — Fiche client : historique par container (dct-app v3.99.218, departs v2.22.39)
> Cobey : « une lecture intuitive entre les collectes et les envois container, de chaque client » ; « Fidélité en dessous de l'adresse » ; « on devrait plutôt avoir le container d'abord, et après le clic la collecte concernée du client » ; « pour pas trop charger la page » — aperçu validé « ok ».

Fiche : coordonnées → **Fidélité** (sous l'adresse) → **« Son historique · par container »**. Un container = une ligne (nom, date de départ, étape, « N € dus » rouge / « Payé » vert). Un appui l'ouvre (un seul à la fois) et montre **les collectes du client** qui y sont (« Collecte du … », colis, mini-bouton « Facture ») ; un appui sur une collecte l'ouvre (Dakar `ouvrirCollecte`, France `ouvrirCollecteFrance`), « Voir le container » ouvre le container. Les envois pas encore dans un container sont groupés en haut (« Pas encore dans un container »). Collecte supprimée → message « Cette collecte n'existe plus ». Dépôt direct : la ligne ouvre la facture. Testé : Fallou Fall (2 groupes, un seul ouvert, clic → collecte du 4 octobre).
Non fait : surligner le client dans la collecte ouverte.

### 05/11/2026 — Fiche client : Modifier revient sur la fiche (dct-app v3.99.219, departs v2.22.40)
> Cobey : « quand j'appuie sur modifier un client dans sa fiche, si j'annule ou j'enregistre une modif, il revient sur l'écran de la liste des clients et non dans la fiche du client en lui-même. »

« Modifier » ne quitte plus la fiche : la fenêtre de modification s'ouvre par-dessus. Annuler → on reste sur la fiche. Enregistrer → la fiche est rouverte à jour (ville, adresse… ; si le numéro change, elle suit la nouvelle clé du carnet). Depuis la liste des clients, rien ne change. (`saveContactEdit` enveloppé dans departs.js.) Au passage : chevrons des lignes de collecte non retournés à l'ouverture d'un container ; libellé « 2 collectes · pas encore chargées » quand plusieurs envois n'ont pas de container.

## 05/11/2026 — Container : boutons des cartes client qui débordent (v3.99.220)
Cobey : « Remarquez que cette case-là, le texte ne rentre pas forcément dans la case sur mon PC et sur mon téléphone. »
- V2 : le bouton principal (« Relancer le paiement »…) prend toute la largeur sur sa ligne (texte qui peut passer à la ligne), les petites icônes (Facture, Photos, Copier…) se partagent la ligne du dessous. Plus de texte coupé ni de bouton qui passe en dessous. Testé à 400 px : 79 clients, aucun débordement.

### 05/11/2026 — Étiquettes / PDF : toujours en clair, même en mode nuit (v3.99.221)
> Cobey : « En mode nuit, quand on imprime les étiquettes, elles sortent noires, c'est pas bon. » → « ok vas-y »

Cause : les PDF (étiquettes, factures, feuilles de route) sont des captures de la page (html2canvas), qui reprenaient le mode nuit. `look.js` enveloppe `html2canvas` : la copie capturée passe en `data-mode="light"` (l'écran ne change pas). Couvre tous les PDF d'un coup. Testé (stub html2canvas, mode nuit : copie en clair, écran en nuit) ; régression 0/74.

### 05/11/2026 — Photo de fond de l'écran de connexion (EN ATTENTE de validation, pas encore sur `main`)
> Cobey : « c'est possible dans la page d'accueil, là où on choisit notre profil, de mettre un arrière-plan d'une photo qu'on ferait ensemble ? » ; image créée avec Higgsfield (port de Dakar au crépuscule, camion jaune) sur la base de mon prompt.

`fond-connexion.jpg` (768×1344, 45 Ko) + règles dans `tools/gen_look_css.py` (V2 seulement : photo, voile dégradé, titres en blanc, cartes en verre). Aperçu envoyé (clair / sombre). Poussé sur la branche de session seulement ; à passer sur `main` (et monter `APP_VERSION` + `?v=` du CSS) après le « ok » de Cobey.

### 05/11/2026 — Photo de fond de connexion MISE EN LIGNE + photo de Mamadou Niass dans l'activité (v3.99.222)
> Cobey : « Ok » (photo de fond) ; « et en même temps ajouter cette photo pour Mamadou Niass, pour que l'on voie dans les notifications, par contre pas besoin de la rajouter pour son espace à lui »
- Écran de connexion (V2) : photo du port au crépuscule décalée vers le bas (camion visible), cases d'espaces en verre dépoli teinté (une couleur par espace : bleu-violet, rose, turquoise, rouge), texte blanc.
- `photos-defaut/MN.jpg` + `MN` dans la table `DEFAUT` de photos.js ; `idDeNom` reconnaît « Mamadou Niass » → sa photo apparaît dans le fil d'Activité seulement (mamadou.html ne charge pas photos.js : rien dans son espace). Testé (ligne d'activité factice).

### 05/11/2026 — Connexion : la photo monte jusqu'en haut de l'écran (v3.99.223)
> Cobey : « Pourquoi le haut ne prend pas la photo ? » (bande claire sous l'heure / le réseau de l'iPhone)
La photo est maintenant posée sur toute la page (pas seulement sur l'écran de connexion) tant qu'on est sur la connexion, et la couleur de la barre du haut passe en sombre (`theme-color` créé par look.js). Revient normal dès qu'on quitte la connexion. (Ne peut pas être testé avec la vraie barre iPhone : à vérifier sur son téléphone.)

### 05/11/2026 — Connexion : cases plus transparentes (v3.99.224)
> Cobey : « Je trouve les cases pas assez transparentes, on ne voit pas l'image. »
Teinte par espace réduite de moitié, flou 14 → 5 px, verre presque clair : la photo se voit à travers ; la couleur reste dans le liseré et un léger voile.

### 05/11/2026 — Connexion : retour au verre d'avant + même verre sur les profils (v3.99.225)
> Cobey : « Nan, revient comme celui d'avant, et par contre rajoute aussi le même style pour chaque profil, ils sont restés blancs. »
Cases d'espaces remises comme en v3.99.223 (verre dépoli teinté). Cartes de profil (Qui êtes-vous ?) : même verre dépoli, texte blanc, bouton retour en verre ; l'anneau de couleur de chaque personne est gardé.

### 05/11/2026 — Connexion : cartes de profil colorées + PIN en verre (v3.99.226)
> Cobey : « Faut mettre des couleurs aussi aux cases pour chaque profil. » ; « Oui, PIN en verre aussi. »
- Chaque carte de profil prend la couleur de la personne (celle de son anneau) dans le verre (look.js `colorerProfils` met `--pc`, CSS `color-mix`).
- Fenêtres du code PIN (collaborateurs et administrateur) : verre dépoli, texte blanc, champ et boutons en verre (seulement quand on est sur l'écran de connexion).

### 05/11/2026 — Code PIN : couleur de la personne (v3.99.227)
> Cobey : « L'écran PIN doit avoir une couleur aussi. »
La fenêtre du PIN prend la couleur du profil choisi (violet pour Ibrahima, etc.) ; le PIN administrateur est en bleu-violet. look.js enveloppe `_ouvrirModalPinCollab` (met `--pc`).

### 05/11/2026 — Code PIN : photo de profil (v3.99.228)
> Cobey : « Il manque la photo de profil là » (écran du PIN, initiales « AD » au lieu de la photo)
photos.js enveloppe `_ouvrirModalPinCollab` : la pastille du PIN reçoit `data-ph` (la photo de la personne), comme les cartes de profil.

### 05/11/2026 — Connexion : logo DCT entier, sans contour blanc, avec ombre (v3.99.229)
> Cobey : « Et pour le logo de DCT, tu peux le mettre en entier ? Sans le contour blanc, avec effet d'ombrage. »
`logo-dct.png` (logo détouré, fond transparent, 320 px) ; en V2 sur l'écran de connexion, `#dct-logo` l'affiche en entier (plus de rognage rond ni de bordure blanche) avec une ombre portée. V1 inchangée.

### 05/11/2026 — Logo : détourage refait (v3.99.230)
> Cobey : « Au-dessus du logo on voit un petit bout blanc, on dirait que le détourage est mal fait. »
Le détourage était un cercle un peu trop grand (le logo est légèrement ovale) : refait sur l'ellipse exacte, 3 px à l'intérieur. `logo-dct.png?v=2`.

### 05/11/2026 — Icônes en verre duotone : connexion, accueil, barre du bas (v3.99.231)
> Cobey : « les icônes ont l'air plus anciennes… la nouvelle version est très moderne, avec des effets de verre » → aperçu → « Ce style me plaît… tu peux coder le tout. »
- Connexion : 4 icônes redessinées (mallette arrondie, immeuble + bâtiment, camion à grosses roues, bouclier-cadenas) dans une tuile en verre de la couleur de l'espace.
- Accueil (18 cases) : tuile colorée par teinte (vert, orange, violet, rouge, bleu) + icône blanche duotone (trait 2, remplissage translucide, lueur). Même dessins qu'avant, nouveau style.
- Barre du bas : bouton actif en dégradé vert, icônes à remplissage translucide.
- Générateur : `uri_duo`, `COUL`, `LOGIN_ICO` dans tools/gen_look_css.py. V1 inchangée. Les emojis des listes/boutons ne changent pas. Reste possible : redessiner les formes des 18 icônes d'accueil.

### 05/11/2026 — Nouveau look, vague 1 : cartes de menu en verre (v3.99.232, departs.js v2.22.41)
> Cobey : « cette interface-là fait trop ancienne version » → aperçu → « on peut faire ça pour tout ce qu'on a trouvé » → « ok vas-y » (en 3 vagues).
Vague 1 (V2 seulement) : Départs (choix du pays : tuile drapeau, chiffres « ouvert / en cours » en pastilles, prochain départ), Stockage, Archivage, liste des départs d'un pays, Statistiques (choix de l'année).
- look.js `cartesVerre()` : les `.dep-card` de ces zones passent en verre teinté (couleur de l'ancienne barre latérale), tuile d'icône (emoji → icône duotone), flèche ; observe les zones `dep-departs-pays-content`, `dep-stockage-content`, `dep-archive-content`, `dep-liste`, `dep-stats-content`.
- departs.js : la carte pays ajoute `.lk-pp` / `.lk-pn` (cachés en V1). V1 inchangée (74/74).
- À venir : vague 2 (Réglages, Administration, Rapport financier), vague 3 (Collecte, Planning, Fidélité, Dépôt Dakar, Devis, Facture manuelle).

### 05/11/2026 — Nouveau look, vague 2 : Réglages / Administration / Rapport financier (v3.99.233)
> Cobey : « Ok » (après la vague 1).
look.js `tuilesVerre()` (V2 seulement) : les emojis des tuiles de Réglages et du Rapport financier deviennent des icônes duotone blanches (équipe, clé, cloche, base de données, clé à molette, corbeille, mégaphone, palette, graphiques) dans une tuile de la couleur de la case ; les drapeaux restent dans une tuile blanche. L'en-tête noir de « Administration » devient clair comme les autres écrans, et la grille retrouve ses marges. V1 inchangée (74/74).

### 05/11/2026 — Nouveau look, vague 3 : Collecte, Dépôt Dakar, Devis, Facture manuelle (v3.99.234)
> Cobey : « ok vas-y » (vague 3).
V2 seulement, en CSS (aucun bouton ni action modifié) : cartes Collecte en verre teinté (vert « en cours », bleu « à venir ») ; cartes à barre colorée sur le côté (`.dep-cli`, ex. Dépôt Dakar) en verre teinté de la couleur de la barre (look.js `barresLaterales`) ; boutons de cartes (`.dep-cli-btn`) plus ronds ; cartes Devis / Facture manuelle en verre, pastilles rondes. NON touchés : boutons Disponible / Pas dispo du Planning (styles écrits dans le code) et la liste Fidélité — à voir avec Cobey. V1 inchangée (74/74).

### 05/11/2026 — Nouveau look : Planning + Fidélité (v3.99.235)
> Cobey : « Oui fait » (Planning et Fidélité).
V2 seulement, CSS uniquement : Planning — cartes de jours arrondies avec liseré clair, boutons Disponible / Pas dispo plus hauts et arrondis (couleurs et actions inchangées), champ « Un mot » arrondi. Fidélité — chaque client : verre ambré, tuile cadeau, nom en gras, pastille « N € disponibles », flèche. V1 inchangée (74/74).

### 05/11/2026 — Planning : vraie refonte (v3.99.236)
> Cobey : « Planning c'est la même chose qu'avant. » (mon CSS de la v3.99.235 visait le mauvais conteneur : `#pl-contenu`)
V2 seulement, CSS : onglets « Mes disponibilités / L'équipe » en pilule segmentée (actif en dégradé orange) ; cartes de jours en verre arrondies, titre 19 px ; boutons Disponible / Pas dispo hauts (✓ / ✕), sélection en dégradé vert / rouge avec lueur ; bandeau « JOUR DE CHARGEMENT » en dégradé ambre ; statuts « Noté absent / disponible » arrondis. Actions inchangées. V1 inchangée (74/74).

### 05/11/2026 — Planning > L'équipe : lignes alignées (v3.99.237, departs.js v2.22.42)
> Cobey : « Quand tu vas dans l'onglet équipe, c'est pas en ordre. »
Chaque ligne (icône | avatar + nom | statut) était en flex avec retour à la ligne : les statuts « Disponible / rien mis / Pas dispo » flottaient à des hauteurs et positions différentes. departs.js : classes `pl-lg / pl-ic / pl-nm / pl-st / pl-qd` ajoutées (aucun effet en V1). V2 : grille à 3 colonnes, statut en pastille colorée aligné à droite, « modifié par… / répondu le… » sous le nom. V1 inchangée (74/74).

### 05/11/2026 — Planning : « Pas dispo » → « Indisponible » (v3.99.238, departs.js v2.22.43)
> Cobey : « Et le pas dispo là, ça me gêne un peu, c'est pas trop français ça. »
Boutons, statuts, messages et traces du Planning : « Pas dispo » devient « Indisponible » (et « pas disponible » → « indisponible »), le bouton court « Dispo » devient « Disponible ». Aucune donnée ni logique changée.

### 05/11/2026 — Planning : compteurs « disponible / indisponible » (v3.99.239, departs.js v2.22.44)
> Cobey : « Oui, mets « disponible » aussi. »
Pastilles en haut de chaque dimanche : « 1 dispo » → « 1 disponible » (pluriel géré), « 1 non » → « 1 indisponible » (pour rester cohérent avec « Indisponible »).

### 05/11/2026 — Planning : « 🔒 verrouillé » remonté à droite du titre (v3.99.240)
> Cobey : « Le verrouillé, tu peux le mettre ailleurs, parce que là ça fait une ligne pour rien. »
V2 : la pastille passe en haut à droite de la carte, sur la ligne du titre ; les compteurs tiennent sur une seule ligne. CSS seulement, V1 inchangée (74/74).

### 06/11/2026 — Planning : « Absent d'office » ne déborde plus (v3.99.241, departs.js v2.22.45)
> Cobey (capture) : le statut « Absent d'office (pas répondu à temps) » passait par-dessus le nom (Ibrahima, Boubacar).
Texte raccourci en « Absent d'office » ; la pastille de statut peut maintenant passer sur deux lignes (largeur max 48 %) au lieu de forcer une seule ligne.

### 06/11/2026 — Planning : « noté absent le … » pour les absents d'office (v3.99.242, departs.js v2.22.46)
> Cobey : « ok vas-y » (sous Ibrahima / Boubacar il était écrit « répondu le 05/11 à 23h00 » alors qu'ils n'ont pas répondu).
`_depPlQuiEtQuand` : si la réponse est automatique (`r.auto`), la ligne dit « noté absent le JJ/MM à HHhMM » au lieu de « répondu le … ». Non testé avec une vraie donnée auto (fausses données sans absent d'office) ; code relu.

### 06/11/2026 — Nouveau look, vague 4 : détail d'une collecte, Équipe, Codes admin (v3.99.244)
> Cobey : « Fais ça maintenant » (fiches ouvertes depuis les écrans refaits).
V2 seulement, CSS + look.js `barresLaterales` (étendu) : détail d'une collecte — bandeau chiffres vert en carte arrondie, onglets Clients / Dispatch en pilule, cartes collaborateurs en verre teinté, pastilles de filtre et recherche arrondies ; Administration > Équipe — chaque collaborateur en verre teinté, nom + flèches ↑↓ sur la première ligne et boutons (✏️ 🚫 🔑 🗑️) en dessous (avant : 6 boutons écrasaient le nom) ; Codes admin — carte en verre, bouton arrondi. V1 inchangée (74/74). Le détail d'un départ (container) avait déjà été refait (boutons v3.99.220).

### 06/11/2026 — Photos à la place des initiales dans le détail collecte, Équipe, etc. (v3.99.245)
> Cobey : « Au niveau des initiales, on aurait pu mettre leurs photos. Maintenant on a des photos. »
photos.js `pastilles()` : toute pastille d'initiales `.av` dont le texte est l'identifiant d'une personne ayant une photo reçoit sa photo (détail d'une collecte, etc.), et les pastilles rondes d'Administration > Équipe / Codes admin aussi. Observation légère (une passe par image d'écran). Les personnes sans photo gardent leurs initiales (ex. Abdoulaye / Eric dans mes fausses données). 74/74.

### 06/11/2026 — Fenêtres (modales) en verre dépoli (v3.99.247)
> Cobey : « Il y a aussi des modales avec l'ancien look » (capture : « Ajouter… Un camion DCT / Un chauffeur externe / Annuler »).
V2, CSS : toutes les fenêtres `.modal-overlay` — fond flouté, feuille en verre aux coins arrondis 30 px avec poignée, titres 20 px, boutons arrondis 52 px (principal en vert), « Annuler » en verre, champs arrondis. Testé sur 3 fenêtres (Ajouter camion, Valider dispatch, Client déjà existant) ; 74/74. Reste : la case France (écrans).

### 06/11/2026 — Nouveau look partout : couche générale (v3.99.248 → .250)
> Cobey : « Je veux plus aucun ancien look » ; « moi je vais dormir, je te laisse tout faire » ; l'espace chauffeur « poste » (Global Logistique / Danny) est supprimé de son côté : aucune donnée, écrans inaccessibles depuis la v3.57.0.
V2, CSS (tools/gen_look_css.py) : boutons (.btn, .btn-green/gray/red, -sm, pdf) en dégradé / verre, champs et menus arrondis en verre avec halo vert au focus, étiquettes en petites capitales, cartes `.card / .dept-block / .suivi-card` en verre, lignes client, pastilles, barres de progression arrondies ; onglets `.subtabs` en pilule partout (dont case France) ; blocs à bordure bleue épaisse → verre ; fonds gris plats → transparents ; boutons noirs → vert sombre ; barres blanches → verre. Écrans concernés : case France (liste, proches, camion, stats), nouvelle collecte, inscrire un client, formulaires (client, départ, dépôt, devis, facture manuelle), dépenses, stats, prix articles, suivi, activité. Vérifié par captures de ~50 écrans ; 74/74 en V1.
Non fait : suppression du code mort Danny / postes (entremêlé avec les tournées France), scan QR (caméra), écran noir.

### 06/11/2026 — Case France : liste des clients au nouveau look (v3.99.251)
> Cobey : « Par contre la liste des clients de France est encore dans l'ancien look. »
dct-app.html : classes `fr-carte` (carte client) et `fr-chip` (puces région / département / prêts) ajoutées dans le HTML généré (sans effet en V1). V2 : cartes en verre arrondies, nom 16,5 px, puces en pilule (active en vert), bandeau « Clients proches » et avertissement d'ancienneté arrondis. Testé avec 3 faux clients ; 74/74.

### 06/11/2026 — Écran Collecte : logo DCT retiré (v3.99.252)
> Cobey : « Le logo de DCT ici ne devrait plus y être. Il était avant parce qu'il n'y avait que la collecte. »
V2 : le logo rond à gauche du titre « Collecte » (écran `s-home`) est masqué. V1 inchangée (74/74).

### 06/11/2026 — Gros boutons : fin des contours épais (v3.99.253–254)
> Cobey : « Oui, c'est vrai [le bouton Créer une nouvelle collecte]. Et vérifie dans l'application qu'il n'y a pas d'autres boutons qui ont le même style de l'ancien look. »
V2 : `.add-banner` / `.new-btn` (Créer une collecte, Ajouter un client…) en dégradé vert, bord fin, 26 px ; tous les boutons / lignes cliquables à contour de 2–2,5 px (écrans et fenêtres) passent en bord fin arrondi, les fonds pleins marine / vert / rouge / orange en dégradé, les gris foncés en verre. Contrôle par script sur 75 écrans : plus de bouton à contour ≥ 2 px sur les écrans visibles (écrans vides sans données non vus). 74/74.

### 06/11/2026 — Détail d'une collecte : clients en cartes de verre (v3.99.255)
> Cobey (capture d'une collecte archivée, « ça, c'est un look, non ? ») : les clients étaient de longues lignes plates dans un grand bloc blanc.
V2 : chaque client = une carte en verre arrondie (avatar 42 px, prix 16 px, pastilles d'auteur / camion arrondies, bouton de changement arrondi) ; les en-têtes de département deviennent de petits titres en capitales. V1 inchangée (74/74).

### 06/11/2026 — Bug : un client « MN » avait la photo de Mamadou Niass (v3.99.256)
> Cobey : « Pourquoi ce client a la photo de profil de Mamadou Niass ? » (Mor Ndoye, initiales MN, collecte archivée du 20/09).
Cause : ma règle v3.99.245 (photos.js `pastilles`) mettait la photo de toute pastille `.av` dont les initiales = l'identifiant d'une personne ; or « MN » (Mor Ndoye) = identifiant de Mamadou Niass. Corrigé : seules les pastilles de collaborateurs (`.collab-card .av`, pastille d'en-tête) reçoivent une photo ; les pastilles de CLIENTS ne sont plus concernées. Peut aussi avoir touché d'autres clients aux initiales IS, AB, SA, IB, BO, AM, AD dans les listes — corrigé pareil.

### 06/11/2026 — Pastilles auteur et camion en verre, avec photo (v3.99.257–258)
> Cobey : « L'endroit où les noms des collaborateurs sont affichés pour chaque client encadré… un peu à l'ancien look ? » → aperçu → « Ya pas la photo là ? » → « on peut faire ça partout où il y a cette même pastille ? »
`_pastilleAuteurClient` (dct-app.html) et les pastilles camion (liste des clients d'une collecte, France) portent maintenant `.pl` + une pastille ronde `.pl-i` (cachée en V1) : l'auteur reçoit sa photo (`data-ph`, photos.js), le camion une icône camion. V2 : verre teinté à la couleur de la personne / du camion. Bouton « Changer de collecte » en tuile blanche arrondie. Non couvert : d'éventuelles pastilles auteur écrites autrement dans departs.js (cartes du départ). V1 inchangée (74/74).

### 06/11/2026 — Carte client d'une collecte en trois bandes (v3.99.259)
> Cobey : « la mise en place, dans la capture… les clients… pas belle, pas bien organisée. Que peux-tu me proposer ? » → aperçu → « Ok ».
dct-app.html : les pastilles auteur + camion sont dans un conteneur `.cr-bas` (`display:contents` → V1 strictement identique). V2 : grille — haut : avatar, nom 16,5 px (sur toute la largeur), prix 18 px ; milieu : adresse et colis sur des lignes entières (plus de « … ») ; bas sous un fin trait : pastilles à gauche, bouton de changement à droite. Testé avec une carte ; 74/74.

### 06/11/2026 — Même organisation et mêmes pastilles partout : clients France (v3.99.260)
> Cobey : « faire ça partout, même dans les collectes de France… Tous les endroits où il y a la pastille, on fait la même chose. »
`_pastilleAuteur` (France, fiche contact, fiche client du départ…) reçoit le même habillage que `_pastilleAuteurClient` : rond photo `pl-i` + verre teinté en V2 (rond d'initiales d'avant conservé en V1). Carte client France : classes `fr-h / fr-nm / fr-ch / fr-ad / fr-co / fr-bas` ; V2 : nom sur toute la largeur, puces de statut dessous, adresse et colis sur lignes entières, bande basse séparée (date · ancienneté à gauche, pastille auteur à droite). Testé avec 3 faux clients ; 74/74.

### 06/11/2026 — Case France : bloc « Dernière note », état de collecte, barre du bas (v3.99.261)
> Cobey (capture d'un client planifié, message dicté : « il y a encore de l'ancien look dans la case »).
Interprété : le bloc « DERNIÈRE NOTE » (barre bleue sur le côté, fond plat), la ligne « Collecte du … » et la barre blanche du bas. Classes `fr-note`, `fr-etat` ajoutées ; V2 : note en verre bleuté arrondi (texte 13,5 px), « Aucune note » en pastille pointillée, état de collecte en pastille, barres du bas transparentes en dégradé, bouton « Mettre dans un camion » en dégradé. Non vu avec une vraie note : testé seulement « Aucune note ». 74/74.

### 06/11/2026 — Clients France : prix en évidence (v3.99.262–263)
> Cobey : « Et le prix est mal placé du client, c'est pas mis en évidence comme dans la collecte classique. »
Ajout d'un `<span class="fr-px">` (caché en V1) dans l'en-tête de la carte : en V2, le prix (19 px, vert, gras) est en haut à droite sur la ligne du nom ; il disparaît de la ligne des colis (`fr-sep` + `b` masqués). 74/74.

### 06/11/2026 — Clients France : adresse / colis / déplacement distincts (v3.99.264)
> Cobey : « leur carte c'est un peu brouillon. On ne distingue pas l'adresse des colis, c'est écrit en même couleur. Le prix du déplacement est mis soit en bas, soit à droite selon le client. »
V2 : adresse en gris avec 📍 ; colis dans une pastille verte (📦 N colis · description) ; « 🛣️ N € déplacement » toujours sur sa propre ligne sous les colis (plus de wrap aléatoire à droite). 74/74.

### 06/11/2026 — Client d'un container : nouvelle organisation (v3.99.265–266)
> Cobey : « pour les clients des conteneurs, je voudrais une nouvelle organisation. Trop brouillon. Les icônes, on ne sait pas trop à quoi ça correspond. » → aperçu → « Pourquoi as-tu retiré les factures d'un client impayé ? » (oubli de la maquette, Facture reste partout) → « Ok ».
V2 (CSS + look.js `actionsClients`) : haut = rang + nom à gauche, prix 19 px vert à droite ; ligne d'état (pastille paiement) + bouton téléphone rond ; un gros bouton principal (Relancer / Prévenir / Avis / Facture) ; boutons secondaires avec leur NOM écrit (Facture, Photos, Déplacer, Copier, Détacher) en grille de 2 colonnes, Détacher seul en rouge pleine largeur. Plus de boutons icône seule. Aucune action modifiée. Testé sur 3 clients ; Déplacer / Détacher non visibles dans mon test (droits). 74/74.

### 06/11/2026 — Déplacer unique, Aminata autorisée, Copier à côté de Relancer (v3.99.267, departs.js v2.22.47)
> Cobey : « le bouton Copier… doit être à côté » ; « un seul bouton qui permette soit de le remettre dans le dépôt de Mitry, soit de changer de conteneur » ; « ce bouton accessible pour moi, Issyaka, Abdoulaye et Aminata… je veux juste que cette action soit accessible par Aminata, tu ne changes rien d'autre ».
- departs.js : nouveau droit à part `peutDeplacerClient()` = direction (IS, AB, AD) + AM, SANS toucher à `IDS_DIRECTION` (Aminata n'a aucun autre droit de direction). Utilisé par `depOuvrirMove` et `depDetacherClient`. Message : « Réservé à la direction et à Aminata. »
- Un seul bouton « ⇄ Déplacer » (`depChoixDeplacement`) : fenêtre « Vers un autre container » (ancien Déplacer) ou « Remettre au dépôt de Mitry » (ancien Détacher, avec sa confirmation). Le bouton Détacher disparaît de la carte. Les deux anciennes fonctions sont réutilisées telles quelles.
- look.js (V2) : « Copier » (relance / prévenir / avis) se range à droite du bouton principal, dans la même ligne (`.lk-ln`).
Test : droits (BO non, SA non, AM / IS / AB / AD oui) ; fenêtre vue ; 74/74. Le bouton Déplacer lui-même n'apparaît que sur un container « en préparation » : non vu dans mes fausses données.

### 06/11/2026 — Relance de paiement : annuler + ouverture de WhatsApp plus fiable (v3.99.268, departs.js v2.22.48)
> Cobey : « Pour Kudjassar, j'ai appuyé sur relancer le paiement sans faire exprès, ça a validé. Peux-tu remettre normalement ? » ; « c'est pas censé m'envoyer sur WhatsApp ? ça ne m'a pas amené sur WhatsApp » → « ok vas-y ».
- Je ne peux pas écrire dans la base (compte lecteur seulement) : nouvelle action « ↩ Annuler » sous « Relancé — … » (`depAnnulerRelancePaiement`) — réservée à la direction et Aminata (`peutDeplacerClient`) ; demande confirmation, supprime `relancePaiementColis/Livraison` et la dernière ligne d'historique « relance » correspondante. Pas encore dans la fenêtre du double choix colis + livraison.
- `_depOuvrirWhatsapp` : ouvre WhatsApp par un lien « cliqué » (au lieu de window.open, souvent bloqué dans le raccourci iPhone) pour les 5 endroits (relance, prévenir, avis, etc.) ; si l'appli reste au premier plan 1,6 s après, un message dit d'utiliser « Copier ». Le marquage « relancé » est inchangé (on ne peut pas savoir côté web si WhatsApp s'est ouvert).
Test (fausses données) : relance → « Relancé » + 1 ouverture ; Annuler → « Relancer le paiement ». Non testé : l'ouverture réelle de WhatsApp sur iPhone. 74/74.

### 06/11/2026 — Bouton « Annuler » de la relance retiré (v3.99.269, departs.js v2.22.49)
> Cobey : « J'ai annulé la relance, c'est bon, et ça marche sur WhatsApp. Tu peux retirer le bouton annuler, c'était juste pour moi. »
Le bouton n'est plus affiché (fonction `depAnnulerRelancePaiement` conservée, inutilisée). L'ouverture de WhatsApp (v3.99.268) est confirmée par Cobey sur iPhone.

### 06/11/2026 — Drapeaux : seulement le Mali (v3.99.270, departs.js v2.22.50)
> Cobey : « on va retirer les drapeaux à côté de chaque client. On laisse juste un drapeau du Mali pour les clients du Mali. Le reste, c'est 99 % sénégalais. » ; « sur les autres écrans, on enlève, pareil. »
Cartes des clients d'un container, liste des clients d'une collecte et titre de la fiche contact : plus de 🇸🇳, seul 🇲🇱 reste (V1 aussi). Les drapeaux des containers / départs (titres) ne sont pas touchés. NON fait : la nouvelle carte (bandeau coloré, numéro en tuile, bouton de relance réduit) — aperçu validé en cours, en attente du « ok » de Cobey.

### 06/11/2026 — Client d'un container : carte à bandeau coloré (v3.99.271–272, departs.js v2.22.51)
> Cobey : « fait un aperçu avec ce style-là, des clients soldés et tout » → « le numéro de la position doit être plus voyant » → « une séparation entre le nom et les boutons d'en bas, une couleur derrière le nom » → « réduire la case de relance » → « Ok code ».
departs.js (carte du container) : markup en deux blocs `.cli-hd` (numéro, nom, mentions, prix, téléphone) et `.cli-bd` (état de paiement, boutons) ; `_depEtatCarte` donne la couleur du bandeau (`hk` reste à payer, `ho` soldé, `hn` France) ; le numéro `.rg-n` contient `.rg-l` (« N° »). Le texte « 🚚 livraison » est dupliqué (`cli-liv` cachée en V2, `cli-liv2` cachée en V1). V2 : bandeau rose / vert / bleu-violet ; numéro en tuile sombre ; prix 18 px ; mentions grises sous le nom ; « Relancer… » en dégradé orange réduit avec « Copier » à côté ; Facture / Photos / Déplacer en 3 colonnes ; un client soldé n'a plus de gros bouton Facture. V1 inchangée (74/74). Non vu : client Mali, France, container arrivé (Prévenir / Avis), bouton Déplacer.

### 06/11/2026 — Versements côté DCT : plus de choix FCFA (v3.99.273, departs.js v2.22.52)
> Cobey : « Pour les versements côté DCT, tu peux enlever francs CFA. En France, on n'encaisse qu'en euros. »
Les 3 formulaires de versement (facture colis, facture livraison, versement avant la collecte) n'affichent plus les boutons « € Euros / FCFA » : la rangée est cachée, la devise reste « euros ». Le code de conversion FCFA et les anciens versements en FCFA sont conservés (ils s'affichent toujours). mamadou.html (côté Dakar) non touché. 74/74.

### 06/11/2026 — Pastilles de paiement au nouveau look (v3.99.274, departs.js v2.22.53)
> Cobey : « la pastille colis soldé ou colis non payé, elle fait ancien look » → aperçu → « et si la livraison est soldée, il est indiqué aussi » → « ok code ».
`_depLignePaiementCarte` : chaque pastille porte `pp pp-v|k|o` (+ `pp-liv`) avec 4 morceaux (emoji + texte long, icône + texte court) ; V1 inchangée, V2 : pastille pleine sans contour, icône en trait (coche / croix / camion pour la livraison), texte court « Colis · reste 230 € », « Livraison · reste 15 € », « Colis soldé », « Livraison soldée ». Partiel = ambre « reste X € ». Vu : impayé colis, soldé, impayé livraison. Non vu : livraison soldée, partiel. 74/74.

### 06/11/2026 — Client d'un container : contenu des colis + traits de séparation (v3.99.275, departs.js v2.22.54)
> Cobey : « dans ces cases on n'a pas le détail des colis » → encadré « contenu » (proposition A) ; « sépare le nom, les colis, les boutons et les statuts avec des petits tirets » → « pas les tirets, des petits traits comme pour les collectes ».
Carte du container : nouveau bloc `.cli-ct` (champ `colis` du client tel quel, `nb` dans la tuile, 📦 sinon) ; visible en V2 seulement ; `.cli-b1` regroupe pastilles de paiement + badge de livraison ; traits fins (1 px) entre bandeau / statut / colis / boutons. La livraison n'est pas retirée du texte (26 anciens clients l'ont seulement là). 74/74.

### 06/11/2026 — Même carte pour les clients d'une collecte et de France (v3.99.276–277, departs.js v2.22.55)
> Cobey : « La présentation des clients, comme tu as fait dans le départ, est très belle. Tu peux la refaire la même sur les collectes France et sur les collectes classiques ? »
- Collecte classique : lignes `.client-row` → `cr-hd` (avatar, nom, adresse, prix, bandeau rose / vert selon paiement, bleu sans paiement) + `cr-bd` (pastille de paiement, contenu des colis avec tuile 📦 / nombre, auteur + camion + bouton changer de collecte), traits fins ; `cr-hd` / `cr-bd` en `display:contents` en V1. Le bouton « Changer de collecte » est maintenant ajouté dans `.cr-dr`.
- France : `fr-hd` (bandeau : case, nom, prix, puces de statut) + `fr-bd` (adresse, colis, déplacement, date et auteur, note) ; bandeau vert si ramassé, rose si ancien, bleu-violet sinon.
`_depLignePaiementCarte` et `_depEtatCarte` exposées sur window. 74/74. Non vu avec un camion affecté ni avec un client de collecte soldé.

### 06/11/2026 — « Changer de collecte » devient « Changer de date » (v3.99.278–279, departs.js v2.22.56)
> Cobey : « le bouton changement n'est pas trop compréhensible » → « Changer de date ».
Bouton sur chaque client d'une collecte : en V2, « 🔁 Changer de date » (vrai bouton arrondi avec texte, bas de carte à droite) ; V1 garde la petite 🔁 (texte caché). Titre de la fenêtre : « Changer de date ». 74/74.

### 06/11/2026 — Clients France : le déplacement sous le prix, bien distinct (v3.99.280–283)
> Cobey : « le prix du déplacement devrait être plutôt en dessous du tarif total en haut à droite » ; « c'est pas "dont" : le prix du colis est différent du prix de déplacement, il faut faire une distinction. »
V2 : le prix du colis (vert, gros) en haut à droite ; juste dessous une pastille turquoise « 🛣️ 15 € déplacement » (séparée, pas « dont »). L'ancienne pastille dans la ligne des colis est cachée en V2. Question restée ouverte avec Cobey : signification des couleurs de bandeau en France (rose = attend depuis plus de 14 j, vert = ramassé, bleu = autre) — proposition : orange pour l'ancienneté, rose réservé aux impayés.

### 06/11/2026 — Clients France : le total en premier (v3.99.284)
> Cobey : « le prix du déplacement et le prix des colis ne s'additionnent pas… vérifie » → « mettre d'abord le total, après le prix du colis, après le déplacement, comme ça le collaborateur sait quel total prendre. Le code part. »
Vérification : le bandeau de la liste (« Montant ») et la facture additionnent déjà colis + déplacement ; la carte client, non. V2 : en haut à droite de chaque carte avec déplacement — « TOTAL 75 € » (gros, vert), « Colis 60 € », puis la pastille « 🛣️ 15 € déplacement ». Sans déplacement : le prix seul. V1 inchangée (74/74).

### 06/11/2026 — Clients France : couleurs sans paiement + total plus grand (v3.99.285–286)
> Cobey : « dans France, les clients ne paient pas avant qu'on aille récupérer leur colis, donc pas de paiement en attente, sauf ceux qui veulent payer quand même » ; « vers le colis ramassé non, parce que si le colis est ramassé il disparaît de la liste » ; « le total colis est un peu trop petit ».
Bandeau d'un client de France : bleu-violet (normal) ou orange (attend depuis plus de 14 j) — plus de rose ni de vert. Aucune pastille « reste à payer » : seulement « Payé X € » / « Soldé » si un versement existe (`_frPastillePaye`). Total (27 px), « Colis X € » et déplacement plus grands ; prix seul en 24 px. 74/74.

### 06/11/2026 — Clients France : total, colis et déplacement toujours affichés (v3.99.287)
> Cobey : « chaque client en France va obligatoirement avoir un prix de déplacement ; s'il n'est pas indiqué, tu mettras 0 ; il y aura toujours total, colis et déplacement affichés. »
Bloc en haut à droite : « TOTAL », « Colis », « 🛣️ N € déplacement » même quand le déplacement est vide (0 €). 74/74.

### 06/11/2026 — Mention « Livraison à Dakar » sur les cartes client (v3.99.288–289)
> Cobey : « on n'a mis aucune visuelle sur livraison à Dakar. Même si c'est pas dans la caisse, il faut que ce soit mentionné quelque part sur la carte du client. »
Nouvelle pastille violette « 🚚 Livraison à Dakar · <ville> · <prix> € » (`_htmlLivDakar`), sur les cartes France (dans le bloc colis) et sur les clients d'une collecte (avec le bloc paiement) ; dans un container, la mention « 🚚 livraison » sous le nom existait déjà. Visible en nouveau look seulement. Premier essai (v3.99.288) cassé : `esc` au lieu de `_esc` → écran France en erreur ; corrigé en v3.99.289 avant mise en ligne par Cobey. 74/74.

### 06/11/2026 — Bloc « TOTAL À PAYER », pastilles sur une ligne, adresse sous le nom (v3.99.290–294, departs.js v2.22.57)
> Cobey : « il faut le total différencié des restes » → aperçus → « Ok, c'est bien. Mets les deux pastilles colis reste / livraison reste sur la même ligne. » ; « pour les clients France, l'adresse doit être en dessous du nom, pas en dessous des prix. »
`_htmlBlocPrix(c, france)` : bandeau sombre « TOTAL À PAYER » = colis + déplacement + livraison, puis cases Colis (bleu), Déplacement (turquoise, France seulement, toujours), Livraison (violet, si livraison). Collecte : cases seulement s'il y a une livraison. Remplace le prix du bandeau (`cr-px`, `fr-px`) et la pastille violette séparée. Pastilles de paiement (`.pp-ln`) : toujours sur une seule ligne, plus petites. France : adresse sous le nom, dans le bandeau. Container : inchangé (le prix reste en haut à droite). Vu : collecte sans livraison, France avec livraison, container ; non vu : collecte avec livraison et deux pastilles sur de vraies données. 74/74.

### 06/11/2026 — Listes qui se mettent à jour au retour + Dispatch réparé (v3.99.295–296, departs.js v2.22.58)
> Cobey : « j'avais ajouté 10 € de livraison pour tester ; j'ai retiré, ça l'a retiré dans sa fiche mais pas ici » ; « problème d'affichage ici » (onglet Dispatch).
- Cause : les listes France / Collecte ne se redessinaient que si l'écran était affiché au moment du changement ; modifié depuis une fiche, elles gardaient l'ancienne image au retour. departs.js (N bis) : `goTo` redessine `renderFrance` / `renderCollecteContent` quand on arrive sur ces écrans. Test : livraison ajoutée puis retirée pendant qu'on est ailleurs → au retour, la liste est à jour.
- Dispatch : mon nouveau style de carte (v3.99.277+) s'appliquait aussi aux lignes simples de l'onglet Dispatch (même classe) et les cassait. Il ne s'applique plus qu'aux cartes avec bandeau (`:has(> .cr-hd)`) ; les lignes du Dispatch ont leur propre style (avatar, nom, ville, colis, prix, pastille « Non affecté »). 74/74.

### 06/11/2026 — Bas de carte de collecte sur une seule ligne (v3.99.297)
> Cobey (capture, collecte du 18/10) : « on regarde Aminata, le camion et changer la date : normalement tout doit être sur une ligne, pas sur deux. »
`.cr-dr` : plus de retour à la ligne ; pastilles auteur et camion plus petites (11 px, texte tronqué si trop long) ; bouton « Changer de date » compact. Testé avec auteur + camion + bouton : 41 px de haut = une seule ligne à 400 px. 74/74.

### 06/11/2026 — Bloc des prix dans les containers + bandeau qui change selon le paiement (v3.99.298, departs.js v2.22.59)
> Cobey : « dans le container, la même logique pour les prix, une nouvelle case » ; « pour chaque client, son détail » ; « la case total devrait changer de couleur une fois que tout est payé… pareil partout » → « Ok code ».
`_htmlBlocPrix(c, france)` (dct-app.html) : bandeau sombre « TOTAL À PAYER » ; vert « TOTAL PAYÉ ✓ » quand le reste est ≤ 0 (colis + déplacement + livraison) ; sombre « RESTE X € SUR Y € » (montant = reste) quand payé en partie. Cases détail : Colis + Déplacement (France, ou si > 0) + Livraison (si livraison) ; client simple = bandeau seul. Utilisé en France, en collecte classique et maintenant dans les containers (`cli-bd`), où le prix en haut à droite et « 🚚 livraison » sous le nom disparaissent en nouveau look. `depCalculerPaiementLivraison` exposée sur window. Vu : container (3 clients), France. Non vu : bandeau « RESTE… SUR… » (paiement partiel) et un client de France dans un container. 74/74.

### 07/11/2026 — Feuille de route du camion au nouveau look (v3.99.299)
> Cobey (captures de la feuille de route « Issyaka + Samba ») : « à cet endroit-là aussi on est sur l'ancien look » ; « dans la case c'est brouillon, pas organisé, tout est compacté. »
V2, CSS : cartes du haut (tournée, suivi financier, kilométrage) en verre arrondi ; barres de progression en pilule ; cartes d'étape `.route-card` en verre (bandeau bleuté, pastille numéro, vert si fait, rouge si refusé) ; boutons Valider / Refuser en dégradé, « ⋯ » en verre ; boutons Observation / Photos / WhatsApp / Copier arrondis, sans contour épais. Non codé : la nouvelle organisation interne d'une étape (blocs Adresse / Téléphone / Colis + prix, aperçu envoyé, en attente du « ok »). 74/74.

### 07/11/2026 — Feuille de route : « Ajouté par » en bande + blocs organisés (v3.99.300–301)
> Cobey : « la mention ajouté par est moins visible, c'est important de savoir qui a ajouté le client au premier coup d'œil » ; « c'est brouillon, tout compacté » → aperçus → « Ok code ».
Camion collecte (`renderCamion`) et camion France (`renderCamionFrance`) : bande `.route-by` (« AJOUTÉ PAR » + pastille auteur avec photo, 14 px) entre l'en-tête et le corps ; adresse et téléphone avec icône et étiquette (`rd-adr`, `rd-tel`) ; colis avec le prix à droite en vert (`rd-col` / `rd-px`), l'ancienne ligne 💰 est cachée en V2 (`rd-prix1`) ; Observation en bouton arrondi avec marges. Tout est caché ou inchangé en V1 (74/74). France : l'auteur lu dans `c.creePar` — non vérifié avec de vraies données.

### 07/11/2026 — Feuille de route : ligne Livraison, Déplacement et Total à payer (v3.99.302)
> Cobey : « une ligne spéciale pour la livraison, pour savoir s'il y en a une et son prix ; les prix du colis, de la livraison et un total » → aperçu → « Ok code ».
Étape d'un camion (collecte et France), nouveau look : « Colis » + prix en bleu ; ligne violette « Livraison à Dakar » (ville + prix) si livraison ; ligne turquoise « Déplacement » (France, toujours) ; bandeau sombre « TOTAL À PAYER » (`_htmlBlocPrix(c, france, true)` = colis + déplacement + livraison). Le bouton Valider garde son montant d'avant (prix du colis) : la livraison a sa propre caisse. V1 inchangée (74/74). Vu : collecte avec et sans livraison ; non vu : France.

### 07/11/2026 — États d'une étape de la feuille de route (v3.99.303–304)
> Cobey : « quand on valide un client pendant la ramasse, y a-t-il un changement visuel ? » → « montre les coloris : pas validé, validé, reporté, annulé » → « Ok code ».
V2 : bandeau et liseré de la carte — bleu-violet (à faire), vert soutenu + « ✓ heure » (ramassé), orange (reporté), violet (annulé), rouge (refusé) ; pastille numéro de la même couleur ; boutons « Ramassé / Reporté / Annulé / Non effectuée » teintés ; ↩️ en tuile blanche. Piège : les styles posés en JS sont réécrits par le navigateur (`#856404` → `rgb(…)`), donc les sélecteurs `[style*="#hex"]` ne les attrapent pas — utiliser des classes. Vu : à faire, ramassé, refusé, reporté ; non vu : annulé. 74/74.

### 07/11/2026 — Feuille de route : toute la carte colorée selon l'état (v3.99.305)
> Cobey : « les bandeaux sont coloriés mais le fond est blanc ; comme le fond blanc est plus grand que le bandeau, c'est moins facile de se repérer vite quel client a été fait, annulé ou autre. »
V2 : le fond entier de la carte prend la teinte de l'état (vert ramassé, orange reporté, violet annulé, rouge refusé, bleu-violet léger à faire) ; bandeau plus soutenu ; zones « Ajouté par » et détails transparentes. 74/74.

### 07/11/2026 — « Observation à lire » : orange bien visible (v3.99.306, departs.js v2.22.60)
> Cobey : « le bouton observation à lire, avant il était bien orange, bien visible, et là il est un peu assombri… quand il y en a une, bien sûr » (c'est une observation importante à lire avant d'aller chez le client).
Cause : ma règle générale des boutons arrondis (blanc translucide) écrasait l'orange. departs.js : classe `dep-obs-lire` ajoutée au bouton quand le client a au moins une observation (avant collecte et après validation). V2 : dégradé orange plein, texte blanc gras, ombre orange. Sans observation : bouton blanc discret, comme avant. Vu avec une observation (testée sur une étape reportée). 74/74.

### 07/11/2026 — Dispatch : cartes de camion organisées, repliables, à la couleur de chaque camion (v3.99.307–309)
> Cobey (capture du Dispatch) : « brouillon, je veux des choses organisées » ; « imagine 20 clients par camion et 4 camions, ça va être trop long » ; « un camion a une couleur différente » → aperçus → « Ok code ».
dct-app.html (renderDispatchTab) : barre `cam-tb` (« 🗺 Organiser sur la carte » + « ＋ Ajouter un camion ») cachée en V1, boutons d'origine cachés en V2 ; carte camion `lk-cam` avec `--tc` = couleur du camion ; ligne « ➜ Prochain : nom · heure » (premier client pas validé / refusé / annulé / reporté, dans l'ordre des heures ; « ✓ Tournée terminée » sinon) ; liste `cam-list` (3 premiers + « … N autres clients »), repliée par défaut, bouton « Voir les N clients ▾ » (un seul camion ouvert à la fois). V2 : bandeau teinté de la couleur du camion, Prévu / Ramassage côte à côte, crayon et poubelle en tuiles blanches. Piège : le bouton « Ajouter un camion » est cherché par son texte par `_depAjouterBoutonCamionExterne` — espace insécable dans mon libellé pour ne pas le détourner. France (`_frDispatch`) non fait. 74/74.

### 07/11/2026 — Dispatch : la liste dépliée montre TOUS les clients du camion (v3.99.310)
> Cobey : « quand on déplie, on ne voit que les trois premiers ; on devait voir toute la liste, car cliquer sur la carte nous fait tomber dans le camion ; si on veut un aperçu juste avec les noms, c'est pas possible. »
Plus de « … N autres clients » : la liste dépliée affiche chaque client (heure + nom, ✅ si fait). Un seul camion ouvert à la fois. Testé avec 3 clients seulement (pas de camion à 20 clients dans mes données). 74/74.

### 08/11/2026 — Bannière des objectifs à l'accueil + Réglages > OBJECTIFS (v3.99.311, departs.js v2.22.61, objectifs.js)
> Cobey : « une bannière de progression d'objectifs : 100 clients par conteneur, au moins 20 par dimanche, barre dynamique avec message d'encouragement » ; « conteneur en préparation, tous les clients rentrés (France, dépôt, classique), tout le monde voit la bannière, chiffres dans Réglages » ; « pas trop gros, de la même forme que la bannière » ; « distinct du message d'information » ; « le fond blanc je trouve pas ça très bien » → anthracite proposé → « B enfin, trop noir, A » (il a finalement choisi B = verre teinté clair).
- `objectifs.js` : une bannière compacte sous celle des messages (étiquette noire « OBJECTIF », barre colorée selon l'état : vert en avance / bleu dans les temps / orange en retard / doré atteint, petit trait = « où on devrait en être »). Alterne toutes les 5 s : un message par container en préparation (« Chargement DKR · 22/11 », clients du container via `compteursDepart` = collecte + dépôt direct + France) puis le dimanche (collecte en cours ou prochaine + France du même jour). Se met à jour seule (contrôle toutes les 2 s à l'accueil, redessine seulement si les chiffres changent).
- Rythme attendu : régulier entre l'ouverture du container (`creeLe` / `creeTs` / `ts` s'il existe, sinon 28 jours avant le départ) et son départ ; en avance si ≥ attendu + 8 % de l'objectif, dans les temps si ≥ attendu − 5 %, sinon en retard. Sans date de départ : pas de verdict.
- Réglages > OBJECTIFS (réservé à Eric) : `dct_config/objectifs = { container, dimanche }` (défaut 100 / 20) ; trace dans l'activité.
- `compteursDepart` exposé sur window. Test : bannière placée sous #bd-accueil, alternance container / dimanche, tuile et formulaire des Réglages ; 74/74.

### 08/11/2026 — Objectifs : bilan du dimanche + panel de messages variés (v3.99.312, objectifs.js)
> Cobey : « le message n'est pas cohérent le dimanche même » ; « vaut mieux mettre le bilan, si c'est bien ou si c'est pas bien » ; « il faut des messages divers, pas toujours les mêmes, un panel de messages divers et variés ».
- Du lundi au samedi : objectif du PROCHAIN dimanche avec compte à rebours (« dans 3 jours », « demain »). Le dimanche même : BILAN de la collecte du jour (doré ≥ objectif, bleu « presque » ≥ 75 %, orange sinon, sans consigne). Dès le lundi, passage automatique au dimanche suivant.
- Panel : 3 à 4 phrases par situation (container : atteint / en avance / dans les temps / en retard ; dimanche : atteint, dépassé, proche, moyen, bas ; bilan : bien / presque / pas atteint). La phrase change chaque jour (choix fixe dans la journée, pas de clignotement). Tout est dans `PANEL` en haut de la partie « calcul » d'objectifs.js.
- Testé (faux Firebase) : bilan 24 / 17 / 11 clients, prochain dimanche avec 15 et 3 clients, container en retard. Balayage des 74 écrans non relancé (script introuvable) : seul objectifs.js a changé.

### 08/11/2026 — Bloc des prix : TOTAL / PAYÉ / RESTE + barre, reste dans Colis / Livraison (v3.99.313)
> Cobey : « dans reste 100 sur 200 à payer, c'est pas assez clair, on ne voit pas combien reste sur combien » ; « on ne voit pas le total » ; « je préfère le A, mais je veux vraiment distinguer les cases » ; « combiner le total colis, livraison avec le manque qui reste » ; « moins grande en hauteur ». Ok.
- `_htmlBlocPrix` (dct-app.html) : bloc foncé à 3 colonnes TOTAL (blanc) / PAYÉ (vert) / RESTE (orange, plus gros) + barre de progression ; tout payé → bandeau vert « TOTAL PAYÉ ✓ » ; total à 0 → ancien bandeau. Cases Colis / Déplacement / Livraison : montant + « reste X € » ou « ✓ soldé(e) » dedans (colis et déplacement payés ensemble : on impute d'abord au colis). Avec 3 cases : « Dépl. » et « Livr. » (sinon coupé).
- Les pastilles « Colis · reste … » (collecte, départ, France) sont cachées en V2 quand le bloc existe (V1 inchangé, elles existent toujours dans le HTML). Partout où le bloc existe : fiche départ, collectes, France, feuille de route (total seul).
- Testé (faux Firebase) : France, départ, collecte (cas 200/100/100). Balayage 74 écrans non relancé (script introuvable).

### 08/11/2026 — Feuille de route d'un camion : carte financière sobre et compacte (v3.99.314, look.js)
> Cobey : « cette carte aussi, elle est un peu sur l'ancien look… elle est un peu grande » ; « il faut quelque chose de visuellement logique, facile et professionnel » ; « les encaissements espèces et virements, plus compréhensibles » ; « les trois cases du bas, moins compréhensibles ». Ok code.
- V2 seulement (CSS + `suiviFinancier()` dans look.js ; V1 intacte), écrans Camion (collecte) et Camion France : Tournée sur une ligne + barre ; Suivi financier = Facturé (gros) / Encaissé (point vert) / Encore dû (point orange) + barre « X % encaissé · sur Y € facturés » (la barre montre maintenant encaissé / facturé, plus « % facturé ») ; zone « ENCAISSÉ PAR MODE » en deux colonnes (Espèces | Virement, seulement s'il y a des encaissements) ; kilométrage sur une ligne avec bouton « Estimer / Recalculer » à droite ; trois boutons pleine largeur aux noms complets (étiquettes en foncé, Dépenses, Trajet) avec ›.
- Testé (faux Firebase) sur l'écran Camion de la collecte : 150 € espèces, 40 € virement. Écran Camion France : mêmes règles CSS (mêmes identifiants), non vérifié à l'écran. Balayage des 74 écrans non relancé (script introuvable).

### 08/11/2026 — Dispatch : suivi financier global (tous les camions) + détail par camion repliable + code couleur (v3.99.315, departs.js v2.22.62)
> Cobey : « ici aussi on est sur l'ancien look, et il manque le total reçu en espèces et virement (c'est le total de tous les camions) » ; « il faudrait aussi le détail de chaque camion, comme ça on a la visibilité directe » ; « c'est pas trop compréhensible rapidement… plutôt le total de tout d'abord, et un menu qui apparaît en appuyant sur une flèche : le détail » ; « fais un code couleur pour facturé, espèces et virement ».
- `_depBlocFinanceGlobalV2` (departs.js) : bloc `.fg2` (caché en V1, remplace l'ancien bandeau en V2) = Facturé / Encaissé / Encore dû + barre « X % encaissé » ; « Encaissé par mode » Espèces | Virement (total de tous les camions) ; ligne « Détail par camion (N) ⌄ » qui déplie un tableau CAMION / FACTURÉ / ESPÈCES / VIREMENT / RESTE + ligne Total (replié à l'ouverture ; l'état est gardé pendant que l'écran se redessine). « Affectés à un camion » restylé (`.fg-aff`).
- Code couleur V2 (classes `.c-fa` `.c-es` `.c-vi` `.c-du`) : Facturé indigo, Espèces turquoise, Virement violet, Encaissé vert, Reste / dû orange — aussi dans la feuille de route d'un camion.
- Facturé = colis des clients ramassés ; encaissé = leurs versements ; un versement sans méthode n'est compté ni en espèces ni en virement. Testé (faux Firebase). Dispatch France (`_frDispatchDetail`) non fait ; balayage 74 écrans non relancé (script introuvable).

### 08/11/2026 — Rapport financier > Containers : liste, caisse et dépenses en nouveau look (v3.99.316, departs.js v2.22.63)
> Cobey : « ancien look, proposition ? aperçu » (liste des containers + détail d'un container). Ok.
- Liste : carte de verre sans la barre rouge ; nom + état, date · clients ; Colis et Livraison avec « 500 € sur 1140 € », « reste … » en orange et une barre de progression verte ; Bénéfice réel en vert en bas.
- Détail, encart Caisse : par caisse (Colis, Livraison) une barre, « Payé » (point vert), « Reste dû » (point orange) et un bouton « 👇 Voir qui doit › » (même action qu'avant : `depVoirRestants`). Markup V2 `.cs2` à côté de l'ancien `.cs-v1` (l'un caché selon le look, V1 inchangé).
- Détail, encart Dépenses : lignes sobres, Résultat colis en gros, bouton « Gérer les dépenses » blanc.
- Testé (faux Firebase) : liste, détail d'un container à 79 clients et à 0 client. Balayage des 74 écrans non relancé (script introuvable). Non fait : containers du Mali (taxes par client), même carte.

### 08/11/2026 — Liste des containers : détail Facturé / Encaissé / Dépensé avant le bénéfice (v3.99.317, departs.js v2.22.64)
> Cobey : « avant le bénéfice, je pense qu'il devrait y avoir le détail : combien on a facturé, combien on a dépensé, et le bénéfice ». Vas-y code.
- Chaque carte de container (Rapport financier > Containers, V2 seulement) : Livraison (sa propre caisse) puis Facturé (colis) / Encaissé / Dépensé (ou « Taxe prestataire » pour le Mali) puis Bénéfice réel. Le bénéfice part de l'encaissé, colis seulement : Encaissé − Dépensé = Bénéfice. La ligne « Colis … sur … » est cachée en V2 (elle répétait Facturé / Encaissé). V1 inchangée.
- Dépensé = encaissé colis − résultat (même chiffre que `_depResultatColis`). Testé (faux Firebase) : containers Sénégal et Mali. Balayage des 74 écrans non relancé (script introuvable).

### 08/11/2026 — Liste des containers : cartes colorées selon l'état (v3.99.318, departs.js v2.22.65)
> Cobey : « les cartes sont toutes blanches, il devrait y avoir un code couleur aussi, comme les cartes de l'accueil ».
- Classe `rf-s-<statut>` sur chaque carte (Rapport financier > Containers, V2 seulement) : fond orange clair = en préparation, bleu = parti / en route, vert = arrivé, gris = clôturé (mêmes couleurs que l'accueil). Testé (faux Firebase) ; balayage des 74 écrans non relancé.

### 08/11/2026 — Liste des containers : le « reste » des colis revient (v3.99.319, departs.js v2.22.66)
> Cobey : « tu as retiré la ligne des colis où on voyait le montant restant des colis à payer ».
- Sur la ligne « Encaissé » de chaque carte : « · reste 7 835 € » en orange, ou « · ✓ soldé » en vert (V2 seulement). Testé (faux Firebase).

### 08/11/2026 — Liste des containers : « Colis » remis en haut, sur sa ligne (v3.99.320, departs.js v2.22.67)
> Cobey : « Colis, il était mieux placé avant : en haut, à une ligne à part, avec en dessous Livraison ».
- V2 : on remet la ligne « 📦 Colis … sur … reste … » (avec sa barre) puis « 🚚 Livraison … » en haut de chaque carte, puis Facturé / Encaissé / Dépensé / Bénéfice. Le « reste » ajouté sur la ligne Encaissé (v3.99.319) est retiré. Testé (faux Firebase).

### 08/11/2026 — Liste des containers : Dépensé en rouge (v3.99.321)
> Cobey : « le dépensé devrait pas être rouge plutôt ? » (= en rouge). CSS seulement (V2) : montant « Dépensé » / « Taxe prestataire » en rouge.

### 08/11/2026 — Annuler un report retire la copie de l'autre collecte (v3.99.322)
> Cobey : « Issyaka avait reporté un client, il s'est mis sur la collecte de la semaine prochaine. Après, il a annulé le report et validé le client, mais le client est toujours affiché dans la collecte reportée. Peux-tu vérifier ? » → oui, bug confirmé. Ok code.
- Cause : `_appliquerReport` crée une COPIE du client dans la collecte de destination sans garder de lien ; `confirmerAnnuler('report')` ne retirait que la mention « reporté » sur l'original.
- Maintenant : le report retient `tk.reportLinks[idClient] = {colId, newId}` (Firebase `dct/dispatch/<col>/trucks/<camion>/reportLinks/…`). Annuler le report retire la copie (`_retirerCopieReport` : corbeille 30 jours type `clientCol`, suppression `dct/clients`, `assigned`, tombstone `dct_supprimes`), sauf si la copie est déjà affectée à un camion ou payée (alors gardée + message). Anciens reports sans lien : message « retire la copie à la main ».
- Testé (faux Firebase) : report puis annulation → copie retirée ; copie affectée → gardée. Les annulations de validation / refus ne créent pas de copie : rien à nettoyer. Reste à faire par Cobey : supprimer à la main la copie de Ndeye Gueye dans la collecte du 15/11 (report fait avant ce correctif).

### 08/11/2026 — Fiche client : la confirmation de suppression dit « de cette collecte » (v3.99.323)
> Cobey : « Quand je clique sur Supprimer ce client, ça supprime la fiche du client ou ça le supprime de la collecte ? » → de cette collecte seulement (fiche, prix, paiements retirés ; coordonnées gardées dans le carnet ; copie 30 jours en corbeille ; autres collectes inchangées). Ok pour clarifier le message.
- Titre « Supprimer ce client de cette collecte ? » + une phrase qui explique ; le nom du client s'affiche dessous. Texte seulement, aucun changement de comportement.

### 08/11/2026 — Accueil : 2e bannière « classement des collaborateurs » (v3.99.324, objectifs.js, departs.js v2.22.68)
> Cobey : « une autre case qui défile : le nombre de clients que chaque collaborateur a ramené par conteneur, du premier dimanche jusqu'au dernier, et le nombre d'euros, en faisant un classement » ; « même taille que la bande actuelle, un défilement : par case, Issyaka avec sa photo, le nombre de clients et d'euros, avec un petit mot selon la situation » ; « une deuxième ligne en dessous des objectifs » ; « moi tu me mets pas, tout le monde y compris Aminata » ; « ramené par = celui qui a ramené et validé le client ; euros = prix facturé ». Ok code.
- `objectifs.js` : 2e bannière `#cl-accueil` (+ points `#cl-pt`) sous celle des objectifs, même habillage, rotation à part. Une case par collaborateur et par container « en préparation », classé par euros (puis clients) : photo, nom, place (🥇🥈🥉 seulement si euros > 0), « N clients · X € », barre = part du premier, petit mot (panel de 4 phrases par situation : tête / belle place / moyen / faible / zéro, change chaque jour) + container · date.
- Règles : ramené par = `c.by` (ou `c.creePar` côté France) de chaque fiche du container (collecte + dépôt direct + France, sans les fiches fusionnées) ; euros = prix du colis ; profils administrateurs (Eric, AI) exclus ; tous les autres collaborateurs (Aminata comprise) figurent, même à 0. Rien si le container n'a encore aucun client.
- departs.js : `window._depToutesLesFiches` et `_depEstFusionnee` exposés. Testé (faux Firebase) : classement, ordre des bannières, rendu. Balayage des 74 écrans non relancé.

### 08/11/2026 — Phrases des bannières : beaucoup plus de variantes, tirées à chaque passage + défilement des longues phrases (v3.99.325, objectifs.js)
> Cobey : « il en faut beaucoup plus, adaptées à chaque situation avec des variations, pour que ce ne soit pas répétitif, même si la situation ne change pas » ; « quand est-ce que ça change ? si Boubacar ne ramène pas de clients plusieurs semaines, il aura plusieurs phrases ? » ; « même si les phrases dépassent, elles peuvent défiler de gauche à droite comme il existe déjà dans l'application ». Ok code.
- 261 phrases (objectifs : 16 par situation container, 8 à 12 par situation dimanche / bilan ; classement : 16 par situation). Classement : situations plus fines (tête avec grosse avance / de justesse, belle place proche / loin du premier, milieu, faible, zéro), avec l'écart en euros dans certaines phrases.
- La phrase est TIRÉE AU HASARD à chaque passage de la case (toutes les ~5 s), jamais la même que la précédente de cette case ; même s'il n'y a qu'une case. La situation (famille de phrases) change quand les chiffres changent (ex. Abdoulaye passe de 0 à 4 clients : zéro → faible / moyen) ; les chiffres, eux, sont toujours exacts. Une case dont la situation ne change pas (ex. 0 client pendant des semaines) fait tourner ses 16 phrases, au hasard, sans répétition immédiate.
- Une phrase plus longue que la case défile doucement de gauche à droite (aller-retour), `defiler()`.
- Testé (faux Firebase) : rotation sur 6 passages (phrases différentes), défilement activé sur une phrase longue. Balayage 74 écrans non relancé.

### 08/11/2026 — Classement : objectif de chacun, phrases stables, grosses médailles, couleurs du podium, passage plus lent (v3.99.326, objectifs.js)
> Cobey : « je veux pas que ça change tout le temps à chaque passage de case, je veux que ça change quand les chiffres évoluent, quand une personne ramène plus » ; « les médailles, on les voit pas beaucoup, plus en évidence » ; « le passage de cases est trop rapide » ; « la couleur de case, c'est la même que les objectifs, faudrait changer » ; « un objectif pour chacun avec un compteur, par ex. Aminata 16 sur 50 » ; « les numéros des publicités sont ceux d'Aminata, Issyaka et Abdoulaye ; le reste de l'équipe n'a pas de numéro mais je veux les inciter à avoir un carnet d'adresses » ; « Issyaka et Abdoulaye ont le même objectif ; Aminata ajoutée le mois dernier » ; « fais directement le codage de tout ».
- Phrases : choisies à partir des chiffres (`phraseStable`), mémorisées par personne et par container ; elles ne changent QUE quand les chiffres changent (clients, euros, place ou situation), et la nouvelle est différente de la précédente. Plus de tirage à chaque passage (v3.99.325 annulé sur ce point), même règle pour la bannière des objectifs.
- Objectif personnel par collaborateur (Réglages > OBJECTIFS, `dct_config/objectifs/perso`), défauts : Issyaka 30, Abdoulaye 30, Aminata 25, Samba / Ibrahima / Boubacar 5 (total 100 ; la ligne « Total des objectifs de chacun : X / 100 » prévient s'il manque ou s'il y en a trop). Case : « 16 / 30 clients » + barre qui avance vers l'objectif. Objectif ≤ 10 = « débutant » : phrases carnet d'adresses (aucun client, en cours, atteint), jamais « il faut en ramener plus » ; objectif atteint = phrases de bravo.
- Médaille 🥇🥈🥉 grande (27 px) à gauche de la photo ; ronds numérotés pour les places suivantes ; place en gras. Couleurs propres au classement : doré (1er), argent (2e), bronze (3e), violet (milieu), rose (bas), ardoise (aucun client).
- Passage des cases : 9 s (classement), 7 s (objectifs). Toujours tous les non-administrateurs (Eric absent), aussi à 0 client.
- Testé (faux Firebase) : phrases identiques après plusieurs redessins, nouvelle phrase après un client de plus, rendu des 4 types de cases, formulaire Réglages (total 100/100, puis 130/100). Balayage des 74 écrans non relancé.

### 08/11/2026 — Classement : le compteur dit « Objectif » (v3.99.327)
> Cobey : « c'est assez petit, les objectifs : on voit 0 sur 30, 0 sur 50. Il faudrait un mot à côté, genre objectif, pour qu'ils comprennent que c'est leur objectif. »
- Le compteur de chaque case est maintenant une pastille blanche plus grande : « 🎯 Objectif 16 / 30 ». S'il y a plusieurs containers, le nom du container passe à côté de la place. Testé (faux Firebase).

### 08/11/2026 — Pop-up « Nouveauté » : objectifs et classement (v3.99.328, photos.js)
> Cobey : « à leur prochaine connexion, un pop-up d'explication de cette nouveauté ; moi aussi je veux le pop-up des nouveautés pour voir le rendu ». Aperçu validé, ok code.
- photos.js : nouvelle entrée `objectifs_classement` dans NOUVEAUTES (même fenêtre que celle de la photo de profil) : 🏆 « Objectifs et classement », 3 cartes (objectifs : chiffres lus dans les réglages ; classement ; objectif perso / carnet d'adresses), bouton unique « J'ai compris ». Affiché sur l'accueil à la prochaine connexion de chaque personne, UNE seule fois (mémorisé dans `dct_nouveautes_vues/<ID>/objectifs_classement`), Eric compris. Si une autre nouveauté est à voir (photo de profil), la suivante s'enchaîne 0,7 s après la fermeture de la première.
- Pour le revoir : supprimer `dct_nouveautes_vues/<ID>/objectifs_classement` dans Firebase (et `dct_nv_<ID>_objectifs_classement` dans le localStorage du téléphone). Testé (faux Firebase) : enchaînement photo → objectifs → plus rien.

### 08/11/2026 — Notifications personnelles du classement (v3.99.329, objectifs.js, cloudflare-worker.js v1.11.0)
> Cobey : « chaque début de semaine, une notification personnelle à chaque collaborateur : sa place dans le classement, ses objectifs et un message personnalisé selon sa situation, un panel de messages » ; « pas le lundi 9h (déjà le planning), pas lundi midi (au travail) » ; « pourquoi pas le dimanche soir » ; « les jours de chargement, c'est fini, il faut juste un bilan, le lendemain du chargement (lundi soir) ». Ok code.
- Envoyeur (cloudflare-worker.js v1.11.0, `traiteClassement`) : DIMANCHE 20h Paris → « 🏆 Ton point de la semaine » à chaque collaborateur (place, « 12 / 30 clients », euros, évolution « +4 clients cette semaine · tu gagnes 1 place », phrase) ; Eric reçoit le récapitulatif de l'équipe ; rien si ce dimanche est le jour de chargement (dateDepart). LENDEMAIN du chargement, 19h Paris → « 🏁 Bilan du container » (place finale, clients, euros, objectif atteint à X %, phrase), une seule fois par container. Chaque envoi est aussi tracé dans Notification (dct_annonces).
- Panel : 13 familles × 8 phrases (atteint, monte, progrès, stable, recul, zéro, trois familles « débutant / carnet d'adresses », cinq familles de bilan final), choisies par hash des chiffres.
- App : `objectifs.js` écrit `dct_classement_memo/<container>` à chaque changement des chiffres (le mémo reste après le départ du container pour permettre le bilan final) ; Réglages > OBJECTIFS > « Notification du classement » : explication + « Voir l'exemple de [personne] » avec « Point de la semaine » / « Bilan du container » (dépose `dct_classement_demande`, traité par l'envoyeur à la minute).
- Testé : 14 vérifications automatiques de l'envoyeur avec une base simulée (dimanche 20h hiver / été, jour de chargement, lundi 18h trop tôt / 19h bilan, une seule fois, demande d'exemple) ; app avec faux Firebase (mémo écrit, demande déposée). Pas testé : l'envoi réel (serveurs Google injoignables d'ici). **À faire par Cobey : recoller cloudflare-worker.js chez Cloudflare** (voir CLOUDFLARE-A-FAIRE.md).

### 08/11/2026 — Objectifs : semaines du container (4 ou 5), clients ramassés seulement, phrases par semaine, classement par semaine (v3.99.330, objectifs.js, cloudflare-worker.js v1.12.0)
> Cobey : « un chargement se remplit en un mois, 4 semaines de ramasse, des fois 5 : les chiffres, les messages et tout doivent en tenir compte » ; « il ne faut compter que les clients dont on a fait le ramassage, car ce sont ceux-là qui sont validés, même pas encaissés ils seront facturés » ; « France : seulement à la validation (chauffeur externe, ou notre propre chauffeur) » ; « un panel de phrases semaine 1, 2, 3, 4 ou 5, diversifié, comme du cas par cas » ; « le classement se fait par semaine : classement semaine 1, classement semaine 2… visible au-dessus de la bannière » ; « la phrase doit tenir sur une ligne ». Ok code.
- Ramassés seulement : collecte classique = validé dans un camion (`dispatch/<collecte>/trucks/*/validated`), France = statut « ramassé » ou « parti » (posé à la validation, par notre chauffeur ou par le chauffeur externe), dépôt direct = dès que la fiche existe. S'applique au total du container, au dimanche, au classement, aux objectifs perso et aux notifications.
- Semaines : `infoContainer` (début = premier dimanche de ramasse du container, fin = date de chargement ; 4 semaines par défaut, 5 si le container dure plus) → semaine en cours « sem. 2/4 » dans la bannière, rythme attendu (repère sur la barre) pour le container ET pour chaque collaborateur, situation en avance / dans les temps / en retard / atteint (jamais de reproche en semaine 1). Objectif du dimanche calculé = objectif du container ÷ nombre de semaines (25 sur 4 semaines, 20 sur 5) ; avant le dimanche la bannière dit « Dimanche dans N jours : objectif … ».
- Phrases : 3 matrices semaine (1, 2, 3, 4, dernière) × situation (≈ 230 phrases : équipe, personnel, petits objectifs « carnet d'adresses »), + celles des bilans ; la phrase ne change que quand les chiffres ou la semaine changent. Une phrase reste sur UNE ligne (elle défile si elle est trop longue), la page d'accueil ne s'allonge pas.
- Classement par semaine : titre « 🏆 CLASSEMENT · SEMAINE 2/4 — mis à jour dimanche 8 nov. » au-dessus de la bannière ; classement cumulé du container, mis à jour après chaque ramasse ; « +N sem. » = clients ramassés cette semaine ; repère « là où tu devrais être » sur la barre perso.
- Notifications (envoyeur v1.12.0) : « 🏆 Classement · semaine 2/4 » + place, compteur, « +3 clients cette semaine · tu gagnes 1 place » + phrase de la semaine ; le mémo (`dct_classement_memo`) porte maintenant `debut`, `nbSem` et `nSem` par personne.
- Testé : 17 vérifications automatiques de l'envoyeur (semaines 1 à dernière, titres et phrases différents) ; app avec faux Firebase (clients non validés non comptés, compteur qui monte à la validation, titre et ordre des bannières, mémo). Pas testé : jours de passage réels sur un container de 5 semaines. Balayage 74 écrans non relancé.

### 08/11/2026 — Bannières : textes plus courts, « +N cette semaine », début du container = dimanche après le chargement précédent (v3.99.331, objectifs.js)
> Cobey (capture) : « le texte paraît trop long ; sur la première bannière, au niveau des objectifs, on ne comprend pas c'est quoi ; sur les objectifs de chacun on voit plus 1 ou plus 2 semestres, je n'ai pas compris » ; « on n'est pas sur la première semaine : la semaine dernière était la première semaine : le dernier chargement a été fait il y a 2 semaines, mais la semaine dernière on n'a pas fait de ramasse faute de clients, il faut prendre ça en compte ».
- Bannière « Objectif » : titre court « 🚛 DKR · 29/11 », compteur « 8 / 100 clients », et « Semaine 2/5 » dans une pastille à droite de la phrase ; bannière du dimanche : « Dimanche 8 nov. · bilan », « 0 / 25 clients ».
- Classement : plus de « 1er sur 6 · +2 sem. » (lu « semestres ») ; la place est déjà dans la médaille / le rond numéroté ; une pastille verte « +2 cette semaine » s'affiche s'il y en a.
- Début du container (`infoContainer`) = premier DIMANCHE APRÈS LE CHARGEMENT DU CONTAINER PRÉCÉDENT (même pays), qu'il y ait eu une ramasse ou non (repli : premier client ramassé, sinon 3 semaines avant le départ). Avec les vraies dates : DKR du 29/11 commence le 01/11 → aujourd'hui « semaine 2 sur 5 » (le DKR du 25/10 commençait le 27/09, 5 semaines aussi). Objectif du dimanche = 100 ÷ 5 = 20.
- Le message violet « Objectif 20 Client par dimanche ! » en haut de l'accueil est un message d'information à part (bandeau.js, réglé par Eric dans Réglages > messages), pas la bannière des objectifs : à mettre à jour s'il ne correspond plus. Calcul vérifié sur les vraies données (lecture seule) ; rendu testé avec faux Firebase. Balayage 74 écrans non relancé.

### 08/11/2026 — Barre du bas : « Objectifs » remplace « Activité » + page de récapitulatif (v3.99.332, objectifs.js, look.js)
> Cobey : « à la place d'Activité (déjà accessible ailleurs), un bouton pour le classement ou les objectifs qui récapitule tout ce qu'on vient de mettre en place : l'objectif du conteneur, le classement… la vision d'un coup sans le défilement » ; « pour chaque profil, en haut de cette page, son objectif à lui, ses objectifs et ses chiffres à lui ». Ok code.
- look.js : 4e bouton de la barre du bas (V2) = 🏆 « Objectifs » (page `s-objectifs`) ; Activité reste accessible par l'horloge de l'accueil (`dep-esp-activite-btn`) ; la barre n'est plus affichée sur l'écran Activité (il a son « Retour »).
- objectifs.js : page `s-objectifs` (créée au premier clic) : 1) « 🎯 TON OBJECTIF » = carte personnelle de la personne connectée (place, euros, « n / objectif clients ramassés », barre + repère, phrase, « +N cette semaine », « pour être dans les temps à la fin de la semaine S : X clients, il t'en manque Y » ; profils administrateurs : simple mention « tu n'apparais pas dans le classement ») ; 2) le container (compteur, barre, rythme, phrase, semaine) ; 3) « 📅 PAR DIMANCHE » : une barre par semaine (S1…SN) avec le trait de l'objectif du dimanche ; 4) le classement complet, toutes les cases visibles, la ligne de la personne connectée entourée de vert ; mise à jour automatique toutes les 3 s tant que la page est ouverte.
- Testé avec faux Firebase (profil Samba) : barre du bas, ouverture de la page, cartes. Les barres « par dimanche » restent à 0 dans mon test (pas de dates de ramasse dans ces données) : à regarder sur les vraies données. Balayage 74 écrans non relancé.

### 08/11/2026 — Pop-up « Nouveauté » : la page Objectifs (v3.99.333, photos.js)
> Cobey : « tu codes et tu mets un pop-up pour expliquer cette nouveauté également » (après l'aperçu de la page Objectifs vue par deux collaborateurs).
- photos.js : nouvelle entrée `page_objectifs` dans NOUVEAUTES (même fenêtre que les autres) : 🏆 « La page Objectifs » — le bouton 🏆 Objectifs remplace Activité ; 3 cartes (Ton objectif ; Le classement ; « Et Activité ? » = l'horloge en haut à droite de l'accueil) ; bouton « 🏆 Voir la page Objectifs » (ouvre la page) + « Plus tard ». Affichée une seule fois par personne (dct_nouveautes_vues/<ID>/page_objectifs), Eric compris, uniquement en nouveau look (la barre du bas n'existe pas en V1). S'enchaîne après les autres nouveautés non vues (photo → objectifs et classement → page Objectifs).
- Testé (faux Firebase) : enchaînement des trois pop-up, « Voir la page » ouvre bien la page Objectifs, plus rien ensuite. Pour le revoir : supprimer `dct_nouveautes_vues/<ID>/page_objectifs`.

### 08/11/2026 — Page Objectifs : barre de la personne à côté de celle de la ramasse + menu « Voir comme » réservé à Eric (v3.99.334, objectifs.js)
> Cobey : « dans le graphique, une barre de la ramasse du dimanche de tout le monde, et une autre à côté pour chaque collaborateur, liée à son profil : il voit ce qu'il a ramassé par rapport à la ramasse de la semaine ; chacun dans son profil voit sa stat » ; « moi j'aimerais un sous-menu pour avoir accès à la fenêtre de chacun, au lieu de me connecter dans leur profil, uniquement pour moi ». Ok code.
- « 📅 PAR DIMANCHE » : par semaine, barre bleue = toute la ramasse, barre verte = ce que la personne a ramené (mêmes règles : clients ramassés, dépôts directs dans la semaine de leur création) ; légende ; trait vert pointillé = son objectif par semaine (objectif perso ÷ nombre de semaines, ex. 30 ÷ 5 = 6) à côté du trait orange de l'objectif du dimanche ; phrase de sa part : « Issyaka a apporté 6 clients sur 15 cette semaine (40 % de la ramasse). Sur tout le container : 6 sur 18 (33 %) » (« Tu as apporté … » pour la personne elle-même).
- Menu « 👁️ Voir comme » (profils administrateurs seulement) en haut de la page : Équipe / chaque collaborateur → la page devient exactement celle de cette personne (carte « Ton objectif », barre verte, ligne marquée 👁️), lecture seule, choix mémorisé sur le téléphone (`dct_obj_voir`) ; les collaborateurs ne voient pas ce menu. Sous-titre « · vue de Issyaka ».
- Testé (faux Firebase) : Eric voit le menu (Équipe + 6 personnes), vue Issyaka puis retour ; Samba n'a pas de menu et voit sa propre stat. Balayage 74 écrans non relancé.

### 08/11/2026 — Page Objectifs : graphique propre + résumé écrit par cas de figure (v3.99.335, objectifs.js)
> Cobey : « le graphique a l'air brouillon : traits partout, l'écriture en bas, tout en paragraphe, pas clair » ; « rester sur des barres verticales » ; « l'idée d'un texte qui explique ce que Issyaka a fait, un petit résumé, c'est pas mal, mais mieux expliqué, mieux écrit » ; « le texte doit vraiment changer pour chaque cas de figure : un panel de phrases selon les semaines, bons ou mauvais résultats… un texte adapté pour chacun ». Ok code.
- Graphique : barres verticales alignées sur une ligne de base, chiffre au-dessus de chaque barre, légende sur une ligne, S1…SN dessous (semaine en cours en vert, à venir grisées) ; plus de traits pointillés ni de colonnes fantômes ; barre bleue = toute la ramasse, barre verte = la personne.
- Résumé écrit en trois lignes (📅 sa part dans la ramasse de la semaine ; 🎯 son objectif de la semaine ; 📦 depuis le début du container), choisies parmi ~115 phrases selon : la semaine (1, 2, 3, 4, dernière), sa part (aucune ramasse / 0 / petite / moyenne / grosse), le résultat par rapport à l'objectif de la semaine (atteint / presque / moyen / faible / zéro) et son rythme sur le container (atteint / en avance / dans les temps / en retard). « Tu… » quand la personne regarde sa page, son prénom quand Eric la regarde (« Voir comme »). Vue « Équipe » : deux lignes (la ramasse de la semaine contre l'objectif du dimanche ; le cumul du container). La phrase ne change que quand les chiffres changent.
- Testé (faux Firebase) : vue Équipe, Issyaka, Boubacar (0 client), Aminata, et Samba sur sa propre page : textes différents et accords corrects (« 1 client »). Balayage 74 écrans non relancé.

### 08/11/2026 — Page Objectifs : onglets « En cours » / « Historique », chargement en grand, bilan d'un container terminé (v3.99.336, objectifs.js)
> Cobey : « le chargement du conteneur n'est pas bien mis en valeur, on voit le 29/11 mais en petit » ; « quand le chargement sera fini, un endroit pour que chacun voie ses statistiques de ce conteneur, tout ce qu'il a fait, et le ranger ; puis l'objectif du prochain conteneur » ; « un côté l'historique, un côté le conteneur en cours, je ne veux pas que tout soit mélangé » ; « moi aussi j'ai une fenêtre pour voir tout ça : chacun leur écran, ça m'évite de me connecter à chaque ». Aperçu validé, ok code.
- Deux onglets en haut de la page : « 🚛 En cours » et « 🗂️ Historique ».
- En cours : grande carte orange « 🚛 CHARGEMENT — Dimanche 29 nov. », compte à rebours (« 21 jours », « demain », « aujourd'hui »), frise des semaines (✓ faites, semaine en cours cerclée de vert, 🏁 au bout) ; dessous, comme avant (Ton objectif, container, par dimanche + résumé, classement). Au chargement, le container passe en « parti » : la page bascule toute seule sur le container suivant (nouvelle semaine 1) et l'ancien entre dans l'historique.
- Historique : containers partis / arrivés / clôturés, du plus récent au plus ancien (nom, semaines, clients, état, et « Ton bilan : 2e sur 6 · 12 clients · 1 480 € » en une ligne), + rappel du container en préparation. Calculé sur les données déjà dans la base : les anciens containers (DKR 20/09 : 96 clients, DKR 25/10 : 79) sont disponibles tout de suite ; pas de « % d'objectif » pour eux (les objectifs perso n'existaient pas).
- Bilan d'un container (toucher une carte) : « ← Historique », chargé le …, « Ton bilan » (place avec médaille, clients, euros, part du container, 3 phrases variées : part / meilleure semaine / classement final), graphique de toutes les semaines (ramasse + la personne), classement final avec photos. Menu « 👁️ Voir comme » (Eric) actif partout : onglets, historique et bilan de n'importe quel collaborateur.
- Testé (faux Firebase) : onglets, historique, bilan vu par Issyaka (Eric), retour. Balayage 74 écrans non relancé.
- INCIDENT : le premier envoi de la v3.99.336 contenait une faute de guillemet dans objectifs.js (ddb4305, page Objectifs et bannières de l'accueil sans effet pendant quelques minutes) ; corrigé dans le commit suivant. Leçon : vérifier la syntaxe AVANT de committer, dans la même commande.

### 08/11/2026 — Correctif : bouton Objectifs qui menait à la page des collectes (v3.99.337, look.js)
> Cobey : « quand je clique sur Objectif, je tombe sur la page des collectes ».
- Cause : le premier envoi de la v3.99.336 (objectifs.js cassé) est resté en cache sur le téléphone sous le même `?v=` que le correctif ; `window.objectifs` n'existait pas et le bouton retombait sur `setNav('home')` (= la page des collectes).
- Corrigé : numéro de version monté (v3.99.337, donc nouveau fichier téléchargé) ; si la page Objectifs n'est pas chargée, le bouton ramène à l'accueil et affiche « ferme puis rouvre l'application » au lieu d'ouvrir les collectes. Règle à retenir : si un fichier chargé par `?v=` a été publié cassé, TOUJOURS monter la version dans le correctif.

### 08/11/2026 — Objectifs : Sénégal seulement (le Mali est exclu) et pas de semaines inventées (v3.99.338, objectifs.js, cloudflare-worker.js v1.12.1)
> Cobey (capture du bilan DKR 20/09 « 3 semaines ») : « on l'a pas fait sur 3 semaines ; tu mélanges les conteneurs du Mali et du Sénégal ; tout ce qui est Mali, on n'a pas besoin de chiffres, on ne met rien ici, on ne compte pas ; les semaines se séparent du conteneur Sénégal à Sénégal ».
- Seuls les containers du Sénégal (`pays` absent ou « SN ») comptent : bannières, classement, page Objectifs (en cours et historique), mémo et notifications (envoyeur v1.12.1 : rien pour un container du Mali). Le début d'un container = le dimanche après le chargement du container SÉNÉGAL précédent.
- Un container sans container Sénégal avant lui dans la base (aujourd'hui le DKR du 20/09, le plus ancien) : on ne sait pas quand sa ramasse a commencé → plus de « 3 semaines » ni de graphique par semaine ; on garde les totaux (clients, euros), le classement final et le bilan par personne, avec une note explicative (`info.incertain`).
- Testé (faux Firebase) : un container Mali ajouté n'apparaît plus dans l'historique ; DKR 20/09 sans semaines ; 17 vérifications de l'envoyeur toujours vertes. À recoller chez Cloudflare : cloudflare-worker.js v1.12.1 (avec la v1.12.0).

### 08/11/2026 — Pop-up « Nouveauté » : tout l'onglet Objectifs, pour tout le monde (v3.99.339, photos.js, objectifs.js)
> Cobey : « pour finir, un message pop-up pour expliquer toutes les nouveautés de l'onglet objectif à tout le monde, et à moi aussi ».
- photos.js : nouvelle annonce `objectifs_tout` « L'onglet Objectifs » (6 cartes : En cours / chargement en grand, Ton objectif, Par dimanche, Le classement, Historique, et « Voir comme » seulement pour les profils administrateurs ; rappel « seuls les clients ramassés comptent, containers du Sénégal ») avec le bouton « 🏆 Voir l'onglet Objectifs » et « Plus tard ». Une seule fois par personne (`dct_nouveautes_vues/<ID>/objectifs_tout`), Eric compris, nouveau look seulement.
- Elle REMPLACE l'ancienne annonce `page_objectifs` (retirée, trop proche) : pas de doublon. Ordre d'enchaînement : photo de profil → « Objectifs et classement » (les bannières) → « L'onglet Objectifs ». Les fenêtres de nouveautés défilent maintenant si elles dépassent l'écran (max 92 % de la hauteur).
- `window.objectifs.admin` exposé. Testé (faux Firebase) : enchaînement des trois pop-up pour Eric (carte « Voir comme » présente), « Voir l'onglet » ouvre la page. Pour la revoir : supprimer `dct_nouveautes_vues/<ID>/objectifs_tout`.

### 08/11/2026 — Historique : le container de septembre retrouve ses statistiques (v3.99.340, objectifs.js)
> Cobey : « le conteneur de septembre, il est marqué qu'on ne sait pas quand a commencé le ramassage, mais on le sait : on a les archives des collectes, donc on devrait avoir les stats ».
- Un container sans container Sénégal avant lui prend maintenant pour début son PREMIER DIMANCHE DE RAMASSE lu dans les archives des collectes (les collectes terminées restent dans `dct/collectes` / `dct/clients` / `dct/dispatch`). DKR 20/09 : collectes du 06/09, 13/09, 19/09 (samedi, rangé en semaine 2) et 20/09 → 3 semaines de ramasse, 96 clients (44 / 30 / 22), avec « ramasse depuis le 06/09 · 3 semaines » dans le bandeau du bilan. Le message « pas de détail par semaine » ne s'affiche plus que si aucune ramasse n'a de date.
- Dates sous S1, S2… (06/09, 13/09, 20/09) dans les graphiques (bilans et onglet En cours) pour pouvoir vérifier. Phrase « C'est en semaine N que Issyaka… » remplacée (élision).
- Testé avec des données proches du réel (faux Firebase) : historique « 3 semaines · 96 clients », bilan vu par Issyaka avec graphique et classement final. NB : si la ramasse de ce container a en fait commencé plus tôt qu'au 06/09 (ex. clients du 02/08 « sans container »), c'est que ces fiches n'ont jamais été rattachées au container dans la base.

### 09/11/2026 — Bannière du dimanche : suit le remplissage de la semaine (inscrits) + titre court + phrases de progression (v3.99.341, objectifs.js)
> Cobey (capture : « 0 / 20 » alors que 9 clients étaient ajoutés) : « la barre du dimanche en cours devrait suivre l'évolution de la semaine, du lundi au samedi, du remplissage de la collecte, même pas encore validé : combien ils en mettent au fur et à mesure de la semaine, pour encourager » ; « des phrases d'encouragement, de progression, un panel » ; « fais attention au titre : on voit « dans… » et des petits points, on ne sait même pas de quoi ça parle ». Ok.
- Du lundi au samedi : la bannière compte les clients INSCRITS dans la collecte de ce dimanche (collecte classique + collecte France du même jour), validés ou non : « 9 / 25 inscrits », barre + trait du rythme de la semaine (1/6 le lundi … 6/6 le samedi). Le dimanche : « ramassés » (validés) puis bilan du soir, inchangés ; le lundi elle repart sur le dimanche suivant. Seule cette bannière suit les inscriptions : container, classement, page Objectifs et notifications ne comptent toujours que les clients ramassés.
- Titre court « 📅 Collecte du 15/11 » (plus de « Dimanche 15 nov. · dans… » coupé) ; « dans 6 jours » / « demain » / « aujourd'hui » dans la pastille à droite de la phrase ; unité écrite à côté du compteur.
- Panel de 54 phrases : moment de la semaine (début lundi-mardi / milieu mercredi-jeudi / fin vendredi-samedi) × situation (aucun inscrit / en retard / dans les temps / en avance / atteint / dépassé) × 3 variantes, avec « · +N aujourd'hui » quand des fiches ont été créées aujourd'hui (`creeLe` / `creeTs`). Phrase stable tant que les chiffres ne changent pas.
- Testé (faux Firebase) : 0, 3, 9, 14, 21 inscrits un lundi (phase « début ») : compteur, pastille, couleur et phrases corrects. Les autres jours de la semaine suivent la même logique (non rejoués un par un). Balayage 74 écrans non relancé.

### 11/11/2026 — Bilan par période + cumul de la caisse + dépenses de la caisse principale + « inscrits cette semaine » (v3.99.342, departs.js v2.22.69, objectifs.js)
> Cobey : « le bilan financier, le rapport financier total, la page est assez brouillon : il faudrait la réorganiser pour que ce soit propre et logique » ; « il y a des dépenses qui se font uniquement via la caisse principale, pas forcément liées au conteneur : il faudrait faire une gestion des dépenses ici également ; pour les objets, jusqu'à ce qu'on définisse, il faudra pouvoir choisir l'objet de la dépense » ; « au niveau des objectifs personnels, il faudrait qu'ils puissent voir leur progression de la semaine en cours : s'ils rajoutent des nouveaux clients, ce ne sont pas des clients ramassés, mais l'évolution de leurs clients de la semaine » ; puis « au bout de 12 ou 24 mois on aura tout le cumul, est-ce que c'est bien ? » → « si je vois chaque mois isolé, j'ai pas le cumul de ma caisse principale ». « Ok code ».
- **Bilan rangé** (`depRenderRapfinBilan`) : 1) carte « Caisse principale — cumul depuis le début » (rentré, sorti, dans la caisse, arrêté au…) TOUJOURS en haut, quel que soit le mois ; 2) menu « Période » (mois en cours par défaut, mois précédents, « Tout ») ; 3) carte Transport des colis de la période (facturé, recettes, dépenses AVEC leur détail camions / containers / caisse principale, bénéfice, taxes prestataire + bénéfice réel, alertes) ; 4) livraison à part ; 5) dépenses de la caisse + formulaire ; bouton Voir les containers. Plus de bloc « Dépenses » en double.
- **Règle de période** : un container compte dans le mois de son `dateDepart` (sans date, ex. dépôt d'attente : seulement dans « Tout ») ; une dépense camion / fixe dans le mois de son `ts` ; une dépense de caisse dans le mois de sa date.
- **Dépenses de la caisse principale** : `dct_finance/caisse/<clé>` = {poste, objet (si « Autre »), montant, date, note, ts, par}. Objet à choisir dans un menu (Loyer, Salaires, Location, Téléphonie, Carburant, Autre + texte libre obligatoire). Entrent dans les dépenses totales et le bénéfice (donc aussi dans la case Bilan du Rapport financier). Suppression → corbeille 30 jours (`_depCorbeille`, restaurable). Direction seulement. Dernier mouvement tient compte de la caisse.
- **Objectif perso** (page Objectifs, y compris « Voir comme ») : carte « 📒 Cette semaine » = clients INSCRITS par la personne depuis lundi (collecte + France), objectif de la semaine = objectif container / nombre de semaines, barre, « +N aujourd'hui ». Dit que ces clients comptent « ramassés » après la collecte de dimanche. Le reste (container, classement) ne compte toujours que les ramassés.
- Testé (faux Firebase, données proches du réel) : mois en cours / 2026-10 / 2026-09 / Tout / 2020-01 ; ajout refusé sans objet pour « Autre » ; ajout 450 € → dépenses et bénéfice mis à jour ; suppression ; carte « Cette semaine » vue par un collaborateur (3 inscrits / objectif 2). NB : le test n'a pas vérifié les rangements mois par mois sur la vraie base ; balayage 74 écrans non relancé.

### 11/11/2026 — Bilan simplifié, objet de dépense libre, cartes en look V2 (v3.99.343, departs.js v2.22.70, look-v2.css)
> Cobey : « avec les détails du mois ça fait trop d'infos sur la page, et c'est pas par mois, c'est plutôt par container : bénéfice et dépenses, ça a moins de sens par mois dans le rapport global » ; « je t'avais dit de ne pas mettre d'objet pour l'instant […] on a acheté un camion […] il faut qu'on puisse prédéfinir nous-mêmes l'objet de la dépense » ; « rend la carte avec le nouveau look, là c'est sobre, ça ressemble à l'ancien look : il faut redynamiser l'application avec ce look partout ». « Ok code ».
- **Retiré** (v3.99.342) : menu Période par mois, carte « cumul » en double, lignes de détail camions / containers / caisse. Le bilan global = UNE carte (facturé, recettes, dépenses en un chiffre, bénéfice, taxes + bénéfice réel, alertes, arrêté au…) ; le détail par container reste dans « Voir les containers ». Livraison à part.
- **Objet libre** : plus de liste Salaires / Loyer / Carburant. Champ « Objet de la dépense » en texte libre (ex. « Achat camion ») avec suggestions des objets déjà utilisés (`<datalist>`) ; `dct_finance/caisse/<clé>` = {objet, montant, date, note, ts, par}. Objet obligatoire. Plus tard on pourra en faire un vrai menu.
- **Look V2** : cartes à dégradé (vert = bilan, bleu = livraison, rouge = dépenses de la caisse), coins arrondis, bénéfice en grosse tuile, champs arrondis (classes `bl-*` dans `tools/gen_look_css.py`, look-v2.css régénéré). V1 inchangé en dehors de la structure simplifiée.
- Le formulaire garde ce qu'on tape si le bilan se redessine. Testé (faux Firebase) : refus sans objet, 2 dépenses « Achat camion » (suggestion unique), totaux dépenses/bénéfice, suppression. Le reste des ~70 écrans en V2 : à faire par groupes (Clients, fiche client, Suivi, Rapport financier d'abord).

### 11/11/2026 — Un seul bénéfice, taxes comprises (v3.99.344, departs.js v2.22.71)
> Cobey : « mets un seul bénéfice, qui inclut les taxes, ça sert à rien de mettre deux fois ».
- Bilan global : la ligne « Taxes prestataire » (si elle existe) puis UN « Bénéfice · après les taxes » (= ancien bénéfice réel). Plus de « Bénéfice réel » séparé. La case « Bilan » du Rapport financier affiche aussi ce bénéfice après taxes. Testé (faux Firebase) : 9 266,36 → 8 766,36 € avec 500 € de taxes.

### 12/11/2026 — Connexions « passe-partout » cachées aux autres (v3.99.345)
> Cobey : « au niveau des notifications activités, enlever pour tout le monde, à part moi, le fait que quand je me connecte en passe-partout dans les autres [profils] ça apparaisse aussi de leur côté : c'est juste pour mes tests ».
- Les lignes de connexion marquées « 🗝️ via passe-partout » ne sont plus ni comptées dans la pastille ni affichées dans l'Activité, sauf sur le profil AD (Eric). NB : les ACTIONS faites sous un profil via le passe-partout restent visibles avec leur mention « via passe-partout » (non demandé, non touché).

### 12/11/2026 — Fûts de 270 L : achat, stock Émerainville, vente, facture — étape 1 (v3.99.346, departs.js v2.22.72)
> Cobey : « DCT achète des fûts de 270 litres à un commerçant pour les revendre. Une dépense dans la caisse principale pour chaque fût acheté […] un nouveau stockage Émerainville […] une case dans l'accueil pour enregistrer un client à qui on a vendu un fût […] prix libre à chaque client […] on prend une partie de l'argent au dépôt du fût, le reste à la collecte, ou jusqu'à l'arrivée du container […] sur sa facture : achat d'un fût, additionné au prix du transport ; ne pas mentionner l'achat aux commerçants » ; « tout est lié : l'argent des fûts vient de la caisse principale et revient dans le container ». « Ok ».
- **Achat** : dans Bilan › Dépenses de la caisse principale, champ « Nombre de fûts » (laisser vide pour une autre dépense ; objet « Achat de fûts » proposé si laissé vide). Le montant entre dans les dépenses/bénéfice comme toute dépense de caisse ; `dct_finance/caisse/<clé>.futs = N`. Direction seulement (Eric, Issyaka, Abdoulaye).
- **Stock Émerainville** = fûts achetés − fûts vendus, calculé (aucune double saisie). Visible dans une 3e carte de la case Stockage et sur la nouvelle case **FÛTS** de l'accueil (direction + Aminata ; clé de case `futs`).
- **Vente** (écran Fûts › « + Vendre un fût ») : nom, téléphone, nombre, PRIX LIBRE par fût, « payé maintenant » facultatif + mode. Crée une vraie fiche au Dépôt d'attente (`dct_depot`) avec la ligne « Achat d'un fût 270 L » (prix = nb × prix) et le versement éventuel, puis ouvre sa facture : le reste se paie en versements, comme tout colis. Le prix d'achat au commerçant n'apparaît jamais côté client. Les fûts que des clients EXPÉDIENT comme colis ne sont pas comptés (reconnaissance par le nom exact de la ligne).
- Fil d'activité : « a vendu N fûts à … » visible de ceux qui ont la case Fûts.
- **Reste à faire (étape 2)** : « Basculer » la fiche dans une collecte pour la ramasse (aujourd'hui la fiche reste au Dépôt d'attente et peut être déplacée vers un container) ; ligne « fût » à confirmer sur la facture imprimée ; fiche client : indication « Fût 270 L » à part du transport.
- Testé (faux Firebase) : achat 40 fûts / 1 200 € ; vente 2 × 35 € avec 30 € versés → fiche 70 €, reste 40 €, stock 40 → 38 ; facture ouverte ; compteurs de l'accueil et du Stockage.

### 12/11/2026 — Fût : prix fixe de 35 €, choix de 1 à 3 fûts (v3.99.347, departs.js v2.22.73)
> Cobey : « le fût de 270 litres sera toujours facturé à 35 € […] quand on crée un client via l'espace fût, on pourra sélectionner un fût, deux fûts ou trois fûts qui seront de 35 € et qui s'afficheront sur la [facture] » (message coupé).
- Plus de champ prix : `DEP_PRIX_FUT = 35`. Menu « 1 fût / 2 fûts / 3 fûts », total calculé (35 / 70 / 105 €), ligne « Achat d'un fût 270 L » × N sur la facture. Testé : 2 fûts → 70 €, 30 € versés, reste 40 €.

### 13/11/2026 — Fûts : vente impossible sans stock (v3.99.348, departs.js v2.22.74)
> Cobey : « on ne peut vendre des fûts uniquement s'il y en a en stock à Émerainville. S'il n'y a pas de stock, la vente est impossible. Est-ce que c'est mis en place ? » (non : seul un avertissement existait).
- Stock 0 : le bouton « + Vendre un fût » est grisé avec le message « Stock vide… », et l'écran de vente refuse de s'ouvrir. Le menu 1/2/3 fûts grise les quantités supérieures au stock. À l'enregistrement, une vente dépassant le stock est refusée (« Il ne reste que N fût(s) »). Testé : stock 0 refusé ; stock 2 → 3 fûts refusé, 2 fûts accepté.
- Limite connue : le contrôle se fait sur le téléphone ; deux ventes simultanées du dernier fût par deux personnes pourraient passer toutes les deux.

### 13/11/2026 — Fûts : écrans au look V2 (v3.99.349, departs.js v2.22.75, look-v2.css)
> Cobey : « j'ai vu que tu as mis l'interface dans Fût dans l'ancien look, avec une carte de l'ancien look ».
- Écran Fûts : carte stock bleue (gros chiffre), clients en carte verte (payé) ou orange (reste dû), achats en carte rouge ; formulaire de vente dans une carte arrondie à champs arrondis ; carte « Émerainville · fûts » du Stockage assortie (classes `ft-*` dans `tools/gen_look_css.py`). Les autres cartes du Stockage (Mitry, Dépôt Dakar) restent en V1 : elles font partie du chantier « V2 partout ».

### 13/11/2026 — Dépense de caisse : formulaire clair, objet en menu (v3.99.350, departs.js v2.22.76)
> Cobey (capture) : « un peu brouillon, on ne sait pas où on rentre quelle dépense, quel objet […] des menus déroulants avec comme objet fût déjà, et pour le reste […] l'objet doit être écrit et saisi après, mais avec une certaine logique ».
- Formulaire en 3 étapes avec une étiquette au-dessus de chaque champ (plus de simples textes grisés) : 1. Objet (menu), 2. Montant, 3. Date, puis Note facultative.
- Menu « Objet » : « Choisir l'objet… » / « 🛢️ Achat de fûts » / les objets déjà écrits avant (ex. « Achat barigo », sans doublon) / « ✏️ Autre objet (à écrire)… ». « Achat de fûts » fait apparaître « Combien de fûts achète-t-on ? » (obligatoire) ; « Autre objet » fait apparaître « Quel objet ? (à écrire) » (obligatoire). Aucun objet ne se saisit sans choix.
- Testé (faux Firebase) : refus sans objet, refus fûts sans nombre, refus « autre » sans texte, enregistrement fûts (5 / 175 €), « Achat barigo » écrit puis réutilisé depuis le menu, pas de doublon « Achat de fûts ».

### 13/11/2026 — Dépenses de caisse : bouton en haut, 5 dernières, liste complète à part (v3.99.351, departs.js v2.22.77)
> Cobey : « les dépenses ne devraient pas s'afficher comme ça : imagine au fil de l'année il y a beaucoup de dépenses, on va devoir voir toutes les dépenses et aller en bas pour mettre une nouvelle dépense, c'est mal conçu ».
- Dans le Bilan : bouton « + Nouvelle dépense » EN HAUT de la carte (le formulaire est replié, il s'ouvre au clic et se referme après l'enregistrement), puis « Les 5 dernières » dépenses, puis « Voir toutes les dépenses (N) ».
- Nouvel écran « Dépenses de la caisse » : toutes les dépenses rangées par mois (total du mois), total général, recherche (objet, note, personne), suppression possible. Se met à jour tout seul.
- Testé (faux Firebase) : 8 dépenses sur 2 mois → carte = 5 dernières + bouton ; liste = Novembre (260 €) / Octobre (100 €) ; recherche « depense 3 » → 1 ligne ; formulaire replié par défaut et après chaque enregistrement.

### 13/11/2026 — Fûts, étape 2 : basculer le client dans une collecte (v3.99.352, departs.js v2.22.78)
> Cobey : « on le basculera dans une collecte pour le prochain chargement […] que tout soit logique depuis la dépense jusqu'au client mis dans le conteneur et jusqu'à sa ramasse ». « Ok fais l'étape 2 des fûts ».
- Écran Fûts : chaque client encore « En attente au dépôt » a un bouton **« 📅 Basculer dans une collecte »** → fenêtre avec la liste des collectes non terminées (à venir / en cours) → « Basculer ».
- La fiche quitte le Dépôt d'attente (`dct_depot`) et devient un client de la collecte choisie (`dct/clients/<collecte>/<id>`, non affecté à un camion, prêt pour le dispatch) avec TOUT ce qu'elle porte : prix, ligne « Achat d'un fût 270 L », versements déjà reçus, auteur de la vente. Elle garde une trace `futBascule` {de, le, par}. Fil d'activité : « a basculé X (fût) dans la collecte du … ».
- La carte du client affiche ensuite « En collecte du Dimanche 22 novembre 2026 » ; le stock ne bouge pas (le fût reste compté vendu). La suite du parcours (dispatch → ramasse → container) est celle de n'importe quel client de collecte.
- Testé (faux Firebase) : achat 10 fûts, vente 2 fûts (70 €, 30 € versés), bascule sans choix refusée, bascule dans la collecte du 22/11 : dépôt vidé, fiche présente dans la collecte avec prix 70 € et versement 30 €.
- Non testé : le dispatch / la validation de ramasse d'un client fût (même code que les autres clients) et l'impression de la facture avec la ligne fût.

### 13/11/2026 — Fûts : « chez le client » et « au dépôt » séparés (v3.99.354, departs.js v2.22.80)
> Cobey : « en vrai, c'est pas en attente au dépôt : le fût est chez le client, le temps qu'il le ramasse, le remplisse, et une fois que le client dit qu'il est prêt, c'est là qu'on bascule dans une collecte » ; « il doit y avoir un côté où il y a les barils dans le dépôt et un côté où les barils sont chez le client ».
- Écran Fûts : une carte à DEUX côtés — « 🏢 Au dépôt » (stock Émerainville, fûts achetés − vendus) et « 🏠 Chez les clients » (fûts vendus dont la fiche n'est pas encore basculée, avec le nombre de clients) — puis la liste « Chez les clients » (bouton « ✅ Le client est prêt : basculer dans une collecte ») et « Basculés en collecte ou partis ».
- Libellé « Fût chez le client » (plus « en attente au dépôt »). Ces fiches ne comptent plus parmi les clients « en attente à Mitry » (case Stockage, liste du Dépôt d'attente) : leur argent reste dans le bilan. Reconnues par la ligne « Achat d'un fût 270 L » d'une fiche au Dépôt d'attente.
- Accueil et Stockage : « N au dépôt / M chez les clients ».
- Testé (faux Firebase) : après une vente de 2 fûts, Mitry reste à 0, la carte montre 8 au dépôt / 2 chez 1 client ; après la bascule : 0 chez les clients, 1 client dans « Basculés ».

### 13/11/2026 — Fûts : date de dépôt chez le client + adresse saisie sur place (v3.99.355, departs.js v2.22.81)
> Cobey : « est-ce qu'il y aura bien la date à laquelle le fût a été déposé chez le client ? […] Abdoulaye va aller chez le client, c'est là-bas qu'il enregistre, je pense ».
- Formulaire de vente (pensé pour être rempli chez le client, sur téléphone) : ajout de l'adresse, du code postal, de la ville et de la « date du dépôt du fût chez le client » (aujourd'hui par défaut, modifiable). Adresse / CP facultatifs à la vente, utiles pour la ramasse.
- Carte du client : « Fût chez le client depuis le 10/11/2026 (2 j) », « Enregistré par … · 93100 Montreuil ». Après bascule : « Déposé chez lui le … ». La date (`futDepose`) suit la fiche dans la collecte.
- À la bascule, un message rappelle de compléter l'adresse si elle manque (nécessaire au dispatch par département / à la carte).
- Testé (faux Firebase) : dépôt daté du 10/11 → « depuis le 10/11/2026 (2 j) », adresse reprise dans la fiche collecte.

### 13/11/2026 — Fûts : même fiche qu'un client de collecte + photo des fûts déposés (v3.99.357, departs.js v2.22.83)
> Cobey : « il devra enregistrer le client avec les mêmes informations que lorsque l'on enregistre un client pour une collecte, comme ça ça fera tout le suivi exactement jusqu'au conteneur » ; « il faudra qu'il prenne également une photo lorsqu'il dépose les colis chez le client : une photo des fûts qu'il aura mis à disposition du client ».
- Formulaire « Vendre un fût » = mêmes champs que l'inscription d'un client : civilité, prénom, nom, téléphone, 2e numéro, adresse, infos complémentaires, code postal, ville, destinataire à Dakar (nom, 2 numéros), livraison (non / oui + ville + quartier + prix), note ; plus le nombre de fûts (1 à 3, 35 € le fût), la date de dépôt et le montant payé maintenant. Le tout est repris dans la fiche, donc dans la fiche de collecte à la bascule.
- **Photo obligatoire** (1 à 5 photos, comme le dépôt direct) des fûts mis à disposition du client : sans photo, l'enregistrement est refusé ; stockée dans `dct_photos_colis/<id>` comme les autres colis.
- Testé (faux Firebase) : vente refusée sans photo, acceptée avec ; après bascule la fiche de collecte contient civilité, 2e numéro, infos, destinataire, livraison (Medina, 10 €) et `aPhotoColis`.
- Non testé : la prise de photo réelle sur téléphone (appareil photo) — même composant que le dépôt direct.

### 13/11/2026 — Case Fûts déplacée à côté de l'inscription au dépôt (v3.99.358, departs.js v2.22.84)
> Cobey : « je trouve que la case fût est un peu mal placée, peux-tu la mettre ailleurs ? »
- Ordre de l'accueil : … Collecte › France › Inscription au dépôt › **Fûts** › Devis … (elle suivait Stockage, avant Client). Raison : c'est une case où l'on inscrit un client, comme l'inscription au dépôt. Aucun autre changement.

### 13/11/2026 — Icône de la case Fûts assortie aux autres (v3.99.359, look-v2.css)
> Cobey : « le symbole de la case fût n'a rien à voir avec les autres ».
- En V2, chaque case a une icône dessinée (masque SVG dans `tools/gen_look_css.py`, `ICONS`) dans une pastille colorée ; la case Fûts avait gardé l'émoji 🛢️. Ajout d'une icône de tonneau (trait blanc, pastille bleue, comme France / Devis). Vérifié sur capture de l'accueil. V1 inchangé (émoji comme les autres cases en V1).

### 13/11/2026 — Fûts : validation avant l'enregistrement + champs date qui ne dépassent plus (v3.99.360, departs.js v2.22.85, look-v2.css)
> Cobey (capture) : « pour le paiement des fûts je vois qu'il n'y a pas de validation. Dans les versements des colis, des livraisons, des frais de déplacement il y a toujours une validation : on entre le prix, on choisit chèque ou espèces, et après on valide » ; « la case des dates est mal agencée aussi, ça dépasse ».
- « Enregistrer la vente » ouvre maintenant la même fenêtre de confirmation que les versements (`modal-dep-vers-confirm`) : « Enregistrer la vente de 2 fûts (70 €) à … avec un versement de 30 € par Espèces ? » (ou « Aucun versement pour l'instant »). Rien n'est écrit avant « Confirmer » (fiche, photos, versement). Les contrôles (nom, nombre, stock, mode de paiement si montant, photo) se font avant d'ouvrir la fenêtre.
- Champs date (vente de fût, dépense de caisse) : plus de débordement hors de la carte sur iPhone (`max-width:100%`, apparence native retirée en V2 pour tous les `input[type=date]`).
- Testé (faux Firebase) : fenêtre ouverte avec le bon texte, 0 fiche avant confirmation, 1 après ; largeur du champ date à l'intérieur de sa carte (35..365 dans 16..384).

### 13/11/2026 — Fûts : achat acté à chaque remise + acompte sur le transport (v3.99.361, departs.js v2.22.86)
> Cobey : « dans tous les cas, l'achat du fût doit être acté à chaque remise du fût. Il se peut aussi, et il se doit, que DCT encaisse une partie du frais de transport : il faut un espace pour enregistrer cet acompte, ou ce premier versement, et dans tous les cas ça sera déduit du prix total » ; « ce qui diffère [d'une inscription normale], c'est qu'il y a un encaissement dans l'inscription ».
- Formulaire de vente : section « Paiement à la remise du fût » = 1) « Achat du fût payé » (proposé automatiquement au prix total des fûts, 35 € × nombre, modifiable) + mode espèces / virement ; 2) « Acompte sur le frais de transport » (facultatif) + son propre mode. Chaque montant > 0 exige son mode.
- La fenêtre de confirmation liste les deux encaissements et le total encaissé. Ils deviennent deux versements de la fiche (`nature: 'fut'` et `nature: 'acompteTransport'` avec `estAcompte`), donc déduits du prix total sur la facture et repris à la bascule dans la collecte.
- Limite connue : tant que le prix du transport n'est pas ajouté à la fiche, la facture ne porte que les fûts (ex. 70 €) ; un acompte de 20 € fait donc afficher 90 € payés pour 70 € (« trop perçu » dans les compteurs du Bilan) jusqu'à la validation du colis en collecte, où le prix du transport s'ajoute. Essayé avec « prix à définir » : cela masque le prix du fût sur la facture, donc non retenu.
- Testé (faux Firebase) : montant d'achat proposé 70 € pour 2 fûts ; acompte sans mode refusé ; texte de confirmation ; deux versements enregistrés (70 € espèces + 20 € virement).

### 13/11/2026 — Fûts : le fût + les colis envoyés préparent la facture (v3.99.362, departs.js v2.22.87)
> Cobey : « Donc comment ça doit se passer ? Ils doivent enregistrer le fût, choisir le type de colis qu'ils envoient comme on fait actuellement lors d'une collecte, et une fois qu'on enregistre, passer à une facturation » ; « il choisit le fût et il choisit le colis envoyé : ça peut être des colis, des fûts ou autre. Comme ça ça prépare la facture ».
- Le formulaire « Vendre un fût » reprend l'éditeur « Colis envoyés » de l'inscription (catalogue Prix articles, quantité, prix, lot) sous le choix du nombre de fûts. La fiche = ligne « Achat d'un fût 270 L » (35 € × N) + les colis choisis ; le total affiché est « fûts + colis ». Seule la ligne « Achat d'un fût 270 L » compte dans le stock : les fûts ou colis envoyés par le client n'y touchent pas.
- Paiement à la remise : « Achat du fût payé » (proposé = prix des fûts) et « Acompte sur le frais de transport » ; ils sont déduits du prix total (fûts + colis). Refus si les versements dépassent ce total (« ajoutez les colis envoyés ou corrigez l'acompte ») : plus de trop-perçu. La fenêtre de confirmation résume la vente et annonce que la facture s'ouvre ensuite, ce qui est le cas.
- Correction : la description de la fiche est construite à partir des lignes (sinon les colis ajoutés étaient écrasés par la ligne fût).
- Testé (faux Firebase) : 2 fûts + 2 cartons à 50 € → total 170 € ; acompte 500 € refusé ; 70 € espèces + 20 € virement → facture « Partiellement payé », 90 € payés, 80 € restants.
- Remplace la « limite connue » de l'entrée précédente (acompte supérieur au prix) : elle ne se produit plus.

### 13/11/2026 — Fûts : fiche client sans paiement, paiements sur la facture (fût / colis), boutons retour corrigés (v3.99.364, departs.js v2.22.90)
> Cobey : « attention, les boutons retour entre la facture et la fiche client ne sont pas bons : « ← Départ », c'est pas bon, chaque bouton retour doit revenir à sa page précédente » ; « pas besoin de mettre à compte » ; « pas besoin de faire la confirmation du paiement, ça fait doublon avec la facture : dans la fiche client on met le nombre de fûts et on enregistre l'information, et après, vers la facture, c'est là qu'on enregistre le montant payé espèces / virement du fût, plus une deuxième case pour les montants des colis payés ou pas ».
- **Formulaire de vente** : plus de paiement, plus d'acompte, plus de fenêtre de confirmation. Il enregistre la fiche (fûts, colis, photo, infos client) puis ouvre la fiche client, puis la facture.
- **Facture d'un fût** : encadré « Paiements par poste » : « Achat du fût » (total / payé / reste) et « Colis » (idem), puis le versement habituel (montant, espèces ou virement, confirmation de la facture) avec un choix « Ce versement concerne : Achat du fût / Colis ». Chaque versement garde sa nature (`nature: 'fut' | 'colis'`), affichée dans la liste des versements. Poste du fût proposé par défaut tant qu'il n'est pas soldé.
- **Boutons retour** : la facture d'un fût porte « ← Fiche client » ; la fiche client a un bouton « 🧾 Facture et paiements » (à la place de Versement / Acompte) et revient à l'écran Fûts. Le formulaire d'inscription sort de la pile de navigation après l'enregistrement : on ne revient plus sur un formulaire déjà enregistré. La carte d'un client dans l'écran Fûts ouvre sa fiche (plus la facture).
- Hors fûts : le libellé « ← Départ » de la facture des autres parcours (dépôt direct, collecte…) n'est PAS modifié ici ; il faut me dire d'où l'on vient pour corriger les autres cas.
- Testé (faux Firebase) : formulaire sans champ de paiement ; enregistrement → facture avec « ← Fiche client » ; clic retour → fiche client ; retour de la fiche → écran précédent ; « Facture et paiements » → facture ; versement 70 € fût (espèces) puis 20 € colis (virement) → postes « fût soldé » / « colis reste 80 € ».

### 13/11/2026 — Fûts : le numéro retrouve le client, l'adresse s'autocomplète, le code postal retrouve la ville (v3.99.365, departs.js v2.22.91)
> Cobey : « n'oublie pas, quand on rentre les adresses, que ce soit prédéfini : si on met un numéro ça retrouve le client, si on met un code postal ça retrouve la ville, comme on avait fait pour les inscriptions de clients dans les collectes ».
- Le formulaire « Vendre un fût » branche les mêmes aides que l'inscription d'un client (fonctions de la section 12bis, préfixe `ft`) : taper le début d'un nom, prénom ou numéro propose les contacts du carnet (un clic remplit tous les champs, civilité comprise) ; l'adresse se complète en tapant (Base Adresse Nationale) et remplit aussi code postal et ville ; un code postal à 5 chiffres retrouve la ville (et inversement).
- Au passage : choisir un contact dans les suggestions du dépôt direct reprend aussi sa civilité.
- Testé (faux Firebase) : numéro 777806515 → suggestion « Germaine Nopa, Mitry mory », un clic remplit prénom, nom, numéro, adresse, code postal, ville. Non testé ici (pas d'accès réseau aux API data.gouv.fr) : l'autocomplétion d'adresse et le code postal → ville ; ce sont les mêmes fonctions que les autres formulaires. France seulement, comme eux.

### 13/11/2026 — Fûts : nombre de fûts libre (− / + ou saisie), plus de limite à 3 (v3.99.366, departs.js v2.22.92)
> Cobey : « le nombre d'ajouts de fûts est limité à 3, comment on fait si un client veut 5 fûts ? Il faut que tu fasses un autre système ».
- Le menu 1 / 2 / 3 est remplacé par un compteur : boutons « − » et « + » (gros, pour le téléphone) et saisie directe du nombre. Aucune limite fixe : seul le stock plafonne (« 5 fûts en stock à Émerainville » affiché sous le compteur ; « + » s'arrête au stock avec un message, une saisie au-delà est refusée à l'enregistrement). Total = 35 € × nombre.
- Testé (faux Firebase) : 4 clics « + » → 5 fûts / 175 € ; « − » → 4 ; saisie 7 → 245 € ; « + » bloqué au stock de 5 ; vente de 5 fûts → fiche 175 €, ligne « Achat d'un fût 270 L » × 5 ; stock à 0 → nouvelle vente refusée.

### 13/11/2026 — Fûts : bouton « Retour aux fûts » sur l'écran Documents (v3.99.367, departs.js v2.22.93)
> Cobey (capture de l'écran Documents) : « une fois qu'on a fini d'enregistrer le client, on a cette fenêtre-là. On devrait aussi avoir un bouton pour revenir sur la page de l'espace des fûts ».
- Écran Documents (après validation de la facture) : pour une fiche fût, bouton « 🛢️ Retour aux fûts » (ouvre l'écran Fûts) à la place de « Retour à la tournée » ; titre « Fût enregistré » au lieu de « Collecte validée ». Les autres parcours sont inchangés.
- Testé (faux Firebase) : vente → versement → validation de la facture → écran Documents : titre « Fût enregistré », bouton fûts visible, bouton tournée masqué, clic → écran Fûts.

### 13/11/2026 — Vérification fût → collecte → validation + correction des photos (v3.99.368, departs.js v2.22.94)
> Cobey : « vérifie bien si c'est bon et tu peux coder après » (client fût basculé dans une collecte, déjà facturé avant d'être mis sur un camion).
- Vérifié (faux Firebase) : fût basculé + affecté à un camion → l'écran « Valider » de la collecte reprend la ligne « Achat d'un fût 270 L » et les colis (2 × 35 € + 2 × 50 €) et la fiche garde ses versements (70 € nature « fût »).
- **Défaut trouvé et corrigé** : les photos des fûts déposés (`dct_photos_colis/<id>`) restaient sous l'ancien identifiant du dépôt ; après la bascule l'écran Valider affichait « 0/5 photos ». La bascule déplace maintenant les photos vers le nouvel identifiant (1/5 photo après correction).

### 13/11/2026 — Fûts, étape 1 : achats par lots (type, prix d'achat, quantité) et choix du lot à la vente (v3.99.369, departs.js v2.22.95)
> Cobey : « quand on saisit l'achat de fût, on met le prix à l'unité : fût de 270 litres, prix à l'unité 17 €, quantité 20. Dans le choix des fûts lors de l'inscription client, je pourrais choisir le type disponible, avec son prix d'achat à 17 € ; si plus tard il y a un autre fût de 270 litres acheté 18 €, je le verrai aussi » ; « un client pourra prendre des fûts de lots différents selon les disponibilités » ; « le fût sera toujours vendu à 35 €, peu importe le prix d'achat » ; « si une dépense a été faite dans la caisse principale, il ne faut pas qu'elle soit remise dans un container ».
- **Achat** (Bilan › Dépenses de la caisse › Achat de fûts) : type (« Fût 270 L », suggestions des types déjà achetés), prix d'achat à l'unité, quantité ; le montant de la dépense est calculé (17 € × 20 = 340 €) et non saisi. Stocké dans la ligne de caisse : `futs` (quantité), `futType`, `futPu`. Les achats d'avant (sans prix unitaire) prennent montant ÷ quantité.
- **Lots** : chaque achat est un lot ; le stock se lit lot par lot sur l'écran Fûts (« Fût 270 L · lot du 10/11/2026 · acheté 17 € : 3 / 3 »). Le prix d'achat est visible de la direction seulement ; les autres voient « lot du … ».
- **Vente** : le formulaire propose chaque lot disponible avec son compteur − / + plafonné au reste du lot (le premier lot reçoit 1 fût d'office) ; plusieurs lots possibles pour un même client ; prix 35 € inchangé. Le lot de chaque vente est noté sur la fiche (`futLots`) et conservé à la modification de la fiche et à la bascule. Les ventes d'avant (sans lot) sont imputées aux lots les plus anciens. Stock revérifié lot par lot à l'enregistrement.
- **Suppression** d'un achat refusée si son lot est déjà entamé.
- Testé (faux Firebase) : achat sans prix refusé ; 3 × 17 € (51 €) et 2 × 18 € (36 €) ; vente de 5 fûts sur les deux lots (3 + 2) = 175 € ; stock 0/3 et 0/2 ; suppression du lot 17 € refusée.
- Reste à faire dans l'ordre convenu : 2) livraison de fûts (camions, dispatch, stock réservé à l'inscription), 3) rattachement au prochain container + message « Départ de Mitry », 4) ligne « Fûts » du Rapport financier (information seulement, sans double comptage), 5) présentation des prix détaillés.

### 13/11/2026 — Fûts, étape 2 : livraisons de fûts (camions, dispatch, carte, dépenses) — v3.99.370, departs.js v2.22.98, objectifs.js
> Cobey : « pour les fûts, on reprend le même système que les collectes, mais pour livrer les fûts : un système de dispatch avec les dépenses, la carte. On inscrit d'abord le client, on l'organise à dispatch et on valide ; quand on arrive chez lui, on valide la facture, les paiements et on prend les photos » ; « un système de création de camions avec les noms, prénoms, exactement tout pareil que la collecte, mais au lieu de ramasser on dépose : ce serait des livraisons » ; « le stock se diminue à l'inscription » ; « il y a toujours un container prévu à l'encaissement, obligatoire » ; « le bouton basculer dans une collecte doit toujours être présent » ; « Isaka, Abdoulaye, Aminata et moi pouvons organiser les livraisons ».
- **Une livraison = une collecte de type `futs`** (`collectes[].type = 'futs'`) : on reprend TOUT l'écran de collecte (camions DCT / externes avec nom et prénom, dispatch, carte, dépenses de tournée, validation à l'arrivée, facture, paiements, photos). Elle est exclue de toutes les listes de collectes du dimanche, du suivi, de l'archive, du bandeau « collecte du dimanche » et des objectifs (helper `colsN()` dans dct-app.html ; `valides()` d'objectifs.js ignore les livraisons : déposer n'est pas ramasser).
- **Écran Fûts** : « 🚚 Livraisons de fûts » (créer avec une date, liste avec clients / fûts / livrés, ouvrir) ; listes « À livrer » (inscrit, pas encore déposé), « Chez les clients » (livré), « Basculés en collecte ou partis ». Stock au dépôt = acheté − inscrit (réservé dès l'inscription) ; tuile « chez les clients » = fûts livrés.
- **Inscription** (« + Inscrire un client fût », depuis l'écran Fûts ou dans la livraison) : mêmes informations qu'un client de collecte + choix de la livraison + lots ; plus de photo ni de paiement à l'inscription (ils se font à la livraison). La fiche est un client de la livraison, non affecté à un camion.
- **Livraison chez le client** : on valide comme une collecte (écran Valider : photos obligatoires, **container obligatoire, proposé d'office : le prochain prévu**), puis la facture avec « Paiements par poste » (fût / colis). L'argent encaissé est donc rattaché au container choisi et compte dans ses recettes.
- **Basculer dans une collecte** : toujours présent pour un client livré ; la fiche quitte la livraison (client + camion) et devient client d'une collecte normale, avec son container, ses versements, ses lots et ses photos ; un fût n'est jamais compté deux fois. Les anciennes fiches du dépôt d'attente gardent leur bouton.
- Testé (faux Firebase) : achat 6 × 17 € ; inscription refusée sans livraison ; création de la livraison du 20/11 (n'apparaît pas dans la liste des collectes) ; inscription (2 fûts + 2 cartons = 170 €, lot noté) ; camion ; validation (container DKR 22/11 proposé) ; facture ; paiement 70 € fût ; recettes du bilan 33 764 → 33 834 € et inchangées après la bascule ; bascule : fiche absente de la livraison et du camion, présente dans la collecte avec son container et son versement.
- À faire ensuite : 3) message « Départ de Mitry » (clients fûts pas dans le container → container suivant), 4) ligne « Fûts » du Rapport financier, 5) détail des prix sur la carte du client.

### 13/11/2026 — Fûts, étapes 3, 4 et 5 : Départ de Mitry, ligne « Fûts » du Rapport financier, détail des prix (v3.99.372, departs.js v2.22.100, look-v2.css)
> Cobey : « le chauffeur DCT récupère l'argent : il va dans le prochain container prévu ; si le client n'est pas prêt et n'a pas été mis dans une collecte, quand le container passe à Parti de Mitry, celui qui appuie sur le bouton reçoit un message : tel nombre de clients n'ont pas été mis dans le container, ils seront automatiquement mis dans le container suivant » ; « dans le rapport financier, pour chaque container, une ligne du nombre de fûts vendus avec les dépenses et le bénéfice : combien on en a vendu, pour combien, et l'écart » ; « pas de double comptage » ; « la présentation des tarifs comme pour les collectes et les dispatchs, avec une vue des prix détaillés selon l'objet ».
- **Étape 3 — Départ de Mitry** : au moment de valider l'étape « Départ de Mitry » (Suivi transport du container), si des clients fûts rattachés à ce container sont encore « à livrer » ou « chez le client » (pas basculés dans une collecte), une confirmation les liste et annonce leur passage automatique, avec leur argent, dans le **container suivant** (Sénégal, en préparation, qui part après). Confirmer les déplace (`departId`) et valide l'étape. S'il n'y a **aucun container suivant**, l'étape est bloquée avec un message (« créez-en un avant de valider le départ ») : le container obligatoire reste la règle.
- **Étape 4 — Rapport financier** : dans le détail de chaque container (Sénégal) un encadré « 🛢️ Fûts vendus dans ce container » (nombre et clients, vendus pour 35 € × N, achetés d'après le prix d'achat des lots, écart) et, sur la carte de la liste des containers, une ligne « 🛢️ 2 fûts vendus · 70 € · achetés 34 € · écart 36 € ». **Information seulement** : rien ne s'ajoute aux dépenses ni aux recettes du container (les ventes y sont déjà ; l'achat est une dépense de la caisse principale). Les ventes sans lot connu utilisent le prix d'achat moyen.
- **Étape 5 — présentation** : la carte d'un client fût (écran Fûts) affiche, en nouveau look, une ligne par objet (🛢️ Achat du fût × N, 📦 colis, 🚚 livraison) avec son prix, puis le bloc TOTAL / PAYÉ / RESTE du dispatch ; l'ancien « Total / Reste » reste en V1.
- Testé (faux Firebase) : bloc et ligne du Rapport financier (2 fûts, 70 € vendus, 34 € d'achat, écart 36 €) ; Départ de Mitry sans container suivant → bloqué, étape non faite ; avec un container suivant → message correct, client déplacé vers « Chargement DKR 2 », étape faite ; carte en nouveau look avec lignes et total (capture).
- Plan de la demande entièrement réalisé : achat par lots (v3.99.369), livraisons de fûts (v3.99.370), étapes 3 à 5 (cette version). Non testé en réel : camions et carte avec de vrais chauffeurs, anciennes fiches de test du dépôt d'attente.

### 13/11/2026 — Fûts : Sénégal seulement, pas le Mali (v3.99.373, departs.js v2.22.101)
> Cobey : « on parle bien des conteneurs uniquement Sénégal, pas pour le Mali ».
- Les fiches de fûts portent `paysDestination: 'SN'` : l'écran Valider de la livraison ne propose que des containers du Sénégal. Le message de « Départ de Mitry » et le passage au container suivant ne s'appliquent qu'aux containers du Sénégal (le container suivant est cherché parmi les départs Sénégal) ; l'encadré et la ligne « Fûts » du Rapport financier ne s'affichent jamais pour un container du Mali. Re-testé : mêmes résultats sur le container Sénégal.

### 13/11/2026 — Livraison de fûts : cartes des collaborateurs en clients / fûts, bénéfice de la livraison, carte Fûts du Bilan (v3.99.374, departs.js v2.22.102)
> Cobey : « quand je crée un dispatch de fût je vois tous les noms des collaborateurs avec le prix : dans la logique de la livraison ça indiquerait le nombre de clients que chaque collaborateur a inscrit pour l'achat d'un fût » ; « ne devrait-on pas marquer le montant de la dépense déduit de la vente pour avoir un bénéfice réel ? — je parlais par rapport au dispatch en cours ». « Ok code ».
- **Cartes des collaborateurs** (onglet Clients d'une livraison) : « 7 fûts » en gros et « 3 clients inscrits » dessous, au lieu des euros. Collectes du dimanche inchangées.
- **Onglet Dispatch d'une livraison** : encadré « 🛢️ Bénéfice de cette livraison » sous le suivi financier : fûts vendus (nombre, 35 € l'un), moins leur prix d'achat (lot de chaque fût), moins les dépenses de tournée des camions de cette livraison = bénéfice réel (vert / rouge). Information seulement (les colis et le transport ne comptent pas ici ; rien ne s'ajoute deux fois ailleurs).
- **Bilan** : carte « 🛢️ Fûts — bénéfice réel (information) » : fûts vendus et montant, prix d'achat de ces fûts, bénéfice réel des fûts, fûts encore en stock avec l'argent déjà dépensé dessus ; explique pourquoi le bénéfice global paraît plus bas tant que le stock n'est pas vendu.
- Testé (faux Firebase) : cartes « Issyaka · N fûts · 1 client inscrit » ; livraison de 2 fûts : 70 − 34 − 20 de carburant = 16 € ; Bilan : 70 € vendus, 34 € d'achat, 36 € de bénéfice réel, 4 fûts en stock (68 € immobilisés).

### 13/11/2026 — Livraisons de fûts : séparation TOTALE d'avec les collectes (v3.99.375, departs.js v2.22.103)
> Cobey : « ce que je préfère, c'est que chacun garde ses fonctionnalités : la collecte, c'est la collecte, les livraisons, c'est livraison ; il n'y a pas de connexion, pas de risque de mélange » ; « on n'a pas encore fait de livraison, donc ça va rien changer ».
- Les livraisons ont leurs **propres variables** (`livsFuts`, `clientsLiv`, `dispatchLiv`). `collectes`, `clientsParCollecte` et `dispatchParCollecte` n'en contiennent jamais (séparation `_depSeparerLivraisons()` après chaque chargement venu de la base, 4 endroits de dct-app.html). Une livraison n'est « branchée » sur les écrans de dispatch (camions, carte, dépenses, validation, facture) que le temps où l'on y travaille ; elle en sort dès qu'on va sur un autre écran (goTo greffé, liste `_LIV_ECRANS`), avec écriture dans la base à la sortie. Résultat : plus aucun filtre à penser dans les listes de collectes (les anciens filtres restent, sans effet).
- **Lien volontaire conservé** : l'argent des fûts rattachés à un container compte dans ses recettes (`compteursDepart`, sans compter ces clients parmi les siens) ; les dépenses de tournée des livraisons comptent dans le Bilan ; stock, bascule vers une vraie collecte, message « Départ de Mitry ».
- Dans la base, les livraisons gardent des identifiants « liv_… » (jamais confondus avec une collecte).
- Testé (faux Firebase) : hors livraison, `collectes` / `clientsParCollecte` / `dispatchParCollecte` contiennent 0 livraison (après création, après inscription, à la sortie par l'écran Fûts, l'accueil ou le Bilan) ; dans la livraison, elle est présente ; inscription, camion, validation (container proposé), facture, paiement, bascule ; recettes du Bilan 33 764 → 33 834 € (avant et après la bascule) ; cartes « 2 fûts / 1 client inscrit » ; bénéfice de la livraison (16 €) ; carte Fûts du Bilan ; bloc Fûts du container ; Départ de Mitry (bloqué sans container suivant, message + déplacement avec) ; collecte normale inchangée (cartes en euros, bouton, liste).
- Défaut corrigé au passage : un container qui n'avait que des fûts à livrer était ignoré des totaux du Bilan.
- CLAUDE.md : règles pour ne pas casser cette séparation.

### 13/11/2026 — Dispatch : client supprimé qui restait dans le camion, « Retirer du camion » dans la tournée, avertissement avant d'effacer une heure (v3.99.376, departs.js v2.22.104)
> Cobey (captures de la tournée d'Issyaka, collecte du 15/11) : « le client apparaît une deuxième fois dans la tournée ; Abdoulaye avait mis des horaires, ils ont disparu ; vérifie, ne code pas » ; puis « on ne peut pas supprimer un client d'un camion, je peux pas retirer Dabo ». « ok ».
- **Diagnostic (données réelles, lecture seule + journal d'Activité)** : « M. Hamidou DABO » existe en DEUX fiches créées par Aminata à 7 secondes d'écart (12/11) : l'appli avait affiché « Client déjà existant — ajouter quand même ? » et la 2e a été ajoutée volontairement ; la fiche à 09h00 est la plus récente, celle sans heure la plus ancienne ; la 2e a été affectée au camion « Issyaka » à 15:00:35. Aucun bug de dispatch pour le doublon. (Ma première hypothèse, un double appui, était fausse.)
- **Heures disparues** : à 13:34 Abdoulaye a retiré 7 clients du camion un par un puis les a réaffectés ; retirer efface l'heure et réaffecter la remet à vide (comportement d'origine, sans avertissement). Les 3 heures (Fatou, Hamidou, Rahmany) sont pourtant revenues dans la base ensuite : écrasement par un téléphone ayant une ancienne copie (le dispatch est enregistré par bloc entier par collecte ; la dernière écriture gagne). Non corrigé : voir « à faire ».
- **Corrigé 1 — client supprimé encore dans le camion** : supprimer la fiche d'un client affecté le retirait de la collecte mais le laissait dans la liste du camion et dans les affectations (l'écho de la base remettait l'ancienne tournée ; testé : 11 clients dans la liste pour 10 cartes). La suppression retire maintenant aussi le client du camion (liste, heure, affectation) directement dans la base.
- **Corrigé 2 — pas moyen de retirer un client depuis la tournée** : le menu « ⋯ » d'une carte de la tournée (Annulé / Reporté) a maintenant « ↩️ Retirer du camion ».
- **Corrigé 3** : retirer un client qui a une heure demande confirmation (« Retirer X du camion efface son heure (09h00). Continuer ? »).
- Testé (faux Firebase) : suppression d'un client affecté → plus aucune trace dans le camion (immédiatement et 1,8 s après) ; menu ⋯ avec « Retirer du camion » ; refus du message → le client reste ; confirmation → client retiré, heure effacée, non affecté.
- **À faire** : écrire chaque modification du dispatch séparément (affectation, heure) au lieu du bloc entier, pour qu'un téléphone qui a une ancienne copie n'écrase plus le travail des autres ; Cobey doit supprimer la fiche DABO sans heure (d'abord « Retirer du camion », puis Modifier la fiche › Supprimer).

### 15/11/2026 — Fûts : impossible de modifier ou supprimer un client fût ouvert depuis l'écran Fûts (v3.99.377, departs.js v2.22.105)
> Cobey : « par rapport au fût, j'ai inscrit un client (Eric Coy) pour tester mais je n'arrive pas à le supprimer : quand je fais Modifier, Supprimer client, il reste ».
- Cause (reproduite) : la fiche s'ouvrait depuis l'écran Fûts sans poser le « client courant » ni remplir le formulaire de modification ; « Modifier la fiche » puis « Supprimer ce client » (et « Enregistrer ») ne faisaient donc rien. La fiche d'un client de livraison s'ouvre maintenant par `openClientFiche` comme partout ; en plus, l'écran Fûts se redessine toujours quand on y revient (plus d'ancien contenu après une suppression).
- Testé (faux Firebase) : Fûts › carte du client › Modifier la fiche › Supprimer ce client → client retiré de la livraison, retour sur Fûts sans le client, stock revenu de 4 à 6 fûts ; les champs propres aux fûts (lots, lignes de colis, pays) sont conservés à l'enregistrement (recollage de l'existant).

## 15/11/2026 — v3.99.378 (departs.js v2.22.107) — Supprimer une livraison de fûts
- Cobey : « On ne peut pas également supprimer des journées de collègues qu'on a créées pour les fûts. Par exemple, il y en a une créée le samedi… je ne peux pas la supprimer. »
- Fûts : chaque carte de livraison a un bouton 🗑. Refusé si un client est déjà livré / a payé, ou s'il y a des dépenses de tournée (basculer ou supprimer d'abord). Sinon : confirmation, les clients inscrits vont en corbeille (30 jours), les fûts reviennent en stock, la livraison disparaît (aussi chez les autres téléphones).
- Testé (faux Firebase) : livraison vide, livraison avec client non payé (stock 4→6), livraison avec client payé (refus).

## 15/11/2026 — v3.99.379 (departs.js v2.22.108) — PDF d'étiquettes bloqués + copie d'un report annulé
- Cobey : « Ce client est un client de la tournée d'aujourd'hui. On ne sait pas pourquoi il s'est mis dans la tournée d'un samedi. Peux-tu vérifier ? » puis « Ok [corrige]… et impossible de générer les PDF pour imprimer les étiquettes. On est bloqué. »
- Cause du doublon (TALLA Sidi Bocar, collecte du 15/11 → copie dans celle du 21/11) : le bouton **Reporter** copie la fiche dans l'autre collecte ; quand on annule le report, la copie n'était retirée que si elle n'avait aucun paiement — or elle emportait l'acompte de 250 € déjà présent sur la fiche d'origine, donc elle restait (« Report annulé, mais la copie… est payée »). `_retirerCopieReport(lien, origine)` ne compte plus que les paiements propres à la copie (absents de l'origine). La copie déjà existante du 21/11 reste à supprimer à la main (Modifier › Supprimer).
- PDF d'étiquettes (et factures PDF, QR) : les bibliothèques html2canvas, jsPDF et QRious étaient chargées depuis internet (cdnjs) à chaque PDF ; si ce site ne répondait pas (réseau, téléphone), « Impossible de générer le PDF ». Elles sont maintenant dans l'appli (`libs/`), cdnjs ne sert plus que de secours (departs.js, facture.html).
- Testé : PDF d'étiquette généré avec internet totalement coupé ; annulation de report (copie avec paiement d'origine retirée, copie avec paiement propre gardée).

## 15/11/2026 — v3.99.380 (departs.js v2.22.111) — PDF d'étiquettes plus rapide
- Cobey : « Quand j'appuie sur imprimer toutes les étiquettes, il me met génération du PDF, mais il n'y a rien qui arrive » puis « ça fonctionne, mais ça met quelques secondes quand même. C'est un peu long. »
- Cause : à chaque étiquette, html2canvas recopiait toute l'appli (≈2,5 s chacune) sans rien afficher. Maintenant : la page est allégée pendant la capture (remise en place à la fin), captures lancées 3 par 3, outils du PDF préchargés à l'affichage des étiquettes, compteur « PDF : étiquette 3 sur 15… ».
- Mesuré (navigateur de test, 15 étiquettes) : ≈38 s → ≈25 s ; un iPhone reste plus lent qu'un ordinateur.

## 15/11/2026 — v3.99.381 (departs.js v2.22.112) — Pas d'étiquette pour l'achat d'un fût
- Cobey : « quand on veut imprimer les étiquettes avec les colis, il imprime aussi les étiquettes d'achat de fût. Ça n'a pas de sens : c'est le prix du transport qui aura une étiquette qu'on va coller sur le fût. » → « Ok ».
- La ligne d'achat d'un fût (« Achat d'un fût 270 L », ou ancienne saisie « achat fût 270 ») ne donne plus d'étiquette (`_depSansAchatFut`, dans `_depPlanEtiquettes` et `_depNbEtiquettes`) ; elle reste sur la facture, prix inchangé. Le « sur N » ne compte que les vrais colis.
- Testé : 3 fûts → 1/3, 2/3, 3/3 (avant : 6) ; 2 fûts + 2 cartons → 4 étiquettes.

## 15/11/2026 — v3.99.382 (departs.js v2.22.113) — Supprimer une photo sur la fiche du colis
- Cobey : « Où est-ce que je peux supprimer les photos qu'on a prises ? Un collaborateur a pris une mauvaise photo, il n'arrive pas à la supprimer. » → « Ok ».
- Avant : ✕ seulement pendant la validation ; galerie France : admin ou auteur sous 5 min ; AUCUNE suppression sur « Photos du colis » de la fiche une fois enregistrée.
- Maintenant : un ✕ sur chaque photo de la fiche du colis (et de l'accès rapide). Direction : toutes les photos ; un collaborateur : les siennes, le jour même ; les photos de remise de Mamadou : jamais. Confirmation, copie 30 jours dans Réglages › Corbeille (section « Photos des colis »), ligne dans l'activité.
- Testé (faux Firebase) : admin voit 2 ✕, suppression → photo retirée de la base, entrée en corbeille ; collaborateur avec une photo vieille de 3 jours : aucun ✕.

## 15/11/2026 — v3.99.383 (departs.js v2.22.114) — Retour après un scan QR : plus de « Départ introuvable »
- Cobey : « On a scanné un colis via le QR code, on a rajouté une nouvelle photo, on a appuyé sur retour et un message d'erreur apparaît : départ introuvable. » → « Ok ».
- Cause : la fiche ouverte par scan gardait le Retour d'origine (« rouvrir le dernier container ouvert »), or le scan n'ouvre aucun container. Ajouter la photo n'y est pour rien.
- Maintenant : fiche ouverte par scan (colis de collecte ou du dépôt, pas France) → « Retour » ramène à l'écran des Espaces, comme la facture ouverte par scan. (Un retour vers le container serait renvoyé vers la caméra par la pile de navigation : écarté.)
- Testé (faux Firebase, caméra et lecteur QR simulés) : scan → fiche → Retour = Espaces, avec ou sans container.

## 15/11/2026 — v3.99.384 (objectifs.js) — Collecte exceptionnelle : pas d'objectif de dimanche
- Cobey : « Sur la bannière d'objectifs… on s'était objectivé 20 clients pour les dimanches. Comme on a créé une collecte exceptionnelle le samedi, il met un objectif pour le samedi avec 20 clients. Ce n'est pas bon, on ne met que les objectifs de dimanche. » → « Ok et oui » (les clients d'une exceptionnelle comptent quand même dans l'objectif du container).
- Bannière du dimanche : ne retient plus que les collectes normales (la collecte exceptionnelle du samedi est ignorée, comme les livraisons de fûts).
- Une exceptionnelle compte dans le total du container et au classement, mais pas dans les barres « par dimanche », ni dans « cette semaine », et ne décale plus le début du container (`estExceptionnelle`).
- Testé : avec une exceptionnelle le samedi 21 et une normale le dimanche 22, la bannière affichait « Collecte du 21/11 » avant, « Collecte du 22/11 » après.

## 17/11/2026 — v3.99.385 (departs.js v2.22.115) — Fûts : liste « À placer » puis journée de livraison
- Cobey : « pour les ventes de fût il faudrait qu'on puisse enregistrer des clients d'abord, et après pouvoir les placer dans [une journée de dépôt], comme ça on pourra mieux s'organiser pour créer une journée selon les personnes enregistrées. Ces clients seront en transit et non en statut “chez le client” ; ce statut seulement quand il sera déposé, comme actuellement. » → « ok let's go ».
- Écran Fûts, nouveaux statuts : **À placer** (inscrit, pas de journée) → **En transit** (placé dans une journée de livraison, pas encore déposé ; avant : « À livrer ») → **Chez le client** (déposé/validé, inchangé) → basculé en collecte (inchangé).
- « + Inscrire un client fût » propose d'abord « À placer (je choisirai la journée plus tard) » ; plus besoin d'avoir créé une journée avant. On peut toujours inscrire directement dans une journée.
- Section « À placer » : cases à cocher + choix de la journée + « Placer N cochés » ; bouton « Placer dans une journée » sur chaque carte. Sur un client « En transit » : « Remettre à placer » (refusé s'il est déjà dans un camion ou livré).
- Technique : la liste « À placer » est une livraison spéciale `liv_attente` (type futs, sans date), qui réutilise fiche, stock, paiements, photos ; elle n'apparaît pas dans la liste des journées et ne se supprime pas. Un placement déplace la même fiche (même identifiant : photos et paiements suivent) et note l'étape dans son historique.
- Testé (faux Firebase) : inscription sans journée → À placer=1 ; placement → En transit=1, base à jour ; remise à placer ; liste « À placer » non supprimable ; fiche d'un client à placer ouvrable ; inscription directe dans une journée ; capture d'écran V2.

## 17/11/2026 — v3.99.386 (departs.js v2.22.116) — Archiver les journées de livraison de fûts
- Cobey : « une livraison finie peut être archivée, sinon elles vont se cumuler dans l'interface » → « on fait la possibilité de le faire manuellement, et sinon archiver automatiquement le soir à minuit ».
- Écran Fûts : bouton « 📦 Archiver » sur chaque journée sans client « en transit » (refusé sinon). La journée quitte la liste ; « Journées archivées (N) » en bas (repliée) permet de la revoir ou de la « ↩ Désarchiver ». Rien n'est supprimé : clients, argent, photos, historique restent.
- Automatique : toute journée dont la date est passée (minuit passé) et sans client en transit est rangée seule, au premier lancement / à l'ouverture de l'écran Fûts (au plus une fois toutes les 10 min, et seulement par un téléphone autorisé aux fûts). Pas de minuteur côté serveur : c'est l'appli qui s'en charge à l'ouverture.
- Une journée archivée n'est plus proposée à l'inscription ni au placement.
- Testé (faux Firebase) : journée finie et passée → archivée seule ; journée vide future → non ; journée avec client en transit → non (et archivage manuel refusé) ; archivage manuel d'une journée vide ; base à jour ; désarchivage.

## 18/11/2026 — v3.99.387 (departs.js v2.22.117) — Écran Fûts en 3 onglets
- Cobey : « l'organisation de l'interface est mal faite : l'archivage est entre l'inscription et un dispatch. Il faut classer : d'abord pouvoir inscrire un client, ensuite les dispatchs de livraison, ensuite voir les fûts chez les clients. On peut faire un deuxième onglet pour les dispatchs. » → aperçu validé → « vas-y on teste ça ».
- Écran Fûts : la carte du stock et « + Inscrire un client fût » restent en haut ; dessous 3 onglets, dans l'ordre du travail : **👥 Clients** (liste « À placer », cases à cocher, choix de la journée, Placer) → **🚚 Livraisons** (créer une journée, liste des journées, clients « En transit » avec Remettre à placer, « Journées archivées » repliées tout en bas) → **🏠 Chez eux** (fûts chez le client avec le bouton de basculement, puis basculés / partis). Le nombre de chaque onglet est affiché. Les achats de fûts (direction) restent en bas.
- L'onglet choisi est retenu ; après une inscription « à placer », retour sur l'onglet Clients.
- Testé (faux Firebase + captures V2) : inscription, placement, remise à placer, archivage, désarchivage et les 3 onglets.

## 18/11/2026 — v3.99.388 (departs.js v2.22.118) — Archives des fûts dans la case Archives ; plus de bloc « Achats de fûts »
- Cobey : « la mention achat de fût on peut la mettre ailleurs, ou pas forcément besoin, on l'a déjà dans le rapport financier » ; « l'archivage on peut le mettre dans la case des archives, pas besoin de le mettre dans l'espace fût » → « ok ».
- Archives : nouvelle catégorie « 🛢️ Livraisons de fûts » (année › mois › semaine › journées), avec nombre de clients, de fûts, montant, et « ↩ Désarchiver ». Dans l'espace Fûts (onglet Livraisons) la section « Journées archivées » disparaît : une ligne « N journée(s) archivée(s) : voir Archives › Livraisons de fûts ». Le bouton « 📦 Archiver » (manuel) et l'archivage automatique après minuit restent.
- Le bloc « Achats de fûts » en bas de l'écran Fûts est supprimé (les achats restent dans Rapport financier › Bilan › Dépenses de la caisse principale, et chaque lot reste visible dans la carte du stock) ; une ligne l'indique sous le stock (direction).
- Testé (faux Firebase) : archivage automatique → journée dans Archives (année/mois/semaine/liste), absente de l'espace Fûts, désarchivage depuis les Archives.

## 18/11/2026 — v3.99.389 (departs.js v2.22.119) — Rétablir une collecte supprimée : enregistrée pour de bon
- Cobey : « j'ai supprimé la collecte du samedi 21 et après je l'ai rétablie, mais je la revois plus dans la collecte » → « ok ».
- Constat (base lue en lecture seule) : après le rétablissement de 22h00, la collecte, ses clients (4 · 2 105 €) et son dispatch n'existent PAS dans la base, et l'entrée de la corbeille avait été effacée : données perdues (SODEM 1 540 €, Chantal Zoure 70 €, Bocoum MAD BIKES 0 €, copie de TALLA 495 €).
- Causes : (1) le rétablissement ne remettait la collecte qu'en mémoire, l'enregistrement partait 0,8 s plus tard ; un rechargement venu de la base entre-temps (un collègue qui ajoute un client à 21h59) remplaçait la liste du téléphone et l'oubliait ; la copie de la corbeille était déjà supprimée ; (2) `_baseSync` gardait la trace d'une ancienne écriture des clients de la collecte supprimée, donc les clients rétablis, identiques, n'étaient pas réécrits.
- Corrections : `depCorbRetablir` (collecte) écrit d'abord dans la base (clients, camions, dépenses, liste des collectes via transaction, tombstone retiré) et n'efface la copie de la corbeille qu'une fois la base confirmée ; en cas d'échec, message d'erreur et la copie reste. `_effacerCollecte` oublie `_baseSync` de la collecte supprimée.
- Testé (faux Firebase) : suppression puis rétablissement avec rechargement simulé juste après : la base garde la collecte et ses clients.
- À refaire par Cobey : recréer la collecte du samedi 21 et y remettre SODEM, Chantal Zoure, Bocoum.

## 23/11/2026 — v3.99.390 (dct-app.html) — Collectes : clôture automatique à minuit, pour tous les jours
- Cobey : « les collectes passées doivent être clôturées automatiquement une fois leur journée passée. On l'avait fait pour les dimanches, pas pour les jours exceptionnels. Il faut une règle pour tous : une collecte passée, le soir même à minuit, elle se clôture automatiquement. » → « ok ».
- Cause : `_mettreAJourStatuts` raisonnait par SEMAINE (tout ce qui est dans la semaine en cours = « En cours », « Terminée » seulement après le dimanche), et ne tournait qu'au lancement de l'appli.
- Maintenant : toute collecte dont le jour est passé (minuit dépassé) → « Terminée » (dimanche comme exceptionnelle) ; les autres de la semaine → « En cours » ; les semaines suivantes → « À venir ». Recalcul au lancement, toutes les 10 minutes et juste après minuit (appli restée ouverte la nuit), seulement quand quelqu'un est connecté.
- Une collecte rouverte à la main (crayon › En cours) reste ouverte jusqu'à minuit du jour où on l'a rouverte (`statutManuelJusquA`), puis la règle reprend.
- Testé (faux Firebase) : hier → terminée, il y a 3 jours → terminée, aujourd'hui → en cours, demain → en cours, +20 jours → à venir, réouverture manuelle tenue puis re-clôture après expiration.
- Rappel : une collecte « Terminée » est verrouillée 🔒 (isLocked) : pour saisir un paiement ou valider tard, la rouvrir avec le crayon.

## 23/11/2026 — v3.99.391 (objectifs.js) — Objectifs : d'où viennent les clients de chacun
- Cobey : « dans les stats de chaque collaborateur, onglet Objectifs, on voit ce qu'il a ramassé chaque dimanche, mais ses dépôts directs, ses clients de collectes exceptionnelles ou France, on ne les voit pas en détail » → « ok ».
- Dans le bilan d'un container (Historique) et sur la page « En cours » : nouveau bloc **🔎 D'OÙ VIENNENT LES CLIENTS**, pour la personne choisie (ou l'équipe) : clients des collectes du dimanche (dans les barres), dépôts directs (comptés dans la semaine du dépôt), clients de collectes France (semaine du ramassage), clients de collectes exceptionnelles (dans le total, pas dans les barres), chacun avec « voir la liste » (nom + montant). Le total en haut et le détail se rejoignent.
- Sous chaque barre de semaine : « dont N dépôts · N France » quand il y en a.
- Ce sont les clients RAMASSÉS (comme le bilan) ; les clients inscrits mais pas encore ramassés n'y sont pas.
- Testé (faux Firebase + capture) : page En cours et bilan avec dimanche, exceptionnelle, dépôt direct et France ; singulier/pluriel corrects.

## 24/11/2026 — facture.html — La facture client se met à jour en direct
- Cobey (cas Penda, 23/11) : la facture publique ouverte juste avant l'enregistrement d'un paiement affichait « 0 € payé / Non payé » alors que 100 € étaient bien versés (la page lisait la fiche une seule fois à l'ouverture) → « ok » pour qu'elle se mette à jour toute seule.
- `facture.html` s'abonne maintenant à la fiche du client (`refClient.on('value')`) et se redessine quand elle change (paiement, prix, colis, destinataire). Plus besoin de recharger.
- Testé (faux Firebase) : facture ouverte avec 0 € payé ; un paiement de 100 € est écrit ailleurs → la page passe seule à « Payé 100 € · Reste 230 € · Partiellement payé ».
- Pas de numéro de version : c'est la page publique. Les factures déjà ouvertes sur un téléphone doivent être rechargées une fois ; ensuite elles suivent seules.

## 24/11/2026 — v3.99.392 (departs.js v2.22.120) — Nouveau message de rappel de ramasse (WhatsApp)
- Cobey : nouveau texte de rappel avec mise en valeur (« écrire en couleur pour souligner l'importance ») ; la date et le créneau restent ceux du planning ; « avec les 🔴, vas-y » ; « il faut aussi nommer le client ».
- `_depTexteMessageRelance` : gras WhatsApp (`*…*`) sur la date, le créneau, la demande de confirmation et « préparer votre colis avant notre arrivée » ; ✅ devant la demande de confirmation ; phrase d'avertissement en majuscules entre deux 🔴 (« ANNULÉ », au masculin) ; 📦 après « collecte de votre colis ».
- Date = date de la collecte ; créneau = heure programmée du client dans le dispatch (matinée 8h-12h, après-midi 13h-18h, sans heure : pas de créneau) ; inchangés.
- « Bonjour » + nom complet de la fiche (civilité, prénom, nom : « Bonjour Mme Alimah Traoré ») ; émoji de début retiré pour les sociétés ; sans nom : « Bonjour 👋 » (avant : « Bonjour bonjour »).
- Bouton « Copier » (SMS) : même texte sans les `*`, émojis conservés ; le bouton WhatsApp garde les `*` (gras).
- Les autres messages (arrivée du container, avis expéditeur, relance de paiement) ne changent pas.
- Testé : matin / après-midi, version SMS sans astérisques, cas civilité, société, prénom seul, sans nom.

## 24/11/2026 — v3.99.393 (departs.js v2.22.121) — Container : on ne compte que les clients ramassés (fûts en attente exclus)
- Cobey : « le nombre de clients dans les containers ne comptait que les clients ramassés : une fois validé à la ramasse, il entrait dans le container. Il y a un truc à changer. » → « ok ».
- Constat (container DKR du 29/11) : carte « 51 clients » vs objectif « 48 / 100 » ; les 3 clients de l'écart (Mamadou thierno Diallo, Coulibaly Maimouna, Penda) sont des clients FÛTS livrés (container attribué à la validation de la livraison) puis basculés dans la collecte du 29, pas encore ramassés.
- `compteursDepart` : un client fût basculé (`futBascule`) dont la ramasse n'est pas validée est compté en « silencieux » (comme les livraisons) : pas dans le nombre de clients ni de colis du container, mais son ARGENT encaissé/dû reste dans les recettes (`_depFutAttendRamasse`, `_depRamasseValidee`). Dès que sa ramasse est validée, il est compté.
- Liste du container : pastille bleue « 🛢️ Fût livré · à ramasser » sur ces fiches.
- Testé (faux Firebase) : normal ramassé + fût en attente + fût ramassé → 2 clients (le fût en attente exclu), 395 € et 280 € payés conservés.

## 24/11/2026 — v3.99.394 (departs.js v2.22.122) — Fûts à ramasser : absents de la liste du container
- Cobey (capture : Coulibaly Maimouna, n° 54, « Fût livré · à ramasser » dans Chargement DKR) : « même là, les clients fût à ramasser ne devraient même pas apparaître dans le conteneur. Ils ne prennent leur place que quand ils ont été ramassés. »
- La liste des clients d'un container (écran du départ et carré Dépôt) ne montre plus les clients fûts basculés dont la ramasse n'est pas validée (`_depFutAttendRamasse`) : ni ligne, ni numéro (les numéros se suivent sans eux). La pastille « Fût livré · à ramasser » ajoutée en v3.99.393 est retirée (plus utile).
- Inchangé : leur argent déjà encaissé/dû reste dans les recettes du container (compteursDepart), sans les compter comme clients.
- Testé (faux Firebase) : liste du container avec un client normal ramassé, un fût ramassé et un fût en attente → seul le fût en attente est absent ; 2 clients, 395 € / 280 € payés conservés.

## 24/11/2026 — v3.99.395 (departs.js v2.22.123) — Container : les fûts à ramasser ne comptent plus du tout (ni clients, ni euros)
- Cobey : « tout à l'heure je t'ai demandé de ne pas les compter, mais là tu me dis que leurs factures sont comptées ? » (container DKR : 48 clients mais 8 360 € ; les 48 clients font 6 650 €, les 1 710 € de plus viennent de 6 clients fûts livrés pas encore ramassés).
- `compteursDepart` : un client fût basculé non ramassé (`_depFutAttendRamasse`) n'est plus ajouté du tout (clients, colis, euros, payé, reste dû) ; les clients fûts encore dans leur livraison (`clientsLiv`) non plus. Ils entrent dans le container, avec leur argent, une fois leur ramasse validée. (Remplace la règle du 13/11 « seul l'argent d'une livraison compte dans les finances du container » et celle de v3.99.393.)
- Les lignes « Fûts » du Rapport financier (information par container) ne changent pas.
- Testé (faux Firebase) : client ramassé + fût ramassé + fût en attente + fût en livraison → 2 clients, 230 € facturés et payés.

## 24/11/2026 — v3.99.396 (departs.js v2.22.125) — « Encaissement en cours » (argent des fûts pas encore ramassés)
- Cobey : « on va mettre une ligne “encaissement en cours” avec l'argent reçu des clients fûts, leurs acomptes ; ces clients ne sont pas encore ramassés, donc pas comptabilisés dans le container » ; « l'achat de leurs fûts et leurs acomptes » ; « une fois ramassés, ils vont dans le container avec leurs prix et sortent de l'encaissement en cours ».
- `_depEncaissementEnCours` : somme de ce qui a été reçu sur les fiches fûts pas encore ramassées (dans une livraison, dans la liste « à placer », basculées en collecte non validées, anciens fûts du dépôt), séparée en **achat des fûts** (versements `nature:'fut'`) et **acomptes transport** (`nature:'colis'` ou sans nature), avec le reste à encaisser.
- Affiché : (1) écran Fûts, carte « 💰 ENCAISSEMENT EN COURS » sous le stock ; (2) Bilan global, ligne « 💰 Encaissement en cours » juste sous les Recettes, SANS entrer dans les recettes ni le bénéfice.
- À la ramasse validée, la fiche entre dans le container (avec son prix et ses paiements, v3.99.395) et sort de l'encaissement en cours.
- Testé (faux Firebase) : fût en livraison (50 €) + fût basculé en attente (100 €) comptés = 150 € (70 € achat + 80 € acomptes) ; un fût basculé et ramassé (165 €) exclu ; ligne présente dans l'écran Fûts et dans le Bilan.

## 24/11/2026 — v3.99.397 (departs.js v2.22.126) — « Encaissement en cours » dans le container concerné
- Cobey : « il faut mettre la ligne encaissement en cours dans le container concerné. »
- Rapport financier › Containers : chaque carte de container, et le détail d'un container (sous la caisse, avant la ligne Fûts), affichent « 💰 Encaissement en cours » = argent reçu des clients fûts RATTACHÉS à ce container et pas encore ramassés, avec achat des fûts / acomptes transport, nombre de clients et reste à encaisser (`_depLigneEncaissementContainer`, `_depEncaissementEnCours(departId)`). Pas de ligne pour un container du Mali ni quand rien n'est à encaisser.
- Reste inchangé : carte « Encaissement en cours » de l'écran Fûts et ligne du Bilan global (tous containers). Pas de montant dans l'écran Départ (v1.59.0 : montré aux clients).
- Testé (faux Firebase) : 2 fûts en attente rattachés à un container → 150 € (70 € achat + 80 € acomptes) dans la liste des containers et dans le détail ; un autre container → 0 (pas de ligne).

## 27/11/2026 — v3.99.398 (departs.js v2.22.127, look-v2.css) — Container arrivé : carte verte (remis) / orange (en attente)
- Cobey (capture, Chargement DKR) : « je trouve qu'il n'y a pas de différence de couleur entre un client dont le colis a été remis et celui qui est en attente. »
- Cause : la couleur de carte posée en v3.99.60 (vert remis / orange en attente) était un fond inline sur la carte, entièrement recouvert dans le nouveau look par le bandeau (couleur selon le paiement) et le corps blanc.
- Dans le nouveau look, une carte de client d'un container arrivé à Dakar prend maintenant une couleur d'ensemble : **vert** (bandeau, corps, contour) = remis au client ; **orange** = en attente de retrait / de livraison. Classes `dc-remis` / `dc-attente` posées par `depDetail`, règles dans `tools/gen_look_css.py` → `look-v2.css`. Ancien look inchangé.
- Testé (faux Firebase, capture V2) : container « arrivé » avec un client en attente (carte orange) et un remis au client (carte verte).

## 27/11/2026 — v3.99.399 (look.js, look-v2.css) — Carte client d'un container : plus de texte qui déborde
- Cobey (capture) : « il y a des écritures qui débordent » (bouton « ✅ Relancé — 17/11 à 21… » coupé et chevauchant « Photos »).
- Cause : quand une carte a deux boutons d'action (ex. « Prévenu » et « Relancé — date »), le 2e devenait une petite icône de la grille à 3 colonnes alors que son texte est long.
- `look.js` : tout 2e bouton d'action (Relancer/Relancé/Prévenir/Prévenu/Demander un avis…) reçoit la classe `lk-long` → pleine largeur, texte qui passe à la ligne ; `look-v2.css` : `.lk-long` et `.lk-ico{min-width:0;overflow:hidden}` (généré par `tools/gen_look_css.py`).
- Testé (faux Firebase, capture V2) : carte avec « Prévenir (arrivé) » + « Relancé — 18/11 à 22h09 » + Facture + Photos : le bouton « Relancé » est sur sa propre ligne, entier.

## 28/11/2026 — v3.99.400 (departs.js v2.22.128, look.js, look-v2.css) — Dépôt Dakar : même carte client que le container
- Cobey (capture Dépôt Dakar) : « ici, ce n'est pas la même présentation de prix que dans les autres interfaces » → « ok ».
- Avant : une pastille « ✅ Soldé · 600 € / ◐ Reste … / ❌ Non payé » (format d'octobre, v2.21.6).
- Maintenant, `depRenderDepotDakar` rend la même carte que le container : bandeau (place N°, nom, tags Dépôt direct / France / Retrait / Livraison, téléphone), bloc de prix `_htmlBlocPrix` (TOTAL / PAYÉ / RESTE, COLIS / LIVRAISON, « TOTAL PAYÉ ✓ »), « Venu de … », décompte de gardiennage, colis, boutons Facture / Photos côte à côte. Contour orange (gardiennage en cours) ou rouge (alerte 60 jours : `dc-alerte`).
- `tools/gen_look_css.py` : règles de carte client du container reprises pour `#s-dep-depot-dakar` ; `look.js` : rangement des boutons (`actionsClients`) aussi dans cet écran.
- Testé (faux Firebase, capture V2) : clients payé / non payé / en retard de gardiennage avec la nouvelle carte.

## 29/11/2026 — v3.99.401 (bilans.js nouveau, objectifs.js, dct-app.html) — Bilans de la semaine et du container, « Mes messages »
- Cobey : « chaque fin de semaine un bilan de progression pour tous, en pop-up à la première ouverture de la semaine suivante, relisible dans Objectifs, un onglet avec tous les messages » ; « un panel de 100 phrases pour les situations » ; « un bilan total du container quand il est en statut Parti, par rapport à leurs objectifs, avec ce qu'ils ont apporté en argent, leur classement parmi les autres et les écarts » ; « moi je vois qui a lu ou pas » ; « on ne change pas la date de chargement (visible sur les factures), on ne change pas les objectifs sur 6 semaines : c'est du bonus » → « code tout ».
- **Nouveau fichier `bilans.js`** (chargé après objectifs.js). Bilan d'une semaine : calculé UNE FOIS par le premier qui ouvre l'appli après la fin de la semaine (dimanche → samedi), puis gelé dans Firebase `dct_bilans/<container>/s<k>` ; bilan final : même chose, `dct_bilans/<container>/final`, quand le container est « Parti » (40 jours max). Chaque collaborateur fabrique SON message à sa première ouverture : `dct_messages/<id>/<container>_<clé>` (phrases choisies une fois, jamais la même que le message précédent ; `popLe` = pop-up montré, `luLe` = « Merci, compris » ou message ouvert dans la liste).
- Pop-up à l'accueil : le plus récent seulement ; les autres attendent dans **Objectifs > ✉️ Messages** (point vert + compteur rouge pour les non lus).
- Les chiffres sont figés seulement quand les données de l'appli sont chargées et stables (12 s + même nombre de clients ramassés deux fois de suite) pour ne jamais figer un bilan partiel.
- ~200 phrases (104 semaine + 102 final), neutres (jamais masculin/féminin), toujours positives ; une phrase dont un chiffre manque est écartée. Final : apport en argent de chacun, classement complet avec € et clients, écarts (derrière / devant / moyenne), meilleures semaines. Le total du container (31 500 €) n'est jamais montré.
- Eric (admin) : « Voir comme » lit les messages de la personne (sans les marquer lus), tableau « Qui a lu son bilan ? » (reçu / lu / « pas encore ouvert l'appli »), bouton « Recalculer ce bilan » (efface les messages de ce bilan, chacun le reçoit de nouveau). Eric n'est pas au classement : il ne reçoit pas de bilan.
- `objectifs.js` : onglet Messages, rappel pour Eric quand la date de chargement est dépassée et le container pas « Parti » (« les clients en plus sont un bonus »), `objectifs._int` (calculs partagés). Objectifs inchangés (5 semaines).
- Pas de notification sur le téléphone (demande le Worker Cloudflare, pas déployé) : le pop-up vient à l'ouverture de l'appli.
- Testé (faux Firebase, Playwright) : création du bilan s4, pop-up (clic « Merci, compris » → `luLe`), onglet Messages, message ouvert, passage « Parti » → bilan final en pop-up, vue Eric (Voir comme + Qui a lu), recalcul.

## 29/11/2026 — v3.99.402 (dct-app.html, tools/gen_look_css.py, look-v2.css) — Barre de la collecte : « Prévu » et « Ramassé »
- Cobey (capture Collecte, 5 935 € en haut contre 5 485 € « Facturé ») : « en cours de semaine c'est bien d'avoir ce chiffre, car on peut prévisualiser ce qu'on va toucher, mais lors de la collecte ça porte à confusion : on a l'impression que c'est ce qu'on a ramassé » → « ok on fait comme ça » → « avec des couleurs pour bien comprendre ».
- Avant : « Total » = prix de TOUS les clients inscrits ; « Facturé » (suivi financier du Dispatch) = seulement les clients validés par un chauffeur.
- Maintenant (`majBarreCollecte`, appelée par l'onglet Clients et l'onglet Dispatch) : « Total » devient **Prévu** (tous les inscrits). Dès que la collecte n'est plus « à venir » (jour J et après), un 4e chiffre **Ramassé** apparaît (clients validés) : 🕒 Prévu en bleu clair, ✅ Ramassé en vert vif.
- Testé (faux Firebase, capture V2) : collecte à venir (Prévu seul) ; en cours (Prévu 500 € / Ramassé 200 €) ; une validation de plus dans le Dispatch → Ramassé 300 €.

## 29/11/2026 — v3.99.403 (dct-app.html) — Liste des collectes : « Prévu » et « Ramassé »
- Cobey : « mais dans l'interface des collectes, t'as pas fait de changement ? » → « okok ».
- `makeCollecteCard` : carte « À venir » inchangée (clients · total) ; carte « En cours » ou terminée : « 🕒 Prévu 5 935 € » (bleu) et « ✅ Ramassé 5 485 € » (vert, clients validés par un chauffeur dans les camions de cette collecte).
- Testé (faux Firebase, capture V2) : en cours 5 clients, Prévu 500 € / Ramassé 200 € ; à venir : 0 clients · 0 €.

## 29/11/2026 — v3.99.404 (dct-app.html) — Prévu figé le jour de la collecte
- Cobey : « le montant prévu peut changer le jour de la collecte, car un client peut envoyer plus ou moins de colis » → « le prix prévu reste fixe à la fin de la journée du samedi à 00h : tout changement à partir de dimanche, en positif ou négatif » → (on retire la ligne « Écart » : « la 2 ») → « ok fais » ; « ça sera rétroactif sur la collecte d'aujourd'hui ? » → non.
- Le prévu d'une collecte est gelé la première fois qu'on la touche le jour J (ou après) : à la première sauvegarde d'un changement de ce jour-là (avec les prix d'avant, `_baseSync`), sinon à la première fois qu'on la regarde ce jour-là (prix du moment). Stocké dans `dct/prevu/<collecte>` = { total, n, ts } (transaction : jamais écrasé). Fonctions : `_figerPrevu`, `_prevuAvantEcriture` (dans `sauvegarderFirebase`), `prevuDe`, `_ecouterPrevu`.
- Barre de la collecte et carte « En cours » : « Prévu » = total figé ; « Ramassé » = prix du moment des clients validés. Une collecte à venir ou sans trace garde le total du moment. Pas de ligne « Écart » : on compare Prévu et Ramassé.
- Limite : collecte du 29/11 → gelée à la première ouverture après la mise à jour (les prix de samedi soir n'ont pas été gardés) ; exact dès le 6 décembre.
- Testé (faux Firebase) : gel à la première consultation ; prix 100→160 le jour J : prévu inchangé, ramassé monte ; premier changement avant toute consultation : gel avec les prix d'avant.

## 29/11/2026 — v3.99.405 (departs.js v2.22.129, dct-app.html) — Rapport de la collecte (PDF)
- Cobey : « c'est possible qu'à chaque collecte, à la fin, on puisse générer un fichier PDF avec tout le détail, par camion et pour le tout, avec une mise en page facile à lire ? » → « elle ne s'envoie pas seule, elle est accessible par un bouton » → « moi je veux un endroit où on a le montant réel qu'ils ont touché au jour de la collecte, en espèces et virement » → « dans chaque camion le même détail » → « ce bouton sera où ? » → « ok ».
- Bouton **📄 Rapport de la collecte (PDF)** sous le suivi financier de l'onglet Dispatch (réservé à ceux qui voient les montants, `_montantsVisibles`). `window.depRapportCollecte` / `_depRapportDonnees` (departs.js).
- PDF A4, 4 pages pour la collecte du 29/11 : (1) « 💰 Touché le jour de la collecte » (total, espèces, virement, qui a touché) + résumé (Prévu figé, Ramassé, Encaissé, Reste) + espèces/virement + d'où vient l'argent (reçu ce jour-là / en attente d'encaissement / payé à l'avance) + tableau par camion ; (2) un camion par page : mêmes chiffres du jour + détail des clients (prix, reçu ce jour, en attente, à l'avance, reste, pastille FÛT, restes en orange) ; (3) idem ; (4) À signaler : clients non validés, trop-perçu, restes par camion, vérification des totaux.
- Règle : un versement est « du jour » s'il est daté du jour de la collecte (minuit Paris) ; avant = « en attente d'encaissement » (client fût basculé) ou « à l'avance » (autres) ; un versement qui porte `avant:true` est forcé « reçu avant ». Encaissé / espèces / virement : mêmes calculs que le Dispatch (3 920 € = 3 130 € + 790 € pour le 29/11).
- LIMITE : une correction de paiement saisie le jour J (ex. Daramé : 105 € de fût + 95 € d'avance reçus avant, corrigés par Eric le 29/11) est datée du jour J → comptée « reçue ce jour-là » (3 190 € au lieu de 2 990 €). Il faudra un choix « reçu avant la collecte » dans la correction de paiement (pas fait).
- `depGenererPDFParBlocs(entete, blocs, nom, apres)` : 4e paramètre facultatif appelé en fin de génération (la zone cachée n'est retirée qu'à la fin, sinon la capture s'arrêtait).
- Testé (Playwright, vraies données lues en lecture seule) : bouton présent, PDF téléchargé (4 pages A4), pages vérifiées une à une.

## 29/11/2026 — v3.99.406 (departs.js v2.22.130, dct-app.html) — « Reçu avant la collecte » sur les paiements
- Cobey : « ok » (au choix « reçu avant la collecte » pour une correction de paiement, cas Daramé : fût 105 € + 95 € d'avance reçus avant, corrigés le jour J).
- 1) À la saisie d'un versement (colis) : case **📅 Reçu avant la collecte (pas aujourd'hui)** dans la fenêtre « Confirmer le versement » (direction seulement) → le versement porte `avant:true`.
- 2) Sur un versement déjà saisi (facture > Détail des versements) : bouton **📅** (direction seulement) pour marquer / retirer « reçu avant la collecte » (`depBasculerAvantVersement`, trace dans l'historique du client) ; badge orange « reçu avant la collecte » sur la ligne.
- Aucun effet sur les montants (encaissé, reste) : ça sert au **Rapport de la collecte** — le versement passe de « reçu ce jour-là » à « en attente d'encaissement » (client fût) ou « payé à l'avance ».
- Testé (vraies données lues en lecture seule, faux Firebase) : les 2 versements de Daramé marqués → rapport du 29/11 = 2 990 € reçus ce jour-là (2 480 € espèces / 510 € virement), 600 € en attente, 330 € à l'avance ; nouveau versement saisi avec la case cochée → `avant:true`.
- À FAIRE par Eric dans l'appli : ouvrir la facture de Daramé (collecte du 29/11) et appuyer sur 📅 pour ses versements de 105 € (fût) et 95 € (colis).

## 29/11/2026 — v3.99.407 (rappels.js nouveau, departs.js v2.22.131, dct-app.html, gen_look_css.py, look-v2.css) — Nouvelle case « 📞 À rappeler »
- Cobey : « une nouvelle case dédiée à faire des rappels à des clients qui contactent les collaborateurs mais n'envoient pas tout de suite (chargement trop long, prix pas d'accord…) ; une semaine ou deux avant le départ du container, Aminata les rappelle pour essayer de les rattraper » ; « tout le monde peut inscrire, on met le nom de celui qui a inscrit » ; « celui qui rappelle doit laisser sa trace automatiquement, il ne peut pas quitter sans l'avoir mise, pour qu'un autre ne rappelle pas le même client » ; « on n'aura pas forcément le nom, juste un numéro » ; « si le client valide, où le collaborateur le choisit ? » → « ok ».
- Case **À RAPPELER** à l'accueil (tout le monde : ajoutée à `DEP_CASES_TERRAIN` et `DEP_CASES_BUREAU`), compteur « N à rappeler / X urgents ». Nouveau fichier `rappels.js` ; données `dct_rappels/<id>` (statut a_rappeler / en_appel / clos, verrou `appel`, `tentatives`, historique `h`).
- **Inscrire** : seul le téléphone est obligatoire (nom, prénom, motif, ce qu'il voulait envoyer, prix proposé / voulu, note facultatifs) ; « inscrit par » + date automatiques ; date de rappel proposée = veille du départ du prochain container ; alerte si le numéro est déjà dans la liste ou dans l'appli (on peut inscrire quand même).
- **Je le rappelle** : verrou par transaction Firebase (un seul à la fois : « 📞 Aminata l'appelle depuis … » ; bouton grisé pour les autres, « Libérer la fiche » pour la direction). Fenêtre d'appel (Appeler / WhatsApp, infos, complétion de la fiche, historique) **impossible à fermer sans résultat** ; si l'appli est quittée, elle revient à la prochaine ouverture ; verrou > 2 h sans résultat = « Résultat manquant ».
- **4 résultats** (trace automatique : qui, quand, note) : ✅ Il envoie (choix de la collecte → fiche client pré-remplie ; la fiche à rappeler se ferme toute seule à la validation du client, avec le lien ; le client compte pour celui qui l'inscrit = celui qui a rappelé) · 🔁 Plus tard (nouvelle date) · 📵 Pas de réponse (revient en haut, « 1 tentative ») · ❌ Pas intéressé (raison).
- `dct-app.html` : `saveClientConfirme` appelle `window._rappelApresClient` ; icône V2 (`rappel`) dans `tools/gen_look_css.py`.
- Testé (faux Firebase, Playwright) : case visible, inscription (numéro seul), doublon, « Je le rappelle » (fenêtre non fermable, clic à côté sans effet), pas de réponse (tentative 1), fiche verrouillée par Samba vue par un autre, il envoie (fiche client pré-remplie, fenêtre qui revient si on quitte la fiche, fiche close avec le client créé), historique complet.
- Pas fait : choix « Dépôt direct / France » pour « Il envoie » (collecte seulement), alerte « 3 tentatives » pour Eric, notification téléphone.

## 29/11/2026 — v3.99.408 (rappels.js, departs.js v2.22.132, dct-app.html) — À rappeler : suppression par tout le monde, alertes « à décider »
- Cobey : « on peut supprimer un client qui n'est pas intéressé ou sans réponse » → « tout le monde peut supprimer » → « ok fais ».
- Bouton **🗑️ Supprimer cette fiche** (tout le monde, avec confirmation) sur les fiches « pas intéressé » et celles avec au moins 1 tentative sans réponse. Jamais sur une fiche en cours d'appel, ni sur « il envoie » (elle garde le lien avec le client créé).
- La fiche supprimée va dans la **Corbeille de 30 jours** (nouvelle section « Clients à rappeler » dans `DEP_CORB_SECTIONS`, rétablissement par la Corbeille de Réglages) + une ligne dans l'Activité (« X a supprimé la fiche à rappeler … — pas intéressé / N tentatives sans réponse »).
- Alertes : **3 tentatives sans réponse** → « à supprimer ou à garder ? » (contour rouge, compteur « N à décider » sur la case de l'accueil) ; **refus encore après rappel** → « à supprimer ? ». Rien n'est supprimé automatiquement.
- Testé (faux Firebase) : alertes et boutons selon l'état de 5 fiches (3 tentatives, refus après rappel, envoyé, en appel, neuve) ; suppression → fiche retirée, copie en corbeille, ligne d'Activité ; fiche en appel refusée.

## 30/11/2026 — v3.99.409 (bilans.js, dct-app.html) — Pas de bilan final pour l'ancien container
- Cobey (capture « Mes messages » d'Issyaka : « à quoi correspond le 9 ? il a ramené 12 clients… pourquoi lui seul a ce message alors que c'est censé être après dimanche minuit ? ») : le 9 = ses clients de la semaine du 22 au 28/11 (les 12 = ses clients de la collecte du 29, pas comptés car la semaine allait du dimanche au samedi) ; le message se crée à la première ouverture de chaque collaborateur (pas de serveur à minuit) et seul Issyaka avait ouvert l'appli depuis la mise à jour.
- Constat : le bilan final du container d'octobre (parti le 25/10, 77 clients) avait été créé le 30/11 à 00h02 → « non, pas la peine d'envoyer le bilan de l'ancien container : on le fait à partir du container du 29, quand il sera parti ».
- `bilans.js` : `FIN_DEPUIS = '2026-11-29'` : aucun bilan final (ni message) pour un container dont la date de départ est avant le 29/11/2026. L'enregistrement déjà créé pour octobre (`dct_bilans/-P22Q0oCwJSo7ixbUGWh/final`) reste dans la base mais plus aucun message n'en est fabriqué.
- Testé (faux Firebase) : container d'octobre « parti » → rien ; container du 29/11 « parti » → bilan final + message.
- En attente de réponse de Cobey : semaine du bilan = lundi → dimanche (dimanche de collecte inclus), disponible dès minuit après le dimanche (aujourd'hui : dimanche → samedi).

## 30/11/2026 — v3.99.410 (bilans.js, dct-app.html) — Semaine du bilan : du lundi au dimanche (dimanche de collecte inclus)
- Cobey : « ok » (semaine du lundi au dimanche, le dimanche de collecte inclus, bilan disponible dès minuit après ce dimanche).
- `calculSem` : semaine k = du lendemain du dimanche k-1 au dimanche k inclus (semaine 1 = tout ce qui précède le premier dimanche) ; fiches comptées par date de ramasse, collectes exceptionnelles toujours exclues de la semaine. Bilan disponible quand le dimanche k est passé (`kmax = floor((jours − 1) / 7) + 1`) : le bilan de la semaine finissant le dimanche 29/11 existe dès le lundi 30/11 à 00h.
- Les enregistrements créés avec l'ancienne règle (sans `v:2`, ex. `s4` du 22 au 28/11) sont **refaits automatiquement** avec la nouvelle règle, et les messages déjà fabriqués avec eux sont supprimés (chacun recevra le nouveau ; Issyaka reverra son message corrigé). Plus besoin d'appuyer sur « Recalculer ».
- Titres : « Du lundi 16 nov. au dimanche 22 nov. » (semaine 1 : « Jusqu'au dimanche… »).
- Testé (faux Firebase) : ancien `s4` + son message → `s4` refait (16→22/11, v:2) et `s5` créé (23→29/11), messages recréés avec les bons libellés ; formule de `kmax` vérifiée (28 j → 4, 29 j → 5, 35 j → 5, 36 j → 6).

## 30/11/2026 — v3.99.411 (bilans.js, dct-app.html) — Un seul bilan de semaine : le dernier
- Cobey : « on peut mettre uniquement celle de la semaine passée, pas la peine de mettre ceux d'avant : il y aura trop d'infos ».
- À la fabrication des messages, seul le bilan de la dernière semaine terminée de chaque container est envoyé ; les semaines plus anciennes ne produisent plus de message (leurs enregistrements restent pour les flèches ▲▼). Le bilan final n'est pas concerné.
- Testé (faux Firebase) : `s4` et `s5` existent, seul le message `s5` (« Du lundi 23 nov. au dimanche 29 nov. ») est créé ; l'ancien message `s4` d'avant le changement de règle a été supprimé.

## 30/11/2026 — v3.99.412 (bilans.js, dct-app.html) — Bilans : classements, pop-up immédiat qui revient jusqu'à lecture
- Cobey : « on peut pas afficher le pop-up directement quand il se connecte, sans les 15 secondes ? » → « on rajoute, au cas où le collaborateur change d'interface rapidement, de remettre le pop-up jusqu'à ce qu'il le lise » → « je veux ajouter le classement avec le nombre de clients ajoutés par collaborateur, monté ou descendu par rapport à la semaine d'avant, pour que chacun voie qui a ramené combien de clients, se compare et progresse » → « et le bilan du container, on a le nombre de clients aussi ? » → « ok on code tout ça, on refait celui d'Issyaka ».
- **Pop-up immédiat** : les messages se fabriquent dès la connexion à partir des bilans déjà gelés dans la base (`etapeRapide` / `fabriquerMessages`, sans attendre que les données soient « stables » : ~4 s au lieu de 15). Seul le premier du lundi, qui calcule le bilan, attend ~6 s (au lieu de 12).
- **Revient jusqu'à lecture** : le pop-up s'affiche sur presque tous les écrans (sauf connexion, ajout / modification / validation, scan, caméra, zone de texte active, autre fenêtre ouverte) et à chaque retour dans l'appli, tant que le message n'est pas lu (« Merci, compris » ou ouvert dans la liste). Les messages plus anciens ne repassent pas en pop-up (`ignoreLe`). Point rouge sur « Objectifs » de la barre du bas tant qu'un message n'est pas lu.
- **Qui a lu** (Eric) : statuts « pas ouvert l'appli » / « reçu, pop-up pas encore affiché » / « pop-up affiché, pas fermé » / « lu ✓ + date ».
- **Bilan de la semaine** : tableau « Le classement de l'équipe » (place, flèche ▲▼= par rapport à la semaine d'avant, nom, clients de la semaine, total container), même ordre qu'à l'accueil (argent apporté).
- **Bilan final** : tableau avec place, flèche par rapport au **container d'avant** (lu dans `dct_bilans/<container d'avant>/final`), clients de chaque collaborateur **semaine par semaine (S1…SN, mêmes semaines lundi → dimanche)**, total clients, apport en argent.
- **Issyaka refait** : `VREC = 3` : les bilans de semaine d'une autre version (créés avant) sont refaits au prochain passage et leurs messages supprimés ; il reverra son bilan de la semaine 5 (23→29/11) avec le classement dès sa prochaine connexion.
- Testé (faux Firebase, Playwright) : classement de la semaine (flèches, ligne « toi »), bilan final (S1–S5, flèches vs container d'avant, écarts), pop-up en ~4 s sur un écran quelconque, retour du pop-up tant que non lu puis arrêt après lecture, point rouge, anciens bilans refaits.

## 30/11/2026 — v3.99.413 (bilans.js, dct-app.html) — Bilan de la semaine : l'argent en plus des clients
- Cobey : « ajoute les prix en plus des clients pour le bilan des semaines ».
- `calculSem` : `euSem` (argent de la semaine, prix des clients ramassés dans la semaine lundi → dimanche) pour chaque collaborateur, et `eq.eu` (argent de toute l'équipe cette semaine). `VREC = 4` : les bilans de semaine déjà créés sont refaits (et leurs messages recréés : ceux qui avaient déjà lu la semaine 5 la revoient une fois avec l'argent).
- Message de la semaine : ligne « 💰 Tu as apporté X € cette semaine (équipe : Y €) » + tableau du classement avec Clients et € de la semaine, Clients et € du total container.
- Testé (faux Firebase) : message de la semaine avec les 4 colonnes, bilan final inchangé.

## 30/11/2026 — v3.99.414 (objectifs.js, dct-app.html) — Semaine bonus (container prolongé) + semaines lundi → dimanche dans Objectifs
- Cobey (capture Objectifs : « semaine 5 sur 5, chargé » alors que le container est prolongé) : « vu qu'on prolonge une semaine en plus, on devrait pas avoir un autre visuel ? » → « ok ».
- `infoContainer` : nouveaux champs `bonus` (0 à 2 semaines), `NT` (= N + bonus), `semT` (semaine affichée). Une semaine bonus existe quand la date de chargement est dépassée et que le container est encore « en préparation » (pas « Parti »). Les objectifs restent sur N semaines (100 clients, 20 par dimanche).
- Page Objectifs : barre **S6 « bonus »** (dates, dépôts / France), frise à 6 étapes, bandeau « **prolongé** » (au lieu de « chargé »), titre « Semaine 6 · bonus », résumé « 🎁 Semaine 6 (bonus) : N clients ramassés… ils s'ajoutent au total, sans changer les objectifs » ; libellés du classement et de l'accueil idem.
- **Semaines lundi → dimanche** dans toute la page (comme les bilans) : `idxSem` / `debutSemaine` (barres, « +N cette semaine » du classement, statsContainer). Le chiffre des barres change donc un peu (la semaine finit le dimanche de collecte).
- Testé (faux Firebase, capture) : container du 29/11 en préparation le 30/11 → S1…S5 + S6 bonus (4 clients), frise 6 étapes, bandeau prolongé, message bonus.

## 30/11/2026 — v3.99.415 (bilans.js, rappels.js, dct-app.html) — Pop-up des bilans et liste « À rappeler » : écoute posée avant la connexion
- Cobey : « Issyaka s'est connecté plusieurs fois aujourd'hui mais il y a toujours "reçu, pop-up pas encore affiché" » → « pareil pour Abdoulaye ».
- **Cause trouvée** : `firebaseReady` est vrai dès le démarrage de l'appli et `currentUser` vaut Issyaka par défaut (`COLLABS[0]`). `bilans.js` et `rappels.js` posaient donc leur écoute Firebase (`.on('value')`) **avant le code PIN**, avec un profil par défaut et sans jeton : la base la refusait, et le code ne réessayait jamais (`ecoute = true` pour toujours) → les messages n'étaient jamais lus par l'appli → aucun pop-up (alors que les messages existaient bien dans la base) ; la liste « À rappeler » était vide pour la même raison.
- **Corrections** : `connecte()` (pas sur l'écran de connexion + `firebase.auth().currentUser` si disponible) exigé avant toute écoute ; si une écoute est refusée, elle repart au passage suivant (`ecouteMoi / ecouteTous / ecoute` remis à faux) ; si la personne connectée change, l'écoute repart avec le bon profil (`ecouteId`).
- Le pop-up s'affiche **par-dessus** les autres fenêtres (z-index 2147483000 : Face ID, nouveautés…) et n'attend plus que pour une saisie (écrans de connexion / ajout / modification / validation / scan / caméra, frappe dans les 6 dernières secondes, fenêtre d'appel ouverte).
- **Diagnostic** : quand le pop-up est bloqué, la raison, l'écran et la version de l'appli sont notés dans `dct_messages/<id>/<message>/blocage` et affichés dans « Qui a lu son bilan ? » (« bloqué : écran … · 15:42 · v3.99.415 », ou « aucun blocage noté : l'appli n'a peut-être pas été rouverte depuis la mise à jour »).
- Testé (faux Firebase, base qui refuse tout avant la connexion) : plus aucune écoute avant le PIN ; après la connexion la liste « À rappeler » se charge, le pop-up s'affiche par-dessus la fenêtre Face ID ; tests des bilans (semaine, final) et de la case « À rappeler » repassés.

## 30/11/2026 — v3.99.416 (objectifs.js, dct-app.html) — « Cette semaine » : les dépôts directs sur une ligne à part
- Cobey (capture Objectifs d'Issyaka : « 0 / 6 inscrits » alors qu'il a un « +1 cette semaine ») : « les clients de dépôt direct sont comptabilisés dans ces chiffres-là ? » → « si les inscrits sont mélangés avec les ramassés, ça fera bizarre » → « ok fais ».
- Constat : le bloc « Cette semaine » ne compte que les clients **inscrits** (collecte du dimanche + France) depuis lundi ; les dépôts directs sont tout de suite « ramassés » et déjà comptés dans « N / 30 clients ramassés » et « +N cette semaine ».
- `inscritsSemaine` renvoie aussi `dep` (dépôts directs inscrits depuis lundi par la personne) : **pas** ajouté au compteur des inscrits (pas de double compte), mais une ligne « ➕ N dépôt(s) direct(s) cette semaine, déjà compté(s) dans tes clients ramassés » sous la barre (seulement s'il y en a). Titre : « inscrits depuis lundi, pas encore ramassés » ; phrase : « Les clients des collectes comptent comme ramassés après la collecte de dimanche ».
- Testé (faux Firebase) : 5 dépôts directs de la semaine → compteur « 0 / 1 inscrits » inchangé + ligne « ➕ 5 dépôts directs… ».

## 30/11/2026 — v3.99.417 (objectifs.js, dct-app.html) — Une case « Dépôts directs » à part
- Cobey : « Non, c'est moche. Mieux vaut laisser la case inscrit, et faire une autre même case pour les dépôts directs : on sait combien de dépôts directs ont été faits. Deux trucs différents. »
- La ligne ➕ sous « Cette semaine » (v3.99.416) est retirée. Nouvelle case **📥 DÉPÔTS DIRECTS · depuis lundi** sous « Cette semaine » : « N dépôt(s) direct(s) » (toujours affichée, 0 compris) et « Un dépôt direct compte tout de suite comme client ramassé : ces N sont déjà dans tes clients ramassés ». La case « Cette semaine » (inscrits) reste telle quelle (titre « inscrits depuis lundi, pas encore ramassés »).
- Testé (faux Firebase, capture) : case inscrits « 0 / 1 inscrits » + case « 5 dépôts directs ».

## 01/12/2026 — v3.99.418 (departs.js v2.22.133, dct-app.html) — Clients fûts : nombre de colis transportés (3 et pas 6)
- Cobey (capture fiche Mme Daramé : « Colis : 3 Achat d'un fût 270 L, 3 Fût 270 L · Nombre de colis 6 ») : « il faut qu'on voie le nombre de colis transportés, 3, pas 6 ; sur la facture on laisse les fûts, mais pas ici — Mamadou peut se demander s'il y a 3 ou 6 colis » → « ok fais ».
- Cause : à la vente d'un fût la fiche porte 2 lignes (« Achat d'un fût 270 L » = le prix, « Fût 270 L » = le colis transporté) ; `nbColis` et le résumé `colis` additionnaient les deux (les étiquettes étaient déjà justes depuis le 15/11).
- `_depColisTransportes(c, lignes)` : toutes les lignes sauf « Achat d'un fût » (si une fiche n'a que des lignes d'achat, on garde tout). Utilisé par `_depMajDepuisLignes` (édition d'une fiche) et par la vente d'un fût : `colis` et `nbColis` sans la ligne d'achat ; `colisDetail` (facture), `prix` et paiements inchangés.
- **Fiches déjà créées** : `_depNormaliserColisFuts` recalcule une fois `colis` / `nbColis` des fiches fûts existantes (collectes, livraisons, dépôt) et n'écrit que ces deux champs (`dct/clients/<collecte>/<client>/colis|nbColis`, `dct_depot/<client>/…`). Direction seulement, une fois connectée, données chargées (8 s après), puis toutes les 5 min (cas des nouvelles fiches).
- Testé (faux Firebase) : fiche 3 + 3 → « 3 Fût 270 L » / 3 colis, prix 495 et lignes de facture inchangés, DB mise à jour (colis, nbColis seulement), 2e passage = 0 fiche ; fiche ordinaire (2 cartons) inchangée ; étiquettes = 3.

## 01/12/2026 — v3.99.419 (departs.js v2.22.134, dct-app.html) — Fiche client : accès direct à la facture et aux étiquettes, « Scanner le suivant »
- Cobey : « on filme des colis, on scanne le QR code pour retrouver le client, mais il y a des étiquettes mal imprimées : après le scan on ne peut pas imprimer l'étiquette directement, il faut repasser par la tournée du client et chercher son nom » → « il faut qu'on puisse accéder directement à la facturation, parce qu'on n'a pas accès à la facturation qui donne accès aux étiquettes » → « ok fais ».
- Constat : après un scan on arrive sur la fiche de lecture (demande du 09/10) ; seuls les clients fûts y avaient un bouton « Facture et paiements » ; l'étiquette ne s'ouvrait que depuis la facture ou la tournée.
- `depBarreFicheHtml` (fiche de lecture collecte / dépôt / France, et fiche France `_renderFicheFrance`) : **🧾 Facture et paiements** (clients fûts : celui qui existait déjà) · **🏷️ Étiquette** (directement, sans passer par la facture) · **📷 Scanner le suivant** (seulement quand la fiche a été ouverte par un scan : `_depFicheViaScan`).
- 🏷️ Étiquette : fenêtre « Étiquettes de <client> » avec une case par étiquette (« 2/3 · Carton ») : **Imprimer la sélection** (réimprimer seulement celle qui est mal imprimée) ou **Toutes les étiquettes (N)**. Une étiquette réimprimée seule garde son compteur (2/3) et son numéro (`idx` du plan `_depPlanEtiquettes`). « Retour » depuis l'écran des étiquettes ramène à la fiche (`_depEtqVientFiche`). Même règle qu'avant : le client doit être rattaché à un container.
- Pas de nouveau contrôle de droits sur la facture : elle s'ouvre comme depuis la tournée (aucun filtrage des montants dans `depOuvrirFacture`).
- Testé (faux Firebase) : fiche ouverte « par scan » → 3 boutons ; fenêtre de choix (1/3 Carton, 2/3 Carton, 3/3 Machine) ; sélection de la 2/3 → 1 étiquette « 2/3 » numéro …-2 ; « Toutes » → 3 étiquettes ; Retour → fiche.

## 02/12/2026 — v3.99.420 (departs.js v2.22.135, dct-app.html) — Client France « Parti » archivé : l'ouverture de sa facture ne perd plus les paiements
- Cobey (capture facture Mamadou Loum, CL-0378, France) : « on essaie de lui faire un versement, il a payé 100 €, ça ne valide pas ; chacun l'a fait, ça n'a pas marché » → « ok corrige ».
- Cause : quand un client France est marqué « Parti » (rangé dans un container, ici par Issyaka le 01/12 à 18h08 ; le container, lui, n'est pas parti), `_frArchiverClientParti` copie sa fiche complète dans `france_archive/clients/<id>` et allège la fiche live. `_frAssurerDetailClientArchive` (ouverture de la fiche / facture) REMPLAÇAIT ensuite toute la fiche en mémoire par cette copie figée : les paiements enregistrés depuis disparaissaient de l'écran (« 0 € payé »), et chaque nouveau versement réécrivait `versements` avec le seul nouveau. Dans la base : un seul virement de 100 € (celui d'Eric, 02/12 16h55), jamais affiché.
- Correction : la fiche **live gagne** ; de l'archive on ne prend que ce qui manque (`colisDetail`, `hist` fusionné sans doublon). `_frArchiveAChercher` (+ garde de 4 s) évite aussi toute boucle d'ouverture quand l'archive est vide. Trois appelants alignés (facture France, facture publique, fiche France).
- Vérifié dans la base (lecture seule) : 5 clients France archivés, un seul concerné (Mamadou Loum : 100 € côté live, rien côté archive).
- Testé (faux Firebase) : fiche archivée avec 100 € → facture affiche « 100 € payé / 200 € reste », `colisDetail` et `hist` récupérés ; un 2e versement de 50 € donne bien [100, 50] en base.
- Mamadou Loum : le virement de 100 € est déjà dans la base ; il reste 200 € à encaisser.

## 02/12/2026 — v3.99.421 (departs.js v2.22.136, dct-app.html) — France : « Dans le container » au lieu de « Parti pour Dakar »
- Cobey : « le mot Parti, c'est par rapport au job d'avant : le client France n'est pas parti, il va dans le container ; tu confonds parti et rangé dans le container » → « ok fais ».
- Un client France dont la facture est validée est rangé dans un container (valeur interne `statut:'parti'`, `partiTs`, `partiPar` : INCHANGÉES, aucune migration). Seuls les textes changent : facture / fiche « ✈️ Parti pour Dakar dans X · Issyaka · date » → « 📦 Dans le container X · … » ; titre « Départ pour Dakar » → « Container » ; ligne d'Activité « a déclaré X parti pour Dakar » → « a rangé X dans le container Y » ; titre sous le nom d'un client France sans nom de container : « 📦 Dans le container ».
- « Parti » reste réservé au statut d'un **container**. Non touché : l'ancienne fonction `marquerPartis` (déclarer des colis partis depuis Mitry, plus reliée à aucun bouton).
- Testé (faux Firebase) : facture d'un client France rangé → « Dans le container Chargement DKR » ; paiements affichés comme avant.

## 03/12/2026 — v3.99.422 (mamadou.html v1.21.0, departs.js v2.22.137, dct-app.html) — Mamadou : accès anticipé aux clients avec livraison, clients par région, fiche en lecture seule avant l'arrivée
- Cobey : « Mamadou n'a la visibilité du container que quand DCT coche le bouton ; il a besoin d'anticiper les clients avec livraison pour s'organiser : un accès anticipé dès la création, mais que les clients avec livraison ; quand on coche le bouton, il a accès à tous ; et il faut le nombre total par région sans qu'il compte lui-même » → « pas la peine de la mention accès anticipé ; on peut lui montrer le prix des colis ; il ne peut rien remettre avant l'arrivée du container » → « garder la mention avec livraison pour pas qu'il soit dérouté » → aperçu → « vas-y code pour voir ».
- `mamadou.html` : `containerAutorise` laisse maintenant voir tout container du Sénégal ; **`containerComplet`** = l'ancienne règle (bouton « Visible par Mamadou » `visibleMamadou`, arrivée à Dakar, étape Départ de Mitry pour les anciens containers). `clientsDuContainer` : tant que le container n'est pas « complet », seulement les clients avec `livraisonDakar` (donc aussi les totaux, la finance, le scan, le dépôt Dakar). Pas de mention « accès anticipé ».
- Page d'un container : bandeau « 38 clients avec livraison · 12 régions » (avant) / « 52 clients dont 38 avec livraison · 12 régions » (après) + « · N affichés » quand un filtre est actif ; clients **groupés par région** (les plus chargées d'abord, groupe « 🏠 Retrait sur place · sans livraison » à la fin), en-tête « 📍 Thiès · 5 clients · 11 colis ▾ » (ou « 3 sur 5 clients » si un filtre est actif), un appui ouvre / ferme (la 1re région est ouverte, tout s'ouvre pendant une recherche). Menu « Livraison » toujours là (« Avec livraison » par défaut avant le feu vert, « Toutes » après) ; le menu des régions est remplacé par les groupes.
- **Fiche client en lecture seule tant que le container n'est pas arrivé à Dakar** (`_mnLectureSeule`) : plus de photos de remise, d'encaissement ni de bouton « Valider la livraison » ; message « Consultation : la remise du colis s'ouvre à l'arrivée du container à Dakar ».
- `departs.js` : texte de l'interrupteur « Visible par Mamadou » mis à jour (« Mamadou ne voit que les clients avec livraison… » / « voit TOUS ses clients »).
- Testé (Playwright, faux Firebase minimal) : sans `visibleMamadou` → 5 clients avec livraison, 3 régions, groupes Dakar / Thiès / Saint-Louis, menu région supprimé ; avec `visibleMamadou` → 8 clients dont 5 avec livraison, groupe Retrait sur place ; recherche « awa » → « 1 sur 2 clients » ; fiche d'un container non arrivé → pas de bouton de validation ni de photos ; container arrivé → comme avant.

## 03/12/2026 — v3.99.423 (mamadou.html v1.21.1, dct-app.html) — Mamadou : « En préparation » au lieu de « En route » pour un container pas encore chargé
- Cobey (capture liste des containers de Mamadou) : « c'est quoi la logique du classement ? » → ordre = arrivés à Dakar d'abord, puis du départ le plus récent au plus ancien ; le container du 29/11 (encore en préparation en France) affichait « 🚢 En route · pas encore arrivé » → « ok ».
- `_cdEtat` : nouvel état `prep` (statut « preparation ») ; carte orange clair « 📦 En préparation · chargement prévu le 29 novembre · N clients avec livraison » (« avec livraison » tant que le container n'est pas ouvert en entier) ; ligne de suivi « 📦 En préparation en France » dans le détail. Ordre de la liste : arrivés → en route → en préparation (puis date de départ la plus récente d'abord, dépôt Dakar tout en bas).
- Testé (Playwright, faux Firebase minimal) : 2 arrivés, 1 en route, 1 en préparation dans cet ordre, couleurs et textes corrects.

## 03/12/2026 — v3.99.424 (mamadou.html v1.21.2, dct-app.html) — Mamadou : barres séparatrices par statut dans la liste des containers
- Cobey : « je veux bien des barres séparatrices pour chaque statut : là tout est les uns après les autres ».
- `ouvrirContainers` : un titre avec un trait avant chaque groupe — « ✅ ARRIVÉS À DAKAR » (vert), « 🚢 EN ROUTE » (bleu), « 📦 EN PRÉPARATION » (orange), « 🏠 DÉPÔT DAKAR » (gris) — classe `.cont-sep`.
- Testé (capture) : 2 arrivés, 1 en route, 1 en préparation, dépôt, chacun sous son titre.

## 03/12/2026 — v3.99.425 (mamadou.html v1.21.3, dct-app.html) — Mamadou : le « dépôt » en bas de liste est le dépôt d'attente en France
- Cobey : « le dernier, Dépôt Dakar, j'ai pas compris c'était quoi ».
- Erreur de ma part (v3.99.424) : le dernier groupe est le **« Dépôt (en attente) »** = container virtuel `DEPOT` des clients détachés d'un container et en attente à **Mitry, en France** (pas Dakar). Titre du séparateur corrigé : « ⏸️ En attente en France (dépôt de Mitry) ». Son nom n'est plus écrit avec des codes HTML (`D&eacute;p&ocirc;t` pouvait s'afficher tel quel) : « Dépôt (en attente) ».
- Question posée à Cobey : Mamadou doit-il voir ce dépôt d'attente ?

## 03/12/2026 — v3.99.426 (mamadou.html v1.21.4, dct-app.html) — Mamadou ne voit plus le dépôt d'attente de Mitry
- Cobey : « non, il ne doit pas voir ce qu'il y a à Mitry, que ce qu'il y a dans le container ».
- `containerAutorise(DEPOT)` renvoie maintenant faux : le « Dépôt (en attente) » (clients détachés d'un container, en France) disparaît de sa liste, de la recherche et du scan (« hors de votre périmètre »). Le Dépôt Dakar (colis arrivés à Dakar) n'est pas concerné.
- Testé : liste avec un client dans le dépôt d'attente → le dépôt n'apparaît plus ; arrivés / en route / en préparation inchangés.

## 03/12/2026 — v3.99.427 (departs.js v2.22.138, mamadou.html v1.21.5, dct-app.html) — « Voir son interface » ouvre toujours la dernière version de la page de Mamadou
- Cobey : « c'est quelle version ? je suis en 426 (puis 427) et je ne vois pas les séparations ». Vérifié : GitHub Pages avait bien publié (déploiement de caee6bb réussi à 14h04) ; mais le bouton « 👁️ Voir son interface » (Réglages > Mamadou) ouvrait toujours la même adresse `mamadou.html?direction=…` → l'iPhone (et le cache de 10 min de GitHub Pages) pouvait montrer l'ancienne page.
- `depOuvrirInterfaceMamadou` : l'adresse porte maintenant `&v=<version>-<heure>` → toujours la dernière version.
- `mamadou.html` : « Version v1.21.5 » affichée sous le titre de l'accueil, pour vérifier d'un coup d'œil (son propre numéro, différent de celui de l'appli DCT).
- Testé (Playwright) : la page affiche « Version v1.21.5 ».

## 04/12/2026 — v3.99.428 (departs.js v2.22.139, dct-app.html) — Facture France : après validation, le retour ramène là d'où l'on vient
- Cobey : « Issyaka … a validé un paiement d'un client France, Macraft Yves, de 240 €… quand il a appuyé sur retour, il est retombé sur l'interface de la tournée. Il n'est pas revenu là par où il est rentré. » Vérifié dans la base : client « Margraf Yves », versement de 240 € par Issyaka le 04/12 à 16h20, facture validée — rien de perdu.
- Cause : sur l'écran Documents (après validation), le bouton « 🚚 Retour à la tournée » renvoyait un client France vers la liste France, quel que soit le chemin d'arrivée.
- Correction : `depOuvrirFactureFrance` mémorise le retour (`window._depFactRetourFrance` : fiche, camion France, fidélité, Dépôt Dakar) ; pour un client France, le bouton devient « ← Retour à la fiche du client » / « au camion » / « à la fidélité » / « au Dépôt Dakar » et y ramène (`depRetourDocumentsListe`). Les collectes ne changent pas. Au passage : le chemin « client archivé » gardait mal le retour Dépôt Dakar (paramètre oublié).
- Testé (Playwright, faux Firebase) : les 4 chemins arrivent sur Documents avec le bon libellé et reviennent au bon écran ; aucune erreur.

## 04/12/2026 — mamadou.html v1.22.0 — Page de Mamadou : liste d'un container au look DCT
- Cobey : « c'est pas possible d'avoir quelque chose qui ressemble aux nouvelles interfaces de DCT tout en gardant ses codes… il n'a pas accès à tous les prix » ; « il voit que le manque à encaisser… quand c'est soldé, il voit que la mention soldée » ; aperçu « c'est super gros » → version compacte ; « ok vas-y code ».
- Liste des clients d'un container : fond dégradé V2, filtres Tous / Reste à payer / Soldés en barre segmentée, cartes avec pastille N°, nom (repli prénom+nom ou destinataire si le nom manque), ville de livraison ou « Retrait sur place », bloc foncé « RESTE À PAYER xx FCFA · € » ou « ✅ Soldé » (jamais le total ni le payé), colis, livraison.
- Un seul bouton : « 👁️ Voir » avant l'arrivée ; après l'arrivée « 📷 Remettre au client » (ouvre la fiche : photo + validation obligatoires, comme décidé en v3.99.59), disparaît une fois remis (mention « ✅ Remis au client — date »). Prévenir le destinataire / Copier inchangés. Couleur de la carte selon remis / pas remis inchangée.
- Testé (Playwright) : avant / après l'arrivée, client remis, filtres, recherche, régions ; aucune erreur.

## 04/12/2026 — mamadou.html v1.22.1 — Page de Mamadou : moins de vert, une tuile par région
- Cobey (photo de l'écran) : « c'est pas trop vert sur vert ? y a pas un truc qui cloche ? » ; « le classement des régions c'est bien, mais tout est les uns en bas des autres, c'est pas agréable à l'œil » ; « ok fais les deux ».
- Cartes : plus de fond coloré sur toute la carte ; seul le haut (nom) change après l'arrivée : vert = remis, orange = pas encore remis. « Prévenir le destinataire » / « Copier » disparaissent une fois le client remis.
- Régions : chaque région est une tuile blanche (nom + pastille clients · colis) ; ouverte, ses clients sont dans un cadre léger sous la tuile. Après l'arrivée : pastille « x/n remis » (verte quand tout est remis). « Retrait sur place » raccourci.
- Testé (Playwright) : avant / après l'arrivée, client remis ; aucune erreur.

## 04/12/2026 — mamadou.html v1.23.0 — Accueil de Mamadou au look « cristal » de DCT, avec sa photo
- Cobey : « même sa page d'accueil, elle est un peu à l'ancienne… il faudrait lui mettre aussi sa photo de profil… cristal vert comme nous, comme DCT » ; aperçu validé : « ok fais ».
- Accueil : même fond photo (fond-connexion.jpg) et mêmes tuiles de verre colorées que l'accueil DCT V2 ; sa photo en rond + « Bonjour Mamadou Niass » ; logo DCT détouré (logo-dct.png) en haut à droite. Les 4 boutons ne changent pas. Fond seulement sur l'accueil (`body.mn-cristal`, posé par goTo).
- Photo : `dct_profils_photos/MN` (celle mise dans DCT) si elle existe, sinon `photos-defaut/MN.jpg`.
- Icône cassée de « Saisie de secours » (caractère ⌣ qui s'affichait comme un trait) remplacée par un dessin de clavier.
- Testé (Playwright) : accueil, puis containers (le fond normal revient) ; aucune erreur.

## 04/12/2026 — mamadou.html v1.24.0 — Page de Mamadou : « Ajouté par » avec la photo sur chaque client
- Cobey : « à côté de chaque client pour Mamadou Niass, on devrait mettre le nom de celui qui l'a ajouté… comme dans DCT, le nom avec la photo » ; pas de bouton d'appel (« il passera l'appel par WhatsApp ») ; « ok fais ».
- Carte client : en haut à droite, petite photo ronde + « Ajouté par <prénom> ». Collecte : `c.by` ; Dépôt / France : `c.creePar` (id) / `c.creeParNom`. Photo : `dct_profils_photos/<ID>` (lue une fois), sinon `photos-defaut/<ID>.jpg`, sinon initiale en couleur. Rien si l'auteur est inconnu.
- Testé (Playwright) : prénoms et photos affichés ; aucune erreur.

## 04/12/2026 — mamadou.html v1.24.1 — Page de Mamadou : un seul vert par carte
- Cobey : « assez difficile de différencier les cases avec tout ce vert » ; après plusieurs aperçus refusés : « je préfère la version actuelle… c'est juste que tous les verts qu'on voit là, c'est ça qui est gênant » ; aperçu avant/après validé : « ok fais ».
- Seul le haut de la carte reste vert (client remis). Case « ✅ Soldé » en gris clair (texte noir) ; ligne « Remis au client — date » en gris, sans fond. Rien d'autre ne change.
- Testé (Playwright) ; aucune erreur.

## 04/12/2026 — mamadou.html v1.24.2 — Page de Mamadou : encaissements en blanc, retrait sur place en premier, noms de région sur une ligne
- Cobey : « mes encaissements, il est trop vert… dans le même vert que le fond » ; « le retrait sur place, il doit être en premier, pas en dernier… il y a plus de clients qui retirent sur place » ; + noms de région coupés sur 2-3 lignes ; « ok fais les trois ».
- « Mes encaissements » : case blanche (titre et montants restent en vert foncé). « Retrait sur place » en tête de liste (ouvert par défaut, comme la 1re région). En-tête de région : nom sur toute la largeur, pastilles (remis, clients · colis) sur la ligne en dessous.
- Testé (Playwright) ; aucune erreur.

## 04/12/2026 — mamadou.html v1.24.3 — Page de Mamadou : case noire « RESTE À PAYER » détaillée (colis, livraison, total à encaisser)
- Cobey : « on comprend pas trop à quoi correspond le reste à payer… dans DCT on a à quoi correspond chaque montant » ; aperçu : « le franc CFA dépasse de la case » ; « colis prix, c'est le prix ou ce qui reste à payer ? on comprend pas » ; « ok fais ».
- Case noire : titre « RESTE À PAYER », colonnes « COLIS » et « LIVRAISON » (seulement si une livraison est facturée) avec le reste en FCFA + € (ou « ✅ Déjà payé »), puis « TOTAL À ENCAISSER » en orange sur toute la largeur. Toujours jamais le total de la facture ni le payé. « ✅ Soldé » (gris) seulement si colis ET livraison sont réglés. La pastille livraison sous la case est retirée (son contenu est dans la case).
- Testé (Playwright, écran de 360 px) : rien ne dépasse ; aucune erreur.

## 04/12/2026 — mamadou.html v1.24.4 — Page de Mamadou : case « COLIS À REMETTRE » encadrée
- Cobey : « une mention qui indique le nombre de colis… pour chaque client il sait combien de colis il doit avoir » ; « la description des colis devrait être aussi encadrée, comme pour les prix… trop en arrière-plan » ; « 2 colis, 2 cartons… doublon, c'est bizarre » ; « ok fais ».
- Vérifié dans la base (lecture seule) : containers DKR du 25/10 (83 clients) et du 29/11 (88 clients) : tous ont un nombre de colis ; fûts comptés sans la ligne d'achat. Un lot compte pour 1 colis (question posée à Cobey : cartons d'un lot attachés ou séparés ?).
- Sous la case de l'argent : case encadrée « COLIS À REMETTRE », description en gros, regroupée (« Fût 270 L, Carton, Carton, Fût 270 L » → « 2 Fût 270 L, 2 Carton ») ; pastille « N colis en tout » (nbColis) seulement s'il y a plusieurs sortes de colis ou si le nombre ne se lit pas dans la description ; jamais pour un lot.
- Testé (Playwright) ; aucune erreur.

## 05/12/2026 — v3.99.429 (departs.js v2.22.140) — Nouvelle case « OFFRE RAMADAN » (50 fûts offerts)
- Cobey : « On vient de faire une offre spéciale Ramadan où on offre 50 fûts… On voudrait une case pour pouvoir lister toutes ces personnes » ; « C'est les collaborateurs qui inscrivent les clients au fur et à mesure qu'ils ont des confirmations » ; « ok fais ».
- Nouveau fichier `ramadan.js` ; données `dct_ramadan/<id>` (téléphone, prénom, nom, ville, note, inscrit par, date, étape). Case violette sur l'accueil, ouverte à tout le monde (terrain et bureau).
- Compteur « n / 50 fûts offerts » ; au-delà de 50 = liste d'attente (un désistement fait monter le premier en attente). Même numéro de téléphone refusé deux fois.
- 4 étapes : inscrit → fût vide remis → fût rempli récupéré → dans le container. Elles avancent toutes seules d'après le même numéro de téléphone (livraison de fûts facturée ; fiche de collecte/dépôt avec un fût ; fiche rangée dans le container), sinon bouton « Changer l'étape ».
- Les fûts achetés vont dans le stock normal (rien de spécial). Désistement → Corbeille 30 jours (section « Offre Ramadan »).
- Testé (Playwright, faux Firebase) : 52 inscrits = 50 + 2 en attente, doublon bloqué, inscription, étape automatique « Dans le container », désistement → corbeille ; aucune erreur.

## 05/12/2026 — v3.99.430 (departs.js v2.22.141) — Offre Ramadan : le fût est OFFERT sur la facture du client
- Cobey : « les fûts, nous, on va les acheter. C'est juste qu'on va pas redonner le prix au client » ; « il faudra pas mettre le prix qu'on a acheté sur la facture du client. Il faudra juste mettre offert pour lui » ; « ok, c'est parti, fait ».
- Achat des fûts : inchangé (dépense de la caisse avec le nombre de fûts, au prix payé) → stock normal.
- « Vendre un fût » : nouveau choix « 🌙 Offre Ramadan (fût offert) ? Non · 35 € / Oui · offert ». Oui → ligne « Achat d'un fût 270 L · Offre Ramadan » à 0 € : le fût sort du stock, la facture affiche « OFFERT » (jamais de prix), le cadre « Paiements par poste » affiche « 🌙 FÛT OFFERT · rien à payer » ; tout versement va aux colis. Les ventes de fûts des finances comptent le vrai prix des lignes (un fût offert = 0 €).
- Case Ramadan : bouton « 🛢️ Donner le fût vide » sur chaque inscrit (étape 1) → ouvre « Vendre un fût » déjà rempli (nom, téléphone, Offre Ramadan cochée), retour vers la case Ramadan. Réservé à qui peut ouvrir la case Fûts. L'étape « Fût vide remis » se coche toute seule (même numéro).
- Testé (Playwright, faux Firebase) : fiche créée à 0 € avec la ligne Ramadan, stock 10 → 9, facture interne et facture client (facture.html) « OFFERT », vente normale toujours à 35 €, étape Ramadan avancée ; aucune erreur.

## 05/12/2026 — v3.99.431 — Case Ramadan : numéro du fût bien visible
- Cobey : « il faut aussi numéroter les clients parce qu'on a dit 50 barigots. Donc il faut qu'on soit facilement visible au niveau des quantités ».
- Chaque carte : gros carré violet « FÛT 12 / 50 » (en attente : carré gris « ATTENTE 1 »). En-tête : « 19 / 50 fûts attribués · il reste 31 fûts » (+ nombre en attente).
- Testé (Playwright) ; aucune erreur.

## 05/12/2026 — v3.99.432 (departs.js v2.22.142) — Fûts Ramadan : le bon lot se choisit tout seul
- Cobey : « comment distinguer les fûts de Ramadan avec les fûts normaux ? » ; proposition (lot « Fût 270 L Ramadan » à l'achat, choix automatique) : « Ok ».
- À l'achat : type de fût « Fût 270 L Ramadan » → lot à part dans le stock.
- « Vendre un fût » : « Oui · offert » choisit tout seul un lot dont le type contient « Ramadan » ; « Non · 35 € » (et l'ouverture du formulaire) choisit un lot normal. On peut toujours corriger à la main.
- Testé (Playwright, deux lots) : Donner le fût vide → lot Ramadan (futLots = lot Ramadan), Offert/Non bascule le lot, vente normale sur lot normal à 35 € ; aucune erreur.

## 05/12/2026 — v3.99.433 — Case Ramadan : menu déroulant à la place des puces, mots sous les étapes
- Cobey : « C'est quoi les différentes icônes ? » ; « Ok fais mais le filtre est moche, c'est mieux des menus déroulants comme on fait déjà dans l'interface ».
- Les puces d'icônes sont remplacées par un menu déroulant : « Tous les clients (n) », « 📝 Inscrits · attendent leur fût (n) », « 🛢️ Fût vide remis (n) », « 📦 Fût rempli récupéré (n) », « 🚢 Dans le container (n) », « ⏳ Liste d'attente (n) ».
- Sur chaque carte, un mot sous chaque étape : Inscrit · Fût remis · Récupéré · Container.
- Testé (Playwright, 53 inscrits) : menu, filtres « Fût vide remis » (7) et « Liste d'attente » (3) ; aucune erreur.

## 06/12/2026 — v3.99.434 — Case Ramadan : une ancienne fiche ne fait plus avancer l'étape
- Cobey : « Abdoulaye a ajouté une cliente… mais je vois que son statut est déjà dans le conteneur… Peux-tu m'expliquer ce qu'il a fait ? »
- Vérifié dans la base (lecture seule) : aucune étape mise à la main. La cliente est une habituée : plusieurs anciennes fiches avec des fûts, dont une SANS date de création, rangée dans un container → l'appli l'a prise pour son fût Ramadan.
- Correctif : seules comptent les fiches marquées Ramadan (vente « offert ») ou créées APRÈS l'inscription. Une fiche sans date ne compte plus.
- Testé (Playwright, cas reproduit) : « Inscrit » avec les anciennes fiches, « Fût rempli récupéré » avec une nouvelle fiche ; aucune erreur.

## 07/12/2026 — v3.99.435 (departs.js v2.22.143) — Notification : le bouton « Envoyer à toute l'équipe » dit ce qui se passe
- Cobey (capture, message « Arrivé du container à 14h… ») : « Le bouton fonctionne pas ».
- Vérifié dans la base (lecture seule) : le message n'est arrivé ni dans dct_annonces ni dans dct_file_push. Le code du bouton marche (test) : le téléphone n'était sans doute plus relié à la base, et Firebase garde alors l'envoi en attente sans rien afficher.
- Le bouton affiche « ⌛ Envoi en cours… » ; sans réponse au bout de 10 s : « ⚠️ Message pas encore parti : pas de connexion à la base. Ferme complètement l'appli, rouvre-la, puis renvoie. » Double appui bloqué. Refus de la base → message clair.
- Testé (Playwright) : envoi normal (2 écritures + toast) ; envoi bloqué → message au bout de 10 s, bouton rétabli ; aucune erreur.

## 07/12/2026 — v3.99.436 (departs.js v2.22.144) — Notification : plus de ligne dans Activité
- Cobey (capture d'Activité) : « Quand j'envoie une notif, c'est pas besoin de la mettre en notification. Ça fait bizarre un peu, parce que la notif, il n'y a même pas mon nom dans la notif. »
- L'envoi d'un message à toute l'équipe n'écrit plus « Eric a envoyé un message… » dans Activité. Le message reste visible dans « Déjà envoyé ».
- Testé (Playwright) : 2 écritures (message + notification), plus aucune dans activite_items ; aucune erreur.

## 07/12/2026 — v3.99.437 (departs.js v2.22.145) — Impressions beaucoup plus rapides (étiquettes du camion, factures)
- Cobey : « quand on fait imprimer tout, c'est super lent. On appuie sur le bouton, il charge. Avant c'était assez rapide… Tu vérifies et corriges. »
- Cause : html2canvas recopie tout le document avant chaque capture. L'allègement du 15/11 retirait les enfants directs de <body>, mais les écrans sont tous dans div.app (94 écrans) : il ne retirait plus rien. Et chaque étiquette recopiait aussi toutes les autres étiquettes du lot et la feuille de style V2 (450 Ko).
- Correctif : on retire les « frères » à chaque niveau jusqu'à <body> (remis en place ensuite) ; chaque étiquette ne recopie que la sienne, sans look-v2.css ; pour toutes les impressions (factures, devis…), les écrans qui ne contiennent pas le document ne sont plus recopiés.
- Mesuré (Playwright, même machine) : 20 étiquettes 33 s → 7,5 à 9 s ; facture 4,8 s → 3,3 s. Rendu identique (comparaison d'images : facture identique au pixel, étiquette identique hors QR, qui change à chaque impression). Tous les écrans reviennent bien (94/94) ; aucune erreur.

## 07/12/2026 — mamadou.html v1.25.0 — On sait par où Mamadou ouvre chaque client
- Cobey : « comment Mamadou Niass utilise son application ? Est-ce qu'il passe tout le temps par les QR codes ? Est-ce qu'il passe par le scan de secours ? » ; « Ok, vas-y, fais, comme ça on aimerait bien savoir comment il travaille, par où il passe ».
- Avant : rien ne le notait. Activité existante (lecture seule) : 454 connexions, 238 photos de remise, 168 livraisons validées.
- Chaque livraison validée et chaque encaissement notent `via` : qr / secours / liste / depot / encaissements, et la ligne d'Activité de DCT l'affiche, ex. « Mamadou Niass a validé la livraison de X (📷 par QR) ».
- Testé (Playwright) : via = qr, secours, liste selon l'écran d'origine ; textes d'Activité ; page de Mamadou inchangée par ailleurs ; aucune erreur.

## 07/12/2026 — mamadou.html v1.25.1 — Le chemin de Mamadou n'apparaît plus dans l'Activité
- Cobey : « c'est pas forcément de les mettre dans la notification… quand je te demanderai, j'aimerais bien savoir comment il travaille… Il n'y a pas besoin de tout notifier ».
- Les lignes d'Activité redeviennent comme avant ; le champ `via` (qr / secours / liste / depot / encaissements) reste enregistré en silence sur `livraisonValidee`, `remisAuClient` et chaque versement, pour faire un bilan à la demande (lecture seule).
- Testé (Playwright) : via toujours écrit, textes d'Activité sans mention ; aucune erreur.

## 07/12/2026 — mamadou.html v1.25.2 — Le chemin de Mamadou revient dans l'Activité
- Cobey : « Bah, laisse ce que t'as mis dans activité, c'était pas mal en vrai. »
- Retour à l'affichage de la v1.25.0 : « … a validé la livraison de X (📷 par QR) » / « (⌨️ par saisie de secours) » / « (📋 par la liste du container) », idem pour les encaissements. Le champ `via` reste enregistré.
- Testé (Playwright) ; aucune erreur.

## 07/12/2026 — v3.99.438 (departs.js v2.22.146) — Recherche par destinataire : Collecte, Dépôt Dakar, France
- Cobey : « Est-ce qu'on peut faire une recherche sur les destinataires… des collaborateurs mettent des fois le nom des destinataires sur les colis » ; « Rajoute pour les collecte, dépôt Dakar et France ».
- Avant : seuls le détail d'un container et le Dépôt d'attente cherchaient le nom du destinataire.
- Collecte (liste des clients), Dépôt Dakar et France & Europe cherchent maintenant aussi le nom et le téléphone du destinataire (numéro tapé avec ou sans espaces). Textes des champs de recherche mis à jour.
- Testé (Playwright) : « fatou », « 77 555 », « 775556 », « ibou » retrouvent le bon client dans les 3 recherches ; un mot absent ne renvoie rien ; aucune erreur.
## 08/12/2026 — v3.99.439 (departs.js v2.22.147) — Case « Discussion » : chat de l'équipe + qui est dans l'appli
- Cobey : « C'est possible de créer un chat dans l'application et voir les personnes qui sont en ligne ou pas » ; « le point vert signifie qu'elle est dans l'appli maintenant […] qu'elle est joignable » ; « ok fais » (après l'aperçu).
- Nouveau fichier `discussion.js`. Case DISCUSSION sur l'accueil (après France), visible par tout le monde : « ● N en ligne », non-lus, pastille rouge.
- Liste : groupe « Toute l'équipe » en haut, puis « Dans l'appli maintenant » (point vert) et « Pas dans l'appli » (« vu il y a… »). Toucher une personne = message privé.
- Point vert = appli ouverte à l'écran (signe de vie chaque minute ; écran éteint / appli en arrière-plan = plus vert).
- Sous mon dernier message : « ✓ Envoyé », « ✓✓ Lu » (privé) ou « ✓✓ Lu par … » (groupe).
- Notification téléphone à chaque message pour ceux qui n'ont pas l'appli ouverte (arrive en ~1 min, par le Worker) ; la toucher ouvre la Discussion. Ceux qui ont l'appli ouverte ont un bandeau dans l'appli.
- Firebase : `dct_presence/<ID>`, `dct_chat/<conv>`, `dct_chat_dernier/<conv>`, `dct_chat_lu/<ID>/<conv>` (conv = `equipe` ou `p_<ID1>_<ID2>`).
- Testé (Playwright, faux Firebase) : liste, groupe, privé, non-lus, « Lu par », notification (cibles = hors ligne seulement), bandeau, texte HTML affiché tel quel, utilisateur terrain (AB) ; balayage des écrans sans erreur.
## 09/12/2026 — v3.99.440 — Discussion : photos et vocaux ; Discussion dans la barre du bas ; Suivi live dans la Collecte
- Cobey : « Est-ce que c'est possible d'envoyer des pièces jointes, faire des audios ? » puis « Ok, et je voudrais remplacer le bouton suivi […] sur la barre en bas par la discussion, et mettre le suivi dans la collecte ».
- Chat : bouton 📷 (photo prise ou choisie, réduite à 1280 px JPEG avant l'envoi ; toucher = plein écran) et bouton 🎤 (toucher pour enregistrer, « Envoyer » ou « Annuler », 1 min max). Le micro devient ➤ dès qu'on écrit. Photo/vocal rangés à part : `dct_chat_media/<conv>/<clé>` (chargés à l'ouverture de la conversation).
- Barre du bas (V2 et V1) : « Suivi » remplacé par « Discussion », avec pastille des non-lus. Elle se cache dans une conversation (place à la zone de saisie).
- Suivi live : nouvel onglet « 📍 Suivi live » dans la Collecte (à côté de Clients / Dispatch), ouvre le suivi de cette collecte ; bouton « ← Collecte » pour revenir (il n'existait pas en Collecte avant).
- Testé (Playwright, faux Firebase, micro simulé) : photo, vocal, zoom, notifications « 📷 Photo » / « 🎤 Message vocal », barre du bas, onglet Suivi live et retour ; balayage des écrans sans erreur.
## 10/12/2026 — v3.99.441 (departs.js v2.22.148) — Discussion en bleu azur + bouton « Envoyer à… »
- Cobey : « on pourra mettre une couleur pour le chat qui serait propre au chat […] une couleur qui n'est pas encore utilisée » → aperçu de 4 couleurs → « Bleu azur c pas mal » ; « Okok ».
- Tout ce qui touche à la Discussion passe en bleu azur (#0A84FF) : case de l'accueil, bouton de la barre du bas, pastilles, bulles, envoi, micro, photo. Le point « dans l'appli » reste vert.
- Bouton « 💬 Envoyer à… » (en haut à droite) sur : facture (collecte, dépôt, France), container (Départ), collecte, tournée d'un camion, devis ; et dans la fiche d'un client à rappeler et sur chaque inscrit Ramadan.
- On choisit une personne ou toute l'équipe, on ajoute un mot : le message arrive avec une carte « Ouvrir » qui ouvre le même écran. Le bouton retour ramène alors à la conversation. Sans accès à l'écran : « 🔒 Réservé ».
- Testé (Playwright, faux Firebase) : envoi depuis la facture, cartes collecte / tournée / Ramadan, ouverture depuis le chat et retour, carte réservée ; photos, vocaux, barre du bas ; balayage des écrans sans erreur.

## 11/12/2026 — v3.99.442 — Discussion : nouveau look + répondre / réagir / supprimer / copier
- Cobey : « Oui, pas mal pour le numéro 3. Et après, je pense aussi pour le look de l'interface des messages. Il est assez simple. Peux-tu me proposer autre chose? » → aperçu → « Ok ».
- Appui long (ou clic droit) sur un message : 5 réactions (👍 ✅ ❤️ 😂 🙏), Répondre, Copier, Supprimer (seulement ses propres messages). Réactions dans `dct_chat/<conv>/<clé>/rea/<ID>`, réponse en `rep:{k,de,t}` (citation cliquable qui ramène au message), message supprimé remplacé par `{de,le,supprime:true}` (+ média effacé, aperçu de la liste mis à jour).
- « Samba écrit… » sous le fil (`dct_chat_ecrit/<conv>/<ID>`, valable 7 s).
- Nouveau look : en-tête avec photo + « en ligne », fond à motif léger (sombre en mode sombre), bulles bleues en dégradé, ronds verts des personnes en ligne en haut de la liste, barre « Rechercher », têtes « lu par » dans le groupe.
- Testé : tlook (recherche, menu, réactions, réponse, écrit…, suppression, pas de Supprimer sur le message d'un autre), tdisc, tpart, balayage des écrans : aucune erreur.

## 11/12/2026 — v3.99.443 — Discussion : coches « lu » dans chaque bulle (comme WhatsApp)
- Cobey : « Je vois pas la mention quand il a lu ou pas lu, avec des traits et tout là, comme dans WhatsApp. »
- Chaque message à soi porte, à côté de l'heure : ✓ = envoyé, pas encore lu ; ✓✓ = lu (vert menthe quand tout le monde l'a lu ; dans le groupe, ✓✓ pâle = lu par une partie). Calculé avec `dct_chat_lu`, mis à jour en direct. « Lu par » + têtes reste sous le dernier message du groupe.

## 11/12/2026 — v3.99.444 — Discussion : envoyer une fiche client + mention « En ligne »
- Cobey : « Ça serait bien aussi qu'on puisse envoyer des fiches clients […] Isaka me dise "tu peux imprimer l'étiquette de Monsieur Intel ?" […] il m'envoie directement le client » → proposition → « Ok vas-y, fais les deux ».
- 1) Bouton « 💬 Envoyer à… » sur les fiches client (collecte `s-client` / `s-dep-fiche-lecture`, Dépôt, France `s-france-client`). Carte `{k:'client', collecteId, clientId, depot, france}` ; « Ouvrir » ouvre la fiche (depOuvrirFicheClient / depOuvrirFicheDepot / ouvrirFicheFrance), d'où Facture et Étiquette ; « ← Discussion » ramène au chat. Accès : mêmes cases que la facture.
- 2) Bouton 📎 dans la conversation : recherche d'un client (nom, ville, téléphone ; collectes, Dépôt, France) → la fiche part dans la conversation, avec le texte déjà tapé comme mot. Les objets client ne sont jamais modifiés.
- Cobey : « les gens qui sont en ligne […] il n'y a pas de mention en ligne » → titre « ● EN LIGNE · n » au-dessus des photos ; « dans l'appli » devient « En ligne » partout (liste, en-tête).
- Testé : tclient (bouton fiche, 📎 + recherche « inte », ouverture Dépôt et collecte + retour Discussion), tdisc, tpart, tlook, balayage : aucune erreur.

## 11/12/2026 — v3.99.445 — Discussion : bouton 📎 (envoyer un client depuis le chat) retiré
- Cobey : « envoyer un client depuis la discussion, je pense que c'est pas pratique. C'est mieux que le collaborateur […] aille à l'endroit où il souhaite l'information du client et à partir de cet endroit-là, il envoie ça dans la discussion » → « Ok vas-y ».
- Le 📎 et sa recherche de clients sont retirés ; on garde « 💬 Envoyer à… » sur les fiches client. Testé (tclient, tdisc, tlook, balayage) : aucune erreur.

## 11/12/2026 — v3.99.446 — Discussion : fond « à la WhatsApp » avec des dessins DCT
- Cobey : « rester dans cette idée de ressembler à l'arrière-plan des discussions de WhatsApp, mais avec le logo DCT » → aperçu (camion, fût, colis, container, bateau, étoile du Sénégal, repère, « DCT », au trait très pâle) → « Ok ».
- `fondDct(couleur, opacité)` dans discussion.js : tuile SVG 260 px ; bleu #0A84FF à 16 % en clair, #5b8fd6 à 22 % en sombre. Le message supprimé prend la couleur du fond. Testé (tlook, tdisc, balayage) : aucune erreur.

## 11/12/2026 — v3.99.447 — Discussion : groupes au choix
- Cobey : « Ok, fais ça [les appels] et en même temps il faut aussi pouvoir faire des groupes de discussion au choix avec qui on veut. »
- « ＋ Nouveau groupe » en haut de la liste : un nom + les personnes (cases à cocher). Conv `g_<clé>`, fiche `dct_chat_groupes/<clé>` = {nom, membres:{ID:true}, par, le}.
- Toucher le titre du groupe : renommer, ajouter des personnes, retirer (créateur ou direction), quitter. Chaque changement laisse une ligne dans le fil (message `type:'sys'`, `dct_chat_dernier/<conv>/sys`).
- Les groupes apparaissent dans la liste (triés avec les conversations), dans « Envoyer à… », avec le nom de l'auteur sur les bulles, les têtes « Lu par » et les notifications « 💬 Eric · <groupe> ».
- Testé (tgroupe : création, message, renommer, ajouter, retirer, quitter, partage vers un groupe ; tdisc, tlook, tpart, tclient, balayage) : aucune erreur.

## 11/12/2026 — v3.99.448 (cloudflare-worker.js v1.13.0) — Appels audio / vidéo et conférences
- Cobey : « est-ce qu'on peut faire des appels vidéo et des appels en multiple, des conférences ? » → aperçu → « Ok, fais ça ».
- Nouveau fichier `appels.js` (chargé après discussion.js, qui lui expose `window._dcApi`). Bouton 🎥 en haut de chaque conversation → « Appel audio » / « Appel vidéo » (dans un groupe : « Conférence »).
- Appli ouverte : écran « Eric t'appelle » tout de suite, sonnerie, Répondre / Refuser. Appli fermée : notification envoyée immédiatement (file `dct_file_push` + `POST /pousser` au Worker). 45 s sans réponse → « Appel manqué » (+ notification « 📵 Appel manqué de … »).
- Pendant l'appel : micro, caméra, tourner la caméra, raccrocher ; à deux, l'autre en plein écran et soi en petit. Conférence : grille, chacun rejoint depuis la ligne « Conférence en cours · Rejoindre » du fil.
- Dans le fil : lignes « Appel vidéo · Terminé · 4 min », « Pas de réponse · Rappeler », « Appel manqué · Rappeler », « Appel refusé ».
- Données : `dct_appels/<id>` (conv, de, video, groupe, etat, k, participants{ID:{sid,a,v,cam,mic}}, refus), `dct_appel_sonne/<ID>/<id>`, message `type:'appel'`.
- Son et image : Cloudflare Realtime SFU. Le Worker v1.13.0 (route `POST /appel`) vérifie le jeton Firebase de l'équipe puis transmet à Cloudflare avec la clé secrète.
- **À FAIRE PAR COBEY** (sinon message « Les appels ne sont pas encore activés ») : 1) Cloudflare › Realtime › Serverless SFU › créer une application « DCT » ; 2) dans le Worker `dct-notifications` › Settings › Variables and Secrets : `CALLS_APP_ID` (Text) et `CALLS_APP_TOKEN` (Secret) ; 3) recoller `cloudflare-worker.js` v1.13.0 et Deploy.
- Testé : faux Cloudflare dans le navigateur qui fait vraiment passer image et son (vidéo reçue 320×240 + son) : appel vidéo à deux, micro/caméra coupés, fin quand l'autre raccroche (durée), appel entrant + réponse, refus, appel annulé, raccroché avant réponse → manqué + 2 notifications poussées tout de suite, conférence à 3 (grille, partir sans couper les autres, ligne « Rejoindre ») ; Worker (jeton refusé, sid piégé, opération inconnue, non configuré, CORS) ; tdisc, tpart, tclient, tgroupe, tlook, balayage : aucune erreur. **Pas encore testé avec de vrais téléphones** : premier essai réel à faire avec Issyaka.

## 11/12/2026 — v3.99.449 (cloudflare-worker.js v1.13.0) — Appels de téléphone à téléphone, sans Cloudflare
> « Je ne mets pas de carte, c'est bon »
- **Annule les étapes Cloudflare de la v3.99.448** : plus de Cloudflare Realtime, plus de `CALLS_APP_ID` / `CALLS_APP_TOKEN`, aucune carte bancaire.
- Les appels passent maintenant directement d'un téléphone à l'autre (WebRTC). La mise en relation passe par la base : `dct_appels/<id>/sig/<ID>` (offre / réponse / ICE) ; pour chaque paire, le plus petit ID fait l'offre. Tout est effacé (`sig:null`) à la fin de l'appel.
- Conférence limitée à **4 personnes** (chaque téléphone envoie son image à chacun). La 5e personne voit « conférence complète ».
- Limite : sur certains réseaux mobiles très fermés, l'appel peut ne pas se connecter (pas de relais) → essayer en Wi-Fi.
- Worker v1.13.0 : ne garde que `POST /pousser` (notification d'appel envoyée tout de suite). Facultatif : sans le recoller, la notification arrive dans la minute.
- Testé : vidéo 320×240 et son reçus, sonnerie, refus, annulation, appel manqué (2 notifications), conférence à 3 connectée, départ d'un participant, conférence pleine.

## 12/12/2026 — v3.99.450 (departs.js v2.22.149) — La notification d'appel mène droit à l'appel
> « Quand je reçois un appel, je clique sur la notification, il faut que je rentre le code et tout… pour accéder à l'appel. » — puis « 2 et 3 oui »
- La notification d'appel porte `?ouvrir=appel-<id>`. Après la connexion (code ou Face ID), on arrive directement sur l'écran « Répondre / Refuser » (dans la bonne conversation), sans passer par la Discussion.
- Si l'appel est fini entre-temps : on arrive dans la conversation, avec la ligne « Appel manqué · Rappeler » et un message « Appel manqué de X · touche Rappeler ». Même chose pour la notification « Appel manqué ».
- Si l'appelant raccroche pendant que l'écran est affiché : l'écran se ferme tout seul.
- La sonnerie dure maintenant 60 s (au lieu de 45 s), pour laisser le temps de se connecter.
- Marche aussi quand l'appli était restée ouverte en arrière-plan (message du service worker).
- Testé : appel qui sonne → écran Répondre + refus ; appel déjà manqué → conversation + message ; conférence terminée pendant l'affichage → écran fermé ; tappel, tdisc, tgroupe, balayage : aucune nouvelle erreur.

## 12/12/2026 — v3.99.451 — Discussion : barre du bas « Accueil · Discussions · Appels »
> « La petite barre en bas là, sur WhatsApp, on l'a pas nous… pour les appels manqués… Il faut faire la même barre mais adaptée à notre appli » — aperçu validé : « ok »
- Dans la Discussion (liste), la barre de l'appli est remplacée par une barre à 3 boutons : **Accueil** (retour à l'accueil), **Discussions** (pastille bleue = messages non lus), **Appels** (pastille rouge = appels manqués pas encore vus). Cachée dans une conversation (place à la saisie).
- Onglet **Appels** : les 80 derniers appels qui me concernent, par jour (Aujourd'hui, Hier…), ↗ sortant / ↙ entrant, durée, « Manqué » en rouge, « Refusé », « Pas de réponse », conférences (nombre de personnes), « En cours » avec bouton vert pour rejoindre. Bouton à droite = rappeler (audio ou vidéo, comme l'appel d'origine). Toucher la ligne = ouvrir la conversation ; le retour ramène à l'onglet Appels. « Nouvel appel » en haut : choisir une personne ou toute l'équipe.
- Données : `dct_appels/<id>/vus/<ID>=true` (qui a pris l'appel, reste après l'appel) et `duree` (secondes) ajoutés ; `dct_appels_vu/<ID>` = moment où l'onglet Appels a été ouvert (pastille rouge).
- Testé : barre visible et barre de l'appli cachée, pastille rouge puis effacée, lignes (manqué rouge, sortant, conférence, refusé, hier), ligne → conversation → retour sur Appels, rappeler (appel lancé), Nouvel appel, retour Discussions et Accueil ; tdisc, tappel, tnotif, tgroupe, tclient, tlook, balayage : aucune nouvelle erreur.

## 12/12/2026 — v3.99.452 — Pendant un appel : bulle d'appel + « Travailler ensemble »
> « Lorsque je fais un appel avec un collaborateur, c'est possible qu'on se partage notre écran pour qu'on puisse manipuler l'application à deux […] je le vois en instant T » ; « pour que […] Issaka il voit ce que je fais et où est-ce que je veux appuyer » ; aperçu validé : « Ok »
- **Bulle d'appel** : bouton ⌄ en haut de l'écran d'appel → l'appel continue en petite bulle (photo, durée, raccrocher) et on utilise l'appli ; toucher la bulle = revenir à l'appel. Le son passe par des lecteurs à part (`#ap-sons`), il ne coupe pas quand l'écran est réduit.
- **« Ensemble »** (bouton de l'écran d'appel, une fois que l'autre a répondu) : l'autre reçoit « Eric veut travailler avec toi » → Accepter. Puis :
  1. son téléphone suit l'écran du meneur (fiche client, facture, container, collecte, tournée, devis, formulaire « Nouveau client » d'une collecte, accueil) et le défilement de la page ; ailleurs : « écran pas encore suivi » ;
  2. le doigt de chacun s'affiche chez l'autre (rond de couleur + prénom, onde quand il appuie), repéré sur le bouton/la case touchée (marche même si les téléphones n'ont pas la même taille) ;
  3. ce que chacun tape dans une case apparaît chez l'autre lettre par lettre, avec « Samba écrit… ».
  - Bandeau bleu en haut : « Samba suit ton écran » / « Tu suis l'écran de Samba » · « Prendre la main » · « Arrêter ».
  - Seul le meneur peut toucher « Enregistrer / Valider » (sinon client en double) ; l'autre voit « C'est Eric qui enregistre ».
  - Chacun reste sur son profil : les enregistrements sont au nom de celui qui enregistre. Marche aussi en conférence (4 au plus).
  - Données : `dct_appels/<id>/ens` (effacé à l'arrêt et à la fin de l'appel).
- Limites : les fenêtres qui s'ouvrent par-dessus (ex. « Ce client part pour… Sénégal / Mali ») ne sont pas recopiées : chacun touche la sienne (on voit le doigt de l'autre). Pas encore fait : la mention « avec Issyaka » sur le client enregistré.
- Testé (faux collègue dans la page) : bulle (son conservé), Ensemble → invitation, bandeau, écran publié (collecte, nouveau client), frappe envoyée et reçue, doigt posé sur la bonne case + onde, suivre l'écran de l'autre (fiche, formulaire), écran non suivi, Enregistrer bloqué puis permis après « Prendre la main », Arrêter, raccrocher (tout effacé) ; tappel, tnotif, onglet Appels, tdisc, balayage : aucune nouvelle erreur. **Pas encore testé entre deux vrais téléphones.**

## 12/12/2026 — v3.99.453 — Pendant que ça sonne : message + compte à rebours
> « Quand on lance un appel ça sera bien de mettre un message du type "attends que Issyaka ouvre l'application pour décrocher", avec un compte à rebours de la sonnerie qui sonne »
- Sur l'écran de celui qui appelle, tant que personne n'a décroché : « Attends qu'Issyaka ouvre l'appli pour décrocher » (s'il n'est pas dans l'appli) ou « Ça sonne chez Samba… » (s'il y est), en conférence « Attends que les autres ouvrent l'appli pour rejoindre », avec un grand compte à rebours (60 s) « avant pas de réponse ». Disparaît dès que l'autre décroche. La bulle d'appel montre aussi « ⏳ 0:57 ».
- Testé : hors ligne / en ligne, bulle, disparition à la réponse ; tappel, tens : aucune erreur.

## 12/12/2026 — v3.99.454 — Discussion : touches qui ne répondaient pas « de temps en temps »
> Retour d'Issyaka (capture envoyée par Cobey) : « Le bouton discussion beug et quand tu veux appeler aussi » ; « Touché non fonctionnel de temps en temps »
- Cause : depuis l'onglet Appels (v3.99.451), chaque petit échange de connexion d'un appel (`dct_appels`, plusieurs par seconde) redessinait TOUTE la Discussion ; et toute modification d'un message (réaction, appel…) reconstruisait la conversation entière. Un doigt posé pendant le redessin = touche perdue (et lecteur vocal remis à zéro).
- Corrigé : l'historique des appels ne redessine que s'il a vraiment changé, et sans forcer ; la conversation n'est reconstruite que si son contenu change ; et rien n'est redessiné tant qu'un doigt est posé sur la Discussion (on redessine juste après).
- Mesuré (test « iPhone » tactile) : 20 changements de la base + 1 message → 1 seule reconstruction du fil (avant : 21).
- Base (lecture seule) du 12/12 : les 3 appels d'Eric à Issyaka (11:02, 11:22, 11:24) n'ont jamais été pris de son côté ; l'appel d'Issyaka à Eric (11:23) a marché 37 s. Issyaka était au téléphone avec une cliente : pendant un appel téléphonique normal, l'iPhone ne laisse pas l'appli prendre le micro.

## 12/12/2026 — v3.99.455 — « Travailler ensemble » plus fluide + appel qui ne coupe plus
> « Le partage n'est pas très fluide […] j'ai appuyé Sénégal […] mais Issaka il était bloqué ici […] il me disait qu'il était dans Collecte, bah moi je le voyais pas […] Et l'appel a coupé, l'écran est devenu noir pendant le partage. »
- **Fenêtres par-dessus** (ex. « Ce client part pour… Sénégal / Mali ») : celui qui suit ferme celles que le meneur a fermées, et le choix du pays est recopié chez lui. Il n'est plus bloqué derrière la fenêtre.
- **Espaces de l'accueil suivis** (Collecte, Clients, Stats, Containers, Planning… tout ce qui s'ouvre par `depOuvrirEspace…`) : avant, « écran pas encore suivi ».
- **Celui qui se déplace prend la main tout seul** : s'il touche l'écran et change de page, c'est lui qui mène, l'autre le suit (« 👆 Tu mènes maintenant »). Fini « il était dans Collecte et je ne le voyais pas ».
- Publication de l'écran toutes les 0,4 s (au lieu de 0,6 s) ; on ne rouvre plus l'écran chez l'autre quand seule une fenêtre change (les cases tapées restent).
- **Appel qui coupait** : quand la connexion à la base sautait une seconde chez l'un (fréquent sur téléphone, surtout avec le partage qui écrit souvent), son entrée « participants » disparaissait et l'autre raccrochait tout seul — alors que le son et l'image passaient encore. Maintenant : on attend 12 s et on ne coupe que si la liaison directe est aussi coupée ; quand la base revient, on se réinscrit ; un vrai raccroché est reconnu par `etat='fini'`.
- Testé : fenêtre pays publiée / fermée / pays recopié, Stats suivi, accueil suivi, nouveau client suivi sans fenêtre bloquante, prise de main automatique, coupure base de 3 s sans couper l'appel, vrai raccroché ; tappel, tens, tnotif, onglet Appels, attente, groupes, balayage : aucune erreur. **À retester avec Issyaka.**

## 12/12/2026 — v3.99.456 — « Travailler ensemble » : défilement et écran en direct (mesuré)
> « Peux-tu vérifier si le suivi est instantané ? […] je glisse vers le bas de l'application, l'interlocuteur aussi a la même visu. Franchement, je veux que ce soit comme un partage d'écran, mais en direct. »
- Vérification : 4 défauts trouvés et corrigés — (1) le défilement partait au plus toutes les 0,15 s et la position d'arrêt pouvait se perdre → envoi toutes les 0,06 s + position finale toujours envoyée ; (2) position en % de la page (faux sur deux iPhones de tailles différentes) → repérée sur la ligne en haut de l'écran ; (3) chez l'autre, appliquée au tour suivant → appliquée dès réception ; (4) changement d'écran envoyé toutes les 0,4 s → envoyé dès le changement (`goTo` greffé) + toutes les 0,25 s.
- Mesuré avec 2 téléphones simulés (iPhone 14 et iPhone SE, réseau simulé à 120 ms) : changement d'écran chez l'autre ≈ 0,3 s ; à l'arrêt du glissé, exactement la même ligne au même pixel en haut chez l'autre ≈ 0,4 s ; pendant un glissé rapide l'autre suit avec ≈ 0,3–0,4 s de retard puis se cale ; doigt ≈ 0,3–0,5 s ; retour en haut ≈ 0,3 s. (Test : /tmp t2tel.js, deux pages reliées par une fausse base.)
- Limite : ce n'est pas une vidéo de l'écran (l'iPhone l'interdit aux applis web) : délai d'environ une demi-seconde au plus, comme le décalage d'un appel vidéo.

## 08/12/2026 — v3.99.457 (Mamadou v1.25.3) — Zoom sur les photos
Cobey : « Quand on regarde les photos prises par les collaborateurs dans les fiches clients […] on pouvait pas zoomer […] des barils avec des inscriptions […] je voulais zoomer pour pouvoir lire et les retrouver en vrai. » Puis : « Et pense à le faire aussi pour Mamadou Niasse […] il utilise beaucoup les photos pour reconnaître les colis. »
- Nouveau `zoom.js` : visionneuse plein écran commune (`window.dctZoomPhoto(src, [lignes])`). Pincer à deux doigts (jusqu'à ×8), déplacer avec un doigt, toucher deux fois (×3 / retour), ✕ ou toucher le fond noir pour fermer. Légende (qui a pris la photo, date) en bas.
- Branchée sur : photos des fiches clients (`_depAgrandirPhoto`, departs.js), Photos (`_voirPhoto`, dct-app.html), photos de la Discussion (`grandePhoto`), et Mamadou (`mnOuvrirZoom` : photos de colis et de remise).
- Testé : pincement, déplacement, double toucher, fermeture (Playwright), fiche + Mamadou, balayage des écrans sans erreur.

## 08/12/2026 — v3.99.458 — Réglages > Données : toutes les catégories
Cobey : « Dans les réglages, dans données, remets à jour tout ça parce que […] il doit y avoir des changements par rapport à tout ce qu'on a mis. Donc je pense qu'il y a des nouvelles catégories, non ? Pour savoir où sont les données exactement. »
- Constat (lecture seule de la base, 08/12) : environ 155 Mo au total, dont ~45 Mo comptés nulle part avant : photos de remise (~20 Mo), sauvegardes (~19 Mo), corbeille (~2,5 Mo), discussion (photos et vocaux), photos de profil, planning…
- « 🔄 Actualiser tout » mesure maintenant TOUTE la base, une branche à la fois, rangée en 13 catégories avec une petite explication : Photos des colis, Photos de remise, Sauvegardes, Corbeille, Collectes et départs, France, Dépôt direct, Carnet, Discussion et appels, Historique, Planning, Photos de profil, Réglages et divers (toute branche inconnue).
- Table `DEP_STOCKAGE_CATS` (departs.js) : y ajouter le chemin de toute nouvelle donnée.

## 08/12/2026 — v3.99.459 — Vidéo de l'autre dans la petite bulle d'appel
Cobey : « quand on fait un appel […] en visio et qu'on passe en travaillant ensemble, l'écran d'appel se met en petit […] on voit l'icône de l'autre collaborateur. Est-ce que c'est possible de voir la visio de l'autre collaborateur mais en petit ? Comme ça, on puisse quand même le voir. »
- appels.js `majBulleVideo` (appelée chaque seconde par `majStatut`) : en appel vidéo, la bulle montre la vidéo de l'autre (en groupe : le premier dont la caméra est allumée). Caméra coupée → sa photo, comme avant. Toucher la bulle ramène à l'appel.
- Testé (tappel, fausse caméra) : vidéo 320x240 dans la bulle, bascule photo / vidéo quand l'autre coupe / rallume sa caméra.

## 08/12/2026 — v3.99.460 — Les têtes des collègues en ligne, sur l'accueil
Cobey : « sur l'écran d'accueil […] voir apparaître les têtes des photos de profil des personnes qui sont connectées […] du style comme les bitmojis qu'on voit sur Snapchat […] si on voit un bitmoji d'une personne dans l'accueil, ça veut dire qu'il est connecté. » — « moi tu peux me mettre aussi » — « il y aura une animation de levée et descente, comme les bitmojis de Snapchat, ou ça va juste être des ronds ? […] les ronds, on les a déjà dans la discussion. » — « ok vas-y ». Aperçu : https://claude.ai/artifact/SNTnxgFZ9Z7nuN6cDYLQtm
- Nouveau `tetes.js` : sur l'accueil seulement, une tête par personne en ligne (présence de la Discussion), moi en premier. Photo de profil en ovale (sinon initiales) + épaules à sa couleur, prénom au-dessus avec point vert.
- La tête MONTE de derrière la barre du bas avec un rebond quand la personne arrive, bouge doucement, REDESCEND quand elle part. Toucher une tête → la conversation avec cette personne (la mienne → la Discussion).
- Testé : arrivée / départ, clic → conversation, cachée hors accueil, balayage des écrans sans erreur.

## 08/12/2026 — v3.99.461 — Têtes : nouveau dessin, départ quasi instantané
Cobey : « Franchement, le design des têtes là, c'est très très moche. » — « 2 minutes 30 à redescendre, c'est vraiment trop long. Faut que ça soit instantané. »
- tetes.js : plus d'ovale ni d'épaules ; photo ronde entière au-dessus de la barre du bas, contour blanc, point vert, léger balancement. Quand quelqu'un arrive, une petite bulle « Prénom » au-dessus de sa tête pendant 3 s.
- discussion.js : signe de vie toutes les 15 s (avant 60 s), « en ligne » = signe de vie de moins de 40 s (avant 2 min 30). Fermer l'appli → la tête redescend tout de suite ; réseau perdu → 40 s au plus. La présence prévient tetes.js directement (plus d'attente de 2 s).
- En discussion (pas encore fait) : têtes sur tous les écrans, et vrai style Bitmoji.

## 08/12/2026 — v3.99.462 — Avatars dessinés + annonce « X est là » sur tous les écrans
Cobey : « Et comment faire pour avoir les têtes sur tous les écrans ? Parce que l'écran d'accueil, on n'y est pas souvent […] des ronds comme ça […] c'est pas non plus très très beau. » — proposition 1 (annonce sur tous les écrans) + 2 (avatars dessinés) : « Ok les deux ». Sur le style : « La première version était mieux » (style autocollant fidèle à la photo, pas le dessin animé exagéré).
- `avatars/<ID>.png` (AD, AB, AM, BO, IB, IS, MN, SA) : avatars style autocollant, tête + épaules, fond transparent, contour blanc, faits le 08/12/2026 à partir des photos de profil (service d'images Higgsfield, modèle GPT Image). Table `AVATARS` en haut de tetes.js (`AV_V` pour forcer le rechargement). Une personne sans avatar garde sa photo ronde.
- tetes.js : sur les autres écrans que l'accueil, quand quelqu'un arrive, son avatar monte du bas avec « Prénom est là », reste 4 s, redescend ; le toucher ouvre sa conversation. Rien pendant un appel ou dans la visionneuse de photos. Au démarrage de l'appli, pas d'annonce pour ceux déjà là.
- Nouveau collègue : générer son avatar de la même façon et l'ajouter à `AVATARS`.

## 08/12/2026 — v3.99.463 — On ne voit plus sa propre tête
Cobey : « Je vois mon propre avatar qui me dit que je suis en ligne. C'est logique de se voir soi-même ? » — « ok enlève-moi, pareil pour les autres sur chacun son profil ».
- tetes.js `quiEnLigne` : seulement les autres. Sur chaque téléphone, on voit uniquement les collègues en ligne, jamais soi-même.

## 08/12/2026 — v3.99.464 — Petit son quand quelqu'un arrive
Cobey : « il peut pas y avoir un petit effet sonore quand quelqu'un se connecte […] quand on voit un tel il est là, ou quand quelqu'un apparaît ».
- tetes.js `sonArrivee` : deux notes douces (fabriquées par le téléphone, pas de fichier) quand un avatar arrive, sur l'accueil comme sur les autres écrans. Pas pendant un appel, pas plus d'un son par 1,5 s. iPhone : le son n'est possible qu'après un premier toucher dans l'appli, et il est coupé en mode silencieux.

## 09/12/2026 — v3.99.465 — Nouveau RIB (LCL)
Cobey : « tu peux remplacer le RIB de l'application actuelle par celui-ci là, l'autre ne fonctionne plus. Donc partout où il y a le RIB, mettre celui-ci. »
- `DEP_RIB` changé dans departs.js (DEP_VERSION v2.22.152) et facture.html : IBAN FR05 3000 2014 4100 0002 2158 A52, BIC CRLYFRPP (LCL), titulaire ISSYAKA DIALLO.
- Couvre : bloc « Coordonnées bancaires » des factures (appli + PDF), page facture du lien client, relances WhatsApp de paiement (colis et livraisons).
- Vérifié : l'ancien IBAN n'est nulle part ailleurs (code, ni dans la base : dct_config, dct_annonces, dct_messages, dct_bandeau). Clé de contrôle de l'IBAN valide.

## 09/12/2026 — v3.99.466 — Offre Ramadan : adresse de l'expéditeur au lieu de la ville d'arrivée
Issyaka (vocal transmis par Cobey) : « ville d'arrivée Dakar, ça on a pas besoin […] c'est juste comme d'hab' : nom, prénom, numéro de téléphone, adresse expéditeur ». Cobey : « Adresse code postal et tout ? » ; « quand on rentre l'adresse, ça se remplit automatiquement, le truc de l'annuaire ».
- ramadan.js, formulaire « Inscrire un client » : « Ville d'arrivée » retirée ; à la place Adresse, Code postal, Ville (France), facultatifs. L'adresse se complète en tapant (Base Adresse Nationale), le code postal retrouve la ville — mêmes fonctions que les fiches clients (departs.js les expose : `window._depAdresseAutocompleteInit`, `window._depCpVilleInit`, DEP_VERSION v2.22.153).
- Données : `adresse`, `cp`, `villeFr` ; les anciennes inscriptions gardent leur `ville` (affichée telle quelle).
- « Donner le fût vide » pré-remplit aussi l'adresse, le code postal et la ville de la fiche fût.

## 10/12/2026 — v3.99.467 — Appel vidéo : plus d'écran noir à la place de la visio de l'autre
Cobey : « j'ai fait un appel vidéo avec Abdoulaye. Ça marchait bien. Quand j'ai partagé l'écran, je voyais son visage, mais au bout d'un moment, je voyais un écran noir au lieu de voir sa visio […] vérifie que c'est bien fluide des deux côtés ».
Cause probable : l'iPhone coupe la caméra quand on sort de l'appli quelques secondes (WhatsApp, centre de contrôle…) ; de retour, la caméra restait coupée et l'autre ne recevait plus que du noir.
- appels.js : chaque téléphone surveille sa propre caméra (piste terminée, ou « muette » plus de 2,5 s, appli visible) et la rallume toute seule, même sens, sans couper l'appel (`verifCamera` / `relancerCamera`, aussi au retour dans l'appli).
- Côté de celui qui regarde : si plus aucune image n'arrive depuis 3 s (compteur d'images de la liaison) ou si la piste est muette, la bulle et la tuile montrent la photo au lieu du noir ; la vidéo revient d'elle-même. Une vidéo mise en pause par l'iPhone est relancée.
- Coupure réseau passagère (Wi-Fi ↔ 4G) : au bout de 3 s, la liaison est relancée (ICE restart) au lieu de rester figée.
- Testé (Playwright, deux téléphones simulés) : image de l'autre arrêtée → photo en 4 s, retour de la vidéo en 1 à 2 s ; ma caméra coupée → rallumée en 1 s et l'autre la reçoit. La relance réseau n'a pas pu être simulée.

## 10/12/2026 — v3.99.468 — Semaine du container : tenir compte des semaines bonus du précédent
Cobey : « on n'est pas en semaine 2 pour de vrai […] le conteneur du 29 novembre, en fait, il est parti le 6 » ; « on laisse cette date parce que c'est la date officielle annoncée au client […] la semaine bonus, c'était qu'en interne ».
- objectifs.js `infoContainer` : le nouveau container commençait le dimanche après la DATE du précédent (29/11 → 06/12 = semaine 1, donc « Semaine 2 sur 5 » le 10/12). Désormais, si le précédent a eu des ramasses après sa date (semaines bonus), on part de sa dernière ramasse (ici le dimanche 06/12) : container du 03/01 = semaine 1 sur 4 (dimanches 13, 20, 27/12 et 03/01). La date officielle du 29/11 ne change pas.
- Testé avec les mêmes dates que la base : avant « semaine 2 sur 5 », après « semaine 1 sur 4 ».

## 10/12/2026 — v3.99.469 — Factures : les achats de fût réapparaissent
Abdoulaye : « ça n'a pas compté les barils qu'on a livrés, vendus » (facture de Simone NDOUR : 250 € au lieu de 320 €, « montant trop-perçu »). Cobey : « j'avais demandé de laisser sur la facture les fûts, mais de ne pas les compter dans les colis ».
- Cause : depuis le 01/12, la description de la fiche (`colis`) ne cite plus les lignes « Achat d'un fût » ; `_depDetailConcorde` voyait alors un détail « périmé » et `_depLignesColis` reconstruisait la facture depuis la description seule. Les achats de fût disparaissaient de la facture et du total (faux trop-perçu de 70 € par paire de fûts). Le prix de la fiche, ses lignes et ses versements n'étaient pas touchés.
- departs.js et facture.html : `_depLignesAvecAchatsFut` compare la description aux seules lignes transportées ; les lignes d'achat restent toujours sur la facture. Si un colis a été ajouté ailleurs, on recolle les colis transportés et on garde les achats.
- Attention : avant ce correctif, enregistrer l'éditeur de lignes sur une fiche fût a pu retirer pour de bon les achats de cette fiche (à vérifier au cas par cas si un total paraît encore bas).
- Testé (calculs isolés, les deux fichiers) : Simone 250 → 320 € ; ancienne fiche non normalisée 320 € ; colis ajouté ensuite 360 € avec les achats gardés ; fiches sans fût inchangées.

## 10/12/2026 — v3.99.470 — Photos de profil : les avatars dessinés partout
Cobey : « Tu peux remplacer les photos de profil par les photos en dessin que tu nous as faites ».
- photos.js : pour les 8 personnes qui ont un avatar (AD, AB, AM, BO, IB, IS, MN, SA), `avatars/<ID>.png` passe devant toute autre photo (photo envoyée ou photo d'office), partout où une photo de profil s'affiche : connexion, accueil, discussion, activité… Fond clair derrière le dessin détouré.
- Menu du profil : plus de « Changer / Retirer ma photo » pour ces personnes (l'avatar passe devant de toute façon). Les photos enregistrées restent dans la base : retirer l'ID de `AVATARS` (photos.js) les fait revenir.
- Testé : écran de connexion (profils), accueil, menu du profil, balayage des écrans.

## 10/12/2026 — v3.99.471 — Discussion : le clavier répond tout de suite
Cobey : « Issyaka me dit que sur le chat, les touches ne répondent pas […] moi ça fonctionne ».
- Cause trouvée (mesure sur un téléphone lent simulé, CPU ÷6) : à CHAQUE lettre, la case de saisie était remise à « auto » puis remesurée, ce qui recalculait toute la page deux fois : 0,2 à 0,4 s par lettre (un iPhone plus ancien que celui de Cobey « ne répond plus »).
- discussion.js `taille` : on ne remesure que si le texte déborde ou raccourcit ; texte court sur une ligne = aucune mesure. `heure` : format gardé en mémoire (la conversation est refaite à chaque mouvement de présence).
- Mesuré : délai par lettre médiane 217 ms → 19 ms (téléphone lent simulé). Agrandissement de la case vérifié (1 ligne, plusieurs lignes, 130 px max, retour à 1 ligne après envoi).

## 10/12/2026 — v3.99.472 — Offre Ramadan : voir et modifier la note d'un client
Issyaka : « on peut faire des modif de note ? Sur les clients ramadan ? » ; Cobey : « il faut qu'on puisse voir les notes et les modifier après, ces clients-là ».
- ramadan.js : sur chaque carte, la note est un bouton (📝 texte ✏️) ; sans note, « 📝 Ajouter une note ». Le toucher ouvre une fenêtre avec la note, modifiable, « Enregistrer ».
- Données : `note`, `notePar`, `noteParId`, `noteLe` ; la carte affiche « modifiée par X le … ».
- Testé : note existante modifiée, note ajoutée sur un client sans note, affichage du nom et de la date.

## 10/12/2026 — v3.99.473 — Fûts Ramadan et fûts à 35 € : plus de mélange possible
Cobey : « quand on appuie sur donner le fût, il nous propose de choisir quel fût. Pour pas se tromper, il faut qu'on puisse que choisir les fûts de Ramadan et pas les fûts classiques » ; « depuis la case fût, on peut attribuer des gens pour le Ramadan, mais c'est pas possible parce que les gens pour le Ramadan, ils sont à l'inscription ».
- departs.js (DEP_VERSION v2.22.155) : la question « Offre Ramadan ? Oui / Non » n'est plus proposée. Case Fûts (vente, journée de livraison) = vente à 35 €, seuls les lots classiques sont proposés. Offre Ramadan › « Donner le fût vide » (`depOuvrirVenteFut(undefined, { ramadan: true })`) = fût offert, seuls les lots Ramadan (type contenant « Ramadan »), mention fixe « 🌙 Oui · offert ».
- Stock vérifié par genre : plus de fût Ramadan → message « ajoutez l'achat des fûts Ramadan » ; plus de fût classique → vente impossible. À l'enregistrement, un lot du mauvais genre est refusé.
- Les anciennes ventes sans lot ne sont plus jamais imputées à un lot Ramadan.
- Testé : Donner le fût vide → seul le lot Ramadan, fiche offerte, étape « Fût vide remis » ; vente normale → seul le lot classique, question Ramadan cachée ; les deux cas sans stock.

## 10/12/2026 — v3.99.474 — Offre Ramadan : le compteur compte les fûts, plus les clients
Cobey : « On peut donner plusieurs fûts à un client s'il en prend plusieurs pour le ramadan » ; « à la base, on a fait l'offre de 50 fut offerts » ; « Faut faire en simple ».
- ramadan.js : « Nombre de fûts » à l'inscription (1 par défaut, `nbFuts`). Le compteur (en-tête et case de l'accueil) = total des fûts promis sur 50.
- Dans l'ordre d'inscription : dès que les 50 fûts sont promis, les suivants vont en liste d'attente (si le 1er en attente veut plus de fûts qu'il n'en reste, un message le dit).
- Carte : « FÛT 5 / 50 » pour un fût, « 2 FÛTS 3-4 / 50 » pour plusieurs. Toucher ce badge = changer le nombre de fûts (`nbFutsPar`, `nbFutsLe`).
- Testé : 47 clients dont un à 2 fûts + un à 3 fûts → 48/50, 2 en attente ; passage à 1 fût → 50/50 ; inscription avec 2 fûts enregistrée ; balayage sans erreur.

## 11/12/2026 — v3.99.475 — Offre Ramadan : carte des livraisons → journée + camion
Abdoulaye : « pour les Barigo ramadan c'est possible de faire une carte pour voir toute les personnes à qui on doit livrer ? » ; Cobey : « une carte où on voit tous les clients qui sont enregistrés. Et lui […] il se crée une journée avec les clients qu'il a sélectionnés » ; « ça crée son camion aussi » ; « il faut pas mélanger les clients de livraison et les clients collecte ! ».
- ramadan.js : bouton « 🗺️ Carte des livraisons » (à côté de « Inscrire un client »). Sur la carte : les clients qui ont un fût promis (pas en liste d'attente) et pas encore de journée (inscrits, ou déjà « À placer »). Clients sans adresse listés en bas.
- On touche les clients (vert ✓), on choisit la date, « 🚚 Créer la journée ».
- departs.js (DEP_VERSION v2.22.156) `_depCreerJourneeRamadan` : crée (ou reprend) la livraison de fûts du jour ; fiche « fût Ramadan offert » prise sur les lots Ramadan (refus si stock insuffisant) ; une fiche « À placer » est déplacée ; un camion au nom de la personne, ordre de passage du plus proche en partant d'Émerainville. Tout reste dans clientsLiv / dispatchLiv.
- Testé : 7 inscrits (1 sans adresse, 1 déjà « À placer », 1 à 2 fûts) → 6 points ; 4 choisis → livraison + camion « Ousmane > Placee > Moussa > Awa », stock 9 → 6, « À placer » vidé, la collecte voisine intacte ; 2e ouverture : 3 clients restants ; refus si stock insuffisant ; test séparation collecte / livraison des cartes OK ; balayage sans erreur.

## 11/12/2026 — v3.99.476 — Carte des livraisons Ramadan : petit « i » et adresses manquantes
Cobey : « dans les collectes, on a un petit i à côté de chaque point. Tu peux pas faire la même chose ? » ; « Ok pour les sans adresse ».
- ramadan.js : à côté de chaque point, le même « i » que sur la carte des collectes → nom, téléphone, adresse, nombre de fûts, note, inscrit par / le. Toucher le point lui-même sélectionne, comme avant.
- En bas de la carte, les clients sans adresse (ou introuvable) sont des boutons : on écrit l'adresse (complétion + code postal → ville), elle est enregistrée sur l'inscription (`adresse`, `cp`, `villeFr`, `adressePar`, `adresseLe`) et le client arrive aussitôt sur la carte.
- Testé : bulle du « i » sans sélectionner ; adresse ajoutée → 7 points, liste vide ; balayage sans erreur.

## 11/12/2026 — v3.99.477 — Offre Ramadan : plus de bouton « Donner le fût vide »
Cobey : « c'est mieux de le retirer, parce que même si on va faire une livraison d'un seul client, on le fera dans une tournée de livraison ».
- ramadan.js : le bouton disparaît des cartes clients. Un seul chemin : « 🗺️ Carte des livraisons » → sélection → journée + camion. Les clients déjà « À placer » restent sur la carte.
- Testé : compteur et carte des livraisons inchangés ; balayage sans erreur.

## 11/12/2026 — v3.99.478 — Appels : la notification « t'appelle » est renvoyée toutes les 5 s
Cobey : « quand j'appelle un collaborateur via l'application, il reçoit juste une notif ou ça sonne ? » ; « Pas un moyen de faire sonner quand l'appli est fermée ? » ; « Il y a possibilité d'envoyer plus de notifications ? » ; « Ok vas-y fais-le ».
- appels.js : pendant que ça sonne, la notification part toutes les 5 s (`RELANCE_MS`) vers ceux qui n'ont pas l'appli ouverte et n'ont pas rejoint ; même sujet `appel-<id>` → elle remplace la précédente (renotify : le son repart). Arrêt à la réponse (appel à deux), au refus, au raccroché ou à la fin des 60 s.
- Un site ne peut pas faire sonner un iPhone fermé comme un vrai appel : c'est le son des notifications, répété. À vérifier sur de vrais iPhone (Apple peut freiner des envois rapprochés ; sinon espacer à 8 s).
- Testé : 3 relances en 16 s, un seul sujet, 0 après le raccroché ; test complet des appels sans erreur ; balayage sans erreur.

## 11/12/2026 — v3.99.479 — Offre Ramadan : modifier un client déjà inscrit
Cobey : « on ne peut pas modifier les clients qui sont déjà enregistrés. Par exemple, les premiers clients n'ont pas d'adresse. Il faudrait qu'on puisse cliquer dessus pour pouvoir revalider leur adresse » ; « Ok vas-y fais-le ».
- ramadan.js : le nom du client (avec ✏️) se touche → formulaire de l'inscription déjà rempli (téléphone, prénom, nom, adresse avec complétion, code postal → ville, nombre de fûts) → « Enregistrer » (`modifPar`, `modifParId`, `modifLe`).
- Numéro déjà inscrit chez un autre client → refusé. Client déjà relié à une fiche de livraison/collecte (même numéro) → le téléphone ne peut plus changer (sinon le suivi des étapes se perd).
- Testé : adresse ajoutée à un ancien inscrit, doublon refusé, téléphone bloqué pour un client « fût remis » ; balayage sans erreur.

## 11/12/2026 — v3.99.480 — Tournée combinée : livraisons de fûts dans un camion de collecte (pour le 13/12)
Cobey : « Pour ce dimanche… Ishaka veut également mélanger les clients collecte et les clients livraison fut… il ne faudra pas mélanger où est-ce que vont les clients… combiner la carte pour qu'on fasse une tournée avec un cheminement » ; « Donc il y a une seule tournée avec 2 sortes d'arrêts, mais toujours classées selon l'organisation qu'on a choisie, avec les heures adaptées » ; « Et on aura une distinction de savoir si c'est un client FUT ou c'est un client colis dans la tournée » ; aperçu validé : « Ok ».
- departs.js (DEP v2.22.157) : dans le camion d'une collecte, bouton « 🛢️ Ajouter des livraisons de fûts » → carte : ronds = arrêts colis du camion, carrés marron = fûts qui attendent (inscrits Ramadan, fiches « À placer », fiches pas encore dans un camion d'une livraison du même jour) avec « i ». « Ajouter à la tournée » → les fûts vont dans la livraison de la date de la collecte (créée si besoin), camion « L » + même nom et couleur ; heure proposée = arrêt colis le plus proche + 10 min.
- Les données restent séparées : la collecte n'est pas touchée (ni clients, ni camion, ni compteurs). Seule la feuille de route du camion affiche les deux, triées par heure : arrêt fût = bande marron, numéro carré, « 🛢️ LIVRER UN FÛT », ligne « FÛT À DÉPOSER », bouton « 🛢️ Livré — fût déposé » (passe par la validation de la livraison, puis retour au camion de collecte). « … » → heure ou « Retirer » (la fiche retourne « À placer »). Compteur « 🛢️ x/y fûts livrés ». Carte du trajet : fûts en carrés.
- ramadan.js : `_ramadanALivrer()` donne la liste des inscrits à livrer. Cœur commun `_depPlacerFutsJour` (aussi utilisé par la carte Ramadan).
- look V2 : l'étiquette « LIVRER UN FÛT » n'est plus remplacée par « Tap pour modifier ».
- Pas couvert : chauffeur.html (chauffeurs extérieurs) et la carte « Organiser sur la carte » du dispatch.
- Testé : 3 fûts ajoutés (4 fûts), feuille 1 colis / 2 fût / 3 colis / 4 fût / 5 colis / 6 fût, collecte intacte, « Livré » → validé dans la livraison et retour au camion, retirer → « À placer », carte du trajet ; carte Ramadan inchangée ; balayage sans erreur.

## 11/12/2026 — v3.99.481 — Carte « Organiser sur la carte » du dispatch : les fûts de la tournée combinée
Cobey : « Ok vas-y fais la carte du dispatch ».
- departs.js (DEP v2.22.158) : les fûts ajoutés à un camion de collecte apparaissent en carrés 🛢️ (couleur du camion, bord marron ; vert ✓ si livré), avec une bulle (nom, nb de fûts, camion, heure, adresse) et une ligne de légende. Ils ne se sélectionnent pas : on les change depuis le camion. Le filtre par camion les suit (cachés dans « Non affectés »).
- Testé : 3 carrés sur la carte, filtres OK, tournée combinée inchangée ; balayage sans erreur.

## 11/12/2026 — v3.99.482 — Carte du dispatch : bouton « Ajouter des fûts au camion choisi »
Cobey : « Il est où le bouton ajouter les fuites là quand j'appuie sur organiser la carte ? » ; « Oui vas-y mets le bouton sur la carte ».
- departs.js (DEP v2.22.159) : sur « Organiser sur la carte » (collecte), bouton marron sous la liste des camions. On choisit le camion dans la liste, on appuie → la même carte des fûts que dans le camion. Après « Ajouter à la tournée », on revient sur la carte du dispatch avec les nouveaux carrés (légende recalculée).
- Testé : sans camion choisi → message ; avec T01 → 3 fûts ajoutés, carrés sur la carte, collecte intacte ; balayage sans erreur.

## 11/12/2026 — v3.99.483 — Carte du dispatch : les fûts en attente apparaissent avec les colis
Cobey (capture de la carte) : « Les fut n'apparaissent pas avec les colis ».
- Avant, la carte ne montrait que les fûts déjà ajoutés à un camion (aucun ici). Maintenant, les fûts qui attendent (inscrits Ramadan, « À placer », fiches du jour sans camion) sont des carrés marron 🛢️ avec une bulle (nom, nb, adresse, « choisis le camion en bas, puis le bouton marron »). Ceux déjà dans la tournée gardent la couleur du camion. Légende : « marron : en attente (n) · couleur du camion : dans la tournée (m) ». Filtres : en attente visibles sur « Tous » et « Non affectés ».
- departs.js (DEP v2.22.160) : liste commune `_depTourneeCandidats(col)` (même liste que la carte des fûts du camion).
- Testé : 3 carrés marron avant, 0 après ajout et 3 de la couleur du camion ; filtres ; balayage sans erreur.

## 11/12/2026 — v3.99.484 — Carte du dispatch : fûts et colis sur la même carte, choisis ensemble
Cobey : « dans la carte, moi, je voulais qu'on ait des clients FUT et des clients colis mélangés. Comme ça, on peut choisir au fur et à mesure les clients… il faut que le visuel soit tout pareil » ; « le bouton marron, je veux le laisser… On garde la carte normale, mais si on appuie sur ce bouton-là, les fûts apparaissent » ; « Ok vas-y fais-le ».
- departs.js (DEP v2.22.161) : à l'ouverture, la carte est comme avant (colis seuls). Bouton marron « 🛢️ Afficher les fûts » → les clients fûts (en attente et déjà dans un camion) apparaissent comme les colis : même rond, initiales, « i », rouge si pas de camion / couleur du camion sinon, + petit 🛢️ en haut à gauche. « Cacher les fûts (n) » les retire. Remplace les carrés et la carte à part (v3.99.481–483).
- Sélection mêlée → camion → « Affecter » : les colis vont dans la collecte (même code qu'avant), les fûts dans la livraison du jour, camion « L » (`_depTourneePlacer`, heure proposée = arrêt colis le plus proche + 10 min). Toucher un fût déjà dans un camion le sort du camion (comme un colis). Numéros et tracé du camion suivent l'ordre mêlé de la feuille de route. Filtres par camion / « Non affectés » suivent les fûts. « Annuler dernière action » ne concerne que les colis.
- Testé : 1 colis + 2 fûts affectés ensemble (collecte sans aucun fût, livraison avec les 2 fûts et leurs heures), numéros 1–6 mêlés, filtres, sortir un fût du camion, cacher / rouvrir ; feuille de route du camion inchangée ; balayage sans erreur.

## 11/12/2026 — v3.99.485 — Carte du dispatch : fûts en marron et en carré
Cobey (capture, 28 fûts affichés) : « Pas facile à distinguer entre les fûts et les colis niveau couleur ».
- departs.js (DEP v2.22.162) : un fût sans camion est MARRON (colis : rouge) ; tous les fûts sont des CARRÉS arrondis (colis : ronds), y compris dans la couleur du camion et en sélection ; le petit 🛢️ reste. Légende quand les fûts sont affichés : « ● Colis ■ Fût 🛢️ · rouge / marron = pas encore dans un camion ».
- Testé : test carte mêlée OK ; balayage sans erreur.

## 11/12/2026 — v3.99.486 — Carte du dispatch : les fûts comme sur la carte des livraisons Ramadan
Cobey (capture de la carte Ramadan) : « des clients fûts, c'est pas mieux de mettre comme ça, là, comme il y a sur la carte des livraisons, au lieu de ce que tu as mis ».
- departs.js (DEP v2.22.163) : un client fût = un ROND avec le fût 🛢️ dedans (marron sans camion, couleur du camion sinon, orange en sélection) ; le numéro d'ordre passe dans une petite pastille blanche en haut à gauche. Plus de carré ni d'initiales pour les fûts. Légende mise à jour.
- Testé : carte mêlée (affecter, filtres, sortir, cacher) OK ; balayage sans erreur.

## 11/12/2026 — v3.99.487 — Camions supprimés encore visibles chez les autres (et réécrits dans la base)
Cobey : « On est en train de faire la dispatch, y a eu des bugs, du coup j'ai supprimé les camions, mais les autres collaborateurs voient encore les camions, vérifie ».
- Vérifié dans la base (lecture seule) : la collecte du 13/12 (col_1795956067793) n'a plus aucun camion. La livraison de fûts du 13/12 (liv_1797019022710) a encore son camion LT01 « Issyaka + Eric » avec 11 fûts (16 fiches).
- Cause (ancienne) : la synchronisation ne faisait qu'AJOUTER. Un camion supprimé, ou tout le dispatch d'une collecte, restait dans la mémoire et le localStorage des autres téléphones, même après réouverture. Au geste suivant, ces téléphones pouvaient le réécrire dans la base.
- dct-app.html : `_dctOublierSupprimes(remote, strict)`.
  - Au chargement (strict), la base fait foi.
  - En temps réel, on retire ce qui était déjà synchronisé (`_baseSync`) et a disparu de la base. Un camion tout juste créé sur le téléphone et pas encore envoyé est gardé. Les livraisons `liv_` ne sont pas touchées.
- Testé : camion supprimé ailleurs retiré, camion créé localement gardé, dispatch supprimé vidé, chargement strict, livraison intacte ; carte mêlée et tournée OK ; balayage sans erreur.

## 11/12/2026 — v3.99.488 — Recommencer la dispatch : les fûts d'un camion supprimé repassent en attente
Cobey : « Dans tous les cas on veut recommencer la dispatch ».
- departs.js (DEP v2.22.164) : `_depTourneeLiberer(col, k)`. Supprimer un camion de collecte → ses fûts (camion « L<clé> » de la livraison du jour) redeviennent « en attente » (fiches du jour sans camion) ; les fûts déjà livrés restent. Créer un camion qui reprend une clé (T01…) dont l'ancien camion a été supprimé (même sur un autre téléphone) → les fûts de l'ancien sont d'abord remis en attente : le nouveau camion part vide. Message « 🛢️ n fûts … remis en attente ».
- Cas réel : les 11 fûts de « Issyaka + Eric » (LT01) seront remis en attente à la création du premier nouveau camion.
- Testé : suppression → fûts en attente ; nouveau camion vide ; camion supprimé ailleurs puis nouveau camion → fûts libérés ; balayage sans erreur.

## 11/12/2026 — v3.99.489 — Dispatch mêlée : les colis affectés étaient perdus
Cobey : « Abdoulaye a fait la dispatch à l'instant, alors dans le camion d'Issyaka on voit que les clients fûts et le camion d'Abdoulaye on voit rien du tout ».
- Ce que montre la base (lecture seule) :
  - Abdoulaye a affecté, à 20:14 et 20:15, des colis et 11 fûts.
  - Les fûts sont bien enregistrés : livraison liv_1797019022710, camion LT01, 11 fûts.
  - La collecte (col_1795956067793) a ses camions T01 « Issyaka + Eric » et T02 « Abdoulaye », mais 0 colis affecté.
- Cause :
  - Les colis partent en différé (`sauvegarderFirebase`, envoi groupé). L'écriture des fûts part tout de suite.
  - La base revenait donc dans le téléphone AVANT l'envoi des colis.
  - La fusion (ancienne) remplace alors les camions locaux par ceux de la base : les colis affectés étaient effacés avant d'être envoyés.
- departs.js (DEP v2.22.165) : `_depEcrireLivraison` envoie dans la MÊME écriture ce que le téléphone a changé dans les collectes (camions et clients) et pas encore envoyé (`_baseSync`).
- Testé : affectation mêlée → la collecte est écrite en même temps que les fûts ; tests tournée, libération et balayage OK.
- À refaire par l'équipe : réaffecter les colis du 13/12. Les 11 fûts sont déjà dans « Issyaka + Eric ».

## 11/12/2026 — v3.99.490 — Tournée mêlée : l'ordre suit l'ordre où on a touché les clients
Cobey (capture du trajet du camion « Abdoulaye ») : « Abdoulaye a fait un camion, mais tout a été mélangé, l'ordre n'est pas bon ».
- Ce que montre la base : l'enregistrement est bon depuis v3.99.489.
  - Camion T02 « Abdoulaye » : 2 colis.
  - Camion LT02 de la livraison : 13 fûts, sans heure.
- Cause : sans heure, la tournée mettait tous les colis d'abord, puis les fûts (rangés au plus proche depuis Émerainville). L'ordre de sélection sur la carte était perdu.
- departs.js (DEP v2.22.166) :
  - Depuis la carte du dispatch, les fûts gardent l'ordre de sélection (`garderOrdre`).
  - Chaque fût retient le colis touché juste avant lui (`trucks/L<k>/apres/<fiche>`, '' = en tête).
  - `_depTourneeOrdre` les range juste après ce colis. Les arrêts avec une heure passent toujours d'abord, par heure.
  - Feuille de route, carte du trajet et carte du dispatch suivent cet ordre.
- Testé : sélection fût, colis, fût → tournée « … colis existants > fût > colis > fût » ; tests tournée, libération, écriture et balayage OK.
- Camion d'Abdoulaye : à refaire (supprimer le camion → les 13 fûts repassent en attente → recréer → toucher colis et fûts dans l'ordre voulu).

## 11/12/2026 — v3.99.491 — Onglet Dispatch : les fûts dans la carte du camion + simulation complète du jour J
Cobey (capture de l'onglet Dispatch) : « Ici sur 5 clients il affiche uniquement les clients colis, pas fûts » ; « fais-le et fais aussi un test, une simulation comme si on était le jour de la collecte et livraison, quand on valide, voir si tout le monde va bien à la finalité de son parcours… un client fût va bien là où il doit aller et un client collecte, son colis va bien dans le conteneur ».
- Base (lecture seule) : camion « Issyaka » = 2 colis (collecte) + 3 fûts (livraison LT01, ordre enregistré).
- departs.js (DEP v2.22.167), `_depDispatchFutsCartes` (après renderDispatchTab) :
  - compteur « 2 colis + 3 fûts » ;
  - liste dans l'ordre de la tournée, fûts en marron avec 🛢️ ;
  - « Prochain » colis ou fût ;
  - « Voir les N arrêts ».
  - Prévu / Ramasse restent ceux des colis.
- Simulation de bout en bout (faux Firebase, vrais écrans) :
  - dispatch sur la carte (fût, colis, fût) ;
  - carte de l'onglet Dispatch « 4 colis + 2 fûts » ;
  - feuille de route 1 → 6 dans l'ordre.
  - Chaque arrêt est validé par le vrai parcours : écran Valider (photo, container « Chargement DKR 20/12 » proposé), confirmation du prix, facture, « Valider la facture ».
  - Après chaque arrêt, retour au camion de la collecte.
- Résultats de la simulation :
  - Colis : validés dans le camion, rattachés au container, photo, comptés dans le container (4 clients, 7 colis).
  - Fûts : livrés dans la livraison (LT01), argent rattaché au même container. Ils ne sont pas dans la collecte ni dans la liste / les comptes du container, comme le veut la règle du 21/11.
  - Écran Fûts : « Chez eux 2 ». Ramadan : la cliente livrée n'est plus « à livrer ».
  - Camion : « 4/4 clients · 🛢️ 2/2 fûts livrés ». Balayage sans erreur.

## 11/12/2026 — v3.99.492 (DEP v2.22.168) : lignes des lots de fûts plus claires
> « Les deux lignes sont identiques physiquement sur l'application, mais elles ne veulent pas dire la même chose… » puis « Ok vas-y change l'affichage »
- Écran Fûts, sous les compteurs : chaque lot affiche maintenant « N libres · M réservés · X achetés » au lieu de « N / X »
  (réservés = achetés − libres).

## 11/12/2026 — v3.99.493 (DEP v2.22.169) : onglet « Chez eux » sans les clients déjà ramassés
> « Les clients qu'on a déjà ramassés, ils ne devraient plus être ici… Ça portera confusion. » puis « Ok vas-y supprime la section »
- Écran Fûts > Chez eux : la section « Basculés en collecte ou partis » est supprimée. L'onglet ne montre que les clients
  qui ont encore leur fût à la maison. Les clients ramassés se retrouvent dans leur collecte / container. Les chiffres du stock ne changent pas.

## 11/12/2026 — v3.99.495 (DEP v2.22.171) : lots de fûts « libres · réservés · vendus », plus lisible
> « Dans les réservés, il y en a qui ont été vendus… des clients qui peuvent se désister » puis « Ok vas-y sépare réservés et vendus »,
> « une interface un peu plus logique… », « C'est trop gros… il faut trouver un truc plus minimaliste. »
- Chaque lot : titre + « X achetés », une barre fine (vert = vendus, orange = réservés, bleu = libres) et une petite ligne
  « ● 19 libres ● 4 réservés ● 9 vendus ». Réservé = client inscrit, fût pas encore déposé (à placer / en transit) ; vendu = déposé, ramassé ou parti.
- La petite ligne grise du haut suit les mêmes mots : « 70 achetés · N réservés (x à placer, y en transit) · M vendus ».
- Calcul : `_depLotsFuts` compte `l.res` par lot (les anciennes ventes sans lot comptent d'abord comme vendues).

## 12/12/2026 — v3.99.496 : « Travailler ensemble » fluide dans les deux sens + caméra en pause au lieu du noir
> « Mon écran ne suivait pas le sien et vice versa… comme il allait par exemple dans une carte, moi, ça restait sur la page d'avant.
> […] des fois, la caméra devenait noire […] Il faut que ce soit fluide des deux côtés pour qu'on puisse travailler ensemble. » puis « Ok vas-y fais-le »
- ensemble.js : TOUS les écrans sont suivis (avant : une dizaine). L'appli note comment on arrive à chaque écran : les fonctions qui
  ouvrent quelque chose (ouvrir…, depOuvrir…, open…, goTo, fermer…, …Onglet, switch…, avec leurs paramètres, y compris le bouton `this`),
  sinon le bouton touché (jamais un bouton qui enregistre / supprime / valide). L'autre téléphone refait les mêmes gestes.
- Dans les deux sens : plus de « Prendre la main ». Celui qui bouge, l'autre suit ; si les deux touchent en même temps, le geste le plus
  récent gagne (horodatage). Un geste recopié n'est jamais renvoyé (pas de ping-pong). Défilement aussi dans les deux sens.
- Enregistrer : chacun peut, sauf dans les 5 s qui suivent l'« Enregistrer / Valider » de l'autre (`ens/enreg`).
- Fenêtres : une fenêtre qui s'ouvre un peu après l'écran chez l'un s'ouvre aussi chez l'autre.
- appels.js : quand l'iPhone coupe la caméra (capture vidéo, centre de contrôle, autre appli), `participants/<ID>/pause` prévient
  l'autre tout de suite → il voit la photo + « caméra en pause » au lieu du noir ; caméra relancée dès 0,7 s (avant 2,5 s), image
  figée détectée en 1,5 s (avant 3 s).
- Test deux téléphones (Eric ↔ Abdoulaye) : 17 écrans sur 17 suivis en 0,1 à 0,3 s, dans les deux sens ; gestes croisés OK ;
  frappe dans le formulaire OK ; protection d'enregistrement OK. Caméra coupée : pause annoncée en 0,1 s, relancée en 0,1 s.

## 12/12/2026 — v3.99.497 (DEP v2.22.172, chauffeur v1.10.1) : l'heure ne déplace plus les arrêts du camion
> « Abla […] quand il fait sa dispatch via la carte, ils ne sont pas dans l'ordre qu'il a prédéfini » — vérifié : Abdoulaye avait mis
> une heure à un seul client, qui passait donc devant tous les autres. Cobey : « il va choisir l'ordre de la carte et après, il mettra les heures » puis « Ok vas-y fais la correction »
- Partout (feuille de route, carte Dispatch, carte du dispatch, numéros, impressions, Mamadou/rapport, France, tournée mêlée colis + fûts,
  page chauffeur) : l'ordre = l'ordre choisi sur la carte (tk.clients) ; l'heure s'affiche à côté du nom mais ne déplace plus l'arrêt.
- Test : colis choisi en dernier avec 08h00 et premier avec 15h00 → l'ordre de la carte reste identique (tournée, feuille, carte Dispatch).
- Vu dans la base au passage : Diatou Sankaré (désistement Ramadan) est encore dans le camion d'Issyaka ; le camion d'Abdoulaye a été
  supprimé puis recréé à 9h37 (ses fûts sont redevenus « à placer »).

## 12/12/2026 — v3.99.498 (DEP v2.22.173) : la carte du camion liste aussi les fûts
> « Pourquoi l'affichage ici s'arrête au numéro 5 alors qu'il y a plus de clients? » puis « Ok vas-y fais-le »
- Carte d'un camion qui a des fûts à livrer : le titre compte tout (« 15 arrêts · 5 colis + 10 fûts · 0 fait ») et la liste sous la carte
  suit la tournée complète, colis et fûts mêlés, avec les mêmes numéros que sur la carte. Les fûts : ligne marron « 🛢️ nom · Livrer un fût ».
- Test : camion 4 colis + 2 fûts → titre « 6 arrêts · 4 colis + 2 fûts », liste 1 à 6 dans l'ordre de la carte ; balayage sans erreur.

## 13/12/2026 — v3.99.499 (DEP v2.22.174) : WhatsApp / Copier pour les clients fût + carte qui ne mélange plus les points
> « Les collectes disposent d'un bouton pour qu'on puisse prévenir les clients qu'on va passer à telle heure et qu'ils doivent confirmer…
> Il faut faire la même chose pour les clients FUT » ; carte d'Abdoulaye : « Moi c'est cohérent, lui c'est tout mélangé » ; puis « Ok, vas-y, code le tout ».
- Écran du camion : chaque fût de la tournée (pas encore livré) a les boutons « WhatsApp » et « Copier », comme les colis. Message :
  « Dakar City Transport passera chez vous le [date], [matinée/après-midi], pour la livraison de votre fût 🛢️ » + confirmation,
  avertissement rouge (sans retour = annulé), « être présent pour réceptionner votre fût ». Même message dans le camion d'une livraison de fûts seule.
- Carte : vérifié dans la base, l'ordre était le même sur les deux téléphones ; chez Abdoulaye le service d'adresses n'avait pas répondu
  et l'appli posait le fût au premier code postal du 77 (Noisiel → Melun). Maintenant : position gardée sur le téléphone une fois trouvée
  (`dct_geo_cache`), 4 demandes à la fois au plus, 3 essais, puis centre de la vraie commune ; jamais une autre ville.
- Tests : boutons sur les 2 fûts + 4 colis, texte vérifié ; panne du service au 1er essai → bonne position ; 2e fois sans réseau ; CP absent
  de la table → commune ; 15 adresses en même temps → 15 trouvées ; balayage sans erreur.

## 13/12/2026 — v3.99.500 (DEP v2.22.175) : le Suivi live compte les fûts de la tournée
> « au niveau du suivi là, je ne compte que les clients collègues. Les livraisons, ne sont pas comptées » puis « Ok »
- Chaque camion : compteur colis + fûts (ex. « 0/15 »), ligne « 5 colis · 10 fûts à livrer (x livrés) », barre avec les fûts en marron
  (foncé = livré), « 15 arrêts prévus », « 1 fût livré » dans les statuts. En haut : total de tous les arrêts (ex. 0/30).
- Test : camion 4 colis + 2 fûts dont 1 livré → « 1/6 », 6 segments ; balayage sans erreur.

## 13/12/2026 — v3.99.501 (DEP v2.22.176) : Observation sur les fûts + créneau « en soirée »
> Aminata (via Cobey) : « dans la tournée je peux pas mettre de notes donc s'il peut rajouter la case note » et « dès que y a une heure
> après 18 heures ça met plus d'heures du tout » ; Cobey : « Ok vas-y fais les deux »
- Écran du camion : chaque fût de la tournée a le bouton « 📝 Observation » comme les colis (enregistré dans la fiche du fût, la carte
  passe à « ⚠️ Observation à lire »).
- Message WhatsApp / Copier (colis et fûts) : avant 8h « tôt le matin (avant 8h) », 8h-12h matinée, 13h-17h après-midi,
  18h et plus « en soirée (à partir de 18h) » (avant : rien après 20h, et 18h-20h affichait « entre 13h et 18h »).
- Test : fût à 19h10 → « en soirée (à partir de 18h) » ; observation ajoutée sur un fût, enregistrée, bouton mis à jour ; balayage sans erreur.

## 13/12/2026 — v3.99.502 (DEP v2.22.177) : placer un fût (ou un colis) n'importe où dans la tournée, depuis la carte du camion
> Aminata (via Cobey) : « quand on veut placer entre les deux clients […] avec les fûts on est bloqué » ; Cobey : « un fût peut se placer
> entre deux colis, c'est ça ? » puis « Ok vas-y fais-le »
- Carte du camion (tournée colis + fûts) : toucher un fût (dans la liste ou sur la carte) ouvre « Où placer … ? » ; un colis
  (« Placer entre deux clients ») voit aussi tous les arrêts, fûts compris. Entre deux colis, colis/fût, deux fûts, en premier, en dernier.
- L'heure se met au milieu des deux voisins (ou 15 min avant/après) ; l'ordre est réécrit des deux côtés (colis : tk.clients ;
  fûts : clients + apres + hours de L<k> dans la base). Les points fûts sont maintenant bien effacés/redessinés après un changement.
- Test : fût entre Fatou (09h00) et Moussa (10h00) → 09h30 ; colis en dernier après un fût (13h00) → 13h15 ; fût touché sur la carte
  mis en premier → 08h45 ; écritures base vérifiées ; balayage sans erreur.

## 13/12/2026 — v3.99.503 (DEP v2.22.178) : même menu pour un fût et pour un colis sur la carte du camion
> « Pourquoi t'as pas mis la bonne interface ? » / « quand on appuie sur un fût ou sur un colis, c'est pas le même menu, c'est bizarre »
- Toucher un fût (liste ou carte) ouvre maintenant un menu comme les colis : Placer entre deux clients · Fixer l'heure de passage ·
  Sortir de cette tournée · Annuler (un fût livré : seulement Placer). « Arrêt X sur N » compte colis + fûts.
- Test : menus fût et colis, heure d'un fût changée depuis la carte (07h30), placement toujours bon ; balayage sans erreur.

## 13/12/2026 — mamadou.html v1.25.4 : le dessin (bitmoji) de Mamadou Niass dans son espace
> « Pour Mamadou Niass t'as oublié de mettre sa photo bitmoji »
- En haut de son espace : avatars/MN.png (au lieu de sa photo), et sa photo enregistrée n'écrase plus le dessin.
- « Ajouté par » sur les fiches : les dessins de l'équipe (AD, AB, AM, BO, IB, IS, MN, SA), comme dans l'appli.
- Test : fond = MN.png même avec une photo enregistrée ; « Ajouté par Aminata » → AM.png ; test Mamadou sans erreur.

## 13/12/2026 — v3.99.504 (DEP v2.22.179) : la fiche d'un client fût s'ouvre depuis la tournée
> « Sur les dispatchs, quand on clique sur les clients fût, on n'a pas accès à leurs fiches » ; « Ok vas-y fais les deux »
- Écran du camion : toucher le nom d'un fût ouvre sa fiche ; Dispatch (liste « Voir les N arrêts » et pastilles) : toucher un fût ouvre
  sa fiche ; carte du camion : menu d'un fût + « 📄 Ouvrir la fiche ». « ← » ramène au camion de la collecte.
- Nombre de colis : pas encore changé. Dans la base, les fiches de la collecte du 13/12 ne comptent pas l'achat de fût ; seules les fiches
  de la livraison (fût seul, offert) ont « 1 colis ». Demandé à Cobey où il voit le mauvais compte.
- Test : fiche ouverte depuis le camion et depuis le Dispatch, retour au camion ; balayage sans erreur.

## 13/12/2026 — v3.99.505 (DEP v2.22.180, mamadou v1.25.5, chauffeur v1.10.2) : un fût offert (ou acheté) seul = 0 colis
> « un client qui reçoit un fût offert […] il ne faut pas qu'il soit compté comme colis, parce que quand Mamadou Niass va récupérer les
> colis, lui, il va récupérer le fût en lui-même, pas le fût offert. Ça va faire doublon. »
- departs.js `_depColisTransportes` : une fiche qui n'a QUE des lignes « Achat d'un fût » → 0 colis (avant : 1). La description reste.
  Les fiches existantes (ex. livraison du 13/12, 21 fûts offerts) sont corrigées automatiquement (normalisation, téléphone de la direction).
- Compteurs du container et « Nombre de colis » de la fiche : 0 respecté (plus de « 1 » par défaut). Mamadou : total par région aussi.
- Page chauffeur : quand le chauffeur modifie les lignes au ramassage, la ligne « Achat d'un fût » ne compte plus dans le nombre de colis
  ni dans le résumé (elle restait comptée : doublon).
- Test : fiche fût offert seul → 0 colis ; offert + « Fût » expédié → 1 ; normalisation écrit nbColis 0 ; pages appli / chauffeur / Mamadou sans erreur ; balayage OK.

## 13/12/2026 — v3.99.506 (DEP v2.22.181) : l'éditeur de la fiche ne compte plus la ligne d'achat du fût
> (capture : « Achat d'un fût 270 L · Offre Ramadan » + « Fut 270 L » = « 2 colis ») « je t'avais demandé qu'il me compte qu'un colis […]
> c'est le même fût au final. C'est juste que la ligne est mentionnée pour que le client sache que son fût est offert. »
- `_depNbPhysique` (compteur « N colis » de l'éditeur, fusion de factures…) ignore les lignes « Achat d'un fût ».
- Description du colis (fiche, dépôt, France, inscription, Valider, fusion, remise) : sans la ligne d'achat (`_depLignesResume`) ; la ligne
  reste sur la facture (protection du 10/12 : `_depLignesAvecAchatsFut`). Les fiches déjà enregistrées se corrigent par la normalisation.
- Test : les 2 lignes de la capture → « 1 colis », description « Fut 270 L » ; balayage sans erreur.

## 13/12/2026 — v3.99.507 (DEP v2.22.182) : après avoir modifié la fiche d'un fût depuis la tournée, retour au camion
> « quand je vais dans la dispatch, que je vais dans un client, je modifie sa fiche, je lui enregistre l'achat d'un fût, j'enregistre […]
> il me revient sur l'écran de l'espace fût »
- `depTourneeFiche` : la fiche ouverte depuis le camion / le Dispatch / la carte du camion a pour retour le camion de la collecte
  (« ← », « Annuler » et « Enregistrer »), via `_depTourneeRetour` (sortie de la livraison, collecte et camion remis).
- Test : nom du fût → fiche → Modifier → Enregistrer (confirmation) → écran du camion de la collecte, fûts visibles ; balayage sans erreur.

## 13/12/2026 — v3.99.508 (DEP v2.22.183) : Suivi live, détail d'un camion avec les fûts
> « Regarde dans le suivi là, on voit les clients colis, on voit pas les clients fûts. Tu peux rajouter s'il te plaît. »
- Détail d'un camion (Suivi live) : les fûts de la tournée à leur place dans l'ordre (carré marron, « 🛢️ nom », adresse,
  « Fût à livrer · heure » ou « ✅ Fût livré ») ; en-tête « X/N arrêts traités · 🛢️ a/b fûts ». `window._depFutsSuiviOrdre(colId, k)`.
- Test : 4 colis + 2 fûts (1 livré) → 6 lignes, même ordre que la tournée ; balayage sans erreur.

## 13/12/2026 — v3.99.509 (DEP v2.22.184) : « 🌙 Fût Ramadan offert » sur la fiche d'un client de collecte

> « C'est-à-dire on ajoute le bouton ajouter fût de Ramadan, automatiquement ça va créer une fiche […] dans la liste des clients
> Ramadan, avec toute sa fiche complète, avec aussi ses colis ramassés. » — « Ok, vas-y, fais. »

- Fiche d'un client de collecte (pas dépôt, pas France, pas livraison, collecte non verrouillée) : bouton **🌙 Fût Ramadan offert**.
- Au toucher (après confirmation) : la fiche garde ses colis et gagne la ligne « Achat d'un fût 270 L · Offre Ramadan » à 0 €
  (ne compte pas comme colis), prise sur un lot Ramadan (`futLots`) : le stock Ramadan baisse de 1. Une seule fiche, pas de doublon.
- Liste Ramadan : si le numéro y est déjà, il passe à « Fût remis » ; sinon une inscription complète est créée (`dct_ramadan`, étape `fut_remis`, nbFuts 1).
- La fiche affiche une ligne « Fût : 🛢️ 1 fût 270 L · 🌙 OFFERT (Ramadan) » sous le nombre de colis (aussi pour un fût acheté : son prix).
- ramadan.js : une ligne d'ACHAT de fût (vendu ou offert) ne fait plus passer le client à « Fût rempli récupéré » ; seuls les colis réellement
  ramassés comptent (une fiche qui n'a que l'achat du fût, basculée en collecte, compte toujours).
- Bouton masqué s'il n'y a plus de fût Ramadan en stock (message) ou si la fiche a déjà son fût Ramadan.

## 13/12/2026 — v3.99.510 (DEP v2.22.185) : « Ajouté par » sur les cartes fût de la feuille de route

> « Pk on voit pas les noms de celui qui l'a ajouté ? »

- Les cartes « 🛢️ Livrer un fût » de la feuille de route du camion ont maintenant la même bande « Ajouté par » (avatar + prénom) que les colis
  (auteur de la fiche : `by`, sinon `creePar`).

## 13/12/2026 — v3.99.511 (DEP v2.22.186) : « Ajouté par » d'un client Ramadan = la personne qui l'a inscrit

> « Mais ça veut dire quoi créer sa fiche de livraison ? C'est pas Aminata qui a créé ? » — « Ok vas-y fais-le »

- Cas Jean Pierre Joseph : inscrit sur la liste Ramadan par Aminata, mais sa fiche de livraison créée par Abdoulaye en le mettant dans une tournée
  → la feuille de route affichait « Ajouté par Abdoulaye ».
- Carte fût de la feuille de route : pour un client Ramadan, « Ajouté par » = l'auteur de l'inscription Ramadan (même numéro), aussi pour les fiches déjà créées.
- Nouvelles fiches créées depuis la liste Ramadan (Carte des livraisons, ou « Ajouter des livraisons de fûts » du camion) : `by` = l'inscripteur,
  `placePar` = celui qui l'a mis dans la tournée.

## 13/12/2026 — v3.99.512 : liste Ramadan, étape fausse « Dans le container » après un fût offert en collecte

> « on voit l'étape qui est déjà dans le conteneur […] c'est lié au fait qu'on a fait sa ramasse de ses colis, mais du coup ça reste pour le fût une info fausse » — « Ok »

- Cas Mme Tine : 2 Barigo ramassés puis rangés dans un container, puis « 🌙 Fût Ramadan offert » sur cette même fiche → l'étape automatique
  voyait les Barigo (= fût rempli) et mettait « Dans le container ».
- ramadan.js : la fiche où le fût Ramadan a été OFFERT (ligne « Offre Ramadan » + d'autres colis) compte seulement comme « Fût vide remis » ;
  le fût rempli sera reconnu sur une prochaine fiche de collecte.

## 13/12/2026 — v3.99.513 (DEP v2.22.187) : fût Ramadan offert annulé sur la fiche → l'inscription suit

> « J'ai annulé le fût Ramadan du client qu'on a fait la collecte […] Mais du coup il est toujours inscrit ici. » — « Ok vas-y fais-le »

- Le bouton « 🌙 Fût Ramadan offert » marque l'inscription : `source:'fiche_offert'` (créée par le bouton) ou `offertFiche` + `offertAvant`
  (inscription déjà faite à la main, avec son étape d'avant).
- ramadan.js (`nettoyerOffertsRetires`, toutes les 4 s) : si la fiche de collecte n'a plus la ligne offerte (ou n'existe plus), l'inscription
  créée par le bouton part à la Corbeille (30 jours) ; une inscription faite à la main revient à son étape d'avant. Rien tant que la collecte
  n'est pas chargée, ni dans les 2 minutes qui suivent le bouton.
- Les inscriptions déjà créées par le bouton avant cette version (cas Mme Tine) sont reconnues (note « Fût remis pendant la collecte… »).

## 13/12/2026 — v3.99.514 (DEP v2.22.188) : carte « Fûts à livrer » du camion — noms et fût caché sous un arrêt

> « je vois pas le nom de la cliente que j'ai mis, Madame Tine » — « Ok, fait, mais par contre […] je peux pas la sélectionner. »

- Mme Tine : son fût (inscription Ramadan) est à la même adresse que son arrêt colis → le carré marron était sous le rond, impossible à toucher.
- Chaque carré marron porte le nom du client ; il passe au-dessus des ronds, et se décale vers le haut quand il touche un arrêt du camion.
- La bulle de survol (qui répétait le nom et couvrait le carré) est retirée.

## 13/12/2026 — v3.99.515 : Mme Tine absente de la carte « Fûts à livrer » (marque Ramadan restée sur sa fiche de collecte)

> « Ça fonctionne toujours pas, regarde, je peux pas cliquer sur le client pour le rajouter à la tournée. » — « le client 2 c'est le client que j'ai ramassé, c'est pas le client fût »

- Après le retrait du fût offert, sa fiche de collecte gardait `ramadan:true` : avec ses 2 Barigo rangés dans un container, sa nouvelle inscription
  Ramadan passait directement à « Dans le container » → plus rien « à livrer », pas de carré marron sur la carte.
- ramadan.js : sur une fiche de collecte / dépôt, la marque `ramadan` ne compte plus que si la fiche porte encore une ligne de fût Ramadan.
- Le nettoyage d'un fût offert retiré efface aussi `ramadan` et `futLots` de la fiche de collecte.

## 13/12/2026 — v3.99.516 (DEP v2.22.189) : liste Ramadan, « Fût vide remis » seulement après « Livré — fût déposé »

> « ce client-là, il n'a pas décroché, donc on n'a pas pu aller déposer son fût. Du coup, on a mis annulé sur la tournée. Mais sur la liste […]
> regarde son statut. […] il aurait dû s'annuler ou revenir en attente » — « Ok »

- Cas Jean Pierre Joseph : retiré de la tournée (fiche revenue dans « À placer »), la liste Ramadan affichait encore « Fût vide remis ».
- ramadan.js : l'étape automatique « Fût vide remis » demande maintenant que le chauffeur ait validé « 🛢️ Livré — fût déposé »
  (`window._depLivreFut`). Une fiche à placer ou dans une tournée pas encore livrée laisse le client « Inscrit · attend son fût ».
- Un inscrit déjà prévu dans une tournée (fiche de livraison pas encore déposée) n'est plus proposé une 2e fois dans les fûts à livrer.
- Effet immédiat : les fûts de la tournée du 13/12 pas encore validés repassent « Inscrit » jusqu'à leur validation.

## 13/12/2026 — v3.99.517 (DEP v2.22.190) : après la livraison d'un fût en tournée, « ← » revient au camion de la collecte

> Abdoulaye (via Cobey) : « dès que je fais la livraison, je mets retour au fût et ça me met pas dans ma collecte, ça me met […] dans le truc du Ramadan »

- Facture d'un fût livré pendant la tournée d'une collecte : le bouton retour devient « ← Camion » et ramène au camion de la collecte
  (avant : « ← Fiche client », puis « ← » de la fiche ouvrait l'espace Fûts / Ramadan).
- Fiche d'un fût ouverte pendant ce retour de tournée : « ← Retour » ramène aussi au camion de la collecte.

## 13/12/2026 — v3.99.518 (DEP v2.22.191) : inscription Offre Ramadan, clients déjà connus pré-remplis

> « si un client est déjà enregistré, on n'a qu'à taper soit son numéro, soit le début de son nom et ça nous le pré-remplit […] Vérifie. » — « Ok vas-y fais-le »

- Formulaire « Inscrire un client » de la case Ramadan : en tapant le début du téléphone, du prénom ou du nom, les clients du carnet
  s'affichent (5 max) ; toucher un client remplit téléphone, prénom, nom, adresse, code postal et ville (même mécanisme que dépôt / France).

## 13/12/2026 — v3.99.519 (DEP v2.22.192) : après le paiement d'un fût livré en tournée, « Retour à la tournée »

> « j'ai validé le paiement. Une fois que j'ai validé le paiement, le bouton que j'ai c'est retour au fût. Alors que normalement je devrais revenir à ma collecte. »

- Écran des documents (après la validation de la facture) d'un fût livré pendant la tournée d'une collecte : « 🚚 Retour à la tournée »
  (ramène au camion de la collecte) au lieu de « 🛢️ Retour aux fûts ». Hors tournée, rien ne change.

## 13/12/2026 — v3.99.520 (DEP v2.22.193) : page « Photos de vos colis » sur la facture

> « photo du colis quand on le ramasse… quand on l'emballe… Mamadou Nias fait une photo aussi une fois arrivé… mettre ces photos dans une facture »
> « pas la peine que ce soit visible par le client » (qui a pris la photo) — « On enlève les dates » — « uniquement quand le conteneur est parti » — « Ok vas-y fais-le »

- Facture (appli + page client `facture.html` + PDF) : nouvelle page à part, après le suivi et avant les conditions générales,
  « 📸 Photos de vos colis » : Ramassage chez vous (ou Dépôt / Réception à notre entrepôt) = photos p0…p4 de `dct_photos_colis`
  (`france_photos` pour France) ; Emballage à notre entrepôt = photos ajoutées ensuite ; Arrivée au dépôt de Dakar = `dct_photos_livraison`.
- Ni nom ni date. Page visible seulement quand le container est parti (statut parti/arrivé ou étape « Départ de Mitry » validée) ;
  aucune photo = pas de page. Photos réduites en vignettes carrées 360 px. Le PDF attend les photos (8 s max).
- **À faire par Cobey (règles Firebase)** : la page client (connexion anonyme) ne peut pas lire les photos tant que les règles ne
  l'autorisent pas. Ajouter dans les règles, à côté de `departs` :
  `"dct_photos_colis": {"$clientId": {".read": "auth != null"}}, "dct_photos_livraison": {"$clientId": {".read": "auth != null"}}, "france_photos": {"$clientId": {".read": "auth != null"}}`
  Sans ça, la facture reste comme avant pour le client (pas d'erreur) ; dans l'appli, la page s'affiche déjà.

## 13/12/2026 — v3.99.521 (DEP v2.22.194) : ↩️ annuler la livraison d'un fût dans la tournée

> « On ne peut pas faire un retour sur un fût livré. Sur les colis, par exemple, quand on a livré un colis, on peut faire un retour annulé. Pas sur les fûts. Tu peux mettre ça. »

- Tournée d'une collecte, carte d'un fût « ✅ Fût livré » : bouton ↩️ (comme les colis). Confirmation « Annuler la livraison ? »,
  puis le fût repasse « 🛢️ Livré — fût déposé » (à livrer), sans quitter le camion de la collecte. Même mécanisme que l'annulation
  d'un colis (retiré des validés de la livraison, écrit dans la base, activité notée). Un paiement déjà encaissé n'est pas touché.

## 15/12/2026 — v3.99.522 (DEP v2.22.195) : Eric et Issyaka travaillent sur un container parti comme s'il était à Mitry

> « des fois il y a des modifications à faire, des choses qui ont été faites en vrai, mais pas sur l'application […] On remet le statut du conteneur […] à Mitry, on fait les modifs et on remet après le statut […] pour Isaka et moi, on puisse faire toutes les manipulations comme si le conteneur n'était pas en statut parti » — « Ok vas-y fais-le »

- `_depPeutForcerParti()` : Eric (AD) et Issyaka (AI / IS) seulement.
- Pour eux, un container **parti** (pas encore arrivé) reste proposé partout où seul un container en préparation l'était :
  choix du départ (inscription, validation de collecte, France, devis), inscription au dépôt (carré Dépôt), boutons Déplacer /
  Détacher sur la liste du container, liste « Déplacer vers ». Il est marqué « · 🚢 parti ». Un container arrivé n'est jamais proposé.
- Les compteurs des cases de l'accueil (départs ouverts, inscrits au dépôt, case pays) comptent toujours les seuls vrais départs ouverts.
- Le statut du container n'est pas touché ; les modifications restent notées dans l'historique des fiches comme avant.
- Pour tous les autres, rien ne change.

## 17/12/2026 — v3.99.523 (DEP v2.22.196) : paiements protégés, « Remettre en attente » dans une livraison, stock Ramadan de Mme Fall

> « Ok vas-y fais la correction des paiements » — « Faut tout »

**1. Les paiements ne s'effacent plus (cas Seynabou, 400 € disparus)** — `dct-app.html`, `_ecrireClientsParFiche` / `_fusionnerFicheClient`.
- Avant : dès qu'un téléphone modifiait un client, `sauvegarderFirebase` réécrivait TOUTE la collecte (`dct/clients/<col>`) avec sa copie ;
  une copie en retard effaçait les paiements / l'historique saisis ailleurs entre-temps.
- Maintenant : seuls les clients modifiés sur ce téléphone sont écrits, un par un, par transaction ; au moment d'écrire, on relit la fiche
  dans la base et on garde les `versements`, `versementsLivraison` et `hist` ajoutés ailleurs (fusion à 3 : ce que le téléphone avait reçu,
  ce qu'il a maintenant, ce qu'il y a dans la base). Un paiement supprimé volontairement sur ce téléphone reste supprimé. Un client retiré
  sur ce téléphone est retiré (comme avant). Même règle pour l'envoi des collectes depuis une livraison (`_depEcrireLivraison`).
- Testé : Seynabou (copie en retard qui ajoute un carton pendant qu'un paiement de 400 € est saisi ailleurs) → 400 € gardé, historique
  complet, nouveau prix ; paiement supprimé ici → reste supprimé ; client non touché → pas réécrit ; client retiré → retiré.
- Pas encore protégé : l'écriture de la livraison de fûts elle-même (`dct/clients/<liv_…>` en entier, à la sortie d'une livraison).

**2. Livraison de fûts : remettre les non-livrés en attente** — Cobey : « on a finalement livré que 2 clients […] Comment je retire ces clients ? Et après, comment je clôture ? »
- Sur l'écran d'une livraison, « 🔁 Changer de date » (qui proposait des COLLECTES) devient « ↩️ Remettre en attente » sur chaque client pas livré
  (rien sur un client livré).
- En haut, dès qu'au moins un client est livré : « ↩️ Remettre en attente les N non livrés » (les sort aussi de leur camion).
- Les clients repartent dans « À placer » ; quand il ne reste plus personne à livrer, l'appli propose d'archiver la journée, puis revient à l'écran Fûts.

**3. Stock Ramadan** — Mme Fall : 2 fûts « Offre Ramadan » sur la facture, 1 seul noté dans `futLots` → le 2e était compté sur le stock des
fûts normaux. `_depLotsFuts` : un fût sans lot d'une ligne « Offre Ramadan » se prend maintenant sur les lots Ramadan (testé : Ramadan 3, normal 1).
Mme Tine : sa fiche de collecte garde `ramadan:true` / `futLots`, mais sans ligne d'achat de fût elle n'est comptée nulle part (pas de double compte).

## 17/12/2026 — v3.99.524 (DEP v2.22.197) : écriture des livraisons de fûts protégée aussi

> « Protège écriture fut »

- `_depEcrireLivraison` (à la sortie d'une livraison) réécrivait toute la livraison (`dct/clients/<liv_…>`) avec la copie du téléphone.
  Maintenant : client par client, avec la même fusion que les collectes (paiements `versements` / `versementsLivraison` et `hist` ajoutés
  ailleurs gardés ; supprimés ici → restent supprimés ; client retiré ici → retiré).
- `_noterBaseSync` (dct-app.html) note aussi ce que la base a donné pour les livraisons (rangées à part dans `clientsLiv`).
- Testé : même scénario que Seynabou sur une livraison → 400 € gardé, historique complet, paiement supprimé reste supprimé.

## 17/12/2026 — v3.99.525 (DEP v2.22.198) : les inscrits Ramadan apparaissent dans Fûts › Clients
> « Mais normalement dans client on est censée avoir les clients inscrits pour les fûts Ramadan » ; « le plus logique, c'est une fois qu'on inscrit
> un client dans la liste de Ramadan, qu'on le voit dans l'onglet à placer […] Si on l'inscrit, c'est qu'il a validé l'offre. »
- Cas Salimata DANFAKHA (fût 37/50, inscrite le 16/12) : pas de fiche, donc absente de « À placer » ; on ne pouvait la placer que par la carte Ramadan ou la tournée.
- departs.js : `_depInscritsSansFiche()` (inscrits qui attendent leur fût, hors liste d'attente, sans fiche « À placer » ni fiche dans une journée).
  Ils sont listés dans Fûts › Clients › À placer avec la pastille « 🌙 Inscrit Ramadan », la case à cocher et « Placer dans une journée ».
  Toucher la carte ouvre l'inscrit dans la liste Ramadan. Leur fiche « fût Ramadan offert » est créée au moment du placement (lots Ramadan, refus si stock insuffisant).
- Les compteurs les prennent en compte (affichage) : onglet Clients, « N réservés (x à placer…) », lot Ramadan réservés / libres, « Au dépôt » = fûts libres.
- Fiche neuve d'un inscrit : `_depFicheRamadanNeuve` (même fiche que la carte Ramadan et la tournée).
- ramadan.js : `_ramadanALivrer` donne aussi l'id ; l'écran Fûts ouvert se met à jour quand la liste Ramadan change.
- Testé (faux Firebase) : 2 inscrits + 1 fiche → Clients 3, 4 réservés ; placer cochés (Salimata + fiche) puis bouton seul (Khady, 2 fûts) → 3 fiches dans la journée,
  Clients 0, inscrits plus proposés ; carte Ramadan / tournée inchangées ; balayage sans erreur.

## 17/12/2026 — v3.99.526 (DEP v2.22.199) : un client fût peut envoyer au Mali
> « Il y a un client, exceptionnellement, on lui a vendu un baril, mais lui, il va l'envoyer au Mali […] j'avais pas le choix […] j'ai ouvert un départ
> pour le Mali […] il me l'a pas proposé. » — « Pour l'offre Ramadan, c'est que pour le Sénégal. Mais pour les fûts en général […] » — « Ok vas-y fais-le »
- Avant : toute fiche fût était enregistrée en Sénégal (`paysDestination:'SN'` en dur) → seuls les départs Sénégal étaient proposés.
- « Inscrire un client fût » : choix « Le client envoie au… 🇸🇳 Sénégal / 🇲🇱 Mali » (Sénégal par défaut ; titre « Destinataire au Mali »). Caché en Offre Ramadan (Sénégal seulement).
- Fiche d'un client fût (hors Ramadan) : ligne « Envoie au 🇸🇳 Sénégal · changer » → choix du pays (`depChangerPaysFut`). Si la fiche était rattachée à un
  container de l'autre pays, elle s'en détache (container à rechoisir). Ligne dans l'historique.
- Les départs proposés (validation, etc.) suivent ce pays : un départ Mali doit être « ouvert aux inscriptions ».
- Testé (faux Firebase) : vente Mali → fiche ML ; Ramadan → choix caché, SN ; fiche existante SN → Mali (container SN détaché), départs proposés = Bamako ; balayage sans erreur.

## 17/12/2026 — v3.99.527 : Offre Ramadan, le menu compte clients ET fûts
> « Le détail n'est pas trop clair ? Je crois que c'est à cause des clients qui ont deux fûts » — « Ok vas-y fais-le »
- ramadan.js : chaque choix du menu affiche « (N clients · M fûts) » (tous, chaque étape, liste d'attente). Ex. : 36 clients · 39 fûts ;
  Inscrits 13 clients · 15 fûts ; Fût vide remis 23 clients · 24 fûts. Le grand chiffre « 39 / 50 » compte les fûts.
- Testé (faux Firebase, cas reproduit) ; balayage sans erreur.

## 17/12/2026 — v3.99.528 (DEP v2.22.200) : un désistement Ramadan libère aussi le fût
> « Mais quand on met un client qui désiste, son fût doit être supprimé automatiquement de base, non ? Dans la logique. » — « Ok vas-y fais-le »
- Constat (base, lecture seule) : Moustapha Ndong, Mohamed HAWILI, Diatou SANKARE désistés de la liste Ramadan (12-15/12) mais leur fiche
  « fût Ramadan offert » restait dans « À placer » → 3 fûts toujours réservés. « Ndiaye » = Rama NDIAYE, numéro différent d'un chiffre
  (…661 sur la liste, …651 sur la fiche) → comptée deux fois ; à corriger à la main (non touché).
- ramadan.js : « Désistement » envoie aussi à la Corbeille la fiche fût de ce numéro si le fût n'est pas livré (À placer ou journée),
  la sort de son camion. Gardée (avec un message) si elle a un paiement ou d'autres lignes que le fût Ramadan.
- departs.js : `_depRetirerFichesDesiste(tel)` ; rattrapage automatique une fois par ouverture (téléphones qui ont la case Fûts) :
  désistements déjà dans la Corbeille, inscrit pas réinscrit, fiche non livrée créée avant le désistement.
- Testé (faux Firebase) : rattrapage (fiche dans une journée + camion → Corbeille, effacée de la base), fiche payée gardée, numéro différent
  gardé, nouveau désistement (fiche « À placer » → Corbeille) ; tests précédents OK ; balayage sans erreur.

## 17/12/2026 — v3.99.529 (DEP v2.22.201) : fiche Ramadan = fût offert + envoi « Fut 270 L » à 130 € automatique
> « Pour chaque client qui prend un fût Ramadan, il a le colis offert. Mais il faudrait automatiquement lui mettre le fût 270 litres à 130 €
> pour sa facture, non ? Je dois le faire ou toi ? » — « Ok vas-y fais-le »
- `_depAvecTransportRamadan(lignes)` : ajoute « Fut 270 L » × (fûts Ramadan − lignes Fut déjà là) à 130 €. Utilisé partout où une fiche Ramadan
  naît : carte Ramadan / tournée / Fûts › Clients (`_depFicheRamadanNeuve`), « Inscrire un client fût » en Offre Ramadan, bouton « 🌙 Fût Ramadan offert » d'une fiche de collecte.
- Rattrapage une fois par ouverture (téléphones avec la case Fûts) sur les fiches Ramadan des livraisons de fûts : ligne ajoutée s'il en manque,
  historique « a ajouté l'envoi du fût rempli ». En base le 17/12 : Rosalie NDIAYE, Diarry Mbodj, Nabintou NOBA (2), Binta, Salimata DANFAKHA,
  Amara Diallo (2), Awa, Nafissatou Fofana. Fiches déjà complètes (Mme Fall, Kati Mendy…) inchangées.
- Testé (faux Firebase) : rattrapage (Amara 2 fûts → 260 €), Mme Fall inchangée, placement d'un inscrit 2 fûts → 260 €, vente Ramadan → 130 € ; balayage sans erreur.

## 17/12/2026 — v3.99.530 (DEP v2.22.202) : la ligne « Fut 270 L » ne disparaît plus (écriture champ par champ)
> « Dans la dispatch de sa livraison d'aujourd'hui, il n'y a pas les 130 € » ; « Nafissatou Fofana n'a pas non plus » ; « moi je suis en 529 et j'ai pas vu les lignes »
- Constat (base) : le rattrapage v3.99.529 a bien écrit (16h11, ligne dans l'historique), puis un autre téléphone a renvoyé sa vieille copie
  des fiches : lignes et prix revenus à 0 (l'historique et les paiements, protégés, étaient gardés). Diarry Mbodj et Binta : 130 € mis
  à la main sur la ligne du fût offert par Abdoulaye.
- dct-app.html `_fusionnerFicheClient` : en plus des paiements / historique, chaque champ que CE téléphone n'a pas modifié (local = copie reçue)
  prend la valeur de la base. Un téléphone n'efface plus ce qu'un autre a ajouté (lignes, prix, adresse…).
- departs.js : rattrapage refait toutes les 4 s (la ligne revient si un téléphone pas à jour l'efface) ; drapeau `transportRamadan` (posé aussi
  à la création) : une ligne retirée exprès ne revient pas. 130 € déjà mis sur la ligne du fût offert = envoi compté (pas de 2e ligne).
- Testé : fusion (vieux téléphone qui change l'adresse → ligne gardée, adresse prise ; modification voulue des lignes gardée ; paiements des deux
  côtés gardés), rattrapage, placement, vente Ramadan, tests paiements ; balayage sans erreur.

## 17/12/2026 — v3.99.531 (DEP v2.22.203) : la vraie cause de la ligne « Fut 270 L » qui disparaissait
> « Mais pourquoi je vois rien là ? » (fiche de Nafissatou, 0 €, à 16h17)
- Base : le rattrapage d'Issyaka (16h17, v3.99.529) a écrit le drapeau mais la ligne avait encore disparu → ce n'était pas un autre téléphone.
- Cause : le rattrapage appelait `_depMajDepuisLignes` en laissant l'ancienne description (`colis` = « Achat d'un fût… Offre Ramadan ») ;
  `_depLignesColis` juge alors la description plus récente que le détail et reconstruit les lignes sans « Fut 270 L ». Le test d'avant
  n'avait pas de description sur la fiche (reproduit maintenant : ancien code → 0 €, nouveau → 260 €).
- Correctif : description / nombre de colis / prix calculés directement à partir des nouvelles lignes. Nouveau drapeau `envoiRamadan`
  (l'ancien `transportRamadan`, posé sur des fiches restées sans ligne, est ignoré) → les fiches concernées sont reprises.
- Testé ; balayage sans erreur.

## 17/12/2026 — v3.99.532 (DEP v2.22.204) : les cartes « 🌙 Inscrit Ramadan » ont le même affichage que les fiches
> « Pourquoi il y a une différence d'affichage ? C'est des clients Ramadan les deux. » — « Ok vas-y fais-le »
- Fûts › Clients › À placer : la carte d'un inscrit sans fiche montre les mêmes lignes que sa future fiche (« Fût offert · Ramadan OFFERT »,
  « Fut 270 L » à 130 € par fût), le bloc Total / Payé / Reste et le même cadre (orange : reste à payer). Pastille 🌙 gardée.
- Code : les lignes d'une carte (`_ftLignesHtml`) servent aux fiches et aux inscrits.
- Testé (capture) ; balayage sans erreur.

## 18/12/2026 — v3.99.533 (DEP v2.22.205) : trace des fûts livrés puis basculés en collecte
Cobey : « J'arrive pas à voir quand est-ce qu'on a livré le fût chez elle » (Ndeye THIANE), puis « C'est normal qu'il se déplace de la livraison
archivée à la collecte ? On garde la trace dans la livraison ? » — « Ok vas-y fais les deux ».
- Fiche basculée (`futBascule`) : ligne « 🛢️ Fût livré le 15/12 » dans la feuille de route du camion et dans la fiche (lecture) — `window._depFutLivreTxt(c)`
  (date = `futDepose`, sinon date de la livraison d'origine).
- Livraison de fûts, onglet Clients : bloc gris « DÉJÀ BASCULÉS DANS UNE COLLECTE » (lecture seule, ne compte ni dans l'argent ni dans les fûts),
  « Ndeye THIANE · livrée le 15/12 · basculée dans la collecte du 20 décembre » ; toucher ouvre sa fiche dans la collecte (`depOuvrirBasculeDeLiv`).
- Diagnostic dispatch d'Ablaï (20/12) : tournée mêlée effacée par lui ; non reproduit en v3.99.532 (ordre de la carte gardé). Conseil : se mettre à jour,
  refaire sur la carte, ne pas réaffecter un par un (« Affecter à… » met le client en fin de liste), capture avant d'effacer.

## 18/12/2026 — v3.99.534 (DEP v2.22.206) : placer un client dans une livraison déjà terminée
Cobey : « normalement [Amara Diallo] a été livré le 15/12, j'ai désarchivé la livraison mais j'arrive pas à le placer dedans
(Abdoulaye m'a dit qu'il avait désarchivé la livraison du 17/12 et que sur celle-ci il avait réussi), pourquoi ? »
- Cause : « Placer » ne proposait que les journées NON terminées (le 17/12 n'était pas terminée, le 15/12 si). Et l'archivage automatique
  (toutes les 10 min) ré-archivait une journée désarchivée.
- Les journées terminées non archivées sont proposées (en dernier, « (terminée) »). Confirmation, puis le client est placé ET noté livré
  ce jour-là (`_depNoterLivresJour` : camion de la journée, clients + validated, `futDepose` = date de la journée, historique).
- Désarchiver pose `desarchiveeLe` : l'archivage automatique la laisse tranquille 24 h.

## 18/12/2026 — v3.99.535 (DEP v2.22.207) : « Modifier la fiche » perdait nom / téléphone / adresse
Cobey : « Abdoulaye a remis son vrai nom etc. mais c'est resté sur À définir » puis « je viens de modifier mais il a laissé À définir »
(une cliente de la livraison du 17/12).
- Cause : à la confirmation, seule une écriture ciblée (détail, prix, nbColis) partait tout de suite. Elle changeait la base (nbColis 0 → 1) :
  la synchro temps réel revenait avant la sauvegarde différée (800 ms), remplaçait la fiche locale par celle de la base, et la sauvegarde
  ne voyait plus rien à écrire. Nom, téléphone, adresse et historique perdus (même chose le 17/12 pour Abdoulaye).
- Correction (`_depSauvegarderFicheReel`) : tous les champs modifiés + l'historique partent dans UNE écriture immédiate.
- À refaire à la main : nom, téléphone et adresse de la cliente (voir l'Activité du 18/12).

## 18/12/2026 — v3.99.536 (DEP v2.22.208) : « Déplacer » dans la tournée mêlée ne gardait pas l'ordre des colis
Cobey : « Aminata vient tout juste de rajouter un nouveau client, mais ça a changé les horaires. Les horaires ne sont plus dans l'ordre chronologique. »
- Dans la base (20/12) : le client ajouté, « placé avant » un fût, est resté en fin de tournée (après 18h30), et les deux fûts placés après lui l'ont suivi.
- Cause : même course que la fiche (v3.99.535) : l'ordre des fûts partait tout de suite, celui des colis 800 ms plus tard ; la synchro revenait entre
  les deux et remettait l'ancien ordre des colis.
- Correction : `_depCarteInsererMele` et `depCarteInsererA` écrivent tout de suite l'ordre et les heures du camion de collecte (une seule écriture).

## 21/12/2026 — v3.99.537 : un fût Ramadan ajouté après coup part « À placer »
Cobey : « à la base, on lui a livré un barigot Ramadan […] il voulait un autre barigot. Donc Aminata lui a rajouté un barigot […] Mais où est le deuxième fut qu'on lui a rajouté ? » — puis « Ok vas-y fais-le ».
- Cause : passer le nombre de fûts de 1 à 2 sur la liste Ramadan ne créait rien côté Fûts ; le client ayant déjà une fiche livrée, l'appli le croyait servi → le 2e fût n'était à livrer nulle part.
- ramadan.js : `futsCouverts(r)` compte les fûts des fiches de ce numéro (À placer, journées, livrés, basculés en collecte, dépôt). Si l'inscription en promet plus, le reste apparaît dans Fûts › Clients « À placer » (et sur la carte / dans la tournée) ; sa fiche est créée au placement, comme pour un nouvel inscrit.
- Ensuite : chaque fût se bascule dans la collecte ; même collecte → le 🔗 propose de regrouper en une seule facture.
- Vérifié sur la base (lecture seule) : un seul client concerné aujourd'hui. Testé : 2e fût « À placer » (1 fût), placé dans une journée → fiche créée, disparaît des « À placer » ; un client à 1 fût livré n'apparaît pas. Balayage : PAGEERRORS [].

## 23/12/2026 — v3.99.538 (DEP v2.22.209) : message WhatsApp « ramassage » aux clients qui ont un fût chez eux
Cobey (après les retours d'Issac : « il faut leur imposer », « le fût leur sera facturé 35 € et leur acompte sera perdu ») : « Vas-y met ça, donc pour les clients qu'on a leurs fût chez eux, le message changera à compter du dimanche 27 passé ».
- Fûts › Chez eux : sous « Le client est prêt », bouton « 💬 Message ramassage (WhatsApp) » → WhatsApp s'ouvre avec le message déjà écrit (Bonjour… dimanche 27/12 ou dimanche 3/01, merci de répondre avec la date ; le 3/01 est la dernière date ; fût offert Ramadan : facturé 35 € + acompte perdu).
- À partir du 28/12 : seule la date du 3/01 reste dans le message. Après le 3/01 : le bouton disparaît. Dates dans `DEP_RAMASSE_DATES` (departs.js).
- Client qui a ACHETÉ son fût (pas Ramadan) : même message sans la phrase 35 € / acompte.
- Après l'envoi : « 📩 Message envoyé le JJ/MM par … » sur la carte (`msgRamasseLe` / `msgRamassePar`, écrit tout de suite).
- Testé aux dates 23/12, 28/12 et 04/01 ; balayage : PAGEERRORS [].

## 23/12/2026 — v3.99.539 (DEP v2.22.210) : message ramassage réservé aux clients Ramadan
Cobey : « En fait, ce message était destiné que aux clients Ramadan ».
- Le bouton « 💬 Message ramassage (WhatsApp) » n'apparaît plus que sur les fûts offerts Ramadan (fiche `ramadan` ou ligne « Offre Ramadan » offerte). Les clients qui ont acheté leur fût ne l'ont plus.
- Testé : 23/12 et 28/12 → 1 bouton (client Ramadan seulement) ; 04/01 → aucun. Balayage : PAGEERRORS [].

## 23/12/2026 — À FAIRE (en attente de la liste officielle) : charges du container payées au jour le jour
Cobey : « à chaque fois qu'on rentre un montant, ça déduit de la somme totale. Et une fois que ça serait payé, on aurait une indication validée, payé, soldé » ; « ça va pas allonger la page ? » ; « une ligne dépenses fixes, une ligne dépenses variables […] et le dernier, la ligne des dépenses des camions » ; « on met ça de côté, je reviens vers toi dès que j'ai la liste ».
Décidé (aperçu privé validé, pas encore codé) :
- Rapport financier › container : 3 lignes courtes, chacune ouvre son propre écran : 🏠 Dépenses fixes (liste prévue : montant, payé, reste, À payer / En cours / ✅ Soldé), 🧾 Dépenses variables (imprévus, juste la liste et le total), 🚚 Dépenses des camions (tournées, comme aujourd'hui). Total des trois dans le bénéfice.
- Liste modèle des postes fixes (montants en € ou FCFA, taux 655,957) modifiable par Eric dans Réglages ; chaque nouveau container la reprend ; montant modifiable par container. Paiements en plusieurs fois (montant, date, qui).
- Dépenses fixes déjà saisies : celles qui correspondent à un poste de la liste → fixes, les autres → variables.
- Liste provisoire reçue (container 40 pieds, total 11 580,66 €) : loyers Sénégal / France, salaires, vidéo, main-d'œuvre Sénégal / France, mairie, douanier, container 40 pieds, dédouanement. À vérifier : 3 500 000 FCFA = 5 335,71 € au taux fixe (le tableau dit 5 572,51 €).

## 24/12/2026 — v3.99.540 (DEP v2.22.211) : inventaire des fûts, ligne « Achat d'un fut » pas comptée dans le stock
Cobey : « tu peux me faire un inventaire des fûts Ramadan ? car on en a 1 manquant physiquement, on veut savoir ça vient d'où » ; « Mme Fall a reçu 2 fûts et Mme Tine 1 » ; « ok corrige ».
- Inventaire (lecture seule) : 50 fûts Ramadan, tous chez des inscrits (31 chez les clients, 12 basculés en collecte, 7 en livraison le 24/12). 46 inscrits = 50 fûts promis = 50 sur les fiches. Côté Ramadan, le compte de l'appli était déjà juste : la fiche de collecte de Mme Tine (fût offert retiré) n'était pas comptée, et le 2e fût de Mme Fall était pris sur le lot Ramadan.
- L'écart était dans les fûts normaux : une fiche de collecte du 29/11 avait sa ligne renommée « Achat d'un fut » → ses 2 fûts pris dans le stock (futLots) n'étaient plus reconnus. L'appli affichait 4 fûts libres au dépôt, il en reste 2.
- departs.js : `_depLignesFutStock(c)` — si la fiche a des fûts pris dans le stock (futLots) et aucune ligne « Achat d'un fût 270 », une ligne « Achat d'un fut / Achat fût / Achat de 2 fûts » compte (`DEP_RE_FUT_LARGE`). Utilisé par `_depFichesFuts` et `_depNbFutsFiche`. Les vieilles ventes sans futLots (avant le suivi du stock, 2 fiches d'octobre / novembre) ne changent pas.
- Testé avec les données du jour (lecture seule) : Au dépôt 4 → 2 ; Ramadan inchangé (0 libre, 7 réservés). Test du 2e fût Ramadan et balayage : PAGEERRORS [].

## 24/12/2026 — v3.99.541 : Offre Ramadan, « Récupéré » enfin compté + « Où en sont les fûts »
Cobey : « Les fûts Ramadan récupérés sont-ils notés quelque part ? » ; « Ok mais il faudrait avoir une liste des fûts livrés, pour savoir où on en est ».
- Cause du « Récupéré : 0 » : une fiche basculée dans une collecte garde la ligne « fût offert » → elle était prise pour un fût offert pendant une collecte et laissait le client en « Fût vide remis ».
- ramadan.js : `suivi(r)` lit, pour chaque inscrit (même numéro), la date de livraison du fût vide, la ramasse prévue (fiche basculée dans une collecte pas encore validée), « récupéré » (ramasse validée par le chauffeur), « dans le container » (container parti / arrivé / clôturé). `etapeDe` s'en sert ; les fiches basculées ne passent plus par l'ancien calcul.
- Écran Offre Ramadan : bloc « Où en sont les fûts » (À livrer / Chez le client / Ramasse prévue / Récupérés / Dans le container, en nombre de fûts ; toucher = filtrer, retoucher = tout). Le menu des étapes reprend les mêmes 5 lignes. Sur chaque client : « 🛢️ Livré le JJ/MM · 📅 Ramasse prévue le JJ/MM » ou « 📦 Récupéré le JJ/MM ».
- Testé avec les données du jour (lecture seule) : 6 à livrer, 32 chez le client, 10 ramasse prévue, 2 récupérés (ramassés le 20/12), 0 dans le container = 50. Balayage : PAGEERRORS [].

## 25/12/2026 — v3.99.542 (DEP v2.22.212) : « Fiche introuvable » sur une cliente Ramadan basculée + auteur Ramadan sur la carte
Cobey (capture de la collecte du 3/01, message « ⚠️ Fiche introuvable, réessayez. ») : « À la base c'est Issyaka qui a ajouté la cliente ».
- Cause : en passant une fiche de la livraison vers une collecte (`depConfirmerBasculeFut`), la copie gardait l'ancien numéro interne (`c.id`) alors qu'elle était rangée sous un nouveau → toucher la carte ouvrait une fiche qui n'existe pas. 4 fiches basculées concernées dans la base.
- Correction : la bascule met `fiche.id = newId` ; et `_depSeparerLivraisons` (appelé après chaque chargement) remet en mémoire `c.id` = sa place dans la base pour toutes les fiches (répare aussi les anciennes).
- Carte de collecte et feuille de route du camion : pour un client de l'offre Ramadan, la pastille d'auteur montre celui qui l'a inscrit à l'offre (`_auteurAffiche`), sinon l'auteur de la fiche. Les statistiques par collaborateur ne changent pas.
- Testé avec les données du jour (lecture seule) : la carte s'ouvre, pastille « Issyaka ». Balayage : PAGEERRORS [].

## 25/12/2026 — v3.99.543 (DEP v2.22.213) : fiche Ramadan au nom de celui qui a inscrit le client (même pour les stats)
Cobey : « Celui qui a inscrit la cliente, c'est pas celui qui a créé sa fiche en même temps ? » ; « Mets le nom, même pour les stats, de celui qui a inscrit à l'offre ».
- Les fiches créées au placement prennent déjà `by` = l'inscripteur Ramadan (`_depFicheRamadanNeuve`). Les anciennes (créées avant) étaient au nom de celui qui avait placé le fût.
- departs.js : `window._depAuteursRamadan()` — pour toute fiche `ramadan` (collectes, livraisons, dépôt), si l'inscripteur de la liste Ramadan (même numéro) est différent de `by`, met `by` à jour en mémoire et écrit le seul champ `by` dans la base (une fois par fiche). Appelé après chaque chargement (`_depSeparerLivraisons`) et à l'arrivée de la liste Ramadan.
- Avec les données du jour : 15 fiches corrigées. Testé (lecture seule, écritures simulées) ; balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.544 : le fourgon DCT sur l'écran de chargement
Issyaka : « Détails de merde mais pour le fun possible de mettre le camion DCT 🤣 » ; Cobey a envoyé une photo du fourgon (blanc, toit haut, bande grise).
- dct-app.html, `#login-loading-screen` : l'emoji 🚛 est remplacé par un dessin SVG du fourgon DCT (blanc, toit haut, vitre, bande grise en bas, feu rouge arrière), avec sur le côté une bande vert / jaune / rouge et « DCT ». Les roues tournent, la route défile, le fourgon sautille un peu (animations coupées si le téléphone demande moins d'animations).
- Testé (capture) ; balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.545 : écran de chargement, le VRAI fourgon DCT (photo)
Cobey : « C'est pas trop réaliste, il faudrait un réaliste. »
- La photo du fourgon envoyée par Cobey est détourée (fond retiré), un lettrage est ajouté sur le panneau (bande vert / jaune / rouge, « DCT », « DAKAR CITY TRANSPORT ») : `img-fourgon-dct.webp` (25 Ko). Les deux jantes sont découpées à part (`img-fourgon-jante-av.png`, `img-fourgon-jante-ar.png`) et tournent ; le fourgon sautille d'1 px, la route défile.
- Remplace le dessin SVG de la v3.99.544 dans `#login-loading-screen`. Testé (capture) ; balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.546 : l'étoile verte sur la bande du fourgon
Cobey : « Il manque l'étoile sur le trait que t'as mis là, parce que là, ça fait penser au Mali. »
- `img-fourgon-dct.webp` refait : bande vert / jaune / rouge plus épaisse, étoile verte à 5 branches au centre du jaune (drapeau du Sénégal). Lien monté à `?v=2`. Testé (capture) ; balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.547 : fourgon de l'écran de chargement plus petit
Cobey : « Il a l'air un peu gros, le fourgon. » → largeur 230 → 170 px (`.dct-van-scene`). Testé (capture plein écran iPhone).

## 26/12/2026 — v3.99.548 : fourgon encore plus petit
Cobey : « Réduis-le encore un peu. » → largeur 170 → 130 px (`.dct-van-scene`).

## 26/12/2026 — v3.99.549 : plus d'ancien accueil (2 cartes) pendant quelques secondes à la connexion
Cobey (capture de l'accueil « Dakar City Transport · Équipe interne · 6 collaborateurs » + « Administration ») : « Par moments, quand je me connecte, avant d'arriver sur ma vraie page, je tombe sur cette page-là pendant quelques secondes. »
- Cause : dct-app.html affiche son accueil de secours (`retourEspaces`, liste `SOCIETES`) avant que departs.js soit téléchargé ; departs.js le remplace ensuite par les 4 espaces. Sur un réseau lent, l'ancien écran restait visible.
- Correction : tant que departs.js n'a pas greffé `retourEspaces` (`_depPatch`), l'accueil de secours ne montre rien et réessaie toutes les 300 ms (jusqu'à 10 s, et seulement si l'écran de connexion est encore affiché) ; le secours ne s'affiche que si departs.js n'arrive jamais.
- Testé en retardant departs.js de 5 s : avant, l'ancien accueil apparaissait ; maintenant rien, puis les 4 espaces. Balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.550 (DEP v2.22.214, CHAUFFEUR v1.10.3) : vérification avant la collecte avec un chauffeur externe
Cobey : « Pour la prochaine collecte, on va faire appel à un chauffeur externe. Ça faisait longtemps… On a fait pas mal de modifications depuis. Tu peux checker s'il n'y aura pas de bug ce jour-là ? »
- Testé de bout en bout en local (faux Firebase + vraies fiches de la collecte du 27/12, lecture seule) : création du camion externe et de son code, page chauffeur (code, liste, « Récupéré (photo) », « Non récupéré » + motif, compteur), écran Valider.
- Corrigé 1 (chauffeur.html) : la page chauffeur REMPLAÇAIT tout le dossier photos du client (`set`) → pour un client dont le fût a été livré puis basculé dans la collecte (fûts Ramadan, 9 dans la collecte du 27/12), la photo du fût déposé était effacée. Maintenant elle AJOUTE ses photos (`update`, clés `ch<ts>_<i>`).
- Corrigé 2 (departs.js) : le camion externe est écrit tout de suite dans la base (`dct/dispatch/<col>/trucks/<T..>`), plus seulement par la sauvegarde différée qu'une resynchronisation pouvait écraser (le chauffeur aurait vu « Cette tournée n'existe plus »).
- Corrigé 3 (departs.js) : l'écran Valider garde toutes les photos chargées (photo du fût + 5 du chauffeur = 6) au lieu de couper à 5.
- Rien d'autre à signaler : le Worker accepte toujours le mode « chauffeur » (code lu dans dct_codes_externe), les fiches gardent leur numéro (correction v3.99.542), le chauffeur ne touche pas aux prix. Balayage : PAGEERRORS [].

## 26/12/2026 — v3.99.551 (DEP v2.22.215) : signature DCT + 3 contacts à la fin de tous les messages WhatsApp
Cobey : « pour chaque bouton qui envoie un message… rajouter à la fin une signature, Dakar City Transport, ainsi que les 3 noms et les 3 numéros des collaborateurs… pour pas que le client se demande quel est ce numéro-là » (numéros donnés par l'affiche publique DCT).
- departs.js : `DEP_SIGNATURE` + `_depSignerMsg(t)` (ajoutée une seule fois). Appliquée dans `_depOuvrirWhatsapp` (tous les boutons WhatsApp : facture, avis d'arrivée, relances, relance de paiement, message de ramassage Ramadan…) et dans les boutons « Copier » (facture, relance). Pas sur les messages de Mamadou (destinataires au Sénégal) ni sur le message du code chauffeur.
- Testé (message de ramassage Ramadan) ; balayage : PAGEERRORS [].

## 27/12/2026 — v3.99.552 (DEP v2.22.216) : « À qui est ce colis ? » — reconnaissance de colis par photo (gratuite)
Cobey : « On peut mettre une fonction de reconnaissance de colis pour, au cas où si on a un colis, on ne sait plus à qui c'est, on retrouve le client » — puis « Ok vas-y fais la version gratuite ».
- Nouveau `reconnaissance.js` (chargé par dct-app.html avec `?v=APP_VERSION`) + `libs/tf.min.js` (TensorFlow.js 4.22) + `libs/mobilenet/` (MobileNet v1 0.50, 5 Mo). Tout tourne sur le téléphone : aucun service extérieur, aucune clé.
- Bouton 📷 à droite de la recherche, dans l'écran d'un container (Départs > container, et le Dépôt). On prend le colis en photo (ou on la choisit dans la galerie) ; l'appli compare aux photos de ramassage des fiches de CE container et montre les 10 clients qui ressemblent le plus, avec leur photo ; toucher un client ouvre sa fiche.
- Empreintes gardées sur le téléphone (IndexedDB `dct_reco`) : la 2e fois, seules les nouvelles photos sont téléchargées (liste des clés en `?shallow=true` ; repli sur la base de l'appli sinon).
- Testé sur les vraies photos du container en cours (52 photos) : le sac à carreaux recherché sort 1er. Limite connue : les fûts noirs se ressemblent tous (le modèle ne lit pas les écritures au feutre) — résultat seulement indicatif pour eux. Balayage : PAGEERRORS [].

## 27/12/2026 — v3.99.553 : « À qui est ce colis ? » — le retour depuis une fiche ramène aux propositions
Cobey : « quand j'appuie sur retour, j'aimerais revenir sur les propositions au cas où si c'est pas le bon. Parce que tout à l'heure, j'ai appuyé sur retour, ça m'a remis sur la case sur le conteneur. »
- reconnaissance.js : toucher un client CACHE l'écran des propositions au lieu de le fermer ; `goTo` est greffé (une fois) pour le réafficher dès qu'on revient sur l'écran du container (`s-depart-detail`), dans les 30 min. « Fermer » le supprime pour de bon ; aller à l'accueil / Départs l'oublie.
- Testé : fiche n°1 → Retour → propositions ; fiche n°2 → Retour → propositions ; Fermer → container normal. Balayage : PAGEERRORS [].

## 28/12/2026 — v3.99.554 : fût Ramadan noté « Barigo » — la cliente ne reste plus « À placer »
Issyaka (vocal transmis par Cobey) : une cliente Ramadan restait dans Fûts > « À placer » alors qu'elle avait eu son fût et avait été ramassée le 13/12. Cobey : « Ok vas-y corrige le bug ».
- Cause : sa fiche Ramadan (collecte du 13/12) dit « 2 Barigo », pas « Achat d'un fût 270 L » ; aucun fût n'était donc compté pour son inscription, qui repassait « à livrer ».
- ramadan.js : une fiche Ramadan qui a pris un fût dans le stock (`futLots`) compte ces fûts (`futsLots`), quel que soit le nom de la ligne ; si tous les fûts de l'inscription sont couverts, plus de carte « À placer ». Le suivi la classe « Récupérée » si la fiche est validée (date inconnue si la collecte est archivée : « 📦 Récupéré »). Correction au passage : `c.futBascule.livraison` plantait sans `futBascule`.
- Données réelles : « À placer » inscrits 1 → 0 ; Ramadan : À livrer 2 → 1, Récupérés 16 → 17, rien d'autre ne bouge. Balayage : PAGEERRORS [].
- Les 2 autres cartes signalées (doublon « Achat d'un fût 35 € » ; fiche « remise à placer » le 20/12) sont des données : message envoyé à Issyaka pour les supprimer / changer l'identité.

## 28/12/2026 — v3.99.555 (DEP v2.22.217, Worker v1.14.0) : « 💬 Poser une question » — assistant IA gratuit, en essai pour Eric
Cobey : « un endroit où les collaborateurs pourraient te poser des questions directement, au lieu de le passer par moi […] en version gratuite » — puis « Ok, vas-y, on lance, on teste ».
- `assistant.js` (nouveau, chargé avec `?v=APP_VERSION`) : bouton 💬 dans l'en-tête de l'accueil, visible par AD seulement (`ASSISTANT_POUR`). Pour chaque question, l'appli repère les noms / numéros cités et envoie, en lecture seule, les fiches de ces personnes (même numéro : collectes, livraisons de fûts, À placer, dépôt, France), leurs inscriptions Ramadan et un résumé général, avec un guide de l'appli.
- Worker v1.14.0 : route `POST /ia` (vérifie le jeton de l'équipe comme `/pousser`), appelle Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`, offre gratuite). Ne lit ni n'écrit rien dans la base. Erreurs : `ia_absente` (liaison AI pas ajoutée), `quota` (quota du jour épuisé).
- ramadan.js : `window._ramadanResume()` ; departs.js : `_depStockFuts`, `_depFichesFuts`, `_depEtatFut` exposés en lecture.
- À faire par Cobey sur Cloudflare : CLOUDFLARE-A-FAIRE.md, « Mise à jour v1.14.0 ».
- Testé : Worker (node : réponse, mauvais jeton 401, sans AI 503, quota, origine 403, rôle « system » injecté refusé) ; appli (Playwright, faux Worker) : bouton, envoi, contexte préparé. Balayage : PAGEERRORS [].
- Trouvé en testant : une carte « À placer » de fût est une COPIE d'une fiche (même identifiant) restée dans `liv_attente` alors que la vraie est dans une journée de livraison (livrée, payée). Ne pas la supprimer à la main (risque d'effacer les photos de la vraie) — correction à proposer.

## 28/12/2026 — v3.99.556 (DEP v2.22.218) : copie fantôme d'une fiche fût dans « À placer » retirée automatiquement
Cobey : « Ok corrige la copie fantôme ».
- `_depSeparerLivraisons` (departs.js) : une fiche présente dans `liv_attente` ET ailleurs (même identifiant) est une copie restée en arrière ; si la copie n'a pas plus d'argent versé que l'autre, elle est retirée de `liv_attente` (téléphone + base : seulement `dct/clients/liv_attente/<id>` et `dct/dispatch/liv_attente/assigned/<id>`, une fois par session). La vraie fiche et ses photos ne sont pas touchées.
- Testé sur les vraies données (copie) : « À placer » passe de 2 fiches à 1, la vraie fiche reste dans sa journée avec son paiement ; une seule écriture, ciblée. Balayage : PAGEERRORS [].

## 28/12/2026 — v3.99.557 (Worker v1.15.0) : Assistant DCT — photos, vocaux, nouvelle interface, compteur du quota, nouvelle icône
Cobey : « envoyer des photos […] des messages vocaux et changer l'interface, plus comme les chatbox », « un décompte pour tout le monde, combien il reste de neurones », « une icône de type Claude » — puis « Vas-y, on le fait ».
- assistant.js : écran façon messagerie (bulles, gras et listes dans les réponses, suggestions au départ, barre du bas avec + photo, micro, flèche) ; conversation gardée sur le téléphone (`dct_ia_conv`, 40 messages) ; bouton « crayon » = nouvelle conversation. Icône : une étincelle (dessin original), dégradé bleu-violet DCT.
- Photo : réduite à 1280 px ; le Worker la fait lire par `@cf/meta/llama-4-scout-17b-16e-instruct` (texte, noms, numéros), puis la question + ce texte partent au modèle habituel avec les fiches trouvées.
- Vocal : enregistré (1 min 30 max), converti en WAV 16 kHz sur le téléphone, transcrit par `@cf/openai/whisper-large-v3-turbo` (français), affiché « 🎤 … » puis traité comme une question écrite.
- Compteur : le Worker estime les neurones dépensés (jetons réels × tarifs Cloudflare) et les cumule dans `dct_ia/quota/<jour UTC>` ; en haut de l'écran : « Reste ≈ N neurones · ≈ X questions » (180 neurones ≈ 1 question). Remise à zéro à 1 h (France). Si Cloudflare dit « quota épuisé », le compteur passe à 0 pour tous.
- Toujours visible par Eric seulement (`ASSISTANT_POUR`). À faire par Cobey : recoller cloudflare-worker.js (v1.15.0) sur Cloudflare depuis le PC.
- Testé : Worker (node : état, question, image, image refusée si ce n'est pas une image, audio, jeton refusé, quota → 0) ; appli (Playwright, faux Worker, faux micro) : texte, photo, vocal, compteur, conversation retrouvée après fermeture. Balayage : PAGEERRORS [].

## 28/12/2026 — v3.99.558 : l'assistante s'appelle Teranga, aux couleurs du Sénégal
Cobey : « On peut lui donner un nom », « les couleurs du Dakar », puis « Au pire, on met l'étoile blanche. Comme tout à l'heure. »
- assistant.js : nom **Teranga** (titre, accueil « Bonjour Eric, moi c'est Teranga — L'assistante de DCT. Je t'écoute ! », consignes de l'IA). Icône : étoile blanche sur un dégradé vert → jaune → rouge ; liseré vert / jaune / rouge sous le titre ; bouton d'envoi vert.
- Essayés puis refusés : drapeau à bandes nettes avec étoile verte (« ça fait juste icône »), mélange drapeau + halo (« ça fait moche »).
- Testé : Playwright (écran, envoi, photo, vocal, compteur). Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.559 : Teranga connaît la liste Ramadan et les containers en cours
Cobey (capture) : « combien de fûts Ramadan n'étaient pas ramassés dans le container en cours ? », « tu vois pas les fûts ramassés dans le départ du 3/01 ? » — Teranga n'avait que les totaux et renvoyait vers Eric.
- assistant.js : si la question (ou les 2 précédentes) parle de Ramadan, la liste complète des inscriptions est jointe, par étape, avec les chiffres en FÛTS déjà calculés (pas encore ramassés / ramassés / rangés dans un container) ; si elle parle de container / départ / chargement, la liste des fiches de chaque container en préparation. Consignes : ne pas recalculer ni soustraire, ne pas dire à Eric de « demander à Eric » (le nom de celui qui parle est donné). Sur PC, la conversation est centrée (820 px).
- ramadan.js : `_ramadanResume()` donne aussi le container (`departId`) d'un fût ramassé.
- Testé avec la vraie IA (Worker) sur une copie des données : « 33 fûts pas encore ramassés (1 pas livré, 11 chez le client, 21 ramasse prévue) » et « 17 fûts ramassés, dans le Chargement DKR du 03/01 » — justes. Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.560 (DEP v2.22.219) : les fiches de fûts supprimées ne reviennent plus ; Teranga pour toute l'équipe
Cobey : « Mme Thiam elle est dans À placer mais elle n'est plus dans la liste des 50 clients Ramadan », puis « ok corrige », puis « tu peux déployer Teranga pour tout le monde ».
- Cause trouvée : la fiche avait été désinscrite de l'offre Ramadan (18/12) puis supprimée de « À placer » (24/12, marque `dct_supprimes/liv_attente/<id>` posée), mais `_depNettoyerClientsSupprimes` ne regardait que `clientsParCollecte` ; depuis le 13/11 les fiches de livraisons de fûts sont dans `clientsLiv` → un téléphone qui avait encore l'ancienne copie l'a renvoyée dans la base.
- Correction (departs.js) : le nettoyage couvre aussi `clientsLiv` / `dispatchLiv` (livraisons et « À placer »), il est appelé aussi à chaque séparation des livraisons et avant chaque écriture d'une livraison, et efface la copie revenue dans la base (seulement si elle y est, une fois par session). Une fiche restaurée depuis la Corbeille n'a plus la marque : pas touchée. La fiche revenue disparaîtra toute seule à la prochaine ouverture de l'appli.
- Teranga (assistant.js) : visible par toute l'équipe (`ASSISTANT_POUR = null`) ; une conversation gardée par personne (`dct_ia_conv_<id>`). Le quota gratuit (≈ 50 questions / jour) est partagé.
- Testé : Playwright sur copie des vraies données (la fiche revenue part, une seule écriture ciblée ; les autres marques sans fiche n'écrivent rien) ; Teranga ouverte avec un compte collaborateur. Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.561 (Worker v1.16.0) : Teranga boostée — modèle plus fort, et elle voit l'argent, les collectes, le dépôt, l'activité
Cobey : « c'est possible de booster les compétences de Teranga ? » — puis « oui ».
- Worker v1.16.0 : les réponses passent par `@cf/openai/gpt-oss-120b` (raisonne et compte mieux), format « responses » puis « chat » ; s'il échoue ou ne répond rien → l'ancien `llama-3.3` (jamais de panne). Le champ `modele` dit qui a répondu. Coût compté dans le compteur.
- assistant.js : selon les mots de la question, Teranga reçoit en plus : ARGENT (par container non clôturé : total / encaissé / reste, et la liste des clients qui doivent, du plus gros reste au plus petit), COLLECTES (de J-8 à J+15 : camions, clients validés / refusés / pas faits, clients pas encore dans un camion), DÉPÔT (fiches, colis, reste, container), ACTIVITÉ RÉCENTE (80 dernières actions de `activite_items`, lues au moment de la question). La date du jour lui est donnée.
- À faire par Cobey : recoller le Worker (v1.16.0). Sans ça, Teranga marche avec l'ancien modèle mais voit déjà les nouvelles données.
- Testé : Worker (node : format responses, format chat, secours llama, quota) ; appli (Playwright, copie des vraies données : contextes argent / collecte / dépôt), balayage PAGEERRORS [].

## 29/12/2026 — v3.99.562 : Teranga — réglages après l'essai du nouveau modèle
Cobey : « Worker recollé ».
- Vérifié en vrai : le Worker v1.16.0 répond avec gpt-oss-120b (`modele: gpt-oss-120b`).
- Essai « qui doit encore dans le container du 3 janvier, les 5 plus gros » : 1re réponse fausse (deux containers « Chargement DKR » mélangés, boutons inventés, tableau). Corrigé : la liste des clients qui doivent est groupée PAR container (nom + date de départ) et numérotée ; consignes : ne jamais inventer un bouton / écran, pas de tableau. Les tableaux éventuels sont affichés en liste. Nouvelle réponse : les 5 bons clients, dans le bon ordre.
- Compteur : ≈ 250 neurones par question (mesuré), soit ≈ 40 questions par jour pour toute l'équipe.
- Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.563 : la voix de Teranga (gratuite) et le mode conversation
Cobey : « c'est possible que Teranga réponde avec sa voix ? comme quand je parle avec toi ? avec le micro activé ? », « on peut choisir une voix ? », puis « ok ».
- assistant.js : haut-parleur dans l'en-tête de Teranga → menu : « Lire les réponses à voix haute » (par personne, `dct_ia_voix`) + choix parmi les voix françaises du téléphone (les « améliorées » en premier, `dct_ia_voix_nom`) + « Écouter un essai ». Voix du téléphone (speechSynthesis) : gratuite, ne touche pas au quota.
- Micro : envoi tout seul après ~1,6 s de silence (plus besoin de toucher la flèche) ; sans parole pendant 8 s, il s'arrête.
- Mode conversation : voix activée + question posée au micro → Teranga répond à voix haute, puis le micro se rouvre tout seul. Fermer l'écran, écrire, ou annuler l'enregistrement arrête la conversation.
- Accent sénégalais : impossible avec les voix gratuites (aucune voix « fr-SN » sur iPhone / Android / Cloudflare) ; échantillon ElevenLabs (payant) proposé à Cobey.
- Testé : Playwright (fausses voix, faux micro) : menu, choix de la voix, lecture de la réponse (« € » lu « euros », sans les **), micro rouvert après la réponse. Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.564 (Worker v1.17.0) : Teranga parle avec une voix d'homme à l'accent sénégalais (résumé court)
Cobey : « je veux une voix française avec l'accent sénégalais », « une voix d'homme avec l'accent bien prononcé », « voix 3 je veux », puis « résumé court … ok ».
- Voix créée dans ElevenLabs (voice design, 3 essais femme puis 3 essais homme) ; gardée : « Teranga » (id `oEGfykZVxkFTmuMKXZH7`).
- Worker v1.17.0 : `POST /ia` mode `voix` → ElevenLabs text-to-speech (eleven_v3, secours eleven_multilingual_v2), 300 lettres max, rend le MP3 ; erreurs `voix_absente` (pas de clé `ELEVENLABS_API_KEY`), `voix_quota` (crédits du mois épuisés), `voix_cle`.
- assistant.js : l'IA termine chaque réponse par « VOIX : » + 1 ou 2 phrases ; cette ligne n'est pas affichée, elle seule est lue avec la voix sénégalaise (≈ 100 lettres → ≈ 80-100 réponses parlées / mois avec la formule gratuite). Si la voix sénégalaise n'est pas disponible : voix gratuite du téléphone (réponse entière) pour la journée. Menu voix : « Teranga — accent sénégalais (résumé court) » en premier, puis les voix du téléphone. Teranga passe au masculin (« l'assistant »).
- Note : la formule gratuite d'ElevenLabs est en principe non commerciale ; abonnement Starter (~5 $/mois) si l'équipe l'adopte.
- À faire par Cobey : clé ElevenLabs + secret Cloudflare + recoller le Worker (CLOUDFLARE-A-FAIRE.md, v1.17.0).
- Testé : Worker (node : voix ok, sans clé, quota) ; appli (Playwright : ligne VOIX cachée, résumé envoyé à la voix, lecture, micro rouvert). Balayage : PAGEERRORS [].

## 29/12/2026 — Worker v1.17.1 : la voix de Teranga avec le moteur ElevenLabs v4 (l'accent revient)
Cobey : « c'était la voix 3, il n'a pas l'air d'avoir un accent » ; essai de la même voix avec le moteur v4 : « oui on entend là ».
- cloudflare-worker.js : `VOIX_MODELES = ['eleven_v4', 'eleven_v3', 'eleven_multilingual_v2']` (v4 d'abord, les autres en secours), plus de code langue envoyé, la réponse dit le moteur utilisé (`modele`). Coût constaté : 1 crédit par lettre.
- À faire par Cobey : recoller le Worker (v1.17.1). Rien à changer dans l'appli.

## 29/12/2026 — v3.99.565 : Teranga, deux modes (message vocal / conversation) avec un écran « appel »
Cobey : « il n'y a pas de mode où on peut envoyer un audio et un mode où on peut parler », « quand on met le mode conversation, comme quand je lance avec toi … il y a un petit truc qui s'affiche, comme si on était en conversation », puis « ok vas-y fais-le ».
- 🎤 Micro = message vocal : transcrit, réponse ÉCRITE seulement (plus de voix).
- Nouveau bouton « ondes » (noir, à la place d'Envoyer tant que rien n'est écrit) = mode conversation : écran plein sombre avec un rond aux couleurs du Sénégal (grossit avec ta voix, tourne quand il réfléchit, bat quand il parle), « Je t'écoute… / Je réfléchis… / Teranga parle / En pause », sous-titres (ta question, puis le résumé dit), boutons Pause/Reprendre et Terminer. Teranga lit le résumé court (voix sénégalaise), puis le micro se rouvre tout seul ; 12 s sans parole → pause.
- Menu haut-parleur : plus de case « lire à voix haute », seulement le choix de la voix + essai.
- Testé (Playwright, faux micro) : message vocal sans voix ; conversation écoute → réfléchit → parle → micro rouvert ; pause / reprendre / terminer. Balayage : PAGEERRORS [].

## 29/12/2026 — v3.99.566 : Teranga lit toute sa réponse en conversation (fin du « résumé court »)
Cobey : « la version résumé court, c'est un peu frustrant parce qu'il n'arrête pas de finir ses phrases par “le détail est à l'écran” », « on va plutôt passer au format standard », puis « ok vas-y ».
- Plus de ligne « VOIX : » ni de « le détail est à l'écran ». En mode conversation, une consigne ORAL demande une réponse parlée (2 à 4 phrases, sans liste ni symbole, 500 lettres max) ; elle est lue EN ENTIER avec la voix sénégalaise (découpée en morceaux de 280 lettres, max 4, demandés en même temps et lus à la suite — le Worker n'a pas changé). Mode écrit inchangé.
- Coût : ≈ 1 crédit ElevenLabs par lettre → ≈ 25-40 réponses parlées par mois avec la formule gratuite, puis voix du téléphone.
- Testé (Playwright) : consigne orale seulement en conversation, réponse entière lue (2 morceaux pour un texte long), message vocal sans voix. Balayage : PAGEERRORS [].

## 30/12/2026 — v3.99.567 (DEP v2.22.220) : carte du dispatch lisible + mode « Auto » qui propose les camions
Cobey : « on a beaucoup de clients, donc faire ses camions, c'est un peu compliqué, non ? T'as pas une meilleure solution, une première proposition », « s'il veut faire en mode manuel ou en mode auto, ça ne mélange pas », « pourquoi j'avais mis le i, c'était pour que quand on clique, on a facilement la vue sur quel client et qu'est-ce qu'il a », puis « ok vas-y code-le avec les initiales au zoom ».
- Carte (Manuel) : petits points au lieu des gros ronds, initiales seulement zoomé (zoom ≥ 12), plus de rond « i ». Toucher un point affiche sa fiche en bas (colis, prix / reste, note, adresse, Appeler, Voir la fiche) et le sélectionne. Départ / arrivée en petits carrés. Moins de gros boutons. Deux clients à la même adresse sont un peu écartés.
- CHANGEMENT : toucher un client (ou un fût) DÉJÀ dans un camion ne l'en sort plus ; il faut appuyer sur « Sortir du camion ».
- Mode Auto (camions-auto.js) : nombre de camions au choix, une couleur par camion, arrêts numérotés, heures à partir de 8h00 (30 min au moins entre deux clients, rien après 22h30), façon de faire d'Abdoulaye (de proche en proche d'Émerainville à Mitry-Mory). Toucher un client permet de le changer de camion. Brouillon : rien n'est écrit avant « Utiliser cette proposition » ; « Annuler » remet tout comme avant. Les clients déjà placés à la main gardent camion, ordre et heure. Si un collègue a modifié les camions entre-temps, nouvelle proposition au lieu d'écraser. Adresse introuvable : listée, à placer à la main.
- Limites : distances à vol d'oiseau × 1,3, ni bouchons, ni place dans le camion, ni disponibilité des clients. Les fûts se placent en manuel. Pas d'Auto sur une collecte terminée ni sur une livraison de fûts.
- Testé : calcul sur 8 vraies journées (aucun client perdu) ; écran avec 32 clients inventés (manuel, auto, retour, collègue, annuler, fiche, écriture) ; fûts mêlés aux colis. Balayage : PAGEERRORS [].

## 30/12/2026 — v3.99.568 (DEP v2.22.221) : une fiche supprimée ne revient plus à cause d'une correction automatique
Cobey : « je vois cette notification en me connectant mais j'ai même pas fait cette action » (activité « a ajouté l'envoi du fût (130 €) aux fiches Ramadan » à son nom), puis « ok ».
- Cause : à l'ouverture, le téléphone travaille d'abord sur sa vieille copie. Le rattrapage du 17/12 (ligne « Fut 270 L » à 130 €) y a trouvé 3 fiches supprimées le 17/12 (désistements) et, en écrivant quelques champs, les a recréées dans « À placer », sans nom ni téléphone.
- Le rattrapage (et la correction du champ « by ») relit la fiche dans la base avant d'écrire : absente = rien n'est écrit, la vieille copie est jetée.
- Les fiches de livraison totalement vides (ni nom, ni téléphone, ni adresse, ni date de création, ni paiement) sont retirées automatiquement et marquées supprimées (`dct_supprimes`). Les originaux restent dans la Corbeille.
- Un désistement marque aussi la fiche comme supprimée ; « Rétablir » dans la Corbeille enlève cette marque.
- Activité et historique : « Correction automatique » au lieu du nom de la personne connectée.
- Testé (base simulée) : vieille copie, fiches vides, vraie fiche, désistement puis rétablissement ; désistement et envoi Ramadan ; balayage PAGEERRORS [].

## 31/12/2026 — v3.99.569 (DEP v2.22.222) : plus de fût Ramadan → on peut prendre un fût classique
Cobey : « il y a une 51e personne à qui on a livré un fût […] on a pris ce fût dans les fûts classiques […] est-ce que c'est possible de transformer ce fût classique en offre Ramadan ? Parce que là, on est bloqué », puis « Oui ».
- Placer un client Ramadan (Fûts › Clients, carte, camion) ou « Fût Ramadan offert » sur une fiche de collecte : s'il manque des fûts Ramadan, l'appli demande « Prendre N fût(s) classique(s) ? (X restants) ». Oui = l'offre ne change pas (fût 0 €, envoi 130 €) et c'est le stock classique qui baisse. Non = rien n'est fait.
- Pas assez de fûts au total : message avec les deux stocks. S'il reste des fûts Ramadan, ils partent d'abord, sans question.
- Inchangé : l'écran « vente de fût » ne mélange toujours pas Ramadan et 35 €.
- Testé sur une copie des données (refus, accord, stock insuffisant, collecte, nouveau lot Ramadan) ; balayage PAGEERRORS [].

## 31/12/2026 — v3.99.570 : Offre Ramadan, limite à 51 fûts
Cobey : « l'offre est terminée, mais du coup, on a rajouté une 51e personne. Donc, autant la rajouter, non, pour que ce soit cohérent ».
- `NB_FUTS` = 51 (ramadan.js) : 50 fûts du lot Ramadan + 1 fût classique. Les textes suivent ce nombre. Teranga le sait aussi.
- Constat : la liste comptait 50 fûts, alors que 51 sont donnés : une personne a reçu son fût sans avoir été inscrite. À inscrire à la main par Cobey (→ 51 / 51).
- Testé sur une copie de la liste : 50 / 51, puis 51 / 51 après inscription, sans deuxième fût à livrer ; le 52e va en liste d'attente. Balayage PAGEERRORS [].

## 31/12/2026 — v3.99.571 : Offre Ramadan, le compteur compte les fûts réellement sortis (51 / 50)
Cobey : « Non, mets plutôt 50. Calcule plutôt en nombre de fûts. Donc 51 fûts sur 50 ».
- La limite revient à 50. Le compteur (accueil et case Ramadan) = fûts des inscrits + fûts de l'offre sortis pour quelqu'un qui n'est plus sur la liste (« dont N hors liste : … »). Un client qui a 2 fûts compte pour 2.
- Si la fiche hors liste est supprimée, le compteur redescend tout seul à 50 / 50. La liste d'attente ne change pas.
- Testé sur une copie des données : 51 / 50, puis 50 / 50 sans la fiche hors liste ; balayage PAGEERRORS [].

## 01/01/2027 — v3.99.572 : Dispatch, bouton « 👤 Qui part ? » sur chaque camion (chauffeur v1.10.4)
Cobey : « des fois, un camion ne correspond pas à la bonne personne. Donc, on ne peut pas modifier […] il veut attribuer un camion à un chauffeur externe avec un code. Il peut pas », puis « ok vas-y ajoute le bouton ».
- Nouveau fichier `qui-part.js`. Le bouton remplace le crayon ✏️ (collectes Sénégal). Équipe, chauffeur externe (code + lien créés), ou échange de deux camions. Clients, ordre et heures restent au camion.
- Aussi dans la proposition Auto, avant « Utiliser cette proposition » : rien n'est écrit et aucun code n'est créé avant.
- Le code d'un externe le suit lors d'un échange ; il est effacé si le camion est donné à quelqu'un d'autre, et `chauffeur.html` se ferme alors tout de suite. Un code déjà pris n'est jamais repris.
- Les fûts d'un camion restent sur sa tournée (le nom suit) ; avertissement si on met un externe sur un camion qui a des fûts, car son lien ne les montre pas.
- « Annuler » sur la carte remet les clients, pas les personnes.
- Testé (fausse base) : équipe, externe, échange, même personne, externe → équipe, Auto sans camion puis avec camions créés avant, annulation, page du chauffeur avec code retiré ; balayage PAGEERRORS []. Pas testé : vrai iPhone, avertissement fûts.

## 01/01/2027 — v3.99.573 : Wero à la place du RIB, et montant payé des livraisons chez Mamadou (v1.25.6)
Cobey : « qu'il puisse voir combien a payé un client sur ses livraisons. Que pour ses livraisons. Sur ses colis, on ne change pas » ; « de préférence […] un paiement en espèces. Sinon, c'est un virement, mais uniquement Wero » ; « on va enlever le rib aussi » ; « Ok, c'est bon, on peut coder ».
- Relances de paiement (colis et livraison, WhatsApp et Copier) : texte validé par Issyaka, sans IBAN. Factures (appli, PDF, page publique) : bloc « Comment régler ». Une constante `DEP_WERO`, la même dans departs.js et facture.html.
- Les liens de factures déjà envoyés montrent aussi Wero ; les PDF déjà enregistrés ne changent pas. Un paiement Wero se note en « Virement ».
- Mamadou : ligne verte « Livraison payée » (ou « Déjà payé sur la livraison » si partiel) sur la carte, et le montant dans la fiche. Le payé des colis reste caché.
- Testé (fausse base) : 6 cas chez Mamadou, les deux relances, Copier, facture publique et PDF ; balayage PAGEERRORS [].

## 02/01/2027 — Mamadou v1.25.7 : les livraisons payées visibles sans filtre
Cobey : « on le voit uniquement quand on clique avec livraison, faut le voir partout ».
- Dans un container, « Livraison : toutes » : le groupe « Retrait sur place » (en premier) est replié d'office, les villes sont ouvertes. Un appui l'ouvre. S'il n'y a que du retrait, il reste ouvert ; la recherche ouvre tout.
- Testé (fausse base) : toutes, avec, sans livraison, soldés, recherche, ouvrir / replier.

## 02/01/2027 — Mamadou v1.25.8 : « ✅ Colis payés » à la place de « ✅ Soldé » sur les cartes
Cobey : « que veut dire le soldé affiché », puis « ok vas-y ». Sans montant. Un colis sans prix garde « Soldé ». Le filtre « Soldés » ne change pas (tout est payé).

## 02/01/2027 — facture.html : le lien du client affichait « 0 € payé » alors que c'était payé (France & Europe)
Cobey : « nous dans l'application, on voit que c'est payé. Mais sur le lien envoyé au client, il dit impayé », puis « Oui ».
- Cause : pour un client France déjà parti, la page publique lisait la copie d'archive, figée au départ du container, à la place de la fiche à jour. 3 clients avaient un montant payé faux.
- Maintenant la fiche à jour gagne toujours ; l'archive ne donne que le détail des colis. Ces factures suivent aussi les paiements en direct, comme les autres. Les liens déjà envoyés se corrigent seuls. `APP_VERSION` ne change pas.
- Testé (fausse base) : avant (0 €) / après (240 €), paiement en direct, archive absente, client non archivé, lien inconnu.
