/**
 * ASSISTENT D'ENTRADA DE DADES DEL CENTRE — Backend (Google Apps Script)
 *
 * Com instal·lar-ho:
 *   1. Crea un Google Sheets nou (buit) i obre Extensions > Apps Script.
 *   2. Enganxa aquest fitxer com a "Code" i el fitxer HTML com a "Index".
 *   3. Implementar > Nova implementació > Aplicació web. Obre la URL.
 * Les pestanyes de dades es creen soles la primera vegada que s'obre l'aplicació.
 */

const CONFIG = {
  SPREADSHEET_ID: ''   // buit = el full de càlcul des d'on has creat l'script
};

const PERIODES = ['Curs', 'T1', 'T2', 'T3'];
const ABASTS = ['nivell', 'curs', 'alguns', 'subconjunt', 'minim', 'cap'];
const ALFABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NIVELLS_DIRECCIO = ['Cap', 'Equip directiu', 'Director'];
const MODES_SESSIO = ['Cap', 'Preferible', 'Obligatori'];
const TIPUS_FRANJA = ['Classe', 'Pati', 'Dinar'];
const ETAPES_DOCENT = ['ESO/Batxillerat', 'Infantil/Primària'];   // secundària o primària/infantil: no hi ha docents creuats
// Les guàrdies només existeixen a aquestes etapes; un docent per hora serveix per a tot el conjunt
const ETAPES_GUARDIA = ['ESO', 'Batxillerat'];

const FULLS = {
  Nivells:         ['Etapa', 'Nivell', 'Prefix', 'Codi_nivell', 'Grups_minims', 'Subconjunts'],
  Docents:         ['Codi', 'Nom', 'Jornada', 'Direccio', 'Notes', 'Tutor', 'Carrecs', 'Email', 'Etapa_docent'],
  Tipus_activitat: ['Tipus', 'Lectiva', 'Requereix_grup'],
  Activitats:      ['Id', 'Nom', 'Tipus', 'Abast', 'Destinataris', 'Unitat', 'Unitats', 'Hores_setmana',
                    'Min_docents', 'Hores_separables', 'Max_per_dia', 'Periode', 'Hores_docent_necessaries', 'Notes',
                    'Es_bloc', 'Bloc', 'Sessio_mode', 'Sessio_hores'],
  Assignacions:    ['Id_activitat', 'Docent', 'Hores', 'Periode', 'Grup'],
  Vincles:         ['Id', 'Activitat_A', 'Activitat_B', 'Tipus', 'Notes'],
  Dedicacions:     ['Concepte', 'Hores', 'Notes'],
  Franges:         ['Etapa', 'Dia', 'Inici_min', 'Fi_min', 'Tipus', 'Minuts_docent', 'Docents_guardia'],
  Desdoblaments:   ['Id', 'Nom', 'Grup', 'Activitats', 'Cicles', 'Franges', 'Notes'],
  Restriccions:    ['Id', 'Aplica_a', 'Objecte', 'Tipus', 'Dies', 'Inici_min', 'Fi_min', 'Valor', 'Descripcio', 'Nivell', 'Pes', 'Origen', 'Estat'],
  Formularis:      ['Docent', 'Token', 'Estat', 'Enviat_ms', 'Respost_ms', 'Nivells_preferits', 'Nivells_evitar', 'Tutoria', 'Comentaris'],
  Admins:          ['Email'],
  Configuracio:    ['Clau', 'Valor'],
  Horaris_motor:   ['Activitat', 'Nom', 'Dia', 'Inici', 'Fi', 'Minim', 'Unitats', 'Docents', 'Reduccio'],
  Incidencies_motor: ['Prioritat', 'Tipus', 'Aplica', 'Objecte', 'Detall', 'Nivell'],
  Parametres:      ['Clau', 'Valor', 'Notes'],
  Normativa:       ['Familia', 'Etapes', 'Hores_lectives_jornada_completa', 'Hores_presencials_jornada_completa', 'Notes'],
  Historial:       ['Data', 'Usuari', 'Accio', 'Detall']
};

// Valors per defecte (editables). "Lectiva" és una suposició: ajusta-ho segons el vostre conveni.
const DEFECTES = {
  Tipus_activitat: [
    ['Classe', 'Sí', 'Sí'], ['Tutoria', 'Sí', 'Sí'], ['Projecte', 'Sí', 'Sí'], ['Desdoblament', 'Sí', 'Sí'],
    ['Guàrdia', 'No', 'No'], ['Guàrdia de pati', 'No', 'No'], ['Reunió', 'No', 'No'], ['Coordinació', 'No', 'No'],
    ['Permanència', 'No', 'No'], ['Atenció famílies', 'No', 'No']
  ],
  Parametres: [
    ['Guardia_aula_docents', 1, "Docents de guàrdia per hora, per a tota l'ESO i el Batxillerat (conjunt)"]
  ],
  Dedicacions: [
    ['Tutor', 1, 'Hores lectives de dedicació per a cada docent que és tutor'],
    ['Carrec', 1, 'Hores per cada càrrec (coordinació, departament...)'],
    ['Equip directiu', 7, "Hores per a un membre de l'equip directiu"],
    ['Director', 12, 'Hores per al director/a (substitueix les d\'equip directiu)']
  ],
  Normativa: [
    ['Infantil/Primària', 'Infantil,Primària', '', '', 'Omple les hores segons la normativa que us aplica'],
    ['ESO/Batxillerat', 'ESO,Batxillerat', '', '', 'Omple les hores segons la normativa que us aplica']
  ]
};

/* ============================================================
 *  WEB APP
 * ============================================================ */
function doGet(e) {
  assegurarFulls_();
  const token = e && e.parameter && e.parameter.f;
  if (token) {
    // Formulari personal de desiderates (només amb l'enllaç que rep cada docent)
    if (!/^[0-9a-f-]{36}$/i.test(token) || !formularisBrut_().some(function (f) { return f.Token === token; })) {
      return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;padding:2rem">Aquest enllaç no és vàlid o ha caducat. Contacta amb el cap d\'estudis.</p>').setTitle('Enllaç no vàlid');
    }
    let html;
    try { html = HtmlService.createHtmlOutputFromFile('Formulari').getContent().split('%%TOKEN%%').join(token); }
    catch (err) {
      return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;padding:2rem">Falta el fitxer «Formulari» a Apps Script. ' +
        "Crea un fitxer HTML anomenat exactament Formulari amb el contingut de Dades_Formulari.html i redesplega l'aplicació.</p>").setTitle('Falta el formulari');
    }
    return HtmlService.createHtmlOutput(html).setTitle('Desiderates horàries')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  if (!esAdmin_()) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;padding:2rem">Accés restringit: només els administradors poden obrir aquesta pàgina. ' +
      'Si ets administrador, comprova que l\'aplicació està desplegada per a usuaris amb compte Google del teu domini.</p>').setTitle('Accés restringit');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Dades del centre')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ============================================================
 *  ENLLAÇ DEL FORMULARI
 *  El correu porta la URL pública de la web app (…/exec). Pot quedar guardada a la pestanya Configuracio;
 *  si no, s'usa la URL de la implementació des de la qual s'executa l'aplicació.
 * ============================================================ */
function configuracio_(clau) {
  const f = obrirSS_().getSheetByName('Configuracio');
  if (!f || f.getLastRow() < 2) return '';
  const fila = f.getRange(2, 1, f.getLastRow() - 1, 2).getValues().filter(function (r) { return net_(r[0]) === clau; })[0];
  return fila ? net_(fila[1]) : '';
}
function urlFormulari_() {
  const guardada = configuracio_('URL_formulari');
  if (guardada) return guardada;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}
function desarUrlFormulari(url) {
  return operacio_('Desa URL del formulari', url, function () {
    const u = net_(url);
    if (u && !/^https:\/\/script\.google\.com\/(a\/[^\/]+\/)?macros\/s\/[^\/]+\/exec(\?.*)?$/.test(u)) {
      throw new Error('La URL ha de ser la de la aplicació web publicada, del tipus https://script.google.com/macros/s/…/exec');
    }
    const f = obrirSS_().getSheetByName('Configuracio');
    const files = f.getLastRow() > 1 ? f.getRange(2, 1, f.getLastRow() - 1, 2).getValues().filter(function (r) { return net_(r[0]) !== 'URL_formulari'; }) : [];
    files.push(['URL_formulari', u]);
    f.getRange(2, 1, Math.max(files.length, 1), 2).clearContent();
    f.getRange(2, 1, files.length, 2).setValues(files);
  });
}
/** Diagnòstic per saber per què un enllaç no obre: URL, fitxer Formulari i correu d'accés. */
function formulariDisponible_() {
  try { HtmlService.createHtmlOutputFromFile('Formulari'); return true; } catch (e) { return false; }
}
function diagnosticarFormulari() {
  let fitxer = true, motiu = '';
  try { HtmlService.createHtmlOutputFromFile('Formulari'); } catch (e) { fitxer = false; motiu = e.message; }
  const url = urlFormulari_();
  return { url: url, urlGuardada: !!configuracio_('URL_formulari'), fitxerFormulari: fitxer, motiuFitxer: motiu,
           exemple: url ? url + '?f=EXEMPLE' : '' };
}

function carregar() {
  assegurarFulls_();
  exigirAdmin_();
  return estat_();
}

/* ============================================================
 *  ACCIONS (cada una retorna l'estat complet actualitzat)
 * ============================================================ */
function desarNivell(n) {
  return operacio_('Desa nivell', n && n.Nivell, function () {
    const nou = {
      Etapa: net_(n.Etapa), Nivell: net_(n.Nivell), Prefix: net_(n.Prefix), Codi_nivell: net_(n.Codi_nivell),
      Grups_minims: Number(n.Grups_minims), Subconjunts: Number(n.Subconjunts || 0)
    };
    if (!nou.Etapa || !nou.Nivell || !nou.Prefix || !nou.Codi_nivell) throw new Error("Cal omplir etapa, nivell, prefix i codi del nivell.");
    if (!(nou.Grups_minims >= 1 && nou.Grups_minims <= 26) || nou.Grups_minims % 1 !== 0) throw new Error('Els grups mínims han de ser un número entre 1 i 26.');
    if (nou.Subconjunts < 0 || nou.Subconjunts > nou.Grups_minims || nou.Subconjunts % 1 !== 0) throw new Error('Els subconjunts no poden ser més que els grups mínims.');

    const original = net_(n.Original);
    let nivells = nivells_();
    if (nivells.some(function (x) { return x.Codi_nivell === nou.Codi_nivell && x.Codi_nivell !== original; })) {
      throw new Error('Ja existeix un nivell amb el codi ' + nou.Codi_nivell + '. Canvia el prefix o el codi del nivell.');
    }
    nivells = nivells.filter(function (x) { return x.Codi_nivell !== original; });
    nivells.push(nou);
    comprovarNivells_(nivells);
    escriure_('Nivells', nivells);
  });
}

function eliminarNivell(codi) {
  return operacio_('Elimina nivell', codi, function () {
    const nivells = nivells_().filter(function (x) { return x.Codi_nivell !== net_(codi); });
    comprovarNivells_(nivells);
    escriure_('Nivells', nivells);
  });
}

function desarDocent(d) {
  return operacio_('Desa docent', d && d.Codi, function () {
    const dir = d.Direccio === true ? 'Equip directiu' : (!d.Direccio ? 'Cap' : String(d.Direccio));
    if (NIVELLS_DIRECCIO.indexOf(dir) < 0) throw new Error('El càrrec de direcció ha de ser Cap, Equip directiu o Director.');
    const carrecs = d.Carrecs === '' || d.Carrecs == null ? 0 : Number(d.Carrecs);
    if (!(carrecs >= 0) || carrecs % 1 !== 0) throw new Error('El nombre de càrrecs ha de ser un número enter (0, 1, 2...).');
    const email = net_(d.Email).toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('El correu «' + email + '» no és vàlid.');
    const etapaDoc = net_(d.Etapa_docent);
    if (etapaDoc && ETAPES_DOCENT.indexOf(etapaDoc) < 0) throw new Error("El docent ha de ser de secundària (ESO/Batxillerat) o de primària/infantil.");
    const nou = {
      Codi: net_(d.Codi), Nom: net_(d.Nom), Jornada: parseJornada_(d.Jornada),
      Direccio: dir, Notes: net_(d.Notes), Tutor: d.Tutor === true, Carrecs: carrecs, Email: email, Etapa_docent: etapaDoc
    };
    if (!nou.Codi) throw new Error('El docent necessita un codi.');
    if (!(nou.Jornada > 0 && nou.Jornada <= 1)) throw new Error('La jornada ha de ser entre 0 i 1 (ex. 1, 1/2, 2/3).');
    const original = net_(d.Original) || nou.Codi;
    let docents = docents_();
    if (nou.Codi !== original && docents.some(function (x) { return x.Codi === nou.Codi; })) throw new Error('Ja existeix un docent amb el codi ' + nou.Codi + '.');
    const repetit = email && docents.filter(function (x) { return x.Email === email && x.Codi !== original; })[0];
    if (repetit) throw new Error('El correu ' + email + ' ja el té el docent ' + repetit.Codi + '.');
    docents = docents.filter(function (x) { return x.Codi !== original; });
    docents.push(nou);
    escriure_('Docents', docents);
    if (nou.Codi !== original) {
      escriure_('Assignacions', assignacions_().map(function (a) { if (a.Docent === original) a.Docent = nou.Codi; return a; }));
      escriure_('Restriccions', restriccions_().map(function (r) { if (r.Aplica_a === 'Docent' && r.Objecte === original) r.Objecte = nou.Codi; return r; }));
      escriure_('Formularis', formularisBrut_().map(function (f) { if (f.Docent === original) f.Docent = nou.Codi; return f; }));
    }
  });
}

function eliminarDocent(codi) {
  return operacio_('Elimina docent', codi, function () {
    const c = net_(codi);
    escriure_('Docents', docents_().filter(function (x) { return x.Codi !== c; }));
    escriure_('Assignacions', assignacions_().filter(function (a) { return a.Docent !== c; }));
    escriure_('Restriccions', restriccions_().filter(function (r) { return !(r.Aplica_a === 'Docent' && r.Objecte === c); }));
    escriure_('Formularis', formularisBrut_().filter(function (f) { return f.Docent !== c; }));
  });
}

