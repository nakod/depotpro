/* DépôtPro — pages HTML de référence (docs/template)
   Script commun : icônes, données, barre du haut (nom du dépôt), menu latéral (point 12),
   menu profil (point 5), profil de l'utilisateur, petits utilitaires.
   Le profil vient de la connexion ; pour consulter une page avec un autre profil, ajouter
   ?profil=caissier, ?profil=magasinier ou ?profil=gerant à l'adresse (rien n'est affiché à l'écran). */
(function () {
  'use strict';
  // Menu réduit retenu d'une page à l'autre : appliqué tout de suite pour éviter un saut à l'affichage
  try { if (localStorage.getItem('dp-nav-mini') === '1') document.documentElement.classList.add('nav-mini'); } catch (e) { /* rien */ }

  /* ---------- Icônes (trait 1.8, 24 × 24) ---------- */
  var I = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-8H6.2"/>',
    truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    crate: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 11h18M8 6v13M16 6v13"/>',
    scale: '<path d="M9 4h6M12 4v4"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M8 13h8M8 16h5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
    factory: '<path d="M3 21V10l6 4V10l6 4V6l6 3v12z"/><path d="M7 17h2M12 17h2M17 17h1"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M10 4L3 12l7 8M3 12h18"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    tag: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    collapse: '<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>',
    print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8M8 21v-7h8v7"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    store: '<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18"/><path d="M9 20v-6h6v6"/>'
  };
  function ico(n) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[n] || '') + '</svg>';
  }

  /* ---------- Données fictives ---------- */
  // zones : facultatives (point 21) ; un dépôt sans zone n'en voit rien
  var SITE = { nom: 'Dépôt Akpakpa', compagnie: 'Boissons du Golfe', consigne: 3600, zones: ['Magasin', 'Cour', 'Chambre froide'] };

  // Catalogue du site (point 10 : produit générique + prix et stock du site)
  var PRODUITS = [
    { id: 'bft65', nom: 'Beaufort', fmt: '65 cl · casier 12', cat: 'Bières', prix: 7800, achat: 7000, stock: 412, seuil: 120, consigne: true, c: ['#E7F0FA', '#1D5FA8'], ab: 'BF' },
    { id: 'cst65', nom: 'Castel', fmt: '65 cl · casier 12', cat: 'Bières', prix: 7200, achat: 6450, stock: 265, seuil: 100, consigne: true, c: ['#FBF0DF', '#9A5800'], ab: 'CS' },
    { id: 'bnn65', nom: 'La Béninoise', fmt: '65 cl · casier 12', cat: 'Bières', prix: 6600, achat: 5900, stock: 38, seuil: 100, consigne: true, c: ['#FDECEA', '#B42318'], ab: 'LB' },
    { id: 'gns33', nom: 'Guinness', fmt: '33 cl · casier 24', cat: 'Bières', prix: 14400, achat: 13000, stock: 184, seuil: 60, consigne: true, c: ['#EDEAE6', '#3B2F24'], ab: 'GU' },
    { id: 'pls33', nom: 'Pils', fmt: '33 cl · casier 24', cat: 'Bières', prix: 10800, achat: 9700, stock: 140, seuil: 60, consigne: true, c: ['#FEF6D8', '#8A6100'], ab: 'PI' },
    { id: 'mlt33', nom: 'Malta', fmt: '33 cl · casier 24', cat: 'Sans alcool', prix: 9600, achat: 8600, stock: 96, seuil: 50, consigne: true, c: ['#F1EAF7', '#6B3FA0'], ab: 'MA' },
    { id: 'coc30', nom: 'Coca-Cola', fmt: '30 cl · casier 24', cat: 'Sucreries', prix: 6000, achat: 5300, stock: 54, seuil: 80, consigne: true, c: ['#FDECEA', '#B42318'], ab: 'CC' },
    { id: 'top30', nom: 'Top Ananas', fmt: '30 cl · casier 24', cat: 'Sucreries', prix: 5400, achat: 4800, stock: 147, seuil: 60, consigne: true, c: ['#FEF6D8', '#8A6100'], ab: 'TA' },
    { id: 'fan30', nom: 'Fanta Orange', fmt: '30 cl · casier 24', cat: 'Sucreries', prix: 6000, achat: 5300, stock: 88, seuil: 60, consigne: true, c: ['#FFEEDD', '#C2410C'], ab: 'FO' },
    { id: 'eau15', nom: 'Eau minérale', fmt: '1,5 L · pack de 6', cat: 'Eau', prix: 2700, achat: 2300, stock: 220, seuil: 80, consigne: false, c: ['#E3F3EC', '#0F7B5F'], ab: 'EM' },
    { id: 'eau05', nom: 'Eau minérale', fmt: '50 cl · pack de 12', cat: 'Eau', prix: 2400, achat: 2000, stock: 160, seuil: 60, consigne: false, c: ['#E3F3EC', '#0F7B5F'], ab: 'EP' },
    // Autres familles courantes d'un dépôt de boissons (catalogue complet : la ligne de catégories défile)
    { id: 'jan1', nom: 'Jus d\'ananas', fmt: '1 L · pack de 6', cat: 'Jus', prix: 6600, achat: 5700, stock: 64, seuil: 30, consigne: false, c: ['#FEF6D8', '#8A6100'], ab: 'JA' },
    { id: 'jbi1', nom: 'Jus de bissap', fmt: '1 L · pack de 6', cat: 'Jus', prix: 5400, achat: 4600, stock: 22, seuil: 30, consigne: false, c: ['#FDECEA', '#B42318'], ab: 'JB' },
    { id: 'nrj25', nom: 'Boisson énergisante', fmt: '25 cl · pack de 24', cat: 'Énergisants', prix: 14400, achat: 12800, stock: 41, seuil: 20, consigne: false, c: ['#E7F0FA', '#1D5FA8'], ab: 'BE' },
    { id: 'vrg75', nom: 'Vin rouge', fmt: '75 cl · carton de 6', cat: 'Vins', prix: 21000, achat: 18500, stock: 35, seuil: 15, consigne: false, c: ['#F1EAF7', '#6B3FA0'], ab: 'VR' },
    { id: 'vmo75', nom: 'Vin mousseux', fmt: '75 cl · carton de 6', cat: 'Mousseux', prix: 27000, achat: 24000, stock: 18, seuil: 10, consigne: false, c: ['#FEF6D8', '#8A6100'], ab: 'VM' },
    { id: 'sdb75', nom: 'Sodabi', fmt: '75 cl · carton de 12', cat: 'Spiritueux', prix: 18000, achat: 15600, stock: 26, seuil: 10, consigne: false, c: ['#EDEAE6', '#3B2F24'], ab: 'SO' },
    { id: 'wsk70', nom: 'Whisky', fmt: '70 cl · carton de 12', cat: 'Spiritueux', prix: 66000, achat: 59000, stock: 9, seuil: 6, consigne: false, c: ['#FBF0DF', '#9A5800'], ab: 'WH' },
    { id: 'lqc70', nom: 'Liqueur de café', fmt: '70 cl · carton de 12', cat: 'Liqueurs', prix: 54000, achat: 48000, stock: 7, seuil: 4, consigne: false, c: ['#EDEAE6', '#3B2F24'], ab: 'LC' },
    { id: 'glc5', nom: 'Glaçons', fmt: 'sac de 5 kg', cat: 'Glace', prix: 1500, achat: 1000, stock: 40, seuil: 20, consigne: false, c: ['#E7F0FA', '#1D5FA8'], ab: 'GL' }
  ];

  // id 0 = client comptoir (ni crédit ni « au compte »)
  var CLIENTS = [
    { id: 0, nom: 'Client comptoir', type: 'Passage', tel: '', dette: 0, plafond: 0, comptoir: true },
    { id: 1, nom: 'Maquis Le Bon Coin', type: 'Maquis', tel: '+229 01 97 00 00 01', quartier: 'Fifadji', dette: 845000, plafond: 800000 },
    { id: 2, nom: 'Bar La Détente', type: 'Bar', tel: '+229 01 96 00 00 02', quartier: 'Houéyiho', dette: 612500, plafond: 1000000 },
    { id: 3, nom: 'Hôtel Les Cocotiers', type: 'Hôtel', tel: '+229 01 95 00 00 03', quartier: 'Haie Vive', dette: 0, plafond: 2000000 },
    { id: 4, nom: 'Buvette Chez Tantie Rose', type: 'Buvette', tel: '+229 01 94 00 00 04', quartier: 'Vèdoko', dette: 398000, plafond: 400000 },
    { id: 5, nom: 'Supérette Akpakpa', type: 'Boutique', tel: '+229 01 93 00 00 05', quartier: 'Akpakpa', dette: 127000, plafond: 600000 },
    { id: 6, nom: 'Maquis Le Palmier', type: 'Maquis', tel: '+229 01 92 00 00 06', quartier: 'Agla', dette: 284500, plafond: 500000 }
  ];

  var FOURNISSEURS = [
    { id: 1, nom: 'Brasserie du Littoral', tel: '+229 01 21 00 00 11', jours: 'Lundi, jeudi', dette: 1250000 },
    { id: 2, nom: 'Sodas et Jus du Bénin', tel: '+229 01 21 00 00 12', jours: 'Mardi', dette: 0 },
    { id: 3, nom: 'Grossiste Eau Pure', tel: '+229 01 21 00 00 13', jours: 'À la demande', dette: 86000 }
  ];

  // Ventes du site. statut : payee | credit | annulee
  var VENTES = [
    { num: 'C1-000231', h: '18:42', client: 'Maquis Le Palmier', casiers: 15, mt: 108000, pay: 'Crédit', statut: 'credit', par: 'Arnaud K.' },
    { num: 'C1-000230', h: '18:15', client: 'Client comptoir', casiers: 2, mt: 14400, pay: 'Espèces', statut: 'payee', par: 'Arnaud K.' },
    { num: 'C2-000118', h: '17:58', client: 'Bar La Détente', casiers: 19, mt: 156600, pay: 'MTN MoMo', statut: 'payee', par: 'Sandra H.' },
    { num: 'W-000042', h: '17:20', client: 'Hôtel Les Cocotiers', casiers: 30, mt: 183000, pay: 'Espèces + Moov', statut: 'payee', par: 'Koffi A.' },
    { num: 'C1-000229', h: '16:47', client: 'Client comptoir', casiers: 2, mt: 19800, pay: 'Moov Money', statut: 'payee', par: 'Arnaud K.' },
    { num: 'C2-000117', h: '16:05', client: 'Buvette Chez Tantie Rose', casiers: 14, mt: 90000, pay: 'Espèces + crédit', statut: 'credit', par: 'Sandra H.' },
    { num: 'C1-000228', h: '15:31', client: 'Supérette Akpakpa', casiers: 8, mt: 52800, pay: 'Espèces', statut: 'annulee', par: 'Arnaud K.' },
    { num: 'C1-000227', h: '14:12', client: 'Client comptoir', casiers: 1, mt: 7800, pay: 'Espèces', statut: 'payee', par: 'Arnaud K.' },
    { num: 'C2-000116', h: '11:40', client: 'Maquis Le Bon Coin', casiers: 22, mt: 171600, pay: 'MTN MoMo', statut: 'payee', par: 'Sandra H.' },
    { num: 'C1-000226', h: '09:05', client: 'Client comptoir', casiers: 3, mt: 21600, pay: 'Espèces', statut: 'payee', par: 'Arnaud K.' }
  ];

  // Achats du site. statut : a_valider | valide | ecart
  var ACHATS = [
    { num: 'A-000061', date: "Aujourd'hui 07:30", fourn: 'Brasserie du Littoral', bon: 'BL 48213', casiers: 320, mt: 2172000, statut: 'a_valider', par: 'Grâce D.',
      lignes: [['bft65', 200, 200], ['cst65', 120, 118]] },
    { num: 'A-000060', date: 'Hier 16:10', fourn: 'Sodas et Jus du Bénin', bon: 'BL 7731', casiers: 90, mt: 459000, statut: 'a_valider', par: 'Grâce D.',
      lignes: [['coc30', 50, 50], ['top30', 40, 40]] },
    { num: 'A-000059', date: 'Hier 08:05', fourn: 'Grossiste Eau Pure', bon: '', casiers: 100, mt: 230000, statut: 'a_valider', par: 'Grâce D.',
      lignes: [['eau15', 100, 100]] },
    { num: 'A-000058', date: '01/12 07:45', fourn: 'Brasserie du Littoral', bon: 'BL 48107', casiers: 260, mt: 1786000, statut: 'ecart', par: 'Grâce D.',
      lignes: [['bft65', 140, 142], ['gns33', 120, 120]] },
    { num: 'A-000057', date: '28/11 09:20', fourn: 'Sodas et Jus du Bénin', bon: 'BL 7690', casiers: 80, mt: 424000, statut: 'valide', par: 'Koffi A.',
      lignes: [['coc30', 40, 40], ['fan30', 40, 40]] },
    { num: 'A-000056', date: '27/11 07:50', fourn: 'Brasserie du Littoral', bon: 'BL 48011', casiers: 300, mt: 2064000, statut: 'valide', par: 'Grâce D.',
      lignes: [['bft65', 150, 150], ['cst65', 150, 150]] }
  ];

  /* Inventaires du site (point 21). statut : a_valider | a_recompter | valide | ecart
     Chaque ligne : compté (pleins, vides) à l'heure h, attendu à cette même heure (calculé par le serveur),
     depuis = mouvements du produit après le comptage (ventes, achats) : ils ne créent pas d'écart. */
  var MOTIFS = ['Casse', 'Perte / vol', 'Erreur de saisie', 'Offert', 'Non justifié'];
  function inv(num, date, h0, par, scope, cats, zone, statut, ecarts, extra) {
    var m = +h0.split(':')[1], hh = +h0.split(':')[0];
    var lignes = PRODUITS.filter(function (p) { return scope === 'complet' || cats.indexOf(p.cat) >= 0; }).map(function (p, i) {
      var e = ecarts[p.id] || [0, 0], vid = p.consigne ? Math.round(p.stock / 4) : null, t = m + i * 2;
      var l = { id: p.id, h: String(hh + Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'),
        att: [p.stock, vid], cpt: [p.stock + e[0], vid == null ? null : vid + e[1]], depuis: 0, motif: '', recompter: false };
      if (extra && extra[p.id]) for (var k in extra[p.id]) l[k] = extra[p.id][k];
      return l;
    });
    return { num: num, date: date, par: par, scope: scope, cats: cats || [], zone: zone, statut: statut, lignes: lignes, validePar: (extra && extra.validePar) || '' };
  }
  var INVENTAIRES = [
    inv('I-000014', "Aujourd'hui 07:10", '07:10', 'Grâce D.', 'complet', null, '', 'a_valider',
      { cst65: [-3, 0], pls33: [0, 2], coc30: [-1, 0], wsk70: [-1, 0] },
      { cst65: { depuis: -12 }, bft65: { depuis: -20 }, eau15: { depuis: 30 } }),
    inv('I-000013', "Aujourd'hui 06:40", '06:40', 'Koffi A.', 'partiel', ['Bières'], 'Chambre froide', 'a_valider', { gns33: [-2, 0] }),
    inv('I-000012', 'Hier 19:30', '19:30', 'Grâce D.', 'partiel', ['Sucreries'], '', 'a_recompter', { fan30: [-6, 0], top30: [2, 0] },
      { fan30: { recompter: true }, top30: { motif: 'Erreur de saisie' } }),
    inv('I-000011', 'Lundi 19:05', '19:05', 'Grâce D.', 'complet', null, '', 'ecart', { bnn65: [-2, -1], jbi1: [-1, 0] },
      { bnn65: { motif: 'Casse' }, jbi1: { motif: 'Non justifié' }, validePar: 'Koffi A.' }),
    inv('I-000010', 'Lundi 07:00', '07:00', 'Koffi A.', 'partiel', ['Eau'], 'Cour', 'valide', {}, { validePar: 'Afi T. (propriétaire)' })
  ];

  /* ---------- Profils (l'utilisateur connecté) ---------- */
  var ROLES = {
    seller: { label: 'Caissier', nom: 'Arnaud K.', ini: 'AK' },
    storekeeper: { label: 'Magasinier', nom: 'Grâce D.', ini: 'GD' },
    manager: { label: 'Gérant', nom: 'Koffi A.', ini: 'KA' }
  };

  // Menu latéral (point 12) : [clé, libellé, icône, badge, sous-menu]. Un bloc à sous-menu s'ouvre et se
  // ferme au clic sur sa ligne (flèche › / ⌄) ; il est ouvert d'office quand la page courante en fait partie.
  // Sous-menu : [clé, libellé, icône].
  var LISTE_VENTES = [['ventes', 'Ventes', 'list'], ['clients', 'Clients', 'users']];
  var MENU = {
    seller: [['ventes', 'Ventes', 'cart', 0, LISTE_VENTES], ['caisse', 'Ma caisse', 'wallet']],
    storekeeper: [['produits', 'Produits', 'crate'], ['achats', 'Achats', 'truck'], ['inventaire', 'Inventaire', 'scale'], ['casse', 'Casse', 'alert']],
    manager: [['accueil', 'Accueil', 'home'],
      ['ventes', 'Ventes', 'cart', 0, LISTE_VENTES],
      ['achats', 'Achats', 'truck', 3, [['achats', 'Achats', 'list'], ['fournisseurs', 'Fournisseurs', 'factory']]],
      ['produits', 'Produits', 'crate', 0, [['produits', 'Produits', 'list'], ['categories', 'Catégories', 'tag']]],
      ['inventaire', 'Inventaire', 'scale', 1], ['caisses', 'Caisses', 'wallet'], ['rapports', 'Rapports', 'chart']]
  };
  // Pages déjà dessinées ; les autres affichent « page à venir »
  var PAGES = { accueil: 'accueil.html', ventes: 'ventes.html', achats: 'achats.html', inventaire: 'inventaire.html', produits: 'produits.html',
    fournisseurs: 'fournisseurs.html', categories: 'categories.html', clients: 'clients.html', caisse: 'caisse.html', caisses: 'caisse.html', rapports: 'rapports.html' };

  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }
  var PROFILS_URL = { caissier: 'seller', magasinier: 'storekeeper', gerant: 'manager' };
  (function () {
    var m = /[?&]profil=([a-z]+)/.exec(location.search);
    if (m && PROFILS_URL[m[1]]) store('dp-tpl-role', PROFILS_URL[m[1]]);
  })();
  function role() { var r = store('dp-tpl-role'); return ROLES[r] ? r : 'manager'; }
  function setRole(r) { store('dp-tpl-role', r); }
  function cashOpen() { return store('dp-tpl-cash') === 'open'; }
  function setCash(open) { store('dp-tpl-cash', open ? 'open' : 'closed'); }

  /* ---------- Utilitaires ---------- */
  function fcfa(n) {
    var s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (n < 0 ? '−' : '') + s + ' FCFA';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function prod(id) { for (var i = 0; i < PRODUITS.length; i++) if (PRODUITS[i].id === id) return PRODUITS[i]; return null; }
  function base() { return document.body.getAttribute('data-base') || ''; }

  var toastT;
  function toast(msg) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* Panneau latéral : openDrawer(titre, htmlCorps, htmlPied) → élément du panneau */
  var drawerBack = null;   // appelée quand le panneau est fermé sans validation (retour au panneau précédent)
  function openDrawer(title, body, foot, onClose) {
    closeDrawer(true);
    drawerBack = onClose || null;
    var veil = document.createElement('div'); veil.className = 'veil'; veil.id = 'veil';
    var d = document.createElement('aside');
    d.className = 'drawer'; d.id = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'drawer-t');
    d.innerHTML = '<div class="drawer-h"><button type="button" class="x" data-close aria-label="Fermer">' + ico('x') + '</button><h2 id="drawer-t">' + esc(title) + '</h2></div>' +
      '<div class="drawer-b">' + body + '</div>' + (foot ? '<div class="drawer-f">' + foot + '</div>' : '');
    document.body.appendChild(veil); document.body.appendChild(d);
    veil.addEventListener('click', function () { closeDrawer(); });
    $$('[data-close]', d).forEach(function (b) { b.addEventListener('click', function () { closeDrawer(); }); });
    requestAnimationFrame(function () { veil.classList.add('open'); d.classList.add('open'); var f = $('input,select,button.pitem', $('.drawer-b', d)); if (f) f.focus(); });
    return d;
  }
  function closeDrawer(silent) {
    var d = $('#drawer'), v = $('#veil'), back = drawerBack;
    drawerBack = null;
    if (d) d.remove(); if (v) v.remove();
    if (d && silent !== true && back) back();   // fermé sans valider : on revient au panneau d'avant
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); var m = $('.me-menu'); if (m) m.hidden = true; }
  });

  /* Bloc du menu avec sous-menu : la ligne ouvre / ferme la liste ; en menu réduit, elle ouvre la première page. */
  function navGroup(m, cur, b) {
    var kids = m[4], active = kids.some(function (k) { return cur.indexOf(k[0]) >= 0; });
    var open = active || store('dp-tpl-open-' + m[0]) === '1';
    var first = b + PAGES[kids[0][0]];
    return '<div class="nl-grp' + (open ? ' open' : '') + '" data-grp="' + m[0] + '">' +
      '<a class="nl nl-p' + (active ? ' has-on' : '') + '" href="' + first + '" data-toggle aria-expanded="' + open + '" title="' + m[1] + '">' +
      ico(m[2]) + '<span>' + m[1] + '</span>' + (m[3] ? '<span class="pill" aria-label="' + m[3] + ' à valider">' + m[3] + '</span>' : '') + '<span class="caret">' + ico('chev') + '</span></a>' +
      '<div class="nl-sub">' + kids.map(function (k) {
        var on = cur.indexOf(k[0]) >= 0;
        return '<a class="nl-c' + (on ? ' on' : '') + '" href="' + (PAGES[k[0]] ? b + PAGES[k[0]] : '#') + '"' + (on ? ' aria-current="page"' : '') + '><span>' + k[1] + '</span></a>';
      }).join('') + '</div></div>';
  }

  /* ---------- Mise en page : menu latéral + barre du haut ---------- */
  function layout() {
    var host = $('[data-layout]');
    if (!host) return;
    var r = role(), who = ROLES[r], cur = (document.body.getAttribute('data-menu') || '').split(' '), b = base();
    var nav = MENU[r].map(function (m) {
      if (m[4]) return navGroup(m, cur, b);
      var href = PAGES[m[0]] ? b + PAGES[m[0]] : '#';
      return '<a class="nl' + (cur.indexOf(m[0]) >= 0 ? ' on' : '') + '" href="' + href + '"' + (PAGES[m[0]] ? '' : ' data-soon="' + m[1] + '"') + (cur.indexOf(m[0]) >= 0 ? ' aria-current="page"' : '') + ' title="' + m[1] + '">' +
        ico(m[2]) + '<span>' + m[1] + '</span>' + (m[3] ? '<span class="pill" aria-label="' + m[3] + ' à valider">' + m[3] + '</span>' : '') + '</a>';
    }).join('');
    var reglages = r === 'manager'
      ? '<a href="#" data-soon="Utilisateurs">' + ico('users') + 'Utilisateurs</a><a href="#" data-soon="Appareils">' + ico('phone') + 'Appareils</a><a href="' + b + 'parametres.html">' + ico('gear') + 'Paramètres</a>'
      : '';
    var side = '<nav class="side" id="side" aria-label="Menu principal">' +
      '<div class="logo"><span class="logo-mark">' + ico('crate') + '</span><span class="brand">DépôtPro</span></div>' +
      '<button type="button" class="site-pick" data-soon="Changer de site" title="Changer de site">' + ico('store') + '<span>' + esc(SITE.nom) + '<small>' + esc(SITE.compagnie) + '</small></span>' + ico('swap') + '</button>' +
      nav +
      '<div class="side-foot"><div class="me-menu" id="me-menu" hidden>' +
      '<div class="who"><b>' + esc(who.nom) + '</b><span>' + who.label + ' · ' + esc(SITE.nom) + '</span></div>' +
      '<a href="#" data-soon="Mon compte">' + ico('lock') + 'Mon compte</a>' + reglages + '<hr>' +
      '<a href="' + b + 'connexion.html">' + ico('logout') + 'Se déconnecter</a></div>' +
      '<button type="button" class="me" aria-expanded="false" aria-controls="me-menu"><span class="avatar">' + who.ini + '</span><span><b>' + esc(who.nom) + '</b><span>' + who.label + '</span></span>' + ico('chev') + '</button></div>' +
      '</nav>' +
      '<button type="button" class="nl-toggle" data-collapse aria-controls="side"></button>';
    var bar = '<div class="appbar">' +
      '<button type="button" class="x burger" aria-label="Ouvrir le menu" aria-controls="side">' + ico('menu') + '</button>' +
      siteChip() + '<span class="spacer"></span>' +
      '<span class="net"><i></i>En ligne</span>' +
      (r === 'manager' ? '<button type="button" class="bell" aria-label="Alertes : 4 non lues" data-soon="Alertes">' + ico('bell') + '<b>4</b></button>' : '') +
      '</div>';
    var content = host.innerHTML;
    host.className = 'app';
    host.innerHTML = side + '<div class="main">' + bar + '<main class="content" id="content">' + content + '</main></div>';

    var me = $('.me'), menu = $('#me-menu');
    me.addEventListener('click', function (e) { e.stopPropagation(); menu.hidden = !menu.hidden; me.setAttribute('aria-expanded', String(!menu.hidden)); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; me.setAttribute('aria-expanded', 'false'); } });
    // Réduire / agrandir le menu (ordinateur) ; sur téléphone, le menu s'ouvre avec le bouton ☰
    var root = document.documentElement, tg = $('[data-collapse]');
    function setMini(on) {
      root.classList.toggle('nav-mini', on);
      var l = on ? 'Agrandir le menu' : 'Réduire le menu';
      tg.innerHTML = ico('collapse'); tg.setAttribute('aria-expanded', String(!on)); tg.setAttribute('aria-label', l); tg.setAttribute('title', l);
      try { localStorage.setItem('dp-nav-mini', on ? '1' : '0'); } catch (e) { /* rien */ }
    }
    setMini(root.classList.contains('nav-mini'));
    tg.addEventListener('click', function () { setMini(!root.classList.contains('nav-mini')); });
    $$('[data-toggle]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (root.classList.contains('nav-mini')) return;   // menu réduit : le lien ouvre la première page
        e.preventDefault();
        var g = a.parentNode, open = !g.classList.contains('open');
        g.classList.toggle('open', open); a.setAttribute('aria-expanded', String(open));
        store('dp-tpl-open-' + g.getAttribute('data-grp'), open ? '1' : '0');
      });
    });
    $('.burger').addEventListener('click', function (e) { e.stopPropagation(); $('#side').classList.toggle('open'); });
    document.addEventListener('click', function (e) { var s = $('#side'); if (s && s.classList.contains('open') && !s.contains(e.target)) s.classList.remove('open'); });
  }

  /* Nom du dépôt actif, en simple texte dans la barre du haut. Le changement de site se fait
     depuis le menu latéral. */
  function siteChip() {
    return '<span class="site-name">' + esc(SITE.nom) + '</span>';
  }

  // Liens « page à venir »
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-soon]');
    if (a) { e.preventDefault(); toast('« ' + a.getAttribute('data-soon') + ' » : bientôt disponible.'); }
  });

  /* Accès : <body data-roles="seller manager">. Sinon, message et lien vers une page permise. */
  function checkAccess() {
    var allowed = (document.body.getAttribute('data-roles') || '').split(' ').filter(Boolean);
    if (!allowed.length || allowed.indexOf(role()) >= 0) return true;
    var c = $('#content') || $('.editor') || document.body;
    var first = MENU[role()].map(function (m) { return m[4] ? m[4][0] : m; }).filter(function (m) { return PAGES[m[0]]; })[0];
    c.innerHTML = '<div class="noaccess"><div class="ini" style="width:56px;height:56px">' + ico('lock') + '</div><h2 style="margin:0">Vous n\'avez pas accès à cette page</h2>' +
      '<p style="margin:0;color:var(--muted)">Elle n\'est pas prévue pour le profil ' + ROLES[role()].label + '. Demandez à votre gérant si vous en avez besoin.</p>' +
      (first ? '<a class="btn pri" href="' + base() + PAGES[first[0]] + '">Aller à « ' + first[1] + ' »</a>' : '') + '</div>';
    return false;
  }

  window.DP = {
    ico: ico, fcfa: fcfa, esc: esc, $: $, $$: $$, toast: toast, prod: prod, base: base,
    openDrawer: openDrawer, closeDrawer: closeDrawer, layout: layout, checkAccess: checkAccess, siteChip: siteChip,
    role: role, setRole: setRole, ROLES: ROLES, cashOpen: cashOpen, setCash: setCash,
    SITE: SITE, PRODUITS: PRODUITS, CLIENTS: CLIENTS, FOURNISSEURS: FOURNISSEURS, VENTES: VENTES, ACHATS: ACHATS,
    INVENTAIRES: INVENTAIRES, MOTIFS: MOTIFS
  };

  document.addEventListener('DOMContentLoaded', function () {
    layout();
    $$('[data-ico]').forEach(function (el) { el.outerHTML = ico(el.getAttribute('data-ico')); });
  });
})();
