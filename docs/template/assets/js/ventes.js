/* DépôtPro — pages de référence : Ventes (liste + nouvelle vente). Points 8, 11 et 12 de docs/ameliorations.md. */
(function () {
  'use strict';
  var DP = window.DP, ico = DP.ico, esc = DP.esc, fcfa = DP.fcfa, $ = DP.$, $$ = DP.$$;
  var CONS = DP.SITE.consigne;

  /* ---------- Caisse du caissier (point 11) ---------- */
  function cashBanner(host, onChange) {
    if (!host) return;
    var r = DP.role();
    if (r === 'manager') {
      host.innerHTML = '<div class="banner info">' + ico('info') + '<span>Vous vendez <b>sans caisse</b> (gérant). L\'argent encaissé sera suivi dans le rapport du jour, ligne « Encaissé hors caisse ».</span></div>';
    } else if (DP.cashOpen()) {
      var fond = +(localStorage.getItem('dp-tpl-fond') || 0);
      host.innerHTML = '<div class="banner ok">' + ico('wallet') + '<span><b>Caisse ouverte</b> · fond de caisse ' + fcfa(fond) + '</span>' +
        '<button type="button" class="btn sm" data-soon="Ma caisse">' + ico('wallet') + 'Ma caisse</button></div>';
    } else {
      host.innerHTML = '<div class="banner warn">' + ico('wallet') + '<span><b>Votre caisse n\'est pas ouverte.</b> Ouvrez-la avant de vendre.</span>' +
        '<button type="button" class="btn pri sm" data-open-cash>Ouvrir ma caisse</button></div>';
    }
    var o = $('[data-open-cash]', host);
    if (o) o.addEventListener('click', function () { openCash(function () { cashBanner(host, onChange); if (onChange) onChange(); }); });
  }

  function openCash(done) {
    var d = DP.openDrawer('Ouvrir ma caisse',
      '<p style="margin:0;color:var(--muted)">Comptez la monnaie que vous avez au début de votre service, puis saisissez le montant.</p>' +
      '<div class="field"><label for="fond">Fond de caisse (FCFA)</label><input class="input big" id="fond" type="number" inputmode="numeric" min="0" placeholder="Ex. 20000">' +
      '<span class="hint">Obligatoire. Saisissez 0 si vous n\'avez pas de monnaie.</span></div>',
      '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="fond-ok">' + ico('check') + 'Ouvrir la caisse</button>');
    $('#fond-ok', d).addEventListener('click', function () {
      var v = $('#fond', d).value;
      if (v === '' || +v < 0) { DP.toast('Saisissez le fond de caisse (0 accepté).'); $('#fond', d).focus(); return; }
      localStorage.setItem('dp-tpl-fond', String(+v));
      DP.setCash(true); DP.closeDrawer(); DP.toast('Caisse ouverte. Vous pouvez vendre.');
      if (done) done();
    });
  }

  /* ======================================================================
     LISTE DES VENTES
     ====================================================================== */
  function liste() {
    var r = DP.role(), mine = r === 'seller';
    var all = DP.VENTES.filter(function (v) { return !mine || v.par === DP.ROLES.seller.nom; });
    var state = { f: 'toutes', q: '' };
    var ST = { payee: ['Payée', 't-green'], credit: ['À crédit', 't-amber'], annulee: ['Annulée', 't-grey'] };

    $('#sub').textContent = mine ? 'Mes ventes d\'aujourd\'hui · ' + DP.SITE.nom : 'Toutes les ventes du site · aujourd\'hui';
    if (r === 'manager') $('#f-par').hidden = false;
    cashBanner($('#cash-banner'));

    function sum(list) { return list.reduce(function (a, v) { return a + v.mt; }, 0); }
    function renderStats() {
      var groups = [['toutes', 'Toutes', all.filter(function (v) { return v.statut !== 'annulee'; })],
        ['payee', 'Payées', all.filter(function (v) { return v.statut === 'payee'; })],
        ['credit', 'À crédit', all.filter(function (v) { return v.statut === 'credit'; })],
        ['annulee', 'Annulées', all.filter(function (v) { return v.statut === 'annulee'; })]];
      $('#stats').innerHTML = groups.map(function (g) {
        return '<button type="button" class="stat' + (state.f === g[0] ? ' on' : '') + '" data-f="' + g[0] + '" aria-pressed="' + (state.f === g[0]) + '">' +
          '<span class="l">' + g[1] + '<span class="n">' + (g[0] === 'toutes' ? all.length : g[2].length) + '</span></span>' +
          '<span class="v">' + fcfa(sum(g[2])) + '</span></button>';
      }).join('');
    }
    function rows() {
      var q = DP.S.norm(state.q), par = $('#f-par').value;
      return all.filter(function (v) {
        return (state.f === 'toutes' || v.statut === state.f) && (!q || DP.S.norm(v.num + ' ' + v.client).indexOf(q) >= 0) && (!par || v.par === par);
      });
    }
    function renderTable() {
      var list = rows(), staff = r === 'manager';
      var head = '<tr><th>Ticket</th><th>Client</th><th class="num">Casiers</th><th>Paiement</th>' + (staff ? '<th>Vendu par</th>' : '') + '<th>Statut</th><th class="num">Montant</th></tr>';
      var body = list.map(function (v) {
        return '<tr class="click" tabindex="0" data-num="' + v.num + '"><td><span class="main-t">' + v.num + '</span><span class="sub-t">' + v.h + '</span></td>' +
          '<td>' + esc(v.client) + '</td><td class="num">' + v.casiers + '</td><td>' + esc(v.pay) + '</td>' + (staff ? '<td>' + esc(v.par) + '</td>' : '') +
          '<td><span class="badge ' + ST[v.statut][1] + '">' + ST[v.statut][0] + '</span></td>' +
          '<td class="num"' + (v.statut === 'annulee' ? ' style="text-decoration:line-through;color:var(--muted)"' : '') + '><b>' + fcfa(v.mt) + '</b></td></tr>';
      }).join('');
      var valid = list.filter(function (v) { return v.statut !== 'annulee'; });
      var foot = list.length ? '<tfoot><tr><td colspan="' + (staff ? 6 : 5) + '">' + valid.length + ' vente(s) · ' + valid.reduce(function (a, v) { return a + v.casiers; }, 0) + ' casiers</td><td class="num">' + fcfa(sum(valid)) + '</td></tr></tfoot>' : '';
      $('#tbl').innerHTML = list.length
        ? '<div class="tbl-scroll"><table><thead>' + head + '</thead><tbody>' + body + '</tbody>' + foot + '</table></div>'
        : '<p class="nores">Aucune vente ne correspond.</p>';
    }
    function detail(v) {
      var ps = DP.PRODUITS.slice(0, 3), rest = v.casiers, lines = '';
      ps.forEach(function (p, i) {
        var q = i === ps.length - 1 ? rest : Math.max(1, Math.round(v.casiers / 3)); rest -= q; if (q <= 0) return;
        lines += '<div class="row"><span>' + q + ' × ' + esc(p.nom + ' ' + p.fmt.split(' · ')[0]) + '</span><b>' + fcfa(q * p.prix) + '</b></div>';
      });
      var cancel = r === 'manager' && v.statut !== 'annulee';
      var d = DP.openDrawer('Vente ' + v.num,
        '<div class="rows"><div class="row"><span>Heure</span><b>' + v.h + '</b></div><div class="row"><span>Client</span><b>' + esc(v.client) + '</b></div>' +
        '<div class="row"><span>Vendu par</span><b>' + esc(v.par) + '</b></div><div class="row"><span>Paiement</span><b>' + esc(v.pay) + '</b></div>' +
        '<div class="row"><span>Statut</span><b>' + ST[v.statut][0] + '</b></div></div>' +
        '<div class="box"><div class="box-t"><b>Produits</b></div><div class="rows">' + lines + '</div>' +
        '<div class="row total"><span>Total</span><b>' + fcfa(v.mt) + '</b></div></div>' +
        (cancel ? '<div class="field" id="motif-f" hidden><label for="motif">Motif de l\'annulation</label><textarea class="input" id="motif" placeholder="Obligatoire"></textarea></div>' : ''),
        '<button type="button" class="btn" data-soon="Réimprimer le ticket">' + ico('print') + 'Ticket</button>' +
        '<button type="button" class="btn" data-soon="Envoyer par WhatsApp">' + ico('send') + 'WhatsApp</button>' +
        (cancel ? '<button type="button" class="btn danger" id="cancel">Annuler la vente</button>' : ''));
      var c = $('#cancel', d);
      if (c) c.addEventListener('click', function () {
        var f = $('#motif-f', d);
        if (f.hidden) { f.hidden = false; $('#motif', d).focus(); c.textContent = 'Confirmer l\'annulation'; return; }
        if ($('#motif', d).value.trim().length < 5) { DP.toast('Le motif est obligatoire (5 caractères minimum).'); return; }
        v.statut = 'annulee'; DP.closeDrawer(); renderStats(); renderTable();
        DP.toast('Vente ' + v.num + ' annulée : le stock et le compte du client sont rétablis.');
      });
    }

    renderStats(); renderTable();
    $('#stats').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { state.f = b.getAttribute('data-f'); renderStats(); renderTable(); } });
    $('#q').addEventListener('input', function () { state.q = this.value; renderTable(); });
    $('#f-par').addEventListener('change', renderTable);
    $('#tbl').addEventListener('click', function (e) { var tr = e.target.closest('[data-num]'); if (tr) detail(all.filter(function (v) { return v.num === tr.getAttribute('data-num'); })[0]); });
    $('#tbl').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('[data-num]')) e.target.click(); });
  }

  /* ======================================================================
     NOUVELLE VENTE : 1. Produits → 2. Paiement → 3. Terminé
     ====================================================================== */
  function nouvelle() {
    var r = DP.role(), KEY = 'dp-tpl-vente';
    var NUM = r === 'manager' ? 'W-000043' : 'C1-000232';
    var S = { step: 1, client: DP.CLIENTS[0], cart: {}, order: [], vides: 0, emb: 'payer', cat: 'Tous', q: '',
      pay: {}, refs: {}, motif: '' };

    var draft = DP.S.loadDraft(KEY);
    if (draft && draft.order && draft.order.length) {
      S.cart = draft.cart; S.order = draft.order; S.vides = draft.vides || 0; S.emb = draft.emb || 'payer';
      S.client = DP.CLIENTS.filter(function (c) { return c.id === draft.client; })[0] || DP.CLIENTS[0];
      setTimeout(function () { DP.toast('Vente en cours reprise (brouillon gardé sur l\'appareil).'); }, 300);
    }
    function save() { DP.S.saveDraft(KEY, { cart: S.cart, order: S.order, vides: S.vides, emb: S.emb, client: S.client.id }); }

    function calc() {
      var lines = S.order.map(function (id) { return { p: DP.prod(id), q: S.cart[id] }; });
      var sous = 0, cons = 0, n = 0;
      lines.forEach(function (l) { sous += l.q * l.p.prix; n += l.q; if (l.p.consigne) cons += l.q; });
      var manq = Math.max(0, cons - S.vides), exces = Math.max(0, S.vides - cons);
      var payer = S.client.comptoir || S.emb === 'payer';
      var consDue = payer ? manq * CONS : 0;
      return { lines: lines, sous: sous, n: n, cons: cons, manq: manq, exces: exces, consDue: consDue, auCompte: payer ? 0 : manq, total: sous + consDue };
    }

    function add(id, d) {
      var q = Math.max(0, (S.cart[id] || 0) + d);
      setQty(id, q);
    }
    function setQty(id, q) {
      if (id === 'vides') { S.vides = Math.max(0, q); }
      else if (q > 0) { if (!S.cart[id]) S.order.push(id); S.cart[id] = q; }
      else { delete S.cart[id]; S.order = S.order.filter(function (x) { return x !== id; }); }
      save(); render(S.step === 1);
    }

    /* ---- Paniers en attente : mettre de côté, servir un autre client, reprendre ---- */
    var WHO = r === 'manager' ? DP.ROLES.manager.nom : DP.ROLES.seller.nom;
    function hhmm(iso) { var d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    function nextLabel(list) {
      if (!S.client.comptoir) return S.client.nom;
      var mx = 0; list.forEach(function (e) { var m = /^Client (\d+)$/.exec(e.label); if (m) mx = Math.max(mx, +m[1]); });
      return 'Client ' + (mx + 1);
    }
    function snapshot(label) {
      var c = calc();
      return { id: 'p' + Date.now(), label: label, client: S.client.id, cart: S.cart, order: S.order, vides: S.vides, emb: S.emb, at: new Date().toISOString(), n: c.n, total: c.total, by: WHO };
    }
    function resetSale() { S.cart = {}; S.order = []; S.vides = 0; S.emb = 'payer'; S.client = DP.CLIENTS[0]; S.q = ''; S.cat = 'Tous'; S.pay = {}; S.refs = {}; S.motif = ''; S.step = 1; }
    function park() {
      var c = calc(), list = DP.S.attente();
      if (!c.n) return;
      if (list.length >= DP.S.ATT_MAX) { DP.toast('Déjà ' + DP.S.ATT_MAX + ' paniers en attente : reprenez ou supprimez-en un avant d\'en mettre un autre de côté.'); return; }
      var e = snapshot(nextLabel(list));
      list.push(e); DP.S.setAttente(list);
      DP.S.logAttente({ type: 'attente', by: WHO, label: e.label, n: e.n, total: e.total });
      resetSale(); save(); render();
      DP.toast('Panier « ' + e.label + ' » mis en attente. Vous pouvez servir un autre client.');
    }
    function recall(id) {
      var list = DP.S.attente(), e = list.filter(function (x) { return x.id === id; })[0];
      if (!e) return;
      list = list.filter(function (x) { return x.id !== id; });
      var c = calc(), msg = '';
      if (c.n) {   // une vente est en cours : elle part en attente à son tour, rien n'est perdu
        var cur = snapshot(nextLabel(list)); list.push(cur); msg = ' La vente en cours est passée en attente (« ' + cur.label + ' »).';
        DP.S.logAttente({ type: 'attente', by: WHO, label: cur.label, n: cur.n, total: cur.total });
      }
      DP.S.setAttente(list);
      resetSale();
      S.cart = e.cart; S.order = e.order; S.vides = e.vides || 0; S.emb = e.emb || 'payer';
      S.client = DP.CLIENTS.filter(function (x) { return x.id === e.client; })[0] || DP.CLIENTS[0];
      DP.S.logAttente({ type: 'reprise', by: WHO, label: e.label, n: e.n, total: e.total });
      save(); DP.closeDrawer(true); render();
      var low = S.order.filter(function (pid) { return S.cart[pid] > DP.prod(pid).stock; }).map(function (pid) { return DP.prod(pid).nom; });
      DP.toast('Panier « ' + e.label + ' » repris.' + msg + (low.length ? ' Stock insuffisant maintenant : ' + low.join(', ') + '.' : ''));
    }
    function drop(id) {
      var list = DP.S.attente(), e = list.filter(function (x) { return x.id === id; })[0];
      if (!e) return;
      DP.S.setAttente(list.filter(function (x) { return x.id !== id; }));
      DP.S.logAttente({ type: 'supprime', by: WHO, label: e.label, n: e.n, total: e.total, why: 'Panier supprimé sans vente' });
      DP.toast('Panier « ' + e.label + ' » supprimé. Le gérant en est informé.');
    }
    function openWait() {
      function body() {
        var list = DP.S.attente();
        return '<p class="sub" style="margin:0">Paniers mis de côté sur cet appareil. Ils ne réservent pas le stock : les quantités sont revérifiées à la reprise.</p>' +
          (list.length ? '<div class="wait-list">' + list.map(function (e) {
            return '<div class="wait-item"><div class="wi-t"><b>' + esc(e.label) + '</b><span>' + e.n + ' casier(s) · ' + fcfa(e.total) + ' · de côté depuis ' + hhmm(e.at) + '</span></div>' +
              '<div class="wi-a"><button type="button" class="btn pri sm" data-recall="' + e.id + '">' + ico('back') + 'Reprendre</button>' +
              '<button type="button" class="btn sm" data-drop="' + e.id + '" aria-label="Supprimer le panier ' + esc(e.label) + '" title="Supprimer">' + ico('trash') + '</button></div></div>';
          }).join('') + '</div>' : '<p class="nores" style="padding:14px">Aucun panier en attente.</p>') +
          '<div class="banner info">' + ico('info') + '<span>Au plus ' + DP.S.ATT_MAX + ' paniers. Un panier supprimé sans vente est signalé au gérant.</span></div>';
      }
      var d = DP.openDrawer('Paniers en attente', body(), '<button type="button" class="btn" data-close>Fermer</button>');
      d.addEventListener('click', function (ev) {
        var rc = ev.target.closest('[data-recall]'), dr = ev.target.closest('[data-drop]');
        if (rc) { recall(rc.getAttribute('data-recall')); }
        else if (dr) {
          if (dr.getAttribute('data-sure') !== '1') { dr.setAttribute('data-sure', '1'); dr.classList.add('danger'); dr.innerHTML = 'Confirmer'; return; }
          drop(dr.getAttribute('data-drop')); $('.drawer-b', d).innerHTML = body(); top();
        }
      });
    }

    /* ---- En-tête ---- */
    function top() {
      var n = DP.S.attente().length;
      $('#ed-top').innerHTML = '<a class="x" href="ventes.html" aria-label="Fermer et revenir aux ventes">' + ico('x') + '</a>' +
        '<span class="ed-site">' + esc(DP.SITE.nom) + '</span><span class="spacer"></span>' +
        (n && S.step === 1 ? '<button type="button" class="btn sm wait-pill" id="wait-open" title="Paniers mis de côté">' + ico('pause') + 'En attente<b>' + n + '</b></button>' : '') +
        DP.S.steps(['Produits', 'Paiement', 'Terminé'], S.step);
    }

    /* ---- Ticket (aperçu en direct, colonne de droite) ---- */
    function ticket(c) {
      var edit = S.step === 1;
      var lines = c.lines.length ? c.lines.map(function (l) {
        return '<div class="line"><div><b>' + esc(l.p.nom) + '</b> <span class="pu">' + esc(l.p.fmt.split(' · ')[0]) + ' · ' + fcfa(l.p.prix) + '</span></div>' +
          '<div class="st">' + fcfa(l.q * l.p.prix) + '</div>' +
          (edit ? '<div class="ctl">' + DP.S.qty(l.p.id, l.q, l.p.nom) + '<button type="button" class="trash" data-del="' + l.p.id + '" aria-label="Retirer ' + esc(l.p.nom) + '">' + ico('trash') + '</button></div>'
            : '<div class="pu" style="grid-column:1/-1">' + l.q + ' × ' + fcfa(l.p.prix) + '</div>') + '</div>';
      }).join('') : '<div class="empty">Touchez un produit pour l\'ajouter au ticket.</div>';

      var emb = '';
      if (c.cons > 0) {
        emb = '<div class="box" style="margin:10px 0 4px">' +
          '<div class="box-t"><span><b>Casiers vides rendus</b><br><span class="pu" style="font-size:12.5px;color:var(--muted)">' + c.cons + ' casier(s) consigné(s) dans cette vente</span></span>' +
          (edit ? DP.S.qty('vides', S.vides, 'casier vide') : '<b>' + S.vides + '</b>') + '</div>' +
          (c.manq > 0 ? '<div><span class="lbl">' + c.manq + ' casier(s) manquant(s)</span>' +
            (edit ? '<div class="seg" style="margin-top:6px"><button type="button" data-emb="payer" class="' + (S.client.comptoir || S.emb === 'payer' ? 'on' : '') + '">Payer la consigne<small>' + fcfa(c.manq * CONS) + '</small></button>' +
              '<button type="button" data-emb="compte" class="' + (!S.client.comptoir && S.emb === 'compte' ? 'on' : '') + '"' + (S.client.comptoir ? ' disabled title="Pas pour le client comptoir"' : '') + '>Au compte du client<small>' + c.manq + ' casier(s) dû(s)</small></button></div>'
              : '') + '</div>' : '') +
          (c.exces > 0 ? '<span class="pu" style="font-size:12.5px;color:var(--green-d)">' + c.exces + ' vide(s) de plus : enregistrés en « retour de casiers ».</span>' : '') +
          '</div>';
      }

      var pays = '';
      if (S.step >= 2) {
        pays = '<div class="rows" style="margin-top:8px;border-top:1px dashed #CBD4D0;padding-top:6px">' + payLines().map(function (p) {
          return '<div class="row"><span>' + esc(p.mode) + '</span><b>' + fcfa(p.amt) + '</b></div>';
        }).join('') + '</div>';
      }

      return '<div class="paper"><div class="paper-h"><div class="t"><h2>Ticket</h2><span class="meta">' + NUM + '</span><button type="button" class="x paper-x" data-close-paper aria-label="Fermer">' + ico('x') + '</button></div>' +
        '<div class="meta">' + esc(DP.SITE.nom) + ' · ' + DP.S.now() + '</div><div class="meta">Client : <b style="color:var(--ink)">' + esc(S.client.nom) + '</b></div></div>' +
        '<div class="paper-b">' + lines + emb + '</div>' +
        '<div class="paper-f"><div class="rows">' +
        '<div class="row"><span>Produits (' + c.n + ' casier' + (c.n > 1 ? 's' : '') + ')</span><b>' + fcfa(c.sous) + '</b></div>' +
        (c.consDue ? '<div class="row"><span>Consigne ' + c.manq + ' × ' + fcfa(CONS) + '</span><b>' + fcfa(c.consDue) + '</b></div>' : '') +
        (c.auCompte ? '<div class="row"><span>Casiers au compte du client</span><b>' + c.auCompte + '</b></div>' : '') +
        '<div class="row total"><span>Total</span><b>' + fcfa(c.total) + '</b></div></div>' + pays + '</div></div>';
    }

    /* ---- Client : recherche dès 3 caractères, sinon vente au comptoir ---- */
    var CLIENT_COMBO = {
      id: 'cl', label: 'Rechercher un client', min: 3, items: DP.CLIENTS, newLabel: 'Ajouter un client',
      placeholder: 'Nom ou téléphone du client (3 caractères minimum)',
      hint: 'Aucun client choisi = <b>vente au comptoir</b> (ni crédit, ni casiers au compte).',
      skip: function (c) { return c.comptoir; },
      line: function (c) { return { t: c.nom, s: c.type + (c.quartier ? ' · ' + c.quartier : '') + ' · ' + c.tel, tel: c.tel }; },
      onPick: function (c) { S.client = c; save(); render(); },
      onNew: function (q) { newClient(q); }
    };

    /* ---- Étape 1 : produits ---- */
    function step1() {
      var c = S.client;
      return '<div id="cash-banner"></div>' +
        '<section class="box" aria-labelledby="t-cl"><div class="box-t"><b id="t-cl">Client</b></div>' +
        (c.comptoir ? DP.S.comboHtml(CLIENT_COMBO)
          : '<div class="picker"><div class="chosen"><span class="ini">' + esc(c.nom.slice(0, 2).toUpperCase()) + '</span>' +
            '<span><b>' + esc(c.nom) + '</b><span>' + esc(c.type + ' · ' + c.tel) + '</span></span></div>' +
            '<button type="button" class="btn" id="reset-client">' + ico('x') + '<span>Changer</span></button></div>') + '</section>' +
        '<section class="box" aria-labelledby="t-pr"><div class="box-t"><b id="t-pr">Produits</b><span class="pu" style="font-size:12.5px;color:var(--muted)">Un appui = un casier (ou un pack)</span></div>' +
        '<div class="combo-row"><div class="search" style="max-width:none">' + ico('search') + '<label class="sr" for="pq">Rechercher un produit</label><input class="input" id="pq" placeholder="Rechercher ou scanner un code-barres" value="' + esc(S.q) + '"></div>' +
        (canCreate ? '<button type="button" class="btn combo-add" id="new-prod" aria-label="Nouveau produit" title="Nouveau produit">' + ico('plus') + '</button>' : '') + '</div>' +
        DP.S.chipsBox(S.cat) +
        '<div class="tiles" id="tiles"></div></section>';
    }
    function renderTiles() {
      DP.S.chipsSync(S.cat);
      $('#tiles').innerHTML = DP.S.tiles({ q: S.q, cat: S.cat, cart: S.cart,
        price: function (p) { return fcfa(p.prix); },
        sub: function (p) { return p.stock < p.seuil ? '<span class="low">Stock bas : ' + p.stock + '</span>' : '<span>En stock : ' + p.stock + '</span>'; } });
      var empty = $('#tiles .empty');
      if (empty && S.q.trim()) {
        empty.innerHTML = 'Aucun produit ne correspond à « ' + esc(S.q.trim()) + ' ».' + (canCreate
          ? '<button type="button" class="combo-new" data-new-prod style="margin-top:10px">' + ico('plus') + 'Créer le produit « ' + esc(S.q.trim()) + ' »</button>'
          : '<span class="hint" style="display:block;margin-top:4px">Demandez au gérant de l\'ajouter au catalogue.</span>');
      }
    }

    /* ---- Nouveau produit : panneau commun (saisie.js), gérant et plus ---- */
    var canCreate = r !== 'seller';
    function newProduct(prefill) {
      if (!canCreate) { DP.toast('Demandez au gérant d\'ajouter ce produit au catalogue du site.'); return; }
      DP.S.newProduct(prefill, function (p) {
        S.q = ''; var q = $('#pq'); if (q) q.value = '';
        setQty(p.id, 1);
        DP.toast(p.nom + ' créé et ajouté à la vente.');
      });
    }

    /* ---- Étape 2 : paiement ---- */
    /* Paiement sur une seule page : chaque mode a sa ligne et son montant. Un seul mode = une seule
       ligne remplie ; plusieurs modes = plusieurs lignes remplies. « Le reste » met dans la ligne ce
       qui manque. Seules les espèces peuvent dépasser : l'excédent est la monnaie à rendre. */
    var MODES = [['Espèces', 'F', '#E3F3EC', '#0F7B5F'], ['MTN MoMo', 'M', '#FEF6D8', '#8A6100'], ['Moov Money', 'M', '#E7F0FA', '#1D5FA8'], ['À crédit', 'C', '#FBF0DF', '#9A5800']];
    function amt(m) { return parseInt(String(S.pay[m] || '').replace(/\D/g, ''), 10) || 0; }
    function payState() {
      var c = calc(), paid = 0;
      MODES.forEach(function (m) { paid += amt(m[0]); });
      var cash = amt('Espèces'), other = paid - cash, change = Math.max(0, paid - c.total);
      return { total: c.total, paid: paid, cash: cash, other: other, rest: Math.max(0, c.total - paid), change: change,
        over: other > c.total, credit: amt('À crédit') };
    }
    function payLines() {
      var p = payState();
      return MODES.filter(function (m) { return amt(m[0]) > 0; }).map(function (m) {
        return { mode: m[0], amt: m[0] === 'Espèces' ? p.cash - p.change : amt(m[0]) };
      });
    }
    function creditInfo(c, extra) {
      var cl = S.client, after = cl.dette + extra, over = after > cl.plafond;
      return '<div class="rows"><div class="row"><span>Doit déjà</span><b>' + fcfa(cl.dette) + '</b></div><div class="row"><span>Après cette vente</span><b>' + fcfa(after) + '</b></div>' +
        '<div class="row"><span>Plafond autorisé</span><b>' + fcfa(cl.plafond) + '</b></div></div>' +
        (over ? (r === 'manager'
          ? '<div class="banner warn">' + ico('alert') + '<span>Plafond dépassé de ' + fcfa(after - cl.plafond) + '. En tant que gérant, vous pouvez l\'accepter avec un motif.</span></div>' +
            '<div class="field"><label for="motif">Motif du dépassement</label><input class="input" id="motif" value="' + esc(S.motif) + '" placeholder="Obligatoire"></div>'
          : '<div class="banner err">' + ico('alert') + '<span>Plafond dépassé de ' + fcfa(after - cl.plafond) + '. Seul le gérant peut accepter cette vente à crédit.</span></div>') : '');
    }
    /* Deux présentations du paiement, mêmes montants : « Pavé » (touches 7 8 9…, pour tablette et téléphone, pas
       besoin du clavier de l'appareil) et « Clavier » (une ligne par mode, pour ordinateur). Le choix est retenu. */
    function padView() {
      var v = DP.store ? DP.store('dp-tpl-payview') : null;
      try { v = localStorage.getItem('dp-tpl-payview'); } catch (e) { /* rien */ }
      return v === 'pad' || v === 'clavier' ? v : (window.matchMedia && matchMedia('(pointer:coarse)').matches ? 'pad' : 'clavier');
    }
    function step2() {
      var v = padView();
      return '<div class="pp-view"><span>Saisie du paiement</span><div class="seg" role="group" aria-label="Présentation du paiement">' +
        '<button type="button" data-view="pad" class="' + (v === 'pad' ? 'on' : '') + '" aria-pressed="' + (v === 'pad') + '">Pavé numérique</button>' +
        '<button type="button" data-view="clavier" class="' + (v === 'clavier' ? 'on' : '') + '" aria-pressed="' + (v === 'clavier') + '">Clavier</button></div></div>' +
        (v === 'pad' ? stepPad() : step2Clavier());
    }

    /* Paiement au pavé : montant à payer, modes à gauche (touche = mode actif), pavé à droite, « Le reste » et montants rapides. */
    function stepPad() {
      var c = calc(), cl = S.client, p = payState();
      if (!S.pad || (S.pad === 'À crédit' && cl.comptoir)) S.pad = 'Espèces';
      var k = S.pad, v = amt(k), mi = 0;
      MODES.forEach(function (m, i) { if (m[0] === k) mi = i; });
      var modes = MODES.map(function (m) {
        var n = m[0], a = amt(n), dis = n === 'À crédit' && cl.comptoir;
        return '<button type="button" class="pp-mode' + (n === k ? ' on' : '') + (a ? ' has' : '') + '" data-mode="' + n + '"' + (dis ? ' disabled' : '') + ' aria-pressed="' + (n === k) + '">' +
          '<i style="background:' + m[2] + ';color:' + m[3] + '">' + m[1] + '</i><span><b>' + n + '</b><small>' + (dis ? 'Choisissez d\'abord un client' : a ? fcfa(a) : 'Touchez, puis tapez le montant') + '</small></span></button>';
      }).join('');
      var keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '00'].map(function (x) {
        return '<button type="button" class="pp-key' + (x === 'C' ? ' c' : '') + '" data-key="' + x + '"' + (x === 'C' ? ' aria-label="Tout effacer"' : '') + '>' + x + '</button>';
      }).join('') + '<button type="button" class="pp-key back" data-key="⌫" aria-label="Effacer le dernier chiffre">' + ico('back') + '</button>' +
        '<button type="button" class="pp-key rest" data-rest="' + k + '"' + (!p.rest ? ' disabled' : '') + ' title="Mettre dans ce mode ce qui reste à payer"><span>Le reste</span><small>' + fcfa(p.rest) + '</small></button>';
      var quick = '';
      if (k === 'Espèces') {
        var step = c.total < 20000 ? 1000 : 5000, base = Math.max(0, c.total - p.other), q2 = [];
        [Math.ceil(base / step) * step, Math.ceil(base / 10000) * 10000, Math.ceil(base / 10000) * 10000 + 10000, Math.ceil(base / 50000) * 50000].forEach(function (x) { if (x > base && q2.indexOf(x) < 0) q2.push(x); });
        if (base > 0) quick = '<div class="pp-quick">' + ['<button type="button" data-recu="' + base + '">Montant exact</button>'].concat(q2.slice(0, 3).map(function (x) { return '<button type="button" data-recu="' + x + '">' + fcfa(x) + '</button>'; })).join('') + '</div>';
      }
      var cls = 'change', lab, val;
      if (p.over) { cls += ' neg'; lab = 'Trop saisi hors espèces'; val = p.other - c.total; }
      else if (p.rest) { cls += ' neg'; lab = p.paid ? 'Reste à payer' : 'À répartir'; val = p.rest; }
      else if (p.change) { lab = 'Monnaie à rendre'; val = p.change; }
      else { lab = 'Compte juste'; val = 0; }
      var extra = '';
      if ((k === 'MTN MoMo' || k === 'Moov Money') && v) {
        extra = '<div class="field"><label for="ref-' + mi + '">Référence de la transaction ' + k + '</label><input class="input" id="ref-' + mi + '" data-ref="' + k + '" value="' + esc(S.refs[k] || '') + '" placeholder="Ex. 2512041834221" autocomplete="off"><span class="hint">Rapprochée automatiquement avec l\'opérateur.</span></div>';
      }
      if (k === 'À crédit' && v) extra = creditInfo(c, v);
      return '<div class="pp">' +
        '<div class="pp-modes" role="group" aria-label="Mode de paiement">' + modes + '</div>' +
        '<div class="pp-main">' +
          '<div class="pp-top"><div class="pp-due"><span>À payer</span><b>' + fcfa(c.total) + '</b></div>' +
          '<div class="pp-cur"><span>' + k + ' · montant</span><b>' + (v ? fcfa(v).replace(/\s*FCFA$/, '') : '0') + ' <small>FCFA</small></b></div></div>' +
          quick +
          '<div class="pp-keys">' + keys + '</div>' +
          '<div class="' + cls + '" id="change"><span>' + lab + '</span><b>' + fcfa(val) + '</b></div>' +
          (extra ? '<div class="pp-extra">' + extra + '</div>' : '') +
        '</div></div>';
    }

    function step2Clavier() {
      var c = calc(), cl = S.client, p = payState();
      var h = '<div class="pay-amount"><span>À payer</span><b>' + fcfa(c.total) + '</b></div>' +
        '<section class="box"><div class="box-t"><b>Comment le client paie-t-il ?</b><span style="font-size:12.5px;color:var(--muted)">Remplissez une ligne, ou plusieurs si le client partage</span></div><div class="pay-rows">';
      MODES.forEach(function (m) {
        var k = m[0], v = amt(k), dis = k === 'À crédit' && cl.comptoir;
        h += '<div class="pay-row' + (v ? ' on' : '') + (dis ? ' off' : '') + '">' +
          '<label class="nm" for="pay-' + m[1] + MODES.indexOf(m) + '"><i style="background:' + m[2] + ';color:' + m[3] + '">' + m[1] + '</i><span>' + k +
          (dis ? '<small>Choisissez d\'abord un client</small>' : k === 'Espèces' ? '<small>Montant reçu</small>' : '') + '</span></label>' +
          '<span class="amt-wrap"><input class="input amt" id="pay-' + m[1] + MODES.indexOf(m) + '" data-pay="' + k + '" inputmode="numeric" autocomplete="off" placeholder="—" value="' + (v ? fcfa(v).replace(/\s*FCFA$/, '') : '') + '"' + (dis ? ' disabled' : '') + '>' +
          (v ? '<button type="button" class="clr" data-clr="' + k + '" aria-label="Effacer le montant ' + k + '" title="Effacer">' + ico('x') + '</button>' : '') + '</span>' +
          '<button type="button" class="btn sm" data-rest="' + k + '"' + (dis || !p.rest ? ' disabled' : '') + ' title="Mettre dans cette ligne ce qui reste à payer">Le reste</button>';
        if (k === 'Espèces' && !dis) {
          var quick = [], step = c.total < 20000 ? 1000 : 5000, base = Math.max(0, c.total - p.other);
          [Math.ceil(base / step) * step, Math.ceil(base / 10000) * 10000, Math.ceil(base / 10000) * 10000 + 10000, Math.ceil(base / 50000) * 50000].forEach(function (x) { if (x > base && quick.indexOf(x) < 0) quick.push(x); });
          if (base > 0) h += '<div class="more quick">' + ['<button type="button" data-recu="' + base + '">Montant exact</button>'].concat(quick.slice(0, 3).map(function (x) { return '<button type="button" data-recu="' + x + '">' + fcfa(x) + '</button>'; })).join('') + '</div>';
        }
        if ((k === 'MTN MoMo' || k === 'Moov Money') && v) {
          h += '<div class="more field"><label for="ref-' + MODES.indexOf(m) + '">Référence de la transaction ' + k + '</label><input class="input" id="ref-' + MODES.indexOf(m) + '" data-ref="' + k + '" value="' + esc(S.refs[k] || '') + '" placeholder="Ex. 2512041834221" autocomplete="off">' +
            '<span class="hint">Rapprochée automatiquement avec l\'opérateur.</span></div>';
        }
        if (k === 'À crédit' && v) h += '<div class="more">' + creditInfo(c, v) + '</div>';
        h += '</div>';
      });
      h += '</div>';
      var cls = 'change', lab, val;
      if (p.over) { cls += ' neg'; lab = 'Trop saisi hors espèces'; val = p.other - c.total; }
      else if (p.rest) { cls += ' neg'; lab = p.paid ? 'Reste à payer' : 'À répartir'; val = p.rest; }
      else if (p.change) { lab = 'Monnaie à rendre'; val = p.change; }
      else { lab = 'Compte juste'; val = 0; }
      h += '<div class="' + cls + '" id="change"><span>' + lab + '</span><b>' + fcfa(val) + '</b></div></section>';
      return h;
    }
    function canPay() {
      var cl = S.client, p = payState();
      if (r === 'seller' && !DP.cashOpen()) return false;
      if (!p.paid || p.rest || p.over) return false;
      var refsOk = ['MTN MoMo', 'Moov Money'].every(function (k) { return !amt(k) || String(S.refs[k] || '').trim().length >= 4; });
      var creditOk = !p.credit || (!cl.comptoir && (cl.dette + p.credit <= cl.plafond || (r === 'manager' && S.motif.trim().length >= 5)));
      return refsOk && creditOk;
    }

    /* ---- Étape 3 : terminé ---- */
    function step3() {
      var c = calc(), change = payState().change;
      return '<div class="done"><div class="ok">' + ico('check') + '</div><h2>Vente ' + NUM + ' enregistrée</h2>' +
        '<p>' + esc(S.client.nom) + ' · ' + c.n + ' casier(s) · <b>' + fcfa(c.total) + '</b> · ' + esc(payLines().map(function (l) { return l.mode; }).join(' + ')) + '</p>' +
        (change > 0 ? '<div class="change" style="width:100%"><span>Monnaie à rendre</span><b>' + fcfa(change) + '</b></div>' : '') +
        '<p>Le stock est mis à jour' + (S.client.comptoir ? '' : ' et le compte du client aussi') + '.</p>' +
        '<div class="acts"><button type="button" class="btn big" data-soon="Imprimer le ticket">' + ico('print') + 'Imprimer le ticket</button>' +
        '<button type="button" class="btn big" data-soon="Envoyer le ticket par WhatsApp">' + ico('send') + 'Envoyer par WhatsApp</button>' +
        '<a class="btn pri big" href="nouvelle-vente.html">' + ico('plus') + 'Nouvelle vente</a><a class="btn big" href="ventes.html">' + ico('back') + 'Retour aux ventes</a></div></div>';
    }

    /* ---- Barre du bas ---- */
    function bottom(c) {
      var bb = $('#bb');
      $('.bottombar').hidden = S.step === 3;
      if (S.step === 1) {
        bb.innerHTML = '<div class="tot"><span>Total</span><b>' + fcfa(c.total) + '</b></div>' +
          '<button type="button" class="btn see" id="see">' + ico('receipt') + 'Ticket (' + c.n + ')</button><span class="spacer"></span>' +
          (c.n ? '<button type="button" class="btn" id="park" title="Mettre ce panier de côté pour servir un autre client">' + ico('pause') + 'Mettre en attente</button><button type="button" class="btn ghost" id="clear">Vider</button>' : '') +
          '<button type="button" class="btn pri big" id="next"' + (c.n ? '' : ' disabled') + '>Continuer : paiement</button>';
      } else if (S.step === 2) {
        bb.innerHTML = '<button type="button" class="btn big" id="prev">' + ico('back') + '<span>Retour</span></button>' +
          '<button type="button" class="btn see" id="see">' + ico('receipt') + 'Ticket</button><span class="spacer"></span>' +
          '<div class="tot" style="text-align:right"><span>À payer</span><b>' + fcfa(c.total) + '</b></div>' +
          '<button type="button" class="btn pri big" id="validate"' + (canPay() ? '' : ' disabled') + '>' + ico('check') + 'Valider la vente</button>';
      }
    }

    /* ---- Rendu ---- */
    function render(keepMain) {
      var c = calc();
      top();
      if (!keepMain) {
        $('#ed-main').innerHTML = (S.step < 3 ? pageTitle() : '') + (S.step === 1 ? step1() : S.step === 2 ? step2() : step3());
        if (S.step === 1) { renderTiles(); DP.S.comboInit(CLIENT_COMBO); cashBanner($('#cash-banner'), function () { bottom(calc()); }); }
      }
      if (S.step === 1 && keepMain) renderTiles();
      $('#ed-side').innerHTML = ticket(c);
      $('#ed-side').hidden = false;
      bottom(c);
    }

    // Titre de l'écran, juste au-dessus de la première section, avec l'état du brouillon
    function pageTitle() {
      return '<div class="ed-title"><h1>Nouvelle vente</h1><span class="saved" id="saved">' + ico('save') + 'Brouillon gardé sur l\'appareil</span></div>';
    }

    /* ---- Événements ---- */
    document.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-add]'))) { add(b.getAttribute('data-add'), 1); }
      else if ((b = t.closest('[data-inc]'))) { var id = b.getAttribute('data-inc'); setQty(id, (id === 'vides' ? S.vides : S.cart[id] || 0) + 1); }
      else if ((b = t.closest('[data-dec]'))) { var id2 = b.getAttribute('data-dec'); setQty(id2, (id2 === 'vides' ? S.vides : S.cart[id2] || 0) - 1); }
      else if ((b = t.closest('[data-del]'))) { setQty(b.getAttribute('data-del'), 0); }
      else if ((b = t.closest('[data-cat]'))) { S.cat = b.getAttribute('data-cat'); renderTiles(); }
      else if ((b = t.closest('[data-emb]'))) { S.emb = b.getAttribute('data-emb'); save(); render(true); }
      else if ((b = t.closest('[data-view]'))) { try { localStorage.setItem('dp-tpl-payview', b.getAttribute('data-view')); } catch (x) { /* rien */ } render(); }
      else if ((b = t.closest('[data-mode]'))) { S.pad = b.getAttribute('data-mode'); render(); }
      else if ((b = t.closest('[data-key]'))) {
        var kk = S.pad || 'Espèces', cur = String(S.pay[kk] || ''), key = b.getAttribute('data-key');
        if (key === 'C') cur = '';
        else if (key === '⌫') cur = cur.slice(0, -1);
        else if (cur.length < 9 && !(key === '00' && !cur)) cur = (cur === '0' ? '' : cur) + key;
        S.pay[kk] = cur; render();
      }
      else if ((b = t.closest('[data-recu]'))) { S.pay['Espèces'] = b.getAttribute('data-recu'); render(); }
      else if ((b = t.closest('[data-clr]'))) {
        var kc = b.getAttribute('data-clr'); S.pay[kc] = '';
        render(); var fi = document.querySelector('[data-pay="' + kc + '"]'); if (fi) fi.focus();
      }
      else if ((b = t.closest('[data-rest]'))) { var k = b.getAttribute('data-rest'); S.pay[k] = String(amt(k) + payState().rest); render(); }
      else if (t.closest('#new-prod') || t.closest('[data-new-prod]')) newProduct(S.q.trim());
      else if (t.closest('#reset-client')) { S.client = DP.CLIENTS[0]; S.emb = 'payer'; save(); render(); }
      else if (t.closest('#park')) { park(); }
      else if (t.closest('#wait-open')) { openWait(); }
      else if (t.closest('#clear')) { S.cart = {}; S.order = []; S.vides = 0; save(); render(); }
      else if (t.closest('#see')) { $('#ed-side').classList.add('open'); }
      else if (t.closest('[data-close-paper]')) { $('#ed-side').classList.remove('open'); }
      else if (t.closest('#ed-side') && t.id === 'ed-side') { $('#ed-side').classList.remove('open'); }
      else if (t.closest('#next')) {
        if (r === 'seller' && !DP.cashOpen()) { openCash(function () { S.step = 2; render(); }); return; }
        S.step = 2; render(); window.scrollTo(0, 0);
      }
      else if (t.closest('#prev')) { S.step = 1; render(); }
      else if (t.closest('#validate')) {
        if (!canPay()) return;
        var ab = $('#validate'); ab.disabled = true; ab.innerHTML = 'Enregistrement…';
        setTimeout(function () { DP.S.dropDraft(KEY); S.step = 3; render(); window.scrollTo(0, 0); }, 500);
      }
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'pq') { S.q = t.value; renderTiles(); }
      else if (t.matches('[data-set]')) { var v = parseInt(t.value, 10); if (!isNaN(v)) { var id = t.getAttribute('data-set'); clearTimeout(t._t); t._t = setTimeout(function () { setQty(id, v); }, 400); } }
      else if (t.matches('[data-pay]')) {
        // garde le curseur dans le champ pendant que les totaux se mettent à jour
        var k2 = t.getAttribute('data-pay'), pos = t.selectionStart, before = t.value.length;
        S.pay[k2] = t.value.replace(/\D/g, '');
        render();
        var n = document.querySelector('[data-pay="' + k2 + '"]');
        if (n) { n.focus(); var p2 = Math.max(0, pos + n.value.length - before); try { n.setSelectionRange(p2, p2); } catch (x) { /* rien */ } }
      }
      else if (t.matches('[data-ref]')) { S.refs[t.getAttribute('data-ref')] = t.value; bottom(calc()); }
      else if (t.id === 'motif') { S.motif = t.value; bottom(calc()); }
    });
    document.addEventListener('change', function (e) {
    });

    /* ---- Créer un client (le texte saisi pré-remplit le nom ou le téléphone) ---- */
    function newClient(prefill) {
      prefill = prefill || '';
      var isTel = prefill.replace(/[\s.+-]/g, '').length >= 3 && /^[\d\s.+-]+$/.test(prefill);
      var d = DP.openDrawer('Nouveau client',
        '<div class="field"><label for="nc-nom">Nom du client *</label><input class="input" id="nc-nom" value="' + esc(isTel ? '' : prefill) + '" placeholder="Ex. Maquis La Joie"></div>' +
        '<div class="field"><label for="nc-tel">Téléphone *</label><div class="phone"><span>🇧🇯 +229</span><input class="input" id="nc-tel" inputmode="tel" value="' + esc(isTel ? prefill : '') + '" placeholder="01 97 00 00 00"></div>' +
        '<span class="hint" id="nc-hint">Le numéro sert à retrouver le client et à lui envoyer son ticket.</span></div>' +
        '<div class="field"><label for="nc-type">Type</label><select class="input" id="nc-type"><option>Maquis</option><option>Bar</option><option>Hôtel</option><option>Buvette</option><option>Boutique</option><option>Événementiel</option><option>Particulier</option><option>Autre</option></select></div>' +
        '<div class="field"><label for="nc-q">Quartier</label><input class="input" id="nc-q" placeholder="Facultatif"></div>' +
        (r === 'seller' ? '<div class="banner info">' + ico('info') + '<span>Un client créé par le caissier n\'a pas de crédit : le gérant fixera son plafond.</span></div>' : ''),
        '<button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn pri" id="nc-ok">' + ico('check') + 'Enregistrer</button>');
      var tel = $('#nc-tel', d), hint = $('#nc-hint', d), dup = null;
      tel.addEventListener('input', function () {
        var digits = tel.value.replace(/\D/g, '');
        dup = DP.CLIENTS.filter(function (c) { return c.tel && c.tel.replace(/\D/g, '').slice(-10) === digits; })[0] || null;
        hint.innerHTML = dup ? '<span class="banner warn" style="padding:8px 10px">' + ico('alert') + '<span>Ce client existe déjà : <b>' + esc(dup.nom) + '</b>. <button type="button" class="link" id="nc-use">Le choisir</button></span></span>' : 'Le numéro sert à retrouver le client et à lui envoyer son ticket.';
        var u = $('#nc-use', d); if (u) u.addEventListener('click', function () { S.client = dup; DP.closeDrawer(); save(); render(); });
      });
      if (isTel) tel.dispatchEvent(new Event('input'));
      setTimeout(function () { (isTel || !prefill ? $('#nc-nom', d) : tel).focus(); }, 50);
      $('#nc-ok', d).addEventListener('click', function () {
        var nom = $('#nc-nom', d).value.trim();
        if (nom.length < 2 || tel.value.replace(/\D/g, '').length < 8) { DP.toast('Le nom et le téléphone sont obligatoires.'); return; }
        if (dup) { DP.toast('Ce numéro appartient déjà à ' + dup.nom + '.'); return; }
        var c = { id: Date.now(), nom: nom, type: $('#nc-type', d).value, tel: '+229 ' + tel.value, dette: 0, plafond: r === 'seller' ? 0 : 300000 };
        DP.CLIENTS.push(c); S.client = c; DP.closeDrawer(); save(); render(); DP.toast('Client ' + nom + ' créé.');
      });
    }

    if (!DP.checkAccess()) return;
    render();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var p = document.body.getAttribute('data-page');
    if (p === 'ventes-liste') { if (DP.checkAccess()) liste(); }
    else if (p === 'vente-nouvelle') nouvelle();
  });
})();