/** Afegeix molts docents de cop. Cada línia: CODI  <tab o ;>  Nom  <tab o ;>  correu (opcional) */
function importarDocents(text) {
  return operacio_('Importa docents', '', function () {
    const docents = docents_();
    const existents = {}, correus = {};
    docents.forEach(function (d) { existents[d.Codi] = true; if (d.Email) correus[d.Email] = true; });
    String(text || '').split(/\r?\n/).forEach(function (linia) {
      const l = linia.trim();
      if (!l) return;
      let parts;
      if (l.indexOf('\t') >= 0) parts = l.split('\t');
      else if (l.indexOf(';') >= 0) parts = l.split(';');
      else if (l.indexOf(',') >= 0) { const i = l.indexOf(','); parts = [l.slice(0, i), l.slice(i + 1)]; }
      else parts = [l];
      const codi = net_(parts[0]);
      if (!codi || existents[codi]) return;
      existents[codi] = true;
      const c3 = net_(parts[2]).toLowerCase();
      const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c3) && !correus[c3] ? c3 : '';
      if (email) correus[email] = true;
      docents.push({ Codi: codi, Nom: net_(parts[1]), Jornada: 1, Direccio: 'Cap', Notes: '', Tutor: false, Carrecs: 0, Email: email });
    });
    escriure_('Docents', docents);
  });
}

/** files: [{Concepte, Hores}] — hores de dedicació lectiva per rol (Tutor, Carrec, Equip directiu, Director) */
function desarDedicacions(files) {
  return operacio_('Desa dedicacions', '', function () {
    const actual = dedicacions_();
    (files || []).forEach(function (f) {
      const fila = actual.filter(function (x) { return x.Concepte === f.Concepte; })[0];
      if (!fila) return;
      const h = Number(f.Hores);
      if (!(h >= 0)) throw new Error('Les hores de «' + f.Concepte + '» han de ser un número.');
      fila.Hores = h;
    });
    escriure_('Dedicacions', actual);
  });
}

function desarTipus(t) {
  return operacio_('Desa tipus', t && t.Tipus, function () {
    const nom = net_(t.Tipus);
    if (!nom) throw new Error("Posa un nom al tipus d'activitat.");
    const tipus = tipus_().filter(function (x) { return x.Tipus !== nom; });
    tipus.push({ Tipus: nom, Lectiva: t.Lectiva ? 'Sí' : 'No', Requereix_grup: t.Requereix_grup ? 'Sí' : 'No' });
    escriure_('Tipus_activitat', tipus.map(function (x) {
      return { Tipus: x.Tipus, Lectiva: x.Lectiva === true ? 'Sí' : (x.Lectiva === false ? 'No' : x.Lectiva),
               Requereix_grup: x.Requereix_grup === true ? 'Sí' : (x.Requereix_grup === false ? 'No' : x.Requereix_grup) };
    }));
  });
}

function eliminarTipus(nom) {
  return operacio_('Elimina tipus', nom, function () {
    if (activitats_().some(function (a) { return a.Tipus === nom; })) throw new Error("Hi ha activitats d'aquest tipus. Elimina-les o canvia'ls el tipus primer.");
    escriure_('Tipus_activitat', tipus_().filter(function (x) { return x.Tipus !== nom; }).map(function (x) {
      return { Tipus: x.Tipus, Lectiva: x.Lectiva ? 'Sí' : 'No', Requereix_grup: x.Requereix_grup ? 'Sí' : 'No' };
    }));
  });
}

function desarActivitat(a) {
  return operacio_('Desa activitat', a && a.Nom, function () {
    const ctx = ctx_();
    const nova = normalitzarActivitat_(a, ctx);
    let llista = activitats_();
    if (nova.Id) {
      const existent = llista.filter(function (x) { return x.Id === nova.Id; })[0];
      if (!existent) throw new Error("No existeix l'activitat " + nova.Id + '.');
      if (existent.Es_bloc || existent.Bloc) throw new Error("Aquesta activitat forma part d'un bloc: edita-la des del bloc.");
      comprovarAssignacionsGrup_(nova, ctx);
      llista = llista.map(function (x) { return x.Id === nova.Id ? nova : x; });
    } else {
      nova.Id = idSeguent_('A', llista.map(function (x) { return x.Id; }));
      llista.push(nova);
    }
    escriure_('Activitats', llista.map(aFila_));
  });
}

function eliminarActivitat(id) {
  return operacio_('Elimina activitat', id, function () {
    const llista = activitats_();
    const act = llista.filter(function (x) { return x.Id === id; })[0];
    const dd = desdoblaments_().filter(function (x) { return x.Activitats.indexOf(id) >= 0; })[0];
    if (dd) throw new Error("Aquesta activitat forma part del desdoblament «" + dd.Nom + "». Elimina el desdoblament primer.");
    // si és un bloc, s'eliminen també les seves matèries
    const ids = [id].concat(act && act.Es_bloc ? llista.filter(function (x) { return x.Bloc === id; }).map(function (x) { return x.Id; }) : []);
    escriure_('Activitats', llista.filter(function (x) { return ids.indexOf(x.Id) < 0; }).map(aFila_));
    escriure_('Assignacions', assignacions_().filter(function (x) { return ids.indexOf(x.Id_activitat) < 0; }));
    escriure_('Vincles', vincles_().filter(function (v) { return ids.indexOf(v.Activitat_A) < 0 && ids.indexOf(v.Activitat_B) < 0; }));
  });
}

/**
 * BLOC D'ACTIVITATS (ex. una tanda de modalitat de Batxillerat).
 * Els alumnes hi fan Hores_setmana hores; dins del bloc hi ha diverses matèries (cada una amb el seu docent)
 * que NO fan totes les hores (els alumnes tenen hores de treball autònom), però entre totes han de cobrir
 * totes les hores del bloc, amb com a mínim Min_docents docents a cada hora.
 */
function desarBloc(b) {
  return operacio_('Desa bloc', b && b.Nom, function () {
    const ctx = ctx_();
    const nou = normalitzarActivitat_(Object.assign({}, b, { Tipus: 'Classe', Hores_separables: 0, Min_docents: b.Min_docents || 1 }), ctx);
    if (nou.Abast === 'cap' || nou.Abast === 'nivell' || nou.Unitats !== 1) {
      throw new Error("Un bloc va dirigit a un sol grup d'alumnes (un curs, uns quants grups barrejats, un subconjunt o un mínim).");
    }
    nou.Es_bloc = true;
    nou.Hores_docent_necessaries = 0;   // les hores de docent les aporten les matèries del bloc
    const llista = activitats_();
    if (nou.Id) {
      const ex = llista.filter(function (x) { return x.Id === nou.Id; })[0];
      if (!ex || !ex.Es_bloc) throw new Error("No existeix el bloc " + nou.Id + '.');
    } else {
      nou.Id = idSeguent_('A', llista.map(function (x) { return x.Id; }));
      llista.push(nou);
    }
    llista.filter(function (x) { return x.Bloc === nou.Id; }).forEach(function (m) {
      if (m.Hores_setmana > nou.Hores_setmana) throw new Error('«' + m.Nom + '» fa ' + m.Hores_setmana + ' h i el bloc només en té ' + nou.Hores_setmana + '.');
    });
    escriure_('Activitats', llista.map(function (x) {
      if (x.Id === nou.Id) return aFila_(nou);
      if (x.Bloc === nou.Id) {   // les matèries hereten grup i trimestre del bloc
        return aFila_(Object.assign({}, x, { Abast: nou.Abast, Destinataris: nou.Destinataris, Dest: nou.Destinataris ? nou.Destinataris.split(',') : [],
                                              Unitat: nou.Unitat, Unitats: 1, Periode: nou.Periode, Tipus: nou.Tipus }));
      }
      return aFila_(x);
    }));
  });
}

/** Matèria dins d'un bloc: {Id?, Bloc, Nom, Hores_setmana (hores de docent), Min_docents?, Notes?} */
function desarMembre(m) {
  return operacio_('Desa matèria del bloc', m && m.Nom, function () {
    const llista = activitats_();
    const pare = llista.filter(function (x) { return x.Id === net_(m.Bloc) && x.Es_bloc; })[0];
    if (!pare) throw new Error('El bloc no existeix.');
    const nom = net_(m.Nom);
    if (!nom) throw new Error('Posa un nom a la matèria.');
    const hores = Number(m.Hores_setmana);
    if (!(hores > 0)) throw new Error('Indica les hores que fa el docent (un número major que 0).');
    if (hores > pare.Hores_setmana) throw new Error('Una matèria no pot fer més hores (' + hores + ') que el bloc (' + pare.Hores_setmana + ' h).');
    const min = m.Min_docents === '' || m.Min_docents == null ? 1 : Number(m.Min_docents);
    if (!(min >= 1)) throw new Error('El mínim de docents ha de ser almenys 1.');
    const nova = {
      Id: net_(m.Id), Nom: nom, Tipus: pare.Tipus, Abast: pare.Abast, Destinataris: pare.Destinataris, Unitat: pare.Unitat, Unitats: 1,
      Hores_setmana: hores, Min_docents: min, Hores_separables: 0, Max_per_dia: '', Periode: pare.Periode,
      Hores_docent_necessaries: hores * min, Notes: net_(m.Notes), Es_bloc: false, Bloc: pare.Id, Sessio_mode: 'Cap', Sessio_hores: 2
    };
    let sortida;
    if (nova.Id) {
      const ex = llista.filter(function (x) { return x.Id === nova.Id; })[0];
      if (!ex || ex.Bloc !== pare.Id) throw new Error('Aquesta matèria no és d\'aquest bloc.');
      sortida = llista.map(function (x) { return x.Id === nova.Id ? nova : x; });
    } else {
      nova.Id = idSeguent_('A', llista.map(function (x) { return x.Id; }));
      sortida = llista.concat([nova]);
    }
    escriure_('Activitats', sortida.map(aFila_));
  });
}

/**
 * Assigna hores a UN docent: {Id_activitat, Docent, Hores, Periode, Grup | Grups[]}
 * Grup buit = hores en general (el motor decideix a quins grups van).
 * Grup concret = el docent queda fixat a aquell grup (ex. LSEU a 2AB). Hores = 0 elimina l'assignació.
 */
function desarAssignacio(x) {
  return operacio_('Assigna hores', (x && x.Docent) + ' -> ' + (x && x.Id_activitat), function () {
    const grups = Array.isArray(x.Grups) && x.Grups.length ? x.Grups : [x.Grup || ''];
    aplicarAssignacions_(grups.map(function (g) {
      return { Id_activitat: x.Id_activitat, Docent: x.Docent, Hores: x.Hores, Periode: x.Periode, Grup: g };
    }));
  });
}

/**
 * Assigna hores a MOLTS docents de cop (per exemple, els 5 docents que fan la tutoria a 1r ESO).
 * files: [{Id_activitat, Docent, Hores, Periode, Grup}]. Si una fila és invàlida no es desa res.
 */
function desarAssignacionsLot(files) {
  return operacio_('Assigna docents', (files && files[0] && files[0].Id_activitat) + ' (' + (files ? files.length : 0) + ')', function () {
    if (!files || !files.length) throw new Error('No hi ha cap docent per assignar.');
    aplicarAssignacions_(files);
  });
}

function aplicarAssignacions_(items) {
  const acts = activitats_();
  const docs = docents_().map(function (d) { return d.Codi; });
  const ctx = ctx_();
  let llista = assignacions_();
  items.forEach(function (x) {
    const id = net_(x.Id_activitat), doc = net_(x.Docent), g = net_(x.Grup);
    const per = PERIODES.indexOf(x.Periode) >= 0 ? x.Periode : 'Curs';
    const hores = Number(x.Hores);
    const act = acts.filter(function (a) { return a.Id === id; })[0];
    if (!act) throw new Error("L'activitat no existeix.");
    if (docs.indexOf(doc) < 0) throw new Error('El docent ' + doc + ' no existeix.');
    if (!(hores >= 0)) throw new Error('Les hores han de ser un número positiu.');
    if (g && unitatsDe_(act, ctx).indexOf(g) < 0) throw new Error('El grup ' + g + " no forma part d'aquesta activitat.");
    llista = llista.filter(function (a) { return !(a.Id_activitat === id && a.Docent === doc && a.Periode === per && a.Grup === g); });
    if (hores > 0) llista.push({ Id_activitat: id, Docent: doc, Hores: hores, Periode: per, Grup: g });
  });
  escriure_('Assignacions', llista);
}

function desarVincle(v) {
  return operacio_('Lliga activitats', (v && v.Activitat_A) + ' + ' + (v && v.Activitat_B), function () {
    const a = net_(v.Activitat_A), b = net_(v.Activitat_B);
    const ids = activitats_().map(function (x) { return x.Id; });
    if (!a || !b || a === b) throw new Error('Tria dues activitats diferents.');
    if (ids.indexOf(a) < 0 || ids.indexOf(b) < 0) throw new Error("Alguna de les activitats no existeix.");
    const llista = vincles_();
    if (llista.some(function (x) { return (x.Activitat_A === a && x.Activitat_B === b) || (x.Activitat_A === b && x.Activitat_B === a); })) throw new Error('Aquestes activitats ja estan lligades.');
    llista.push({ Id: idSeguent_('V', llista.map(function (x) { return x.Id; })), Activitat_A: a, Activitat_B: b, Tipus: 'Mateixa hora', Notes: net_(v.Notes) });
    escriure_('Vincles', llista);
  });
}

function eliminarVincle(id) {
  return operacio_('Elimina vincle', id, function () {
    escriure_('Vincles', vincles_().filter(function (v) { return v.Id !== id; }));
  });
}

/* ============================================================
 *  MARC HORARI PER ETAPA
 *  Cada franja de tipus "Classe" compta com 1 hora de classe. Als patis es poden indicar els docents de guàrdia
 *  que calen (Docents_guardia) i quants minuts compten al docent (Minuts_docent, ex. pati de 15 min que compta 30).
 * ============================================================ */
function minutsDe_(t) {
  const m = String(t).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('Hora no vàlida: "' + t + '" (format HH:MM, ex. 08:30).');
  return Number(m[1]) * 60 + Number(m[2]);
}
function hhmm_(min) { return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2); }

function normalitzarFranges_(etapa, dia, franges) {
  if (!etapa) throw new Error("Cal triar l'etapa.");
  if (!(dia >= 1 && dia <= 5) || dia % 1 !== 0) throw new Error('El dia ha de ser de 1 (dilluns) a 5 (divendres).');
  const noves = (franges || []).map(function (f) {
    const ini = minutsDe_(f.Inici), fi = minutsDe_(f.Fi);
    if (!(fi > ini)) throw new Error('La franja ' + f.Inici + '-' + f.Fi + ' acaba abans de començar.');
    const tipus = net_(f.Tipus);
    if (TIPUS_FRANJA.indexOf(tipus) < 0) throw new Error('El tipus de franja ha de ser Classe, Pati o Dinar.');
    let min = '', doc = '';
    if (tipus === 'Pati') {
      min = f.Minuts_docent === '' || f.Minuts_docent == null ? fi - ini : Number(f.Minuts_docent);
      doc = f.Docents_guardia === '' || f.Docents_guardia == null ? 2 : Number(f.Docents_guardia);
      if (!(min >= 0)) throw new Error('Els minuts que compta el pati han de ser un número.');
      if (!(doc >= 0) || doc % 1 !== 0) throw new Error('Els docents de guàrdia han de ser un número enter.');
    }
    return { Etapa: etapa, Dia: dia, Inici_min: ini, Fi_min: fi, Tipus: tipus, Minuts_docent: min, Docents_guardia: doc };
  }).sort(function (a, b) { return a.Inici_min - b.Inici_min; });
  for (let i = 1; i < noves.length; i++) {
    if (noves[i].Inici_min < noves[i - 1].Fi_min) throw new Error('Les franges ' + hhmm_(noves[i - 1].Inici_min) + '-' + hhmm_(noves[i - 1].Fi_min) + ' i ' + hhmm_(noves[i].Inici_min) + '-' + hhmm_(noves[i].Fi_min) + ' es solapen.');
  }
  return noves;
}

/** {Etapa, Dia, Franges:[{Inici:'08:00', Fi:'09:00', Tipus, Minuts_docent?, Docents_guardia?}]} — substitueix les franges d'aquell dia */
function desarDiaMarc(x) {
  return operacio_('Desa marc horari', (x && x.Etapa) + ' dia ' + (x && x.Dia), function () {
    const etapa = net_(x.Etapa), dia = Number(x.Dia);
    const noves = normalitzarFranges_(etapa, dia, x.Franges);
    escriure_('Franges', franges_().filter(function (f) { return !(f.Etapa === etapa && f.Dia === dia); }).concat(noves));
  });
}

/** {Etapa, Dies:{1:[...],2:[...],...}} — substitueix tot el marc de l'etapa (per carregar una plantilla) */
function desarMarcEtapa(x) {
  return operacio_('Desa marc d\'etapa', x && x.Etapa, function () {
    const etapa = net_(x.Etapa);
    let noves = [];
    Object.keys(x.Dies || {}).forEach(function (d) { noves = noves.concat(normalitzarFranges_(etapa, Number(d), x.Dies[d])); });
    escriure_('Franges', franges_().filter(function (f) { return f.Etapa !== etapa; }).concat(noves));
  });
}

/** {Etapa, Origen, Destins:[2,3,4,5]} — copia les franges d'un dia a altres dies */
function copiarDiaMarc(x) {
  return operacio_('Copia dia del marc', x && x.Etapa, function () {
    const etapa = net_(x.Etapa), origen = Number(x.Origen);
    const base = franges_().filter(function (f) { return f.Etapa === etapa && f.Dia === origen; });
    if (!base.length) throw new Error('Aquest dia no té cap franja per copiar.');
    const destins = (x.Destins || []).map(Number).filter(function (d) { return d >= 1 && d <= 5 && d !== origen; });
    if (!destins.length) throw new Error('Tria a quins dies vols copiar-ho.');
    let llista = franges_().filter(function (f) { return !(f.Etapa === etapa && destins.indexOf(f.Dia) >= 0); });
    destins.forEach(function (d) { base.forEach(function (f) { llista.push(Object.assign({}, f, { Dia: d })); }); });
    escriure_('Franges', llista);
  });
}

/** files: [{Clau, Valor}] */
function desarParametres(files) {
  return operacio_('Desa paràmetres', '', function () {
    const actual = parametres_();
    (files || []).forEach(function (f) {
      const fila = actual.filter(function (x) { return x.Clau === f.Clau; })[0];
      if (!fila) return;
      const v = Number(f.Valor);
      if (!(v >= 0) || v % 1 !== 0) throw new Error('El valor de «' + f.Clau + '» ha de ser un número enter (0, 1, 2...).');
      fila.Valor = v;
    });
    escriure_('Parametres', actual);
  });
}

/* ============================================================
 *  DESDOBLAMENTS AMB ROTACIÓ
 *  Un curs (ex. 4ESO) que té subconjunts (AB, CD) es divideix durant unes hores: cada subconjunt fa una activitat
 *  diferent en paral·lel i en cada sessió roten. Ex.: sessió 1: AB fa STEAM i CD fa Laboratori; sessió 2, al revés.
 *  La primera activitat és la BASE (té les hores, ex. STEAM de 10 h); les altres són les ALTERNATIVES (ex. Laboratori, d'1 h per subconjunt).
 *  Sessions = nombre de subconjunts × cicles. Les hores del desdoblament es fan DINS de les hores de l'activitat base.
 * ============================================================ */
function minimsDe_(codi, ctx) {
  const g = ctx.grups.filter(function (x) { return x.codi === codi; })[0];
  if (g) {
    const niv = ctx.nivells.filter(function (n) { return n.Codi_nivell === g.nivellCodi; })[0];
    return g.lletres.split('').map(function (l) { return niv.Prefix + l; });
  }
  if (ctx.nivells.some(function (n) { return n.Etapa === codi; })) {
    return ctx.grups.filter(function (x) { return x.tipus === 'Mínim' && x.etapa === codi; }).map(function (x) { return x.codi; });
  }
  return [];
}
function minimsActivitat_(a, ctx) {
  const set = {};
  (a.Dest || []).forEach(function (d) { minimsDe_(d, ctx).forEach(function (m) { set[m] = true; }); });
  return Object.keys(set);
}
const NOMS_DIA_ = ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres'];

/** Retorna el text de l'error (o '' si el desdoblament és coherent). */
function comprovarDesdoblament_(d, ctx, acts) {
  const grup = ctx.grups.filter(function (g) { return g.codi === d.Grup && g.tipus === 'Nivell'; })[0];
  if (!grup) return 'El grup a desdoblar ha de ser un curs sencer (ex. 4ESO).';
  const subs = ctx.grups.filter(function (g) { return g.nivellCodi === grup.nivellCodi && g.tipus === 'Subconjunt'; });
  const n = subs.length;
  if (n < 2) return 'Aquest curs no té subconjunts per desdoblar. Defineix-ne almenys 2 a la pestanya Grups.';
  const codisSub = subs.map(function (g) { return g.codi; });
  if (d.Activitats.length !== n) return 'Calen ' + n + ' activitats, una per cada subconjunt (' + codisSub.join(', ') + "): l'activitat base i " + (n - 1) + " d'alternativa/es.";
  const cicles = Number(d.Cicles);
  if (!(cicles >= 1 && cicles <= 6) || cicles % 1 !== 0) return 'Els cicles han de ser un número enter entre 1 i 6.';
  const llista = d.Activitats.map(function (id) { return acts.filter(function (a) { return a.Id === id; })[0]; });
  if (llista.some(function (a) { return !a; })) return "Alguna de les activitats ja no existeix.";
  if (new Set(d.Activitats).size !== n) return 'Les activitats han de ser diferents.';
  if (llista.some(function (a) { return a.Es_bloc || a.Bloc; })) return 'No es poden usar blocs ni matèries de bloc.';
  if (llista.some(function (a) { return a.Periode !== llista[0].Periode; })) return 'Totes les activitats han de ser del mateix trimestre.';
  const base = llista[0];
  const sessions = n * cicles;
  const cobBase = minimsActivitat_(base, ctx);
  if (minimsDe_(grup.codi, ctx).some(function (m) { return cobBase.indexOf(m) < 0; })) return '«' + base.Nom + '» no cobreix tot el curs ' + grup.nivell + '.';
  if (base.Hores_setmana < sessions) return '«' + base.Nom + '» té ' + base.Hores_setmana + ' h i el desdoblament en necessita ' + sessions + '.';
  for (let i = 1; i < n; i++) {
    const a = llista[i];
    const ok = (a.Abast === 'subconjunt' && codisSub.every(function (c) { return a.Dest.indexOf(c) >= 0; })) ||
               (a.Abast === 'nivell' && a.Unitat === 'Subconjunt' && ctx.nivells.some(function (nv) { return nv.Codi_nivell === grup.nivellCodi && nv.Etapa === a.Dest[0]; }));
    if (!ok) return '«' + a.Nom + '» ha d\'anar als subconjunts del curs (' + codisSub.join(', ') + ').';
    if (a.Hores_setmana !== cicles) return '«' + a.Nom + '» ha de tenir ' + cicles + ' h per subconjunt (cada subconjunt la fa ' + cicles + (cicles === 1 ? ' vegada' : ' vegades') + '); ara en té ' + a.Hores_setmana + '.';
  }
  const fr = d.Franges || [];
  if (fr.length > sessions) return 'Hi ha ' + sessions + ' sessions però has fixat ' + fr.length + ' franges.';
  const vistes = {};
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i], clau = f.Dia + '@' + f.Inici;
    if (vistes[clau]) return 'La franja ' + NOMS_DIA_[f.Dia - 1] + ' ' + f.Inici + ' està repetida.';
    vistes[clau] = true;
    const classes = franges_().filter(function (x) { return x.Etapa === grup.etapa && x.Dia === f.Dia && x.Tipus === 'Classe'; });
    if (classes.length && !classes.some(function (x) { return hhmm_(x.Inici_min) === f.Inici; })) {
      return 'El ' + NOMS_DIA_[f.Dia - 1] + ' no hi ha cap franja de classe de ' + grup.etapa + ' que comenci a les ' + f.Inici + '.';
    }
  }
  return '';
}

/** {Id?, Nom, Grup:'4ESO', Activitats:[idBase, idAlt...], Cicles, Franges:[{Dia, Inici}] (opcional), Notes} */
function desarDesdoblament(d) {
  return operacio_('Desa desdoblament', d && d.Nom, function () {
    const nou = {
      Id: net_(d.Id), Nom: net_(d.Nom), Grup: net_(d.Grup),
      Activitats: (d.Activitats || []).map(net_).filter(Boolean), Cicles: d.Cicles === '' || d.Cicles == null ? 1 : Number(d.Cicles),
      Franges: (d.Franges || []).filter(function (f) { return f && f.Dia && net_(f.Inici); })
        .map(function (f) { return { Dia: Number(f.Dia), Inici: hhmm_(minutsDe_(f.Inici)) }; }),
      Notes: net_(d.Notes)
    };
    if (!nou.Nom) throw new Error('Posa un nom al desdoblament.');
    nou.Franges.forEach(function (f) { if (!(f.Dia >= 1 && f.Dia <= 5)) throw new Error('El dia ha de ser de dilluns a divendres.'); });
    const acts = activitats_();
    const err = comprovarDesdoblament_(nou, ctx_(), acts);
    if (err) throw new Error(err);
    const llista = desdoblaments_();
    llista.forEach(function (x) {
      if (x.Id === nou.Id) return;
      nou.Activitats.forEach(function (id) {
        if (x.Activitats.indexOf(id) >= 0) throw new Error('Una de les activitats ja forma part del desdoblament «' + x.Nom + '».');
      });
    });
    let sortida;
    if (nou.Id) {
      if (!llista.some(function (x) { return x.Id === nou.Id; })) throw new Error("No existeix el desdoblament " + nou.Id + '.');
      sortida = llista.map(function (x) { return x.Id === nou.Id ? nou : x; });
    } else {
      nou.Id = idSeguent_('D', llista.map(function (x) { return x.Id; }));
      sortida = llista.concat([nou]);
    }
    escriure_('Desdoblaments', sortida.map(function (x) {
      return { Id: x.Id, Nom: x.Nom, Grup: x.Grup, Activitats: x.Activitats.join(','), Cicles: x.Cicles,
               Franges: x.Franges.map(function (f) { return f.Dia + '@' + f.Inici; }).join(';'), Notes: x.Notes };
    }));
  });
}

function eliminarDesdoblament(id) {
  return operacio_('Elimina desdoblament', id, function () {
    escriure_('Desdoblaments', desdoblaments_().filter(function (x) { return x.Id !== id; }).map(function (x) {
      return { Id: x.Id, Nom: x.Nom, Grup: x.Grup, Activitats: x.Activitats.join(','), Cicles: x.Cicles,
               Franges: x.Franges.map(function (f) { return f.Dia + '@' + f.Inici; }).join(';'), Notes: x.Notes };
    }));
  });
}

/* ============================================================
 *  ACCÉS D'ADMINISTRADORS
 *  Mentre no hi hagi cap administrador definit, qualsevol persona amb l'enllaç hi pot entrar (com fins ara).
 *  Quan s'hi afegeix algun correu, només aquests correus poden obrir l'aplicació i canviar dades.
 *  Els docents només poden usar el seu formulari personal (amb el seu enllaç).
 * ============================================================ */
function adminsLlista_() { return llegir_('Admins').map(function (a) { return net_(a.Email).toLowerCase(); }).filter(Boolean); }
function emailActual_() { try { return net_(Session.getActiveUser().getEmail()).toLowerCase(); } catch (e) { return ''; } }
function esAdmin_() {
  const adm = adminsLlista_();
  if (!adm.length) return true;
  const em = emailActual_();
  return !!em && adm.indexOf(em) >= 0;
}
function exigirAdmin_() { if (!esAdmin_()) throw new Error("No tens permís d'administrador per fer aquesta acció."); }
function infoAcces_() { const adm = adminsLlista_(); return { admins: adm, protegit: adm.length > 0, jo: emailActual_() }; }

function desarAdmin(email) {
  return operacio_('Afegeix administrador', email, function () {
    const e = net_(email).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('El correu «' + e + '» no és vàlid.');
    const llista = adminsLlista_();
    const jo = emailActual_();
    if (!llista.length) {
      if (!jo) throw new Error("No es pot saber qui ets. Desplega l'aplicació només per al teu domini (usuaris amb compte Google) abans d'activar la protecció.");
      llista.push(jo);   // qui activa la protecció hi queda sempre inclòs
    }
    if (llista.indexOf(e) < 0) llista.push(e);
    escriure_('Admins', llista.map(function (x) { return { Email: x }; }));
  });
}
function eliminarAdmin(email) {
  return operacio_('Treu administrador', email, function () {
    const e = net_(email).toLowerCase();
    if (e === emailActual_()) throw new Error('No et pots treure a tu mateix com a administrador.');
    escriure_('Admins', adminsLlista_().filter(function (x) { return x !== e; }).map(function (x) { return { Email: x }; }));
  });
}

/* ============================================================
 *  RESTRICCIONS I DESIDERATES — 3 nivells: Obligatòria, Preferible, Possible
 *  - Obligatòria: no es pot trencar. Preferible / Possible: s'intenten complir, amb un pes de l'1 al 10.
 *  - Les desiderates que envien els docents entren com a «Proposada» (provisional) i només van al motor quan
 *    el cap d'estudis les valida i els assigna nivell i pes. Les notes són informatives.
 * ============================================================ */
const NIVELLS_RESTRICCIO = ['Obligatòria', 'Preferible', 'Possible'];
const PES_DEFECTE = { 'Preferible': 5, 'Possible': 2 };
const APLICA_A = ['Docent', 'Grup', 'Activitat', 'Centre', 'Professorat'];
const TIPUS_RESTRICCIO = {
  'Evitar franja':         { aplica: ['Docent', 'Grup', 'Activitat', 'Professorat'], franja: true },
  'Preferir franja':       { aplica: ['Docent', 'Grup', 'Activitat', 'Professorat'], franja: true },
  'Dia lliure':            { aplica: ['Docent', 'Professorat'], dia: true },
  'Màxim hores al dia':    { aplica: ['Docent', 'Grup', 'Professorat'], valor: [1, 10] },
  'Màxim hores seguides':  { aplica: ['Docent', 'Professorat'], valor: [1, 8] },
  'Sense forats':          { aplica: ['Docent', 'Grup', 'Professorat'] },
  'Nota':                  { aplica: ['Docent', 'Grup', 'Activitat', 'Centre', 'Professorat'], nota: true }
};
const TUTORIA_OPCIONS = ['', 'Vull ser tutor/a', 'Puc ser tutor/a', 'Preferiria no ser tutor/a'];

/** Dies d'una restricció: r.Dies (llista o text «1 2 3») o r.Dia (un de sol). Retorna enters 1-5, sense repetits. */
function diesDe_(r) {
  const v = r.Dies !== undefined && r.Dies !== null && r.Dies !== '' ? r.Dies : r.Dia;
  if (v === undefined || v === null || v === '') return [];
  const llista = Array.isArray(v) ? v : String(v).split(/[\s,;]+/);
  const dies = [];
  llista.forEach(function (x) {
    if (x === '' || x == null) return;
    const n = Number(x);
    if (!(n >= 1 && n <= 5) || n % 1 !== 0) throw new Error('El dia ha de ser de dilluns a divendres.');
    if (dies.indexOf(n) < 0) dies.push(n);
  });
  return dies.sort();
}

function normalitzarRestriccio_(r, ctx, docs, acts) {
  const aplica = net_(r.Aplica_a), tipus = net_(r.Tipus);
  const def = TIPUS_RESTRICCIO[tipus];
  if (!def) throw new Error('El tipus de restricció no és vàlid.');
  if (APLICA_A.indexOf(aplica) < 0) throw new Error("Cal indicar a qui s'aplica la restricció (docent, grup, activitat o centre).");
  if (def.aplica.indexOf(aplica) < 0) throw new Error('«' + tipus + '» no es pot aplicar a «' + aplica.toLowerCase() + '».');
  const objecte = aplica === 'Centre' ? '' : net_(r.Objecte);
  if (aplica === 'Docent' && !docs.some(function (d) { return d.Codi === objecte; })) throw new Error('El docent «' + objecte + '» no existeix.');
  if (aplica === 'Grup' && !ctx.grups.some(function (g) { return g.codi === objecte; })) throw new Error('El grup «' + objecte + '» no existeix.');
  if (aplica === 'Activitat' && !acts.some(function (a) { return a.Id === objecte; })) throw new Error("L'activitat no existeix.");
  if (aplica === 'Professorat' && !normativa_().some(function (n) { return n.Familia === objecte; })) {
    throw new Error("Cal triar el professorat: ESO/Batxillerat o Infantil/Primària.");
  }
  let dies = [], ini = '', fi = '', valor = '';
  if (def.franja || def.dia) {
    dies = diesDe_(r);
    if (def.dia && tipus === 'Dia lliure' && !dies.length) {
      // Nombre de dies lliures: el motor tria quins
      valor = Number(r.Valor);
      if (!(valor >= 1 && valor <= 4) || valor % 1 !== 0) throw new Error('El nombre de dies lliures ha de ser un número entre 1 i 4.');
    } else {
      if (!dies.length) throw new Error('Tria almenys un dia (de dilluns a divendres).');
      if (def.dia && dies.length !== 1) throw new Error("«Dia lliure» és per a un sol dia: crea'n una per a cada dia que vulguis lliure, o indica només el nombre de dies.");
    }
  }
  if (def.franja) {
    ini = r.Inici !== undefined && r.Inici !== '' && r.Inici !== null ? minutsDe_(r.Inici) : Number(r.Inici_min);
    fi = r.Fi !== undefined && r.Fi !== '' && r.Fi !== null ? minutsDe_(r.Fi) : Number(r.Fi_min);
    if (!(fi > ini)) throw new Error('La franja ha d\'acabar després de començar.');
  }
  if (def.valor) {
    valor = Number(r.Valor);
    if (!(valor >= def.valor[0] && valor <= def.valor[1]) || valor % 1 !== 0) throw new Error('El valor ha de ser un número enter entre ' + def.valor[0] + ' i ' + def.valor[1] + '.');
  }
  const descripcio = net_(r.Descripcio).slice(0, 500);
  if (def.nota && !descripcio) throw new Error('Escriu el text de la nota.');
  let nivell = '', pes = '';
  if (!def.nota) {
    nivell = net_(r.Nivell) || 'Possible';
    if (NIVELLS_RESTRICCIO.indexOf(nivell) < 0) throw new Error('El nivell ha de ser Obligatòria, Preferible o Possible.');
    if (nivell !== 'Obligatòria') {
      pes = r.Pes === '' || r.Pes == null ? PES_DEFECTE[nivell] : Number(r.Pes);
      if (!(pes >= 1 && pes <= 10)) throw new Error('El pes ha de ser un número entre 1 i 10.');
    }
  }
  return { Id: net_(r.Id), Aplica_a: aplica, Objecte: objecte, Tipus: tipus, Dies: dies, Dia: dies.length === 1 ? dies[0] : '', Inici_min: ini, Fi_min: fi, Valor: valor,
           Descripcio: descripcio, Nivell: nivell, Pes: pes, Origen: '', Estat: '' };
}

/** Restricció posada pel cap d'estudis (queda validada). {Id?, Aplica_a, Objecte, Tipus, Dia, Inici:'HH:MM', Fi, Valor, Descripcio, Nivell, Pes} */
function desarRestriccio(r) {
  return operacio_('Desa restricció', r && r.Tipus, function () {
    const nova = normalitzarRestriccio_(r, ctx_(), docents_(), activitats_());
    nova.Origen = "Cap d'estudis";
    nova.Estat = 'Validada';
    const llista = restriccions_();
    if (nova.Id) {
      const ex = llista.filter(function (x) { return x.Id === nova.Id; })[0];
      if (!ex) throw new Error('No existeix la restricció ' + nova.Id + '.');
      nova.Origen = ex.Origen;
      escriure_('Restriccions', llista.map(function (x) { return x.Id === nova.Id ? nova : x; }));
    } else {
      nova.Id = idSeguent_('R', llista.map(function (x) { return x.Id; }));
      escriure_('Restriccions', llista.concat([nova]));
    }
  });
}

function eliminarRestriccio(id) {
  return operacio_('Elimina restricció', id, function () {
    escriure_('Restriccions', restriccions_().filter(function (x) { return x.Id !== id; }));
  });
}

/** files: [{Id, Estat:'Validada'|'Rebutjada', Nivell?, Pes?}] — el cap d'estudis valida (o rebutja) les desiderates proposades */
function validarRestriccions(files) {
  return operacio_('Valida restriccions', (files ? files.length : 0) + ' files', function () {
    const llista = restriccions_();
    (files || []).forEach(function (f) {
      const x = llista.filter(function (r) { return r.Id === f.Id; })[0];
      if (!x) throw new Error('La restricció ' + f.Id + ' no existeix.');
      if (f.Estat === 'Rebutjada') { x.Estat = 'Rebutjada'; return; }
      if (f.Estat !== 'Validada') throw new Error("L'estat ha de ser Validada o Rebutjada.");
      if (TIPUS_RESTRICCIO[x.Tipus].nota) { x.Nivell = ''; x.Pes = ''; x.Estat = 'Validada'; return; }
      const nivell = net_(f.Nivell) || 'Possible';
      if (NIVELLS_RESTRICCIO.indexOf(nivell) < 0) throw new Error('El nivell ha de ser Obligatòria, Preferible o Possible.');
      x.Nivell = nivell;
      if (nivell === 'Obligatòria') x.Pes = '';
      else {
        const pes = f.Pes === '' || f.Pes == null ? PES_DEFECTE[nivell] : Number(f.Pes);
        if (!(pes >= 1 && pes <= 10)) throw new Error('El pes ha de ser un número entre 1 i 10.');
        x.Pes = pes;
      }
      x.Estat = 'Validada';
    });
    escriure_('Restriccions', llista);
  });
}

/* ============================================================
 *  FORMULARI DE DESIDERATES PER ALS DOCENTS
 *  Es genera un enllaç personal per docent (amb un testimoni aleatori) i s'envia per correu. El formulari té
 *  3 parts: (1) Nivell i tutoria — informatiu, no va al motor; (2) Desiderates horàries — provisionals, les valida
 *  el cap d'estudis; (3) Altres comentaris — informatiu.
 * ============================================================ */
function escapa_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function correuFormulari_(d, enllac, opts) {
  const termini = net_(opts.Termini), missatge = net_(opts.Missatge);
  const nom = d.Nom || d.Codi;
  const assumpte = "Desiderates per a l'horari" + (termini ? ' (respon abans del ' + termini + ')' : '');
  const punts = [
    "Nivell i tutoria: els nivells que prefereixes i si vols ser tutor/a. És informatiu; no el fa servir l'optimitzador.",
    "Desiderates horàries: franges que prefereixes o que cal evitar, dia lliure, etc. Són provisionals: les validarà el cap d'estudis, que els assignarà un pes abans de calcular l'horari.",
    'Altres comentaris.'
  ];
  const body = 'Hola ' + nom + ',\n\nEstem preparant l\'horari i ens agradaria conèixer les teves desiderates. El formulari té tres parts:\n' +
    punts.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n') + '\n\n' + (termini ? 'Si us plau, respon abans del ' + termini + '.\n\n' : '') +
    (missatge ? missatge + '\n\n' : '') + 'El teu enllaç personal (no el comparteixis):\n' + enllac + '\n\nGràcies!';
  const html = '<p>Hola ' + escapa_(nom) + ',</p><p>Estem preparant l\'horari i ens agradaria conèixer les teves desiderates. El formulari té tres parts:</p><ol>' +
    punts.map(function (p) { return '<li>' + escapa_(p) + '</li>'; }).join('') + '</ol>' + (termini ? '<p><b>Si us plau, respon abans del ' + escapa_(termini) + '.</b></p>' : '') +
    (missatge ? '<p>' + escapa_(missatge).replace(/\n/g, '<br>') + '</p>' : '') +
    '<p><a href="' + escapa_(enllac) + '" style="background:#1d4ed8;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Obre el meu formulari</a></p>' +
    '<p style="color:#6b7280;font-size:12px">Aquest enllaç és personal: no el comparteixis.</p>';
  return { subject: assumpte, body: body, htmlBody: html };
}

/** {Docents?:[codis], Reenviar?:bool, Termini?, Missatge?} — retorna el resum a state.resultat */
function enviarFormularis(opts) {
  return operacio_('Envia formularis', '', function () {
    opts = opts || {};
    if (!franges_().some(function (f) { return f.Tipus === 'Classe'; })) throw new Error("Defineix primer el marc horari (pestanya Grups): el formulari l'ha de mostrar als docents.");
    const url = urlFormulari_();
    if (!url) throw new Error("No es pot crear l'enllaç: indica la URL de l'aplicació web publicada (pestanya 6, Desiderates).");
    if (/\/dev(\?|$)/.test(url)) throw new Error("L'enllaç és el de PROVA (/dev): només el podries obrir tu. Crea una implementació i enganxa la URL que acaba en /exec (pestanya 6, Desiderates).");
    if (!/\/exec(\?|$)/.test(url)) throw new Error("La URL no és la d'una aplicació web publicada (ha d'acabar en /exec).");
    if (!formulariDisponible_()) throw new Error('Falta el fitxer HTML «Formulari» al projecte d\'Apps Script. Vegeu Dades_Formulari.html.');
    const triats = opts.Docents && opts.Docents.length ? opts.Docents : null;
    const forms = formularisBrut_();
    const destins = [], senseCorreu = [];
    docents_().forEach(function (d) {
      if (triats && triats.indexOf(d.Codi) < 0) return;
      if (!d.Email) { senseCorreu.push(d.Codi); return; }
      const f = forms.filter(function (x) { return x.Docent === d.Codi; })[0];
      if (f && !opts.Reenviar && ['Enviat', 'Respost', 'Tancat'].indexOf(f.Estat) >= 0) return;   // ja el té
      destins.push(d);
    });
    const resultat = { enviats: 0, senseCorreu: senseCorreu, errors: [] };
    if (!destins.length) return resultat;
    const quota = MailApp.getRemainingDailyQuota();
    if (quota < destins.length) throw new Error('Avui només es poden enviar ' + quota + ' correus més i en calen ' + destins.length + ". Envia'ls per tandes o torna-ho a provar demà.");
    destins.forEach(function (d) {
      let f = forms.filter(function (x) { return x.Docent === d.Codi; })[0];
      if (!f) { f = { Docent: d.Codi, Token: Utilities.getUuid(), Estat: 'Pendent', Enviat_ms: '', Respost_ms: '', Nivells_preferits: [], Nivells_evitar: [], Tutoria: '', Comentaris: '' }; forms.push(f); }
      const m = correuFormulari_(d, url + '?f=' + f.Token, opts);
      try {
        MailApp.sendEmail({ to: d.Email, subject: m.subject, body: m.body, htmlBody: m.htmlBody, name: "Cap d'estudis" });
        f.Enviat_ms = Date.now();
        if (['Respost', 'Tancat'].indexOf(f.Estat) < 0) f.Estat = 'Enviat';
        resultat.enviats++;
      } catch (e) { resultat.errors.push(d.Codi + ': ' + e.message); }
    });
    escriure_('Formularis', forms);
    return resultat;
  });
}

/** Tanca (o reobre) el formulari d'un docent: tancat, ja no pot canviar les respostes. */
function tancarFormulari(docent, tancat) {
  return operacio_(tancat ? 'Tanca formulari' : 'Reobre formulari', docent, function () {
    const forms = formularisBrut_();
    const f = forms.filter(function (x) { return x.Docent === net_(docent); })[0];
    if (!f) throw new Error('Aquest docent encara no ha rebut el formulari.');
    f.Estat = tancat ? 'Tancat' : (f.Respost_ms ? 'Respost' : 'Enviat');
    escriure_('Formularis', forms);
  });
}

function formulariPerToken_(token) {
  const t = net_(token);
  const f = t && formularisBrut_().filter(function (x) { return x.Token === t; })[0];
  if (!f) throw new Error("L'enllaç no és vàlid o ha caducat.");
  return f;
}

function restriccioPerFormulari_(r) {
  return { Id: r.Id, Tipus: r.Tipus, Dies: r.Dies, Dia: r.Dia, Inici_min: r.Inici_min, Fi_min: r.Fi_min, Valor: r.Valor, Descripcio: r.Descripcio, Estat: r.Estat, Nivell: r.Nivell, Pes: r.Pes };
}

/** Dades que necessita la pàgina del formulari (sense cap altra informació del centre). */
/** Famílies d'etapa (ESO/Batxillerat, Infantil/Primària) segons la normativa. */
function famDeEtapa_(etapa) {
  const n = normativa_().filter(function (x) { return x.Etapes.split(',').map(function (t) { return t.trim(); }).indexOf(etapa) >= 0; })[0];
  return n ? n.Familia : '';
}
/** Famílies on fa classe un docent (segons les activitats que té assignades). */
function famsDocent_(codi) {
  const acts = activitats_(), fams = {};
  assignacions_().filter(function (a) { return a.Docent === codi && a.Hores > 0; }).forEach(function (a) {
    const act = acts.filter(function (x) { return x.Id === a.Id_activitat; })[0];
    if (!act) return;
    act.Dest.forEach(function (d) {
      const g = grupDe_(d);
      const etapa = g ? g.etapa : d;
      const f = famDeEtapa_(etapa);
      if (f) fams[f] = true;
    });
  });
  return Object.keys(fams);
}
function grupDe_(codi) { return generarGrups_(nivells_()).filter(function (g) { return g.codi === codi; })[0]; }
/** Restriccions que afecten un docent: les seves + les del professorat de les famílies on fa classe. */
function restriccionsDocent_(codi) {
  const fams = famsDocent_(codi);
  return restriccions_().filter(function (r) {
    return (r.Aplica_a === 'Docent' && r.Objecte === codi) || (r.Aplica_a === 'Professorat' && fams.indexOf(r.Objecte) >= 0);
  });
}

/** Etapes que cobreix un docent segons la seva família (null = totes). */
function etapesDocent_(familia) {
  if (!familia) return null;
  const n = normativa_().filter(function (x) { return x.Familia === familia; })[0];
  return n ? n.Etapes.split(',').map(function (t) { return t.trim(); }) : null;
}

function carregarFormulari(token) {
  assegurarFulls_();
  const f = formulariPerToken_(token);
  const d = docents_().filter(function (x) { return x.Codi === f.Docent; })[0] || { Codi: f.Docent, Nom: '' };
  const etapes = etapesDocent_(d.Etapa_docent);
  const dins = function (etapa) { return !etapes || etapes.indexOf(etapa) >= 0; };
  const vistos = {}, franges = [];
  franges_().filter(function (x) { return x.Tipus === 'Classe' && dins(x.Etapa); }).forEach(function (x) {
    const k = x.Dia + '|' + x.Inici_min;
    if (!vistos[k]) { vistos[k] = true; franges.push({ Dia: x.Dia, Inici_min: x.Inici_min, Fi_min: x.Fi_min }); }
  });
  const meves = restriccionsDocent_(f.Docent);
  const dinars = franges_().filter(function (x) { return x.Tipus === 'Dinar'; });
  return {
    limits: { matiFi: dinars.length ? Math.min.apply(null, dinars.map(function (x) { return x.Inici_min; })) : null,
              tardaIni: dinars.length ? Math.min.apply(null, dinars.map(function (x) { return x.Fi_min; })) : null },
    versio: VERSIO,
    docent: { Codi: d.Codi, Nom: d.Nom, Etapa: d.Etapa_docent || '' }, estat: f.Estat, tancat: f.Estat === 'Tancat',
    nivells: nivells_().filter(function (n) { return dins(n.Etapa); }).map(function (n) { return { Codi: n.Codi_nivell, Nom: n.Nivell, Etapa: n.Etapa }; }),
    franges: franges,
    resposta: { Nivells_preferits: f.Nivells_preferits, Nivells_evitar: f.Nivells_evitar, Tutoria: f.Tutoria, Comentaris: f.Comentaris },
    propostes: meves.filter(function (r) { return r.Origen === 'Docent' && r.Estat === 'Proposada'; }).map(restriccioPerFormulari_),
    validades: meves.filter(function (r) { return r.Estat === 'Validada'; }).map(restriccioPerFormulari_)
  };
}

/** dades: {Nivells_preferits:[codis], Nivells_evitar:[codis], Tutoria, Comentaris, Horari:[{Tipus, Dia, Inici, Fi, Valor, Descripcio}]} */
function desarFormulari(token, dades) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    assegurarFulls_();
    const forms = formularisBrut_();
    const f = forms.filter(function (x) { return x.Token === net_(token); })[0];
    if (!net_(token) || !f) throw new Error("L'enllaç no és vàlid o ha caducat.");
    if (f.Estat === 'Tancat') throw new Error("Aquest formulari ja està tancat. Contacta amb el cap d'estudis.");
    dades = dades || {};
    const codis = nivells_().map(function (n) { return n.Codi_nivell; });
    const nivellsValids = function (x) { return (Array.isArray(x) ? x : []).map(net_).filter(function (c) { return codis.indexOf(c) >= 0; }); };
    const tutoria = net_(dades.Tutoria);
    if (TUTORIA_OPCIONS.indexOf(tutoria) < 0) throw new Error('L\'opció de tutoria no és vàlida.');
    const horari = Array.isArray(dades.Horari) ? dades.Horari : [];
    if (horari.some(function (h) { return h && h.Tipus === 'Màxim hores al dia'; })) throw new Error("El màxim d'hores diàries el fixa el centre: no es pot marcar al formulari (sí el màxim d'hores lectives seguides).");
    if (horari.length > 80) throw new Error('Hi ha massa desiderates (màxim 80).');
    const ctx = ctx_(), docs = docents_(), acts = activitats_();
    const noves = horari.map(function (h) {
      const n = normalitzarRestriccio_({ Aplica_a: 'Docent', Objecte: f.Docent, Tipus: h.Tipus, Dies: h.Dies, Dia: h.Dia, Inici: h.Inici, Fi: h.Fi, Valor: h.Valor, Descripcio: h.Descripcio, Nivell: 'Possible' }, ctx, docs, acts);
      n.Origen = 'Docent'; n.Estat = 'Proposada';
      return n;
    });
    // les anteriors desiderates encara provisionals es substitueixen per les noves
    const llista = restriccions_().filter(function (r) { return !(r.Aplica_a === 'Docent' && r.Objecte === f.Docent && r.Origen === 'Docent' && r.Estat === 'Proposada'); });
    const ids = llista.map(function (r) { return r.Id; });
    noves.forEach(function (n) { n.Id = idSeguent_('R', ids); ids.push(n.Id); });
    escriure_('Restriccions', llista.concat(noves));
    f.Nivells_preferits = nivellsValids(dades.Nivells_preferits);
    f.Nivells_evitar = nivellsValids(dades.Nivells_evitar);
    f.Tutoria = tutoria;
    f.Comentaris = net_(dades.Comentaris).slice(0, 2000);
    f.Estat = 'Respost';
    f.Respost_ms = Date.now();
    escriure_('Formularis', forms);
    registrar_('Formulari respost', f.Docent);
    return { ok: true, propostes: noves.length };
  } finally {
    lock.releaseLock();
  }
}

/** files: [{Familia, Hores_lectives_jornada_completa, Hores_presencials_jornada_completa}] */
function desarNormativa(files) {
  return operacio_('Desa normativa', '', function () {
    const actual = normativa_();
    (files || []).forEach(function (f) {
      const fila = actual.filter(function (x) { return x.Familia === f.Familia; })[0];
      if (!fila) return;
      const num = function (v) { return v === '' || v == null ? '' : Number(v); };
      fila.Hores_lectives_jornada_completa = num(f.Hores_lectives_jornada_completa);
      fila.Hores_presencials_jornada_completa = num(f.Hores_presencials_jornada_completa);
      if (fila.Hores_lectives_jornada_completa !== '' && !(fila.Hores_lectives_jornada_completa >= 0)) throw new Error('Les hores han de ser números.');
    });
    escriure_('Normativa', actual);
  });
}

/* ============================================================
 *  GRUPS (es generen a partir dels nivells)
 * ============================================================ */
function generarGrups_(nivells) {
  const grups = [];
  nivells.forEach(function (n) {
    const nm = n.Grups_minims;
    const S = n.Subconjunts > 1 ? n.Subconjunts : 0;
    for (let i = 0; i < nm; i++) {
      grups.push({ codi: n.Prefix + ALFABET[i], tipus: 'Mínim', etapa: n.Etapa, nivell: n.Nivell, nivellCodi: n.Codi_nivell, lletres: ALFABET[i] });
    }
    for (let s = 1; s <= S; s++) {
      const a = Math.floor((s - 1) * nm / S) + 1, b = Math.floor(s * nm / S);
      const lletres = ALFABET.substr(a - 1, b - a + 1);
      grups.push({ codi: n.Prefix + lletres, tipus: 'Subconjunt', etapa: n.Etapa, nivell: n.Nivell, nivellCodi: n.Codi_nivell, lletres: lletres });
    }
    grups.push({ codi: n.Codi_nivell, tipus: 'Nivell', etapa: n.Etapa, nivell: n.Nivell, nivellCodi: n.Codi_nivell, lletres: ALFABET.substr(0, nm) });
  });
  return grups;
}

function comprovarNivells_(nivells) {
  const grups = generarGrups_(nivells);
  const vistos = {};
  grups.forEach(function (g) {
    if (vistos[g.codi]) throw new Error('El codi de grup ' + g.codi + ' es repeteix. Canvia el prefix o el codi del nivell.');
    vistos[g.codi] = true;
  });
  // les activitats existents han de seguir tenint grups vàlids
  const ctx = { nivells: nivells, grups: grups, tipus: tipus_() };
  activitats_().forEach(function (a) {
    let norm;
    try { norm = normalitzarActivitat_(a, ctx); }
    catch (e) { throw new Error('Aquest canvi deixaria l\'activitat "' + a.Nom + '" sense grups vàlids (' + e.message + ').'); }
    comprovarAssignacionsGrup_(norm, ctx);
  });
}

/* ============================================================
 *  ACTIVITATS
 * ============================================================ */
function unitatsActivitat_(abast, dest, unitat, ctx) {
  const codisDe = function (tipus) { return ctx.grups.filter(function (g) { return g.tipus === tipus; }).map(function (g) { return g.codi; }); };
  const totsIn = function (llista, valids, nomTipus) {
    llista.forEach(function (c) { if (valids.indexOf(c) < 0) throw new Error('"' + c + '" no és ' + nomTipus + ' vàlid.'); });
  };
  switch (abast) {
    case 'cap':
      return 1;
    case 'nivell': {
      if (dest.length !== 1) throw new Error('Tria una etapa.');
      const nivs = ctx.nivells.filter(function (n) { return n.Etapa === dest[0]; });
      if (!nivs.length) throw new Error('L\'etapa "' + dest[0] + '" no existeix.');
      return nivs.reduce(function (s, n) {
        if (unitat === 'Nivell') return s + 1;   // cada nivell sencer (1r ESO, 2n ESO...) és una unitat
        return s + (unitat === 'Mínim' ? n.Grups_minims : (n.Subconjunts > 1 ? n.Subconjunts : n.Grups_minims));
      }, 0);
    }
    case 'curs':
      if (dest.length !== 1) throw new Error('Tria un nivell.');
      totsIn(dest, codisDe('Nivell'), 'un nivell');
      return 1;
    case 'alguns':
      if (dest.length < 2) throw new Error('Tria com a mínim dos grups.');
      totsIn(dest, ctx.grups.map(function (g) { return g.codi; }), 'un grup');
      return 1;
    case 'subconjunt':
      if (dest.length < 1) throw new Error('Tria algun subconjunt.');
      totsIn(dest, codisDe('Subconjunt'), 'un subconjunt');
      return dest.length;
    case 'minim':
      if (dest.length < 1) throw new Error('Tria algun grup mínim.');
      totsIn(dest, codisDe('Mínim'), 'un grup mínim');
      return dest.length;
  }
  throw new Error('Cal triar a qui va l\'activitat.');
}

/** Codis dels grups concrets d'una activitat (només si en té més d'un). */
function unitatsDe_(a, ctx) {
  if (!(Number(a.Unitats) > 1)) return [];
  const dest = Array.isArray(a.Dest) ? a.Dest : String(a.Destinataris || '').split(',').map(net_).filter(Boolean);
  if (a.Abast === 'subconjunt' || a.Abast === 'minim') return dest;
  if (a.Abast === 'nivell') {
    const out = [];
    ctx.nivells.filter(function (n) { return n.Etapa === dest[0]; }).forEach(function (n) {
      if (a.Unitat === 'Nivell') { out.push(n.Codi_nivell); return; }
      const tipus = (a.Unitat === 'Mínim' || !(n.Subconjunts > 1)) ? 'Mínim' : 'Subconjunt';
      ctx.grups.forEach(function (g) { if (g.nivellCodi === n.Codi_nivell && g.tipus === tipus) out.push(g.codi); });
    });
    return out;
  }
  return [];
}

/** Error si hi ha hores fixades a grups que ja no formen part de l'activitat. */
function comprovarAssignacionsGrup_(act, ctx) {
  const valids = unitatsDe_(act, ctx);
  const orfes = assignacions_().filter(function (x) { return x.Id_activitat === act.Id && x.Grup && valids.indexOf(x.Grup) < 0; });
  if (orfes.length) {
    throw new Error('Hi ha hores assignades a ' + orfes[0].Grup + ' (' + orfes[0].Docent + ") que ja no formarien part de l'activitat \"" + act.Nom + '". Treu aquestes assignacions primer.');
  }
}

function normalitzarActivitat_(a, ctx) {
  const nom = net_(a.Nom);
  if (!nom) throw new Error("Posa un nom a l'activitat.");
  const tipus = ctx.tipus.filter(function (t) { return t.Tipus === a.Tipus; })[0];
  if (!tipus) throw new Error("El tipus d'activitat no existeix.");
  const abast = tipus.Requereix_grup ? a.Abast : 'cap';
  if (ABASTS.indexOf(abast) < 0) throw new Error("Cal triar a qui va l'activitat.");
  const dest = (Array.isArray(a.Dest) ? a.Dest : String(a.Destinataris || '').split(','))
    .map(function (s) { return net_(s); }).filter(Boolean);
  const dests = abast === 'cap' ? [] : dest;
  const unitat = abast === 'nivell' ? (a.Unitat === 'Mínim' ? 'Mínim' : (a.Unitat === 'Nivell' ? 'Nivell' : 'Subconjunt')) : '';
  const unitats = unitatsActivitat_(abast, dests, unitat, ctx);

  const hores = Number(a.Hores_setmana);
  if (!(hores > 0)) throw new Error('Indica les hores setmanals (un número major que 0).');
  const min = tipus.Requereix_grup ? Number(a.Min_docents) : 0;   // reunions, guàrdies...: sense mínim, hi va qui calgui
  if (tipus.Requereix_grup && !(min >= 1)) throw new Error('El mínim de docents ha de ser almenys 1.');
  const sep = a.Hores_separables === '' || a.Hores_separables == null ? 0 : Number(a.Hores_separables);
  if (!(sep >= 0 && sep <= hores)) throw new Error('Les hores separables han d\'estar entre 0 i les hores setmanals.');
  const maxDia = a.Max_per_dia === '' || a.Max_per_dia == null ? '' : Number(a.Max_per_dia);
  if (maxDia !== '' && !(maxDia >= 1)) throw new Error('El màxim per dia ha de ser almenys 1 (o deixa-ho buit).');
  const periode = PERIODES.indexOf(a.Periode) >= 0 ? a.Periode : 'Curs';
  const modeSessio = MODES_SESSIO.indexOf(a.Sessio_mode) >= 0 ? a.Sessio_mode : 'Cap';
  const midaSessio = a.Sessio_hores === '' || a.Sessio_hores == null ? 2 : Number(a.Sessio_hores);
  if (modeSessio !== 'Cap') {
    if (!(midaSessio >= 2 && midaSessio <= 6) || midaSessio % 1 !== 0) throw new Error('Les hores seguides han de ser un número enter entre 2 i 6.');
    if (hores < midaSessio) throw new Error("L'activitat té menys hores (" + hores + ") que un bloc de " + midaSessio + ' h seguides.');
    // Obligatori: es fan tots els blocs possibles de la mida indicada; si sobra una hora, va sola.
    if (modeSessio === 'Obligatori' && maxDia !== '' && maxDia < midaSessio) {
      throw new Error("El màxim d'hores per dia (" + maxDia + ') és menor que un bloc obligatori de ' + midaSessio + ' h seguides.');
    }
  }

  return {
    Id: net_(a.Id), Nom: nom, Tipus: tipus.Tipus, Abast: abast, Destinataris: dests.join(','), Unitat: unitat,
    Unitats: unitats, Hores_setmana: hores, Min_docents: min, Hores_separables: sep, Max_per_dia: maxDia,
    Periode: periode, Hores_docent_necessaries: unitats * hores * min, Notes: net_(a.Notes),
    Es_bloc: false, Bloc: '', Sessio_mode: modeSessio, Sessio_hores: midaSessio
  };
}

function aFila_(a) {
  return Object.assign({}, a, { Destinataris: Array.isArray(a.Dest) ? a.Dest.join(',') : a.Destinataris });
}

/* ============================================================
 *  LECTURA DE DADES
 * ============================================================ */
function net_(v) { return v == null ? '' : String(v).trim(); }

function parseJornada_(v) {
  if (typeof v === 'number') return v;
  const t = net_(v).replace(',', '.');
  const m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  return m ? Number(m[1]) / Number(m[2]) : Number(t);
}

function obrirSS_() {
  const ss = CONFIG.SPREADSHEET_ID ? SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("No s'ha trobat el full de càlcul. Crea l'script des de Extensions > Apps Script o indica CONFIG.SPREADSHEET_ID.");
  return ss;
}

function assegurarFulls_() {
  const ss = obrirSS_();
  Object.keys(FULLS).forEach(function (nom) {
    const existent = ss.getSheetByName(nom);
    if (existent) {
      const cap = existent.getRange(1, 1, 1, FULLS[nom].length).getValues()[0];
      if (cap.join('|') !== FULLS[nom].join('|')) existent.getRange(1, 1, 1, FULLS[nom].length).setValues([FULLS[nom]]).setFontWeight('bold');
      return;
    }
    const f = ss.insertSheet(nom);
    f.getRange(1, 1, 1, FULLS[nom].length).setValues([FULLS[nom]]).setFontWeight('bold');
    f.setFrozenRows(1);
    const def = DEFECTES[nom];
    if (def && def.length) f.getRange(2, 1, def.length, FULLS[nom].length).setValues(def);
  });
}

function llegir_(nom) {
  const f = obrirSS_().getSheetByName(nom);
  const cap = FULLS[nom];
  const n = f.getLastRow();
  if (n < 2) return [];
  return f.getRange(2, 1, n - 1, cap.length).getValues()
    .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
    .map(function (r) { const o = {}; cap.forEach(function (c, i) { o[c] = r[i]; }); return o; });
}

function escriure_(nom, objs) {
  const f = obrirSS_().getSheetByName(nom);
  const cap = FULLS[nom];
  const n = f.getLastRow();
  if (n > 1) f.getRange(2, 1, n - 1, cap.length).clearContent();
  if (objs.length) {
    f.getRange(2, 1, objs.length, cap.length).setValues(objs.map(function (o) {
      return cap.map(function (c) { return o[c] === undefined || o[c] === null ? '' : (Array.isArray(o[c]) ? o[c].join(c === 'Dies' ? ' ' : ',') : o[c]); });
    }));
  }
}

function nivells_() {
  return llegir_('Nivells').map(function (n) {
    return { Etapa: net_(n.Etapa), Nivell: net_(n.Nivell), Prefix: net_(n.Prefix), Codi_nivell: net_(n.Codi_nivell),
             Grups_minims: Number(n.Grups_minims) || 0, Subconjunts: Number(n.Subconjunts) || 0 };
  });
}
function docents_() {
  return llegir_('Docents').map(function (d) {
    let dir = 'Cap';
    if (d.Direccio === true || net_(d.Direccio).toUpperCase() === 'TRUE' || net_(d.Direccio) === 'Equip directiu') dir = 'Equip directiu';
    else if (net_(d.Direccio) === 'Director') dir = 'Director';
    return { Codi: net_(d.Codi), Nom: net_(d.Nom), Jornada: Number(d.Jornada) || 1, Direccio: dir, Notes: net_(d.Notes),
             Tutor: d.Tutor === true || net_(d.Tutor).toUpperCase() === 'TRUE', Carrecs: Number(d.Carrecs) || 0, Email: net_(d.Email).toLowerCase(),
             Etapa_docent: ETAPES_DOCENT.indexOf(net_(d.Etapa_docent)) >= 0 ? net_(d.Etapa_docent) : '' };
  });
}
function diesLlegits_(v) {
  const t = net_(v);
  return t ? t.split(/[\s,;]+/).map(Number).filter(function (n) { return n >= 1 && n <= 5; }) : [];
}
function restriccions_() {
  const num = function (v) { return v === '' || v == null ? '' : Number(v); };
  return llegir_('Restriccions').map(function (r) {
    return { Id: net_(r.Id), Aplica_a: net_(r.Aplica_a), Objecte: net_(r.Objecte), Tipus: net_(r.Tipus), Dies: diesLlegits_(r.Dies), Dia: diesLlegits_(r.Dies).length === 1 ? diesLlegits_(r.Dies)[0] : '', Inici_min: num(r.Inici_min),
             Fi_min: num(r.Fi_min), Valor: num(r.Valor), Descripcio: net_(r.Descripcio), Nivell: net_(r.Nivell), Pes: num(r.Pes),
             Origen: net_(r.Origen), Estat: net_(r.Estat) };
  });
}
function formularisBrut_() {
  const llista = function (v) { return net_(v) ? net_(v).split(',').map(net_).filter(Boolean) : []; };
  return llegir_('Formularis').map(function (f) {
    return { Docent: net_(f.Docent), Token: net_(f.Token), Estat: net_(f.Estat) || 'Pendent',
             Enviat_ms: f.Enviat_ms === '' ? '' : Number(f.Enviat_ms), Respost_ms: f.Respost_ms === '' ? '' : Number(f.Respost_ms),
             Nivells_preferits: llista(f.Nivells_preferits), Nivells_evitar: llista(f.Nivells_evitar), Tutoria: net_(f.Tutoria), Comentaris: net_(f.Comentaris) };
  });
}
function desdoblaments_() {
  return llegir_('Desdoblaments').map(function (d) {
    return { Id: net_(d.Id), Nom: net_(d.Nom), Grup: net_(d.Grup),
             Activitats: net_(d.Activitats) ? net_(d.Activitats).split(',').map(net_).filter(Boolean) : [],
             Cicles: Number(d.Cicles) || 1,
             Franges: net_(d.Franges) ? net_(d.Franges).split(';').map(function (t) { const p = t.split('@'); return { Dia: Number(p[0]), Inici: p[1] }; }) : [],
             Notes: net_(d.Notes) };
  });
}
function franges_() {
  return llegir_('Franges').map(function (f) {
    return { Etapa: net_(f.Etapa), Dia: Number(f.Dia), Inici_min: Number(f.Inici_min), Fi_min: Number(f.Fi_min), Tipus: net_(f.Tipus),
             Minuts_docent: f.Minuts_docent === '' ? '' : Number(f.Minuts_docent), Docents_guardia: f.Docents_guardia === '' ? '' : Number(f.Docents_guardia) };
  });
}
function parametres_() {
  return llegir_('Parametres').map(function (x) { return { Clau: net_(x.Clau), Valor: Number(x.Valor) || 0, Notes: net_(x.Notes) }; });
}
function dedicacions_() {
  return llegir_('Dedicacions').map(function (x) { return { Concepte: net_(x.Concepte), Hores: Number(x.Hores) || 0, Notes: net_(x.Notes) }; });
}
function tipus_() {
  return llegir_('Tipus_activitat').map(function (t) {
    return { Tipus: net_(t.Tipus), Lectiva: net_(t.Lectiva) === 'Sí', Requereix_grup: net_(t.Requereix_grup) === 'Sí' };
  });
}
function activitats_() {
  return llegir_('Activitats').map(function (a) {
    const dest = net_(a.Destinataris) ? net_(a.Destinataris).split(',').map(net_).filter(Boolean) : [];
    return { Id: net_(a.Id), Nom: net_(a.Nom), Tipus: net_(a.Tipus), Abast: net_(a.Abast), Destinataris: dest.join(','), Dest: dest,
             Unitat: net_(a.Unitat), Unitats: Number(a.Unitats) || 1, Hores_setmana: Number(a.Hores_setmana) || 0,
             Min_docents: (a.Min_docents === '' || isNaN(Number(a.Min_docents))) ? 1 : Number(a.Min_docents), Hores_separables: Number(a.Hores_separables) || 0,
             Max_per_dia: a.Max_per_dia === '' ? '' : Number(a.Max_per_dia), Periode: net_(a.Periode) || 'Curs',
             Hores_docent_necessaries: Number(a.Hores_docent_necessaries) || 0, Notes: net_(a.Notes),
             Es_bloc: a.Es_bloc === true || net_(a.Es_bloc).toUpperCase() === 'TRUE', Bloc: net_(a.Bloc),
             Sessio_mode: MODES_SESSIO.indexOf(net_(a.Sessio_mode)) >= 0 ? net_(a.Sessio_mode) : 'Cap', Sessio_hores: Number(a.Sessio_hores) || 2 };
  });
}
function assignacions_() {
  return llegir_('Assignacions').map(function (a) {
    return { Id_activitat: net_(a.Id_activitat), Docent: net_(a.Docent), Hores: Number(a.Hores) || 0, Periode: net_(a.Periode) || 'Curs', Grup: net_(a.Grup) };
  });
}
function vincles_() {
  return llegir_('Vincles').map(function (v) {
    return { Id: net_(v.Id), Activitat_A: net_(v.Activitat_A), Activitat_B: net_(v.Activitat_B), Tipus: net_(v.Tipus), Notes: net_(v.Notes) };
  });
}
function normativa_() {
  return llegir_('Normativa').map(function (n) {
    return { Familia: net_(n.Familia), Etapes: net_(n.Etapes),
             Hores_lectives_jornada_completa: n.Hores_lectives_jornada_completa === '' ? '' : Number(n.Hores_lectives_jornada_completa),
             Hores_presencials_jornada_completa: n.Hores_presencials_jornada_completa === '' ? '' : Number(n.Hores_presencials_jornada_completa),
             Notes: net_(n.Notes) };
  });
}

function desdoblamentsAmbProblema_() {
  const ctx = ctx_(), acts = activitats_();
  return desdoblaments_().map(function (d) { return Object.assign({}, d, { Problema: comprovarDesdoblament_(d, ctx, acts) }); });
}

function ctx_() {
  const nivells = nivells_();
  return { nivells: nivells, grups: generarGrups_(nivells), tipus: tipus_() };
}

// Versió d'aquest servidor. Ha de coincidir amb VERSIO_FRONT de Dades_Index.html i VERSIO_FORM de Dades_Formulari.html.
const VERSIO = '2026-10-28-familia-2';

function estat_() {
  const nivells = nivells_();
  const etapes = [];
  nivells.forEach(function (n) { if (etapes.indexOf(n.Etapa) < 0) etapes.push(n.Etapa); });
  return {
    versio: VERSIO,
    urlMotor: configuracio_('URL_motor'), horarisMotor: horarisMotor_(), incidencies: incidenciesMotor_(), calcul: infoCalcul_(),
    periodes: PERIODES, nivells: nivells, grups: generarGrups_(nivells), etapes: etapes,
    docents: docents_(), tipus: tipus_(), activitats: activitats_(), assignacions: assignacions_(),
    vincles: vincles_(), normativa: normativa_(), dedicacions: dedicacions_(), franges: franges_(), parametres: parametres_(), desdoblaments: desdoblamentsAmbProblema_(),
    restriccions: restriccions_(), formularis: formularisBrut_().map(function (f) { const c = Object.assign({}, f); delete c.Token; return c; }),
    acces: infoAcces_(),
    enllac: diagnosticarFormulari(), formulari: diagnosticarFormulari()
  };
}

function idSeguent_(prefix, ids) {
  let max = 0;
  ids.forEach(function (id) {
    const m = String(id).match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return prefix + ('000' + (max + 1)).slice(-3);
}

/* ============================================================
 *  BLOQUEIG + HISTORIAL
 * ============================================================ */
function operacio_(accio, detall, fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    assegurarFulls_();
    exigirAdmin_();
    const resultat = fn();
    registrar_(accio, detall);
    const e = estat_();
    if (resultat !== undefined) e.resultat = resultat;
    return e;
  } finally {
    lock.releaseLock();
  }
}

function registrar_(accio, detall) {
  try {
    let usuari = '';
    try { usuari = Session.getActiveUser().getEmail(); } catch (e) { /* sense permís */ }
    obrirSS_().getSheetByName('Historial').appendRow([new Date(), usuari, accio, detall || '']);
  } catch (e) { /* l'historial mai ha de bloquejar el desat */ }
}

/* ============================================================
 *  MOTOR D'HORARIS (Google OR-Tools al Cloud Run)
 *  - exportarDadesMotor_: converteix el que hi ha al Sheets al JSON que llegeix el motor.
 *  - arrencarMotor: envia el JSON al servei i desa les sessions a la pestanya Horaris_motor.
 *  La URL del servei es guarda a Configuracio (URL_motor). La clau es guarda a les propietats del script
 *  (Extensions > Apps Script > Configuració > Propietats de l'script, CLAU_MOTOR), no al full.
 * ============================================================ */
function exportarDadesMotor_(periode) {
  const ctx = ctx_();
  const per = PERIODES.indexOf(periode) >= 0 ? periode : 'T1';
  const fr = franges_();
  const fiDinar = {};
  fr.filter(function (f) { return f.Tipus === 'Dinar'; }).forEach(function (f) {
    const k = f.Etapa + '|' + f.Dia;
    fiDinar[k] = fiDinar[k] === undefined ? f.Fi_min : Math.min(fiDinar[k], f.Fi_min);
  });
  const franges = fr.filter(function (f) { return f.Tipus === 'Classe'; }).map(function (f) {
    const d = fiDinar[f.Etapa + '|' + f.Dia];
    return { etapa: f.Etapa, dia: f.Dia, inici: f.Inici_min, fi: f.Fi_min, tarda: d !== undefined && f.Inici_min >= d };
  });

  const etapaDe = function (codi) { const g = grupDe_(codi); return g ? g.etapa : codi; };
  const assig = assignacions_();
  // Activitats amb grup (classes, projectes, tutories...) i activitats SENSE grup (reunions, guàrdies,
  // dedicacions, aula d'acollida...): aquestes només ocupen docents, no grups.
  const activitatsBase = activitats_().filter(function (a) {
    if (!(a.Hores_setmana > 0 && (a.Periode === 'Curs' || a.Periode === per))) return false;
    // Guàrdies: no entren al càlcul de grups. Surten després, de les hores no lectives que queden als docents (guardies.py)
    if (/Guàrdia/i.test(a.Tipus) || /Guàrdia/i.test(a.Nom)) return false;
    // Sense grup: només si té docents assignats (les que no en tenen són informatives, no s'agenden)
    if (a.Abast === 'cap') return assignacions_().some(function (x) { return x.Id_activitat === a.Id && x.Hores > 0; });
    return a.Dest.length > 0;
  }).map(function (a) {
    let units;
    const sensGrup = a.Abast === 'cap';
    const subs = a.Unitats > 1 ? unitatsDe_(a, ctx) : [];
    if (sensGrup) {
      // Sense grup: només poden anar a les franges de l'etapa de la família dels seus docents assignats
      const etapesDocs = [];
      assignacions_().filter(function (x) { return x.Id_activitat === a.Id && x.Hores > 0; }).forEach(function (x) {
        const d = docents_().filter(function (y) { return y.Codi === x.Docent; })[0];
        let etapesD = [];
        const n = d ? normativa_().filter(function (nn) { return nn.Familia === d.Etapa_docent; })[0] : null;
        if (n) {
          etapesD = n.Etapes.split(',').map(function (e) { return e.trim(); });
        } else {
          // Família sense definir: es dedueixen les etapes de les activitats de grup que fa aquest docent
          assignacions_().filter(function (y) { return y.Docent === x.Docent && y.Hores > 0 && y.Id_activitat !== a.Id; }).forEach(function (y) {
            const act = activitats_().filter(function (z) { return z.Id === y.Id_activitat; })[0];
            if (act && act.Dest.length) { const e = etapaDe(act.Dest[0]); if (etapesD.indexOf(e) < 0) etapesD.push(e); }
          });
        }
        etapesD.forEach(function (e) { if (etapesDocs.indexOf(e) < 0) etapesDocs.push(e); });
      });
      units = [{ codi: '-', minims: [], etapa: null, etapes: etapesDocs }];
    } else if (subs.length) {
      units = subs.map(function (codi) { return { codi: codi, minims: minimsDe_(codi, ctx), etapa: etapaDe(codi) }; });
    } else {
      const minims = [];
      a.Dest.forEach(function (d) { minimsDe_(d, ctx).forEach(function (m) { if (minims.indexOf(m) < 0) minims.push(m); }); });
      units = [{ codi: a.Dest.join('+'), minims: minims, etapa: etapaDe(a.Dest[0]) }];
    }
    const fixats = [];
    assig.filter(function (x) { return x.Id_activitat === a.Id && (x.Periode === 'Curs' || x.Periode === per) && fixats.indexOf(x.Docent) < 0; }).forEach(function (x) { fixats.push(x.Docent); });
    // Les activitats sense grup només poden fer-les els docents assignats (no hi ha pool de família).
    return {
      bloc_pare: !!a.Es_bloc, bloc: a.Bloc || null,
      id: a.Id, nom: a.Nom, tipus: a.Tipus, sense_grup: sensGrup,
      sincronitzat: a.Abast === 'nivell' && a.Unitat === 'Nivell',
      base: a.Id,
      bloc_2h: sensGrup && !/Guàrdia/i.test(a.Tipus) && a.Hores_setmana >= 2,
      // Sense grup: si no hi ha mínim definit, hi van tots els docents assignats (reunions, dedicacions)
      hores: a.Hores_setmana, min_docents: sensGrup ? (/Guàrdia/i.test(a.Tipus) ? ((a.Min_docents || 0) > 0 ? Number(a.Min_docents) : fixats.length) : (fixats.length ? 1 : 0)) : (a.Min_docents || 0),
      hores_separables: a.Hores_separables || 0,
      sessio_mode: a.Sessio_mode || 'Cap', sessio_hores: a.Sessio_hores || 2,
      max_per_dia: a.Max_per_dia === '' || a.Max_per_dia == null ? null : Number(a.Max_per_dia),
      units: units, familia: sensGrup ? '' : famDeEtapa_(etapaDe(a.Dest[0])),
      docents_fixos: (sensGrup || fixats.length) ? fixats : null, reduccio: 1,
      assigs: assig.filter(function (x) { return x.Id_activitat === a.Id && (x.Periode === 'Curs' || x.Periode === per); }).map(function (x) { return { docent: x.Docent, grup: net_(x.Grup) }; })
    };
  });

  const activitats = [].concat.apply([], activitatsBase.map(separaPerGrup_));
  // Desdoblaments (p. ex. STEAM 4E + Laboratori per subgrups): l'activitat base cedeix 2 hores del seu grup
  // a un bloc seguit en què cada subgrup fa STEAM i laboratori (un a cada hora, invertint-se)
  const desdoblaments = [];
  desdoblaments_().forEach(function (d) {
    if (!d.Activitats || d.Activitats.length < 2) return;
    const baseP = activitats.filter(function (a) { return (a.base || a.id) === d.Activitats[0] && !a.bloc; });
    const labP = activitats.filter(function (a) { return (a.base || a.id) === d.Activitats[1] && !a.bloc; });
    if (baseP.length !== 1 || labP.length !== 1) return;
    const base = baseP[0], lab = labP[0];
    if (!lab.units || lab.units.length !== 2) return;
    const uGrup = base.units.filter(function (u) { return u.codi === d.Grup; })[0];
    if (!uGrup) return;
    const ua = lab.units[0], ub = lab.units[1];
    const subAB = Object.assign({}, base, { id: base.id + '@sub' + ua.codi, nom: base.nom + ' (' + ua.codi + ')', units: [ua], hores: 1, docents_fixos: null, base: base.id, desdoblament: d.Id, sincronitzat: false });
    const subCD = Object.assign({}, base, { id: base.id + '@sub' + ub.codi, nom: base.nom + ' (' + ub.codi + ')', units: [ub], hores: 1, docents_fixos: null, base: base.id, desdoblament: d.Id, sincronitzat: false });
    base.hores_per_unitat = {}; base.hores_per_unitat[uGrup.codi] = base.hores - 2;
    base.desdoblament = d.Id; lab.desdoblament = d.Id;
    desdoblaments.push({ id: d.Id, base: base.id, lab: lab.id, grup: uGrup.codi, ab: ua.codi, cd: ub.codi, sub_ab: subAB.id, sub_cd: subCD.id });
    activitats.push(subAB, subCD);
  });
  // Jornada, hores lectives i no lectives de cada docent (normativa), dedicacions i reunions assignades.
  // guardia_disponible = no lectives - dedicacions - reunions: les guàrdies surten d'aquí.
  const normTaula = normativa_();
  const dedTaula = dedicacions_();
  const dedHores = function (concepte) {
    const x = dedTaula.filter(function (y) { return y.Concepte === concepte; })[0];
    return x ? x.Hores : 0;
  };
  const senseGrupIds = {};
  activitats.forEach(function (a) { if (a.sense_grup) senseGrupIds[a.id] = true; });
  const docents = docents_().map(function (d) {
    const jor = Number(d.Jornada) || 0;
    const nm = normTaula.filter(function (n) { return n.Familia === d.Etapa_docent; })[0];
    const lect = nm ? (Number(nm.Hores_lectives_jornada_completa) || 0) * jor : null;
    const pres = nm ? (Number(nm.Hores_presencials_jornada_completa) || 0) * jor : null;
    const noLect = (lect !== null && pres !== null) ? pres - lect : null;
    // Dedicacions LECTIVES: tutoria, càrrecs i direcció. Compten com a hores lectives, no resten de les no lectives.
    let dedic = (d.Tutor === true ? dedHores('Tutor') : 0) + (Number(d.Carrecs) || 0) * dedHores('Carrec');
    if (d.Direccio === 'Director') dedic += dedHores('Director');
    else if (d.Direccio === 'Equip directiu') dedic += dedHores('Equip directiu');
    // Reunions NO lectives: activitats sense grup amb tipus no lectiu (les lectives, com l'Aula d'acollida, no hi entren)
    const tipusLectiu = {};
    tipus_().forEach(function (t) { tipusLectiu[t.Tipus] = t.Lectiva; });
    const reunions = assignacions_().filter(function (x) {
      if (!(x.Docent === d.Codi && x.Hores > 0 && senseGrupIds[x.Id_activitat])) return false;
      const act = activitats.filter(function (a) { return a.id === x.Id_activitat; })[0];
      return !(act && tipusLectiu[act.tipus]);
    }).reduce(function (sum, x) { return sum + x.Hores; }, 0);
    return { codi: d.Codi, nom: d.Nom, familia: d.Etapa_docent || '', jornada: jor,
             lectives: lect, no_lectives: noLect, dedicacions: dedic, reunions_assignades: reunions,
             guardia_disponible: noLect === null ? null : noLect - reunions };
  });
  // Patis amb el seu cost per al docent (15 min de pati = Minuts_docent) i les guàrdies que demana
  const patis = fr.filter(function (f) { return f.Tipus === 'Pati'; }).map(function (f) {
    return { etapa: f.Etapa, dia: f.Dia, inici: f.Inici_min, fi: f.Fi_min,
             minuts_docent: f.Minuts_docent === '' ? 0 : f.Minuts_docent,
             docents_guardia: f.Docents_guardia === '' ? 0 : f.Docents_guardia };
  });
  const restriccions = restriccions_().filter(function (r) { return r.Estat === 'Validada'; }).map(function (r) {
    return { aplica: r.Aplica_a, objecte: r.Objecte, tipus: r.Tipus, nivell: r.Nivell, pes: r.Pes === '' ? 5 : r.Pes,
             dies: r.Dies, dia: null, inici: r.Inici_min === '' ? null : r.Inici_min, fi: r.Fi_min === '' ? null : r.Fi_min,
             valor: r.Valor === '' ? null : r.Valor, estat: r.Estat };
  });
  const grups = ctx.grups.map(function (g) { return { codi: g.codi, tipus: g.tipus, minims: minimsDe_(g.codi, ctx) }; });
  // Hores que cada docent té assignades a cada activitat (objectiu: el motor ha de posar-les)
  // Objectius d'hores: cada assignació apunta a l'activitat (partida per grup si cal) que li correspon
  const idsFinals = {};
  activitats.forEach(function (a) { idsFinals[a.id] = true; });
  const objectius = [];
  assignacions_().filter(function (x) {
    return x.Hores > 0 && (x.Periode === 'Curs' || x.Periode === per);
  }).forEach(function (x) {
    const base = x.Id_activitat;
    const grupX = net_(x.Grup);
    const partida = assignacions_().some(function (y) { return y.Id_activitat === base && net_(y.Grup); });
    const destí = partida ? (grupX ? base + '@' + grupX : base + '@resta') : base;
    if (idsFinals[destí]) objectius.push({ docent: x.Docent, activitat: destí, hores: x.Hores });
  });
  const dinars = fr.filter(function (f) { return f.Tipus === 'Dinar'; }).map(function (f) { return { etapa: f.Etapa, dia: f.Dia, inici: f.Inici_min, fi: f.Fi_min }; });
  // Pista: l'últim horari desat. El solver hi comença, en lloc de començar de zero a cada càlcul.
  const pista = [];
  const vistes = {};
  llegir_('Horaris_motor').forEach(function (r) {
    const act = net_(r.Activitat), dia = Number(r.Dia), ini = net_(r.Inici).replace(/^'/, '');
    if (!act || !ini) return;
    const k = act + '|' + dia + '|' + ini;
    if (!vistes[k]) {
      vistes[k] = true;
      const hm = ini.split(':');
      pista.push({ activitat: act, dia: dia, inici: Number(hm[0]) * 60 + Number(hm[1]), unitats: [], docents: net_(r.Docents) ? net_(r.Docents).split(',') : [] });
    }
    const p = pista.filter(function (x) { return x.activitat === act && x.dia === dia && x.inici === Number(ini.split(':')[0]) * 60 + Number(ini.split(':')[1]); })[0];
    if (p && net_(r.Unitats)) net_(r.Unitats).split(',').forEach(function (u) { if (p.unitats.indexOf(u) < 0) p.unitats.push(u); });
  });
  return { periode: per, franges: franges, dinars: dinars, patis: patis, pista: pista, docents: docents, activitats: activitats, desdoblaments: desdoblaments, restriccions: restriccions, grups: grups, objectius: objectius,
           parametres: { pes_gap: 10, pes_reduccio: 3, temps_segons: 3000 } };
}

/** Desa (o substitueix) una clau a la pestanya Configuracio. */
function desarConfig_(clau, valor) {
  const f = obrirSS_().getSheetByName('Configuracio');
  const files = f.getLastRow() > 1 ? f.getRange(2, 1, f.getLastRow() - 1, 2).getValues().filter(function (r) { return net_(r[0]) !== clau; }) : [];
  files.push([clau, valor]);
  f.getRange(2, 1, Math.max(files.length, 1), 2).clearContent();
  f.getRange(2, 1, files.length, 2).setValues(files);
}

/** Informació del càlcul: què s'ha demanat i quin horari està desat. */
function infoCalcul_() {
  function llegeix(clau) {
    try { const v = configuracio_(clau); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  return { sollicitat: llegeix('CALCUL_SOLLICITAT'), desat: llegeix('CALCUL_DESAT') };
}

/**
 * Si una activitat té docents assignats a grups concrets (Assignacions.Grup), es parteix en una
 * activitat per grup: cada grup només té els seus docents. Els grups sense assignació concreta
 * queden en una activitat «resta».
 */
function separaPerGrup_(o) {
  // Activitats de tota la ESO sense hores separables (p. ex. Tutoria): mai es parteixen per curs.
  // Tots els docents assignats formen un únic pool i totes les unitats van a la mateixa hora.
  if (o.sincronitzat && !(o.hores_separables > 0)) {
    const tots = [];
    (o.assigs || []).forEach(function (x) { if (tots.indexOf(x.docent) < 0) tots.push(x.docent); });
    return [Object.assign({}, o, { assigs: undefined, docents_fixos: tots.length ? tots : null })];
  }
  const amb = (o.assigs || []).filter(function (x) { return x.grup; });
  if (!amb.length || o.sense_grup) return [Object.assign({}, o, { assigs: undefined })];
  const grups = [];
  amb.forEach(function (x) { if (grups.indexOf(x.grup) < 0) grups.push(x.grup); });
  const out = [], usats = {};
  grups.forEach(function (g) {
    const units = o.units.filter(function (u) { return u.codi === g || u.minims.indexOf(g) >= 0; });
    if (!units.length) return;
    units.forEach(function (u) { usats[u.codi] = true; });
    const docs = o.assigs.filter(function (x) { return x.grup === g; }).map(function (x) { return x.docent; });
    out.push(Object.assign({}, o, { id: o.id + '@' + g, nom: o.nom + ' (' + g + ')', units: units, docents_fixos: docs, assigs: undefined }));
  });
  const resta = o.units.filter(function (u) { return !usats[u.codi]; });
  if (resta.length) {
    const docs = o.assigs.filter(function (x) { return !x.grup; }).map(function (x) { return x.docent; });
    out.push(Object.assign({}, o, { id: o.id + '@resta', units: resta, docents_fixos: docs.length ? docs : null, assigs: undefined }));
  }
  return out;
}

function desarUrlMotor(url) {
  return operacio_('Desa URL del motor', url, function () {
    const u = net_(url).replace(/\/+$/, '');
    if (u && !/^https:\/\/.+/.test(u)) throw new Error('La URL del motor ha de començar per https://');
    const f = obrirSS_().getSheetByName('Configuracio');
    const files = f.getLastRow() > 1 ? f.getRange(2, 1, f.getLastRow() - 1, 2).getValues().filter(function (r) { return net_(r[0]) !== 'URL_motor'; }) : [];
    files.push(['URL_motor', u]);
    f.getRange(2, 1, Math.max(files.length, 1), 2).clearContent();
    f.getRange(2, 1, files.length, 2).setValues(files);
  });
}

/** Envia el càlcul al servei i retorna el número de tasca a l'instant (no espera el resultat). */
function arrencarMotor(periode) {
  exigirAdmin_();
  const url = configuracio_('URL_motor');
  if (!url) throw new Error("Falta la URL del motor (pestanya Horaris, bloc «Motor»).");
  const clau = PropertiesService.getScriptProperties().getProperty('CLAU_MOTOR');
  if (!clau) throw new Error("Falta la clau del motor: afegeix la propietat CLAU_MOTOR a Configuració del projecte (Apps Script).");
  const dades = exportarDadesMotor_(periode || 'T1');
  const resp = UrlFetchApp.fetch(url + '/iniciar', {
    method: 'post', contentType: 'application/json', headers: { 'X-Clau': clau },
    payload: JSON.stringify(dades), muteHttpExceptions: true
  });
  const codi = resp.getResponseCode();
  if (codi !== 200) throw new Error('El servei del motor ha respost ' + codi + ': ' + resp.getContentText().slice(0, 300));
  const job = JSON.parse(resp.getContentText()).job_id;
  PropertiesService.getScriptProperties().setProperty('ULTIM_JOB', job);
  desarConfig_('CALCUL_SOLLICITAT', JSON.stringify({ data: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'), periode: periode || 'T1', tasca: job }));
  registrar_('Motor', 'Tasca enviada ' + job);
  return { jobId: job };
}

/** Demana al servei que aturi la tasca en curs. El càlcul es para a mig camí i no es desa cap horari parcial. */
function cancellarMotor(jobId) {
  exigirAdmin_();
  const url = configuracio_('URL_motor');
  const clau = PropertiesService.getScriptProperties().getProperty('CLAU_MOTOR');
  if (!url || !clau) throw new Error("Falta la URL o la clau del motor.");
  const resp = UrlFetchApp.fetch(url + '/cancellar/' + encodeURIComponent(net_(jobId)), {
    method: 'post', headers: { 'X-Clau': clau }, muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) throw new Error('No s\'ha pogut aturar: el servei ha respost ' + resp.getResponseCode());
  registrar_('Motor', 'Tasca aturada ' + jobId);
  return { ok: true };
}

/** Darrera tasca enviada (per recuperar el seguiment si es recarrega la pàgina). */
function ultimMotor() {
  exigirAdmin_();
  return { jobId: PropertiesService.getScriptProperties().getProperty('ULTIM_JOB') || '' };
}

/** Consulta l'estat d'una tasca. Quan és FET, desa l'horari i les incidències al full. */
function estatMotor(jobId) {
  exigirAdmin_();
  const url = configuracio_('URL_motor');
  const clau = PropertiesService.getScriptProperties().getProperty('CLAU_MOTOR');
  if (!url || !clau) throw new Error("Falta la URL o la clau del motor.");
  const resp = UrlFetchApp.fetch(url + '/estat/' + encodeURIComponent(net_(jobId)), {
    method: 'get', headers: { 'X-Clau': clau }, muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) throw new Error('El servei del motor ha respost ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 200));
  const e = JSON.parse(resp.getContentText());
  if (e.estat === 'FET' && e.resultat) {
    const resum = desarResultatMotor_(e.resultat, jobId);
    return { estat: 'FET', resum: resum, segons: e.segons };
  }
  if (e.estat === 'ERROR') return { estat: 'ERROR', missatge: e.missatge || 'Error al motor.' };
  if (e.estat === 'CANCELAT') return { estat: 'CANCELAT' };
  return { estat: e.estat || 'EN_CURS' };
}

/** Desa al full les sessions (Horaris_motor) i les incidències (Incidencies_motor). */
function desarResultatMotor_(r, jobId) {
  const files = [];
  (r.sessions || []).forEach(function (s) {
    // Activitats sense grup tenen minims buit: es desen igualment, amb el grup en blanc
    (s.minims.length ? s.minims : ['']).forEach(function (m) {
      files.push({ Activitat: s.activitat, Nom: s.nom, Dia: s.dia, Inici: "'" + hhmm_(s.inici), Fi: "'" + hhmm_(s.fi), Minim: m,
                   Unitats: s.unitats.join(','), Docents: s.docents.join(','), Reduccio: s.reduccio.join(',') });
    });
  });
  escriure_('Horaris_motor', files);
  const inc = [];
  (r.violacions || []).forEach(function (v) { inc.push({ Prioritat: v.prioritat, Tipus: v.tipus, Aplica: v.aplica, Objecte: v.objecte, Detall: v.detall, Nivell: v.nivell }); });
  (r.hores_pendents || []).forEach(function (h) { inc.push({ Prioritat: 'Hores', Tipus: 'Hores pendents', Aplica: 'Activitat', Objecte: h.activitat, Detall: h.activitat + ' (' + h.unitat + '): falten ' + h.falten + ' h · franges possibles ' + h.franges_possibles + ', amb docents lliures ' + h.franges_amb_docents + ', de tarda ' + h.franges_de_tarda, Nivell: '' }); });
  (r.docents_pendents || []).forEach(function (d) { inc.push({ Prioritat: 'Docents', Tipus: 'Docents pendents', Aplica: 'Activitat', Objecte: d.activitat, Detall: d.activitat + ' · ' + d.franja + ': falten ' + d.falten + ' docent(s)', Nivell: '' }); });
  (r.hores_docent_pendents || []).forEach(function (d) { inc.push({ Prioritat: 'Docents', Tipus: 'Hores de docent', Aplica: 'Docent', Objecte: d.docent, Detall: d.docent + ' · ' + d.activitat + ': falten ' + d.falten + ' h de les ' + d.assignades, Nivell: '' }); });
  (r.auditoria || []).forEach(function (e) { inc.push({ Prioritat: 'Auditoria', Tipus: 'Error d\'auditoria', Aplica: 'Motor', Objecte: '', Detall: e, Nivell: 'Obligatòria' }); });
  escriure_('Incidencies_motor', inc);
  desarConfig_('CALCUL_DESAT', JSON.stringify({
    data: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'),
    versio: r.versio || null, estat: r.estat || '', complet: !!r.complet,
    sessions: (r.sessions || []).length, auditoria: r.auditoria ? r.auditoria.length : null, tasca: jobId || '',
    estadistiques: r.estadistiques || null
  }));
  registrar_('Motor', (r.estat || '') + ' · ' + (r.sessions || []).length + ' sessions · ' + inc.length + ' incidències');
  return { complet: !!r.complet, optim: !!r.optim, sessions: (r.sessions || []).length, missatge: r.missatge || '',
           violacions: r.violacions || [], hores_pendents: r.hores_pendents || [], docents_pendents: r.docents_pendents || [],
           hores_docent_pendents: r.hores_docent_pendents || [], diagnostic: r.diagnostic || [], estat: r.estat, valor: r.valor,
           versio: r.versio || '', auditoria: r.auditoria || [] };
}

function incidenciesMotor_() {
  return llegir_('Incidencies_motor').map(function (x) {
    return { Prioritat: net_(x.Prioritat), Tipus: net_(x.Tipus), Aplica: net_(x.Aplica), Objecte: net_(x.Objecte), Detall: net_(x.Detall), Nivell: net_(x.Nivell) };
  });
}

/** Converteix una hora llegida del Sheets (text o valor de temps) a «HH:mm». */
function horaTxt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, obrirSS_().getSpreadsheetTimeZone(), 'HH:mm');
  return net_(v).replace(/^'/, '');
}

function horarisMotor_() {
  return llegir_('Horaris_motor').map(function (x) {
    return { Activitat: net_(x.Activitat), Nom: net_(x.Nom), Dia: Number(x.Dia), Inici: horaTxt_(x.Inici), Fi: horaTxt_(x.Fi), Minim: net_(x.Minim),
             Unitats: net_(x.Unitats), Docents: net_(x.Docents) ? net_(x.Docents).split(',') : [], Reduccio: net_(x.Reduccio) };
  });
}