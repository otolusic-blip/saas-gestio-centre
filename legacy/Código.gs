/**
 * PUNT D'ENTRADA DE LA WEB APP
 */

function autoritzarDrive() {
  var masterFolder= DriveApp.getRootFolder();
  masterFolder.createFolder("Test")

}
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'aprovar_alta') {
    return processarAprovacioDesDeMail(e.parameter.email, e.parameter.nom, e.parameter.cognoms);
  }
  return HtmlService.createTemplateFromFile('Index')
      .evaluate()
      .setTitle('Gestió Centre')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * VERIFICACIÓ D'USUARI I PERMISOS (Cridat automàticament des del frontend)
 */
function obtenirUsuariActual() {
  try {
    var emailUsuari = Session.getActiveUser().getEmail();
    // Si s'executa en entorn de desenvolupament local/sense sessió activa
    if (!emailUsuari || emailUsuari === "") {
      Logger.log("1")
      return {
        autenticat: false,
        missatge: "No s'ha pogut detectar la sessió de Google Workspace."
      };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Inf_Docents');
    
    if (!sheet) {
      Logger.log("2")
      return {
        autenticat: false,
        missatge: "Error de BDD: No s'ha trobat la pestanya 'Inf_Docents'."
      };
    }

    var data = sheet.getDataRange().getValues();
    var headers = data[0];
    
    var colEmail = headers.indexOf('Email');
    var colNom = headers.indexOf('Nom');
    var colCognoms = headers.indexOf('Cognoms');
    var colNivell = headers.indexOf('Nivell_Permisos');
    var colRol = headers.indexOf('Rol_Nom');
    var colEstat = headers.indexOf('Estat');

    // Recerca de l'usuari a la BDD
    for (var i = 1; i < data.length; i++) {
      var emailFila = data[i][colEmail] ? data[i][colEmail].toString().toLowerCase().trim() : "";
      
      if (emailFila === emailUsuari.toLowerCase().trim()) {
        var estat = data[i][colEstat] ? data[i][colEstat].toString().toUpperCase() : "INACTIU";
        if (estat !== "ACTIU") {
          Logger.log("3")
          return {
            autenticat: false,
            missatge: "El teu usuari es troba actualment INACTIU. Contacta amb la direcció."
          };
        }

        var nivell = parseInt(data[i][colNivell], 10) || 1;
        Logger.log(data[i][colNivell])
        return {
          registrat: true,
          email: emailUsuari,
          nom: data[i][colNom] + " " + data[i][colCognoms],
          nivell: data[i][colNivell] || 1, // Extret de la columna Nivell_Permisos
          rol: data[i][colRol] || "Docent",
          estat: estat
        };
      }
    }
    Logger.log(emailUsuari)
    // Si el correu no està registrat a Inf_Docents
    return {
      autenticat: false,
      missatge: "L'usuari (" + emailUsuari + ") no té permís d'accés a aquest aplicatiu."
    };
  } catch (error) {
    return {
      autenticat: false,
      missatge: "Error intern de servidors: " + error.message
    };
  }
}

/**
 * AFEGIR UN NOU DOCENT A LA BDD (Inf_Docents)
 * Requereix permís de Nivell 5 (Admin)
 */
/**
 * AFEGIR UN NOU DOCENT A LA BDD (Inf_Docents)
 */
function crearNouDocent(dades) {
  try {
    var usuariExecutador = obtenirUsuariActual();
    Logger.log(usuariExecutador)
    if (!usuariExecutador.registrat){
      Logger.log(usuariExecutador.registrat)
    }
    if (usuariExecutador.nivell<5){
      Logger.log("nivell")
    }
    if (!usuariExecutador.registrat || usuariExecutador.nivell < 5) {
      return { exit: false, missatge: "Accés denegat: Només els Administradors (Nivell 5) poden crear usuaris." };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Inf_Docents');
    if (!sheet) return { exit: false, missatge: "No s'ha trobat la pestanya 'Inf_Docents'." };

    var data = sheet.getDataRange().getValues();
    if (data.length === 0) return { exit: false, missatge: "El full 'Inf_Docents' està buit." };

    var headers = data[0].map(function(h) { return h.toString().trim(); });

    function trobarIndexColumna(nomsPossibles) {
      for (var i = 0; i < headers.length; i++) {
        var hNeteja = headers[i].toLowerCase().replace(/[^a-z0-9]/g, '');
        for (var j = 0; j < nomsPossibles.length; j++) {
          var pNeteja = nomsPossibles[j].toLowerCase().replace(/[^a-z0-9]/g, '');
          if (hNeteja === pNeteja) return i;
        }
      }
      return -1;
    }

    var colID = trobarIndexColumna(['ID_Docent', 'ID', 'ID Docent']);
    var colNom = trobarIndexColumna(['Nom']);
    var colCognoms = trobarIndexColumna(['Cognoms', 'Cognom']);
    var colEmail = trobarIndexColumna(['Email', 'Correu', 'Mail']);
    var colNivell = trobarIndexColumna(['Nivell_Permisos', 'Nivell', 'Permisos']);
    var colRol = trobarIndexColumna(['Rol_Nom', 'Rol', 'Càrrec', 'Carrec']);
    var colEstat = trobarIndexColumna(['Estat']);
    var colDataAlta = trobarIndexColumna(['Data_Alta', 'Data Alta', 'Data']);
    var colSACE = trobarIndexColumna(['SACE']);
    var colSteamVals = trobarIndexColumna(['STEAM_o_VALS', 'STEAM_VALS', 'STEAM', 'VALS']);

    if (colID === -1 || colEmail === -1) {
      return { exit: false, missatge: "Error de capçaleres: No s'ha trobat la columna 'ID_Docent' o 'Email'." };
    }

    var emailBuscar = dades.email.toLowerCase().trim();

    // Comprovar duplicats i cercar últim ID
    var maxNum = 0;
    var prefixDetectat = "DC-";

    for (var i = 1; i < data.length; i++) {
      if (colEmail !== -1 && data[i][colEmail]) {
        var emailExistent = data[i][colEmail].toString().toLowerCase().trim();
        if (emailExistent === emailBuscar) {
          return { exit: false, missatge: "El correu " + emailBuscar + " ja està registrat a la BDD." };
        }
      }

      if (data[i][colID]) {
        var idStr = data[i][colID].toString().trim();
        var match = idStr.match(/^([A-Za-z]+-?)(\d+)$/);
        if (match) {
          prefixDetectat = match[1];
          var num = parseInt(match[2], 10);
          if (num > maxNum) maxNum = num;
        } else {
          var numOnly = idStr.replace(/\D/g, '');
          if (numOnly) {
            var n = parseInt(numOnly, 10);
            if (n > maxNum) maxNum = n;
          }
        }
      }
    }

    var nouNum = maxNum + 1;
    var numFormatat = ("000" + nouNum).slice(-3);
    var nouID = prefixDetectat + numFormatat;

    var avui = new Date();
    var dataAlta = Utilities.formatDate(avui, ss.getSpreadsheetTimeZone(), "dd/MM/yyyy");

    var novaFila = new Array(headers.length).fill("");

    if (colID !== -1) novaFila[colID] = nouID;
    if (colNom !== -1) novaFila[colNom] = dades.nom.trim();
    if (colCognoms !== -1) novaFila[colCognoms] = dades.cognoms.trim();
    if (colEmail !== -1) novaFila[colEmail] = emailBuscar;
    if (colNivell !== -1) novaFila[colNivell] = parseInt(dades.nivell, 10);
    if (colRol !== -1) novaFila[colRol] = dades.rol.trim();
    if (colEstat !== -1) novaFila[colEstat] = 'ACTIU';
    if (colDataAlta !== -1) novaFila[colDataAlta] = dataAlta;
    if (colSACE !== -1) novaFila[colSACE] = dades.sace ? dades.sace.trim() : "";
    if (colSteamVals !== -1) novaFila[colSteamVals] = dades.steamVals || "Cap";

    sheet.appendRow(novaFila);

    return { 
      exit: true, 
      missatge: "Usuari creat amb èxit! ID assignat: " + nouID + " (" + dades.nom + " " + dades.cognoms + ")." 
    };

  } catch (error) {
    return { exit: false, missatge: "Error en crear el docent: " + error.message };
  }
}

/**
 * CERCAR DOCENTS PER A MODIFICACIÓ
 */
function buscarDocents(criteri) {
  try {
    var usuariExecutador = obtenirUsuariActual();
    if (!usuariExecutador.registrat || usuariExecutador.nivell < 5) {
      return { exit: false, missatge: "Accés denegat: Permís insuficient." };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Inf_Docents');
    if (!sheet) return { exit: false, missatge: "No s'ha trobat 'Inf_Docents'." };

    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return { exit: true, resultat: [] };

    var headers = data[0].map(function(h) { return h.toString().trim(); });

    function trobarIndexColumna(nomsPossibles) {
      for (var i = 0; i < headers.length; i++) {
        var hNeteja = headers[i].toLowerCase().replace(/[^a-z0-9]/g, '');
        for (var j = 0; j < nomsPossibles.length; j++) {
          var pNeteja = nomsPossibles[j].toLowerCase().replace(/[^a-z0-9]/g, '');
          if (hNeteja === pNeteja) return i;
        }
      }
      return -1;
    }

    var colID = trobarIndexColumna(['ID_Docent', 'ID', 'ID Docent']);
    var colNom = trobarIndexColumna(['Nom']);
    var colCognoms = trobarIndexColumna(['Cognoms', 'Cognom']);
    var colEmail = trobarIndexColumna(['Email', 'Correu', 'Mail']);
    var colNivell = trobarIndexColumna(['Nivell_Permisos', 'Nivell', 'Permisos']);
    var colRol = trobarIndexColumna(['Rol_Nom', 'Rol', 'Càrrec', 'Carrec']);
    var colEstat = trobarIndexColumna(['Estat']);
    var colDataAlta = trobarIndexColumna(['Data_Alta', 'Data Alta', 'Data']);
    var colSACE = trobarIndexColumna(['SACE']);
    var colSteamVals = trobarIndexColumna(['STEAM_o_VALS', 'STEAM_VALS', 'STEAM', 'VALS']);

    var query = (criteri || "").toString().toLowerCase().trim();
    var resultats = [];

    for (var i = 1; i < data.length; i++) {
      var id = colID !== -1 && data[i][colID] ? data[i][colID].toString() : "";
      var nom = colNom !== -1 && data[i][colNom] ? data[i][colNom].toString() : "";
      var cognoms = colCognoms !== -1 && data[i][colCognoms] ? data[i][colCognoms].toString() : "";
      var email = colEmail !== -1 && data[i][colEmail] ? data[i][colEmail].toString() : "";
      var nivell = colNivell !== -1 && data[i][colNivell] ? data[i][colNivell].toString() : "1";
      var rol = colRol !== -1 && data[i][colRol] ? data[i][colRol].toString() : "";
      var estat = colEstat !== -1 && data[i][colEstat] ? data[i][colEstat].toString() : "ACTIU";
      var dataAltaM = colDataAlta !== -1 && data[i][colDataAlta] ? data[i][colDataAlta].toString() : "";
      var sace = colSACE !== -1 && data[i][colSACE] ? data[i][colSACE].toString() : "";
      var steamVals = colSteamVals !== -1 && data[i][colSteamVals] ? data[i][colSteamVals].toString() : "Cap";
      var parts= dataAltaM.split("/")
      var dataAlta= parts[2]+"-"+parts[1]+"-"+parts[0]
      var textComplet = (id + " " + nom + " " + cognoms + " " + email + " " + sace).toLowerCase();

      if (!query || textComplet.indexOf(query) !== -1) {
        resultats.push({
          id: id,
          nom: nom,
          cognoms: cognoms,
          email: email,
          nivell: nivell,
          rol: rol,
          estat: estat,
          dataAlta: dataAlta,
          sace: sace,
          steamVals: steamVals
        });
      }
    }
    Logger.log(resultats)
    return { exit: true, resultat: resultats };

  } catch (error) {
    return { exit: false, missatge: "Error en cercar: " + error.message };
  }
}

/**
 * GUARDAR MODIFICACIONS D'UN DOCENT
 */
function guardarModificacioDocent(dades) {
  try {
    var usuariExecutador = obtenirUsuariActual();
    if (!usuariExecutador.registrat || usuariExecutador.nivell < 5) {
      return { exit: false, missatge: "Accés denegat: Només Administradors (Nivell 5)." };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Inf_Docents');
    if (!sheet) return { exit: false, missatge: "No s'ha trobat 'Inf_Docents'." };

    var data = sheet.getDataRange().getValues();
    var headers = data[0].map(function(h) { return h.toString().trim(); });

    function trobarIndexColumna(nomsPossibles) {
      for (var i = 0; i < headers.length; i++) {
        var hNeteja = headers[i].toLowerCase().replace(/[^a-z0-9]/g, '');
        for (var j = 0; j < nomsPossibles.length; j++) {
          var pNeteja = nomsPossibles[j].toLowerCase().replace(/[^a-z0-9]/g, '');
          if (hNeteja === pNeteja) return i;
        }
      }
      return -1;
    }

    var colID = trobarIndexColumna(['ID_Docent', 'ID', 'ID Docent']);
    var colNom = trobarIndexColumna(['Nom']);
    var colCognoms = trobarIndexColumna(['Cognoms', 'Cognom']);
    var colEmail = trobarIndexColumna(['Email', 'Correu', 'Mail']);
    var colNivell = trobarIndexColumna(['Nivell_Permisos', 'Nivell', 'Permisos']);
    var colRol = trobarIndexColumna(['Rol_Nom', 'Rol', 'Càrrec', 'Carrec']);
    var colEstat = trobarIndexColumna(['Estat']);
    var colSACE = trobarIndexColumna(['SACE']);
    var colSteamVals = trobarIndexColumna(['STEAM_o_VALS', 'STEAM_VALS', 'STEAM', 'VALS']);

    if (colID === -1) return { exit: false, missatge: "No s'ha trobat la columna ID_Docent." };

    var filaTrobala = -1;
    var emailBuscar = dades.email.toLowerCase().trim();

    for (var i = 1; i < data.length; i++) {
      var idFila = data[i][colID] ? data[i][colID].toString().trim() : "";
      if (idFila === dades.id) {
        filaTrobala = i + 1;
      } else {
        if (colEmail !== -1 && data[i][colEmail]) {
          var emailExistent = data[i][colEmail].toString().toLowerCase().trim();
          if (emailExistent === emailBuscar) {
            return { exit: false, missatge: "El correu " + emailBuscar + " ja està associat a l'usuari " + idFila + "." };
          }
        }
      }
    }

    if (filaTrobala === -1) return { exit: false, missatge: "No s'ha trobat l'usuari " + dades.id };

    if (colNom !== -1) sheet.getRange(filaTrobala, colNom + 1).setValue(dades.nom.trim());
    if (colCognoms !== -1) sheet.getRange(filaTrobala, colCognoms + 1).setValue(dades.cognoms.trim());
    if (colEmail !== -1) sheet.getRange(filaTrobala, colEmail + 1).setValue(emailBuscar);
    if (colNivell !== -1) sheet.getRange(filaTrobala, colNivell + 1).setValue(parseInt(dades.nivell, 10));
    if (colRol !== -1) sheet.getRange(filaTrobala, colRol + 1).setValue(dades.rol.trim());
    if (colEstat !== -1) sheet.getRange(filaTrobala, colEstat + 1).setValue(dades.estat);
    if (colSACE !== -1) sheet.getRange(filaTrobala, colSACE + 1).setValue(dades.sace ? dades.sace.trim() : "");
    if (colSteamVals !== -1) sheet.getRange(filaTrobala, colSteamVals + 1).setValue(dades.steamVals || "Cap");

    return { exit: true, missatge: "Usuari " + dades.id + " actualitzat correctament!" };

  } catch (error) {
    return { exit: false, missatge: "Error en modificar: " + error.message };
  }
}

/**
 * Funció d'Inclusió nativa d'Apps Script per agafar fitxers HTML i incloure'ls
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
function sollicitarAltaOReactivacio(dades) {
  var adminEmail = Session.getEffectiveUser().getEmail();
  var webAppUrl = ScriptApp.getService().getUrl();

  var linkAprovar = webAppUrl + "?action=aprovar_alta" +
    "&email=" + encodeURIComponent(dades.email) +
    "&nom=" + encodeURIComponent(dades.nom) +
    "&cognoms=" + encodeURIComponent(dades.cognoms) +
    "&tipus=" + encodeURIComponent(dades.tipus);

  var títolAssumpte = (dades.tipus === 'REACTIVACIO') ? " Sol·licitud de REACTIVACIO: " : " Sol·licitud de NOVA ALTA: ";

  var cosHtml = `
    <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; max-width: 500px;">
      <h2 style="color: #2563eb;">${títolAssumpte}</h2>
      <p>S'ha rebut una petició d'accés a la plataforma del centre:</p>
      
      <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 16px 0;">
        <p style="margin: 4px 0;"><b>Tipus de petició:</b> ${dades.tipus}</p>
        <p style="margin: 4px 0;"><b>Nom:</b> ${dades.nom}</p>
        <p style="margin: 4px 0;"><b>Cognoms:</b> ${dades.cognoms}</p>
        <p style="margin: 4px 0;"><b>Correu:</b> ${dades.email}</p>
      </div>

      <p>Prem el botó inferior per aprovar la petició automàticament:</p>
      
      <a href="${linkAprovar}" style="background-color: #16a34a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; margin-top: 10px;">
        Aprovar Petició
      </a>
    </div>
  `;

  MailApp.sendEmail({
    to: adminEmail,
    subject: títolAssumpte + dades.nom + " " + dades.cognoms,
    htmlBody: cosHtml
  });

  return { exit: true };
}
// =========================================================================
// VARIABLE UNIVERSAL / GLOBAL PER A LA CARPETA ARREL DE DRIVE
// (Canvia el text entre cometes per la ID real de la teva carpeta a Google Drive)
// =========================================================================
var ID_CARPETA_ARREL_PROJECTES = "1-kpFTUUT4teCihAT_jk9Zesbyzel7rfD";


/**
 * Funció principal per crear un alumne i la seva carpeta a Drive
 */
function crearAlumne(dades) {
  try {
    // 1. Validació bàsica (Nom, Primer Cognom o Cognoms, Email i Curs)
    var primerCognom = (dades.primerCognom || (dades.cognoms ? dades.cognoms.split(" ")[0] : "")).trim();
    var segonCognom = (dades.segonCognom || (dades.cognoms ? dades.cognoms.split(" ").slice(1).join(" ") : "")).trim();
    var cognomsComplets = (primerCognom + " " + segonCognom).trim();

    if (!dades.nom || !primerCognom || !dades.email || !dades.curs) {
      throw new Error("Mantenir els camps obligatoris (*): Nom, Primer Cognom, Email i Curs.");
    }

    // 2. Creació de la carpeta a Google Drive
    var idCarpetaAlumne = crearEstructuraCarpetaAlumne(dades.curs, dades.nom, cognomsComplets);

    // 3. Connexió amb la BDD (Pestanya Info_Alum)
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("Info_Alum");
    
    // Si la pestanya no existeix, la creem amb les 16 capçaleres
    if (!sheet) {
      sheet = ss.insertSheet("Info_Alum");
      sheet.appendRow([
        "ID_Alumne", "Nom", "Primer_Cognom", "Segon_Cognom", "Nom_Llista", 
        "Email", "Mails_Familia", "Curs", "Estat", "Data_Alta", 
        "Tutor", "SACE", "Desdoblament", "Matrícula", "ID_carpeta", "EVA"
      ]);
      sheet.getRange("1:1").setFontWeight("bold");
    }

    // Generació d'ID d'Alumne automàtic (Ex: ALU-101)
    var nouID = "ALU-" + Utilities.getUuid().substring(0, 8);
    
    var nomLlista = dades.nomLlista ? dades.nomLlista.trim() : "";
    if (nomLlista === "") {
      nomLlista = primerCognom + ", " + dades.nom.trim();
    }

    // Data d'alta actual (format DD/MM/AAAA)
    var avui = new Date();
    var dataAlta = Utilities.formatDate(avui, Session.getScriptTimeZone(), "dd/MM/yyyy");

    // 4. Inserció de la fila a la BDD seguint les 16 columnes
    sheet.appendRow([
      nouID,                          // 1. ID_Alumne
      dades.nom.trim(),               // 2. Nom*
      primerCognom,                   // 3. Primer Cognom*
      segonCognom,                    // 4. Segon Cognom
      nomLlista,                      // 5. Nom de llista
      dades.email.trim(),             // 6. Email*
      (dades.famMail || "").trim(),   // 7. Mails Familia
      dades.curs.trim(),              // 8. Curs*
      dades.estat || "ACTIU",         // 9. Estat
      dataAlta,                       // 10. Data_Alta
      (dades.tutor || "").trim(),     // 11. Tutor
      (dades.sace || "").trim(),      // 12. SACE
      (dades.desdoblament || "").trim(), // 13. Desdoblament
      (dades.matricula || "Ordinària").trim(), // 14. Matrícula
      idCarpetaAlumne.trim(),         // 15. ID_carpeta
      (dades.eva || "").trim()        // 16. EVA
    ]);

    return { exit: true, id: nouID, nom: dades.nom + " " + cognomsComplets };

  } catch (err) {
    throw new Error("Error en crear l'alumne: " + err.message);
  }
}

/**
 * Funció auxiliar que gestiona el workflow de carpetes a Drive
 */
function crearEstructuraCarpetaAlumne(curs, nom, cognoms) {
  var carpetaArrel = DriveApp.getFolderById(ID_CARPETA_ARREL_PROJECTES);

  var itCurs = carpetaArrel.getFoldersByName(curs);
  var carpetaCurs = itCurs.hasNext() ? itCurs.next() : carpetaArrel.createFolder(curs);

  var itInformes = carpetaCurs.getFoldersByName("Informes projecte");
  var carpetaInformes = itInformes.hasNext() ? itInformes.next() : carpetaCurs.createFolder("Informes projecte");

  var nomCarpetaAlumne = cognoms.trim() + ", " + nom.trim();
  var carpetaAlumne = carpetaInformes.createFolder(nomCarpetaAlumne);

  return carpetaAlumne.getId();
}

/**
 * Carrega TOTS els 16 camps de la pestanya Info_Alum
 */
function carregarAlumnes() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Info_Alum");
  if (!sheet) return [];

  var dades = sheet.getDataRange().getValues();
  if (dades.length <= 1) return [];

  var capcaleres = dades[0].map(function(c) { return c.toString().trim().toLowerCase(); });

  var getIndex = function(clau) {
    return capcaleres.findIndex(function(c) { return c.includes(clau); });
  };

  var colId = getIndex("id") !== -1 ? getIndex("id") : 0;
  var colNom = capcaleres.findIndex(function(c) { return c === "nom" || (c.includes("nom") && !c.includes("llista") && !c.includes("cognom")); });
  if (colNom === -1) colNom = 1;

  var colPrimerCognom = getIndex("primer") !== -1 ? getIndex("primer") : getIndex("cognom");
  var colSegonCognom = getIndex("segon");
  var colNomLlista = getIndex("llista") !== -1 ? getIndex("llista") : 4;
  var colEmail = getIndex("email") !== -1 ? getIndex("email") : getIndex("correu");
  var colMailsFam = getIndex("fam") !== -1 ? getIndex("fam") : 6;
  var colCurs = getIndex("curs") !== -1 ? getIndex("curs") : getIndex("grup");
  var colEstat = getIndex("estat") !== -1 ? getIndex("estat") : 8;
  var colDataAlta = getIndex("alta") !== -1 ? getIndex("alta") : getIndex("data");
  var colTutor = getIndex("tutor") !== -1 ? getIndex("tutor") : 10;
  var colSace = getIndex("sace") !== -1 ? getIndex("sace") : 11;
  var colDesdobl = getIndex("desdobl") !== -1 ? getIndex("desdobl") : 12;
  var colMatricula = getIndex("matricula") !== -1 ? getIndex("matricula") : 13;
  var colCarpeta = getIndex("carpeta") !== -1 ? getIndex("carpeta") : getIndex("drive");
  var colEva = getIndex("eva") !== -1 ? getIndex("eva") : 15;

  var llista = [];
  for (var i = 1; i < dades.length; i++) {
    if (dades[i][colNom] || dades[i][colId]) {
      var primer = dades[i][colPrimerCognom] ? dades[i][colPrimerCognom].toString().trim() : "";
      var segon = (colSegonCognom !== -1 && dades[i][colSegonCognom]) ? dades[i][colSegonCognom].toString().trim() : "";

      // Si la pestanya encara tenia l'antic camp 'Cognoms' unificat, separar-lo en dos
      if (!segon && colPrimerCognom !== -1 && colSegonCognom === -1 && dades[i][colPrimerCognom]) {
        var parts = dades[i][colPrimerCognom].toString().split(" ");
        primer = parts[0] || "";
        segon = parts.slice(1).join(" ") || "";
      }

      llista.push({
        fila: i + 1,
        id: dades[i][colId] || "",
        nom: dades[i][colNom] || "",
        primerCognom: primer,
        segonCognom: segon,
        cognoms: (primer + " " + segon).trim(),
        nomLlista: dades[i][colNomLlista] || "",
        email: dades[i][colEmail] || "",
        mailsFamilia: dades[i][colMailsFam] || "",
        curs: dades[i][colCurs] || "",
        estat: dades[i][colEstat] ? dades[i][colEstat].toString().toUpperCase() : "ACTIU",
        dataAlta: dades[i][colDataAlta] ? Utilities.formatDate(new Date(dades[i][colDataAlta]), Session.getScriptTimeZone(), "yyyy-MM-dd") : "",
        tutor: dades[i][colTutor] || "",
        sace: dades[i][colSace] || "",
        desdoblament: dades[i][colDesdobl] || "",
        matricula: dades[i][colMatricula] || "Ordinària",
        idCarpeta: dades[i][colCarpeta] || "",
        eva: dades[i][colEva] || ""
      });
    }
  }
  return llista;
}

/**
 * Desa o actualitza un registre complet a Info_Alum
 */
function guardarAlumne(dades) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Info_Alum");
  
  if (!sheet) {
    sheet = ss.insertSheet("Info_Alum");
    sheet.appendRow([
      "ID_Alumne", "Nom", "Primer_Cognom", "Segon_Cognom", "Nom_Llista", 
      "Email", "Mails_Familia", "Curs", "Estat", "Data_Alta", 
      "Tutor", "SACE", "Desdoblament", "Matrícula", "ID_carpeta", "EVA"
    ]);
  }

  var primerCognom = (dades.primerCognom || (dades.cognoms ? dades.cognoms.split(" ")[0] : "")).trim();
  var segonCognom = (dades.segonCognom || (dades.cognoms ? dades.cognoms.split(" ").slice(1).join(" ") : "")).trim();

  var dataAltaVal = dades.dataAlta || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
  var nouID = dades.id || ("ALU-" + Utilities.getUuid().substring(0, 8));

  var valorsFila = [
    nouID,
    dades.nom || "",
    primerCognom,
    segonCognom,
    dades.nomLlista || "",
    dades.email || "",
    dades.famMail || "",
    dades.curs || "",
    dades.estat || "ACTIU",
    dataAltaVal,
    dades.tutor || "",
    dades.sace || "",
    dades.desdoblament || "",
    dades.matricula || "Ordinària",
    dades.idCarpeta || "",
    dades.eva || ""
  ];

  if (dades.fila && parseInt(dades.fila, 10) > 1) {
    sheet.getRange(parseInt(dades.fila, 10), 1, 1, 16).setValues([valorsFila]);
    return { exit: true, missatge: "Registre actualitzat correctament a Info_Alum." };
  } else {
    sheet.appendRow(valorsFila);
    return { exit: true, missatge: "Nou registre creat a Info_Alum." };
  }
}

/**
 * Crea la plantilla d'importació en format de 5 columnes
 */
function crearPlantillaImportacio(curs) {
  try {
    const nomFitxer = "Plantilla_Importacio_Alumnes_" + (curs || "General") + "_" + Utilities.formatDate(new Date(), "GMT+1", "yyyyMMdd");
    const ss = SpreadsheetApp.create(nomFitxer);
    const sheet = ss.getActiveSheet();
    sheet.setName("Importacio_Alumnes");

    const encapçalats = ["Nom", "Primer Cognom", "Segon Cognom", "Correu", "Nom Llista"];

    sheet.getRange(1, 1, 1, encapçalats.length).setValues([encapçalats]);
    sheet.getRange(1, 1, 1, encapçalats.length)
      .setFontWeight("bold")
      .setBackground("#34a853")
      .setFontColor("#ffffff");

    sheet.setColumnWidth(1, 160); // Nom
    sheet.setColumnWidth(2, 180); // Primer Cognom
    sheet.setColumnWidth(3, 180); // Segon Cognom
    sheet.setColumnWidth(4, 260); // Correu
    sheet.setColumnWidth(5, 260); // Nom Llista

    return {
      success: true,
      url: ss.getUrl()
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString()
    };
  }
}

/**
 * Importació massiva adaptable a 4 o 5 columnes
 */
function importarAlumnesMassiu(urlFull, curs) {
  try {
    const ss = SpreadsheetApp.openByUrl(urlFull);
    const sheet = ss.getSheets()[0];
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return { success: false, error: "El full de càlcul no conté dades per importar." };
    }

    let comptador = 0;
    const ssDB = SpreadsheetApp.getActiveSpreadsheet(); 
    const sheetAlumnes = ssDB.getSheetByName("Info_Alum") || ssDB.insertSheet("Info_Alum");

    for (let i = 1; i < data.length; i++) {
      const fila = data[i];
      const nom = fila[0] ? fila[0].toString().trim() : "";
      if (!nom) continue;

      let primerCognom = "";
      let segonCognom = "";
      let correu = "";
      let nomLlista = "";

      // Detecció intel·ligent per si el full d'importació té 4 columnes (antic) o 5 (nou)
      if (fila[3] && fila[3].toString().includes("@")) {
        // Formats de 5 columnes: Nom | Primer Cognom | Segon Cognom | Correu | Nom Llista
        primerCognom = fila[1] ? fila[1].toString().trim() : "";
        segonCognom = fila[2] ? fila[2].toString().trim() : "";
        correu = fila[3] ? fila[3].toString().trim() : "";
        nomLlista = fila[4] ? fila[4].toString().trim() : "";
      } else {
        // Format de 4 columnes (retrocompatibilitat): Nom | Cognoms | Correu | Nom Llista
        const cognomsRaw = fila[1] ? fila[1].toString().trim() : "";
        primerCognom = cognomsRaw.split(" ")[0] || "";
        segonCognom = cognomsRaw.split(" ").slice(1).join(" ") || "";
        correu = fila[2] ? fila[2].toString().trim() : "";
        nomLlista = fila[3] ? fila[3].toString().trim() : "";
      }

      if (!primerCognom) continue;

      const cognomsComplets = (primerCognom + " " + segonCognom).trim();
      if (!nomLlista) {
        nomLlista = primerCognom + ", " + nom;
      }

      var idCarpetaAlumne = crearEstructuraCarpetaAlumne(curs, nom, cognomsComplets);
      const idAlumne = "ALU-" + Utilities.getUuid().substring(0, 8);
      const dataAlta = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");

      sheetAlumnes.appendRow([
        idAlumne,
        nom,
        primerCognom,
        segonCognom,
        nomLlista,
        correu,
        "", 
        curs,
        "ACTIU",
        dataAlta,
        "",
        "",
        "",
        "Ordinària",
        idCarpetaAlumne,
        ""
      ]);

      comptador++;
    }
    
    return {
      success: true,
      count: comptador
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString()
    };
  }
}
/**
 * Obté la configuració general des de la pestanya 'info_General'
 */
/**
 * FUNCIÓ AUXILIAR INDEPENDENT: Extreu la ID d'una carpeta de Drive a partir d'una URL o ID sol.
 */
function extreureIdDrive(urlOrId) {
  if (!urlOrId) return null;
  var input = urlOrId.toString().trim();
  
  // Buscar patró /folders/ID
  var match = input.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  
  // Si ja és una cadena de tipus ID de Google Drive (alfanumèric de més de 20 caràcters)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(input)) return input;
  
  return null;
}

/**
 * FUNCIÓ AUXILIAR INDEPENDENT: Processa una carpeta de Drive.
 * Si rep una URL, n'extreu la ID i verifica que existeixi.
 * Si està buida o falla, la crea automàticament a la carpeta arrel del sistema.
 */
function extreureOcrearFolderDrive(urlInput, nomCarpetaPerDefecte, parentFolder) {
  var idExtreta = extreureIdDrive(urlInput);
  var urlResultant = urlInput ? urlInput.trim() : "";
  var folderObj = null;

  if (idExtreta) {
    try {
      folderObj = DriveApp.getFolderById(idExtreta);
      urlResultant = folderObj.getUrl();
      return { id: idExtreta, url: urlResultant };
    } catch (e) {
      // Si la ID extreta no és vàlida o no hi ha permís, procedeix a crear-la
    }
  }

  // Si no s'ha donat URL o ha fallat, es crea la carpeta automàticament
  if (parentFolder) {
    folderObj = parentFolder.createFolder(nomCarpetaPerDefecte);
  } else {
    folderObj = DriveApp.createFolder(nomCarpetaPerDefecte);
  }

  folderObj.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return {
    id: folderObj.getId(),
    url: folderObj.getUrl()
  };
}

/**
 * Obté la configuració general des de 'info_General'
 */
// Code.gs

/**
 * 1. OBTENIR TOTA LA INFORMACIÓ DE CONFIGURACIÓ DES DE LA FULLA 'info_General'
 */
function obtenirInfoGeneral() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("info_General");
    
    // Si la pestanya no existeix, la creem
    if (!sheet) {
      sheet = ss.insertSheet("info_General");
      sheet.appendRow(["Clau", "Valor"]);
    }

    var data = sheet.getDataRange().getValues();
    var config = {
      success: true
    };

    var cursosRaw = null;

    // Recórrer totes les files de la taula clau-valor
    for (var i = 1; i < data.length; i++) {
      var clau = String(data[i][0]).trim();
      var valor = data[i][1];

      if (clau === "Nom_Centre") config.nomCentre = valor;
      if (clau === "Any_Lectiu") config.anyLectiu = valor;
      if (clau === "Logo_URL") config.logoUrl = valor;
      if (clau === "Color_Fons") config.colorFons = valor;
      if (clau === "Color_Banner") config.colorBanner = valor;
      if (clau === "Color_Titols") config.colorTitols = valor;
      
      if (clau === "Url_Docencies") config.urlDocencies = valor;
      if (clau === "Url_Organitzacio") config.urlOrganitzacio = valor;
      if (clau === "Url_DocCentre") config.urlDocCentre = valor;
      if (clau === "Url_DocAnteriors") config.urlDocAnteriors = valor;
      if (clau === "Url_PrjAnteriors") config.urlPrjAnteriors = valor;

      if (clau === "Cursos_Blocs") cursosRaw = valor;
    }

    // Si no existeix la configuració de cursos o està buida, es genera el DEFAULT
    if (!cursosRaw) {
      config.cursos = generarEstructuraCursosDefault();
    } else {
      try {
        config.cursos = JSON.parse(cursosRaw);
      } catch (e) {
        config.cursos = generarEstructuraCursosDefault();
      }
    }

    return config;

  } catch (err) {
    Logger.log("Error a obtenirInfoGeneral: " + err.toString());
    return { success: false, error: err.toString() };
  }
}

/**
 * 2. ESTRUCTURA PER DEFECTE DE CURSOS I BLOCS (SENSE GRUPS)
 */
function generarEstructuraCursosDefault() {
  return [
    {
      id: "1ESO",
      nom: "1r ESO",
      blocs: [
        { nom: "STEAM", actiu: true, interdisciplinari: true },
        { nom: "VALS", actiu: true, interdisciplinari: true },
        { nom: "Transversal", actiu: true, interdisciplinari: true },
        { nom: "Altres", actiu: true, interdisciplinari: false }
      ]
    },
    {
      id: "2ESO",
      nom: "2n ESO",
      blocs: [
        { nom: "STEAM", actiu: true, interdisciplinari: true },
        { nom: "VALS", actiu: true, interdisciplinari: true },
        { nom: "Transversal", actiu: true, interdisciplinari: true },
        { nom: "Altres", actiu: true, interdisciplinari: false }
      ]
    },
    {
      id: "3ESO",
      nom: "3r ESO",
      blocs: [
        { nom: "STEAM", actiu: true, interdisciplinari: true },
        { nom: "VALS", actiu: true, interdisciplinari: true },
        { nom: "Transversal", actiu: true, interdisciplinari: true },
        { nom: "Altres", actiu: true, interdisciplinari: false }
      ]
    },
    {
      id: "4ESO",
      nom: "4t ESO",
      blocs: [
        { nom: "VALS", actiu: true, interdisciplinari: true },
        { nom: "Matemàtiques", actiu: true, interdisciplinari: false },
        { nom: "Optativa Itinerari", actiu: true, interdisciplinari: false },
        { nom: "Optativa Anual", actiu: true, interdisciplinari: false },
        { nom: "Altres", actiu: true, interdisciplinari: false }
      ]
    },
    {
      id: "1BATX",
      nom: "1r Batxillerat",
      blocs: [
        { nom: "Comunes", actiu: true, interdisciplinari: false },
        { nom: "Modalitat", actiu: true, interdisciplinari: false },
        { nom: "Optativa Anual", actiu: true, interdisciplinari: false },
        { nom: "Optativa trimestral", actiu: true, interdisciplinari: false }
      ]
    },
    {
      id: "2BATX",
      nom: "2n Batxillerat",
      blocs: [
        { nom: "Comunes", actiu: true, interdisciplinari: false },
        { nom: "Modalitat", actiu: true, interdisciplinari: false }
      ]
    }
  ];
}

/**
 * 3. DESAR INFORMACIÓ A LA PESTANYA 'info_General'
 */
function guardarInfoGeneral(payload) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("info_General");

    if (!sheet) {
      sheet = ss.insertSheet("info_General");
      sheet.appendRow(["Clau", "Valor"]);
    }

    if (!payload || !payload.tipus) {
      return { success: false, error: "El payload no conté un tipus vàlid." };
    }

    switch (payload.tipus) {

      case 'IMATGE_CURS':
        if (payload.anyLectiu) guardarClauValorSheet(sheet, "Any_Lectiu", payload.anyLectiu);
        if (payload.colorFons) guardarClauValorSheet(sheet, "Color_Fons", payload.colorFons);
        if (payload.colorBanner) guardarClauValorSheet(sheet, "Color_Banner", payload.colorBanner);
        if (payload.colorTitols) guardarClauValorSheet(sheet, "Color_Titols", payload.colorTitols);

        if (payload.logoBase64 && payload.logoFileName) {
          var logoUrl = desarLogoDrive(payload.logoBase64, payload.logoFileName, payload.logoMimeType);
          guardarClauValorSheet(sheet, "Logo_URL", logoUrl);
        }
        break;

      case 'DADES_CENTRE':
        if (payload.nomCentre) guardarClauValorSheet(sheet, "Nom_Centre", payload.nomCentre);
        break;

      case 'DRIVE':
        guardarClauValorSheet(sheet, "Url_Docencies", payload.urlDocencies || '');
        guardarClauValorSheet(sheet, "Url_Organitzacio", payload.urlOrganitzacio || '');
        guardarClauValorSheet(sheet, "Url_DocCentre", payload.urlDocCentre || '');
        guardarClauValorSheet(sheet, "Url_DocAnteriors", payload.urlDocAnteriors || '');
        guardarClauValorSheet(sheet, "Url_PrjAnteriors", payload.urlPrjAnteriors || '');
        break;

      case 'CURSOS_BLOCS':
        if (Array.isArray(payload.cursos)) {
          guardarClauValorSheet(sheet, "Cursos_Blocs", JSON.stringify(payload.cursos));
        } else {
          return { success: false, error: "L'estructura de cursos no és vàlida." };
        }
        break;

      default:
        return { success: false, error: "Tipus d'operació desconeguda: " + payload.tipus };
    }

    return { success: true };

  } catch (err) {
    Logger.log("Error a guardarInfoGeneral: " + err.toString());
    return { success: false, error: err.toString() };
  }
}

/**
 * Funció auxiliar per cercar una clau i actualitzar el seu valor, o bé afegir una nova fila.
 */
function guardarClauValorSheet(sheet, clau, valor) {
  var data = sheet.getDataRange().getValues();
  var trobat = false;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === clau) {
      sheet.getRange(i + 1, 2).setValue(valor);
      trobat = true;
      break;
    }
  }

  if (!trobat) {
    sheet.appendRow([clau, valor]);
  }
}

/**
 * Funció auxiliar per desar el logo a Drive
 */
function desarLogoDrive(base64Data, fileName, mimeType) {
  try {
    var bytes = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(bytes, mimeType || 'image/png', fileName);
    var file = DriveApp.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return "https://lh3.googleusercontent.com/d/" + file.getId();
  } catch (e) {
    Logger.log("Error desant el logo: " + e.toString());
    return "";
  }
}
// Funció auxiliar per trobar la carpeta del full de càlcul
function getCarpetaArrel(ss) {
  try {
    return DriveApp.getFileById(ss.getId()).getParents().next();
  } catch (e) {
    return DriveApp.getRootFolder();
  }
}
/**
 * FASE 1: EXECUCIÓ D'ARXIU HISTÒRIC I CREACIÓ DE L'ESTRUCTURA DE CARPETES
 */
function executarFase1ArxiuIEstructura() {
  var logs = [];
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("info_General");
    if (!sheet) return { success: false, error: "No s'ha trobat la pestanya 'info_General'." };

    // 1. Llegir la configuració d'urls i any lectiu
    var config = obtenirInfoGeneral();
    var anyLectiu = config.anyLectiu || "26/27";
    
    var idDocencies = extreureIdDrive(config.urlDocencies);
    var idOrganitzacio = extreureIdDrive(config.urlOrganitzacio);
    var idDocAnteriors = extreureIdDrive(config.urlDocAnteriors);
    var idPrjAnteriors = extreureIdDrive(config.urlPrjAnteriors);

    if (!idDocencies || !idOrganitzacio || !idDocAnteriors || !idPrjAnteriors) {
      return { 
        success: false, 
        error: "Falten configurar les URLs de les carpetes arrel de Drive a la configuració general." 
      };
    }

    var folderDocencies = DriveApp.getFolderById(idDocencies);
    var folderOrganitzacio = DriveApp.getFolderById(idOrganitzacio);
    var folderDocAnteriors = DriveApp.getFolderById(idDocAnteriors);
    var folderPrjAnteriors = DriveApp.getFolderById(idPrjAnteriors);

    logs.push("Iniciant Fase 1 per al curs " + anyLectiu + "...");

    // =========================================================================
    // PAS A: MIGRACISTÓRIA / ARXIU DELS CONTINGUTS ANTERIORS
    // =========================================================================

    // A.1 Migrar la carpeta 'Projectes' de Docència cap a 'Projectes Cursos Anteriors'
    var subfoldersDoc = folderDocencies.getFolders();
    var folderProjectesAntiga = null;

    while (subfoldersDoc.hasNext()) {
      var sub = subfoldersDoc.next();
      if (sub.getName().toLowerCase().trim() === "projectes") {
        folderProjectesAntiga = sub;
        break;
      }
    }

    if (folderProjectesAntiga) {
      var nomNouProjectesHist = "Projectes " + anyLectiu;
      folderProjectesAntiga.setName(nomNouProjectesHist);
      folderProjectesAntiga.moveTo(folderPrjAnteriors);
      logs.push("Migrada la carpeta de Projectes a l'arxiu com a '" + nomNouProjectesHist + "'.");
    }

    // A.2 Crear la carpeta "Documentació Curs xx/yy" dins de Documentació Cursos Anteriors
    var folderHistDocNom = "Documentació Curs " + anyLectiu;
    var folderHistDocCurs = folderDocAnteriors.createFolder(folderHistDocNom);
    var folderHistDocencies = folderHistDocCurs.createFolder("Docència");
    var folderHistOrganitzacio = folderHistDocCurs.createFolder("Organització");
    logs.push("Creada la carpeta d'arxiu '" + folderHistDocNom + "'.");

    // Moure la resta del contingut de Docència a la nova carpeta d'arxiu Docència
    moverTotElContingut(folderDocencies, folderHistDocencies);
    logs.push("Migrat el contingut restant de Docència a l'arxiu.");

    // Moure tot el contingut d'Organització a la nova carpeta d'arxiu Organització
    moverTotElContingut(folderOrganitzacio, folderHistOrganitzacio);
    logs.push("Migrat el contingut d'Organització a l'arxiu.");


    // =========================================================================
    // PAS B: CREACIÓ DE LA NOVA ESTRUCTURA BASE DE CARPETES I MAPA D'IDs
    // =========================================================================
    logs.push("Creant la nova estructura de carpetes base...");
    var carpetesMap = {}; // Guardarem tots els IDs clau aquí

    // 1. DOCÈNCIA
    var fProjectes = folderDocencies.createFolder("1. Projectes");
    carpetesMap["Docencia_Projectes"] = fProjectes.getId();

    // 1.1 Projectes per Nivells
    var fPrjInf = fProjectes.createFolder("Infantil");
    ["I3", "I4", "I5"].forEach(function(n) {
      var f = fPrjInf.createFolder(n);
      carpetesMap["Projectes_" + n] = f.getId();
    });

    var fPrjPrim = fProjectes.createFolder("Primària");
    ["1r", "2n", "3r", "4t", "5è", "6è"].forEach(function(n) {
      var f = fPrjPrim.createFolder(n);
      carpetesMap["Projectes_" + n + "_Primaria"] = f.getId();
    });

    var fPrjESO = fProjectes.createFolder("ESO");
    ["1r ESO", "2n ESO", "3r ESO", "4t ESO"].forEach(function(n) {
      var f = fPrjESO.createFolder(n);
      carpetesMap["Projectes_" + n.replace(/\s+/g, '')] = f.getId();
    });

    var fPrjBatx = fProjectes.createFolder("Batxillerat");
    ["1r Batxillerat", "2n Batxillerat"].forEach(function(n) {
      var f = fPrjBatx.createFolder(n);
      carpetesMap["Projectes_" + n.replace(/\s+/g, '')] = f.getId();
    });

    // 1.2 Tutoria
    var fTutoria = folderDocencies.createFolder("2. Tutoria");
    carpetesMap["Docencia_Tutoria"] = fTutoria.getId();

    var fTutInfPrim = fTutoria.createFolder("Infantil i Primària");
    ["Comunitat petits", "Comunitat mitjans", "Comunitat Grans"].forEach(function(n) {
      var f = fTutInfPrim.createFolder(n);
      carpetesMap["Tutoria_" + n.replace(/\s+/g, '')] = f.getId();
    });

    var fTutEsoBat = fTutoria.createFolder("ESO i Batxillerat");
    var fTutESO = fTutEsoBat.createFolder("ESO");
    ["1r ESO", "2n ESO", "3r ESO", "4t ESO"].forEach(function(n) {
      var f = fTutESO.createFolder(n);
      carpetesMap["Tutoria_" + n.replace(/\s+/g, '')] = f.getId();
    });
    var fTutBat = fTutEsoBat.createFolder("Batxillerat");
    ["1r Batxillerat", "2n Batxillerat"].forEach(function(n) {
      var f = fTutBat.createFolder(n);
      carpetesMap["Tutoria_" + n.replace(/\s+/g, '')] = f.getId();
    });

    // 1.3 Avaluacions (mateixa estructura que projectes)
    var fAvaluacions = folderDocencies.createFolder("3. Avaluacions");
    carpetesMap["Docencia_Avaluacions"] = fAvaluacions.getId();
    crearEstructuraNivellsStandard(fAvaluacions, "Avaluacions", carpetesMap);

    // 1.4 Diversitat
    var fDiversitat = folderDocencies.createFolder("4. Diversitat");
    carpetesMap["Docencia_Diversitat"] = fDiversitat.getId();
    
    var fPIPrim = fDiversitat.createFolder("PI Primària");
    ["1r", "2n", "3r", "4t", "5è", "6è"].forEach(function(n) { fPIPrim.createFolder(n); });

    var fPIESO = fDiversitat.createFolder("PI ESO");
    ["1r ESO", "2n ESO", "3r ESO", "4t ESO"].forEach(function(n) { fPIESO.createFolder(n); });

    var fPIBat = fDiversitat.createFolder("PI Batxillerat");
    ["1r Batxillerat", "2n Batxillerat"].forEach(function(n) { fPIBat.createFolder(n); });


    // 2. ORGANITZACIÓ
    var fReunions = folderOrganitzacio.createFolder("1. Reunions");
    ["Reunions Inf-Prim", "Reunions ESO-Bat", "Claustre", "Comissions", "Coordinació General", "Reunions Càrrecs", "Trames"].forEach(function(n) {
      fReunions.createFolder(n);
    });

    var fActivitats = folderOrganitzacio.createFolder("2. Activitats i Sortides");
    ["Calendari Activitats-sortides Inf", "Calendari Activitats-sortides Prim", "Calendari Activitats-sortides Sec"].forEach(function(n) {
      fActivitats.createFolder(n);
    });

    var fHoraris = folderOrganitzacio.createFolder("3. Horaris");
    var fHorInfPrim = fHoraris.createFolder("Inf-Prim");
    ["Mestres", "Grups", "Guàrdies"].forEach(function(n) { fHorInfPrim.createFolder(n); });

    var fHorEsoBat = fHoraris.createFolder("ESO-Bat");
    ["Professors", "Grups", "Horaris mensuals", "Grups ESO-Batx"].forEach(function(n) { fHorEsoBat.createFolder(n); });

    fHoraris.createFolder("Espais");
    fHoraris.createFolder("Absències");

    folderOrganitzacio.createFolder("4. FIC");
    folderOrganitzacio.createFolder("5. Comunicació Famílies");

    var fFotos = folderOrganitzacio.createFolder("6. Fotos");
    ["Comunitat de petits", "Comunitat de mitjans", "Comunitat de grans", "Comunitat de joves", "Docents-PAS"].forEach(function(n) {
      fFotos.createFolder(n);
    });

    var fBiblioteca = folderOrganitzacio.createFolder("7. Biblioteca");
    ["Primària", "Secundària", "Documents", "Comissió de Biblioteca"].forEach(function(n) {
      fBiblioteca.createFolder(n);
    });

    folderOrganitzacio.createFolder("8. JPO");

    var fFotosWeb = folderOrganitzacio.createFolder("9. Fotos WEB");
    ["Inf-Prim", "ESO-Bat"].forEach(function(n) { fFotosWeb.createFolder(n); });

    // Save carpetesMap JSON to info_General
    guardarClauValorSheet(sheet, "Carpetes_IDs", JSON.stringify(carpetesMap));

    logs.push("Estructura base creada correctament i IDs guardats a la BDD.");

    return {
      success: true,
      logs: logs
    };

  } catch (err) {
    Logger.log("Error a executarFase1ArxiuIEstructura: " + err.toString());
    return { success: false, error: err.toString(), logs: logs };
  }
}

/**
 * Funcions auxiliars
 */
function extreureIdDrive(url) {
  if (!url) return null;
  var match = url.match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

function moverTotElContingut(origen, desti) {
  var files = origen.getFiles();
  while (files.hasNext()) {
    var file = files.next();
    file.moveTo(desti);
  }

  var folders = origen.getFolders();
  while (folders.hasNext()) {
    var folder = folders.next();
    folder.moveTo(desti);
  }
}

function crearEstructuraNivellsStandard(folderPare, prefixClau, carpetesMap) {
  var fInf = folderPare.createFolder("Infantil");
  ["I3", "I4", "I5"].forEach(function(n) {
    var f = fInf.createFolder(n);
    carpetesMap[prefixClau + "_" + n] = f.getId();
  });

  var fPrim = folderPare.createFolder("Primària");
  ["1r", "2n", "3r", "4t", "5è", "6è"].forEach(function(n) {
    var f = fPrim.createFolder(n);
    carpetesMap[prefixClau + "_" + n + "_Primaria"] = f.getId();
  });

  var fESO = folderPare.createFolder("ESO");
  ["1r ESO", "2n ESO", "3r ESO", "4t ESO"].forEach(function(n) {
    var f = fESO.createFolder(n);
    carpetesMap[prefixClau + "_" + n.replace(/\s+/g, '')] = f.getId();
  });

  var fBatx = folderPare.createFolder("Batxillerat");
  ["1r Batxillerat", "2n Batxillerat"].forEach(function(n) {
    var f = fBatx.createFolder(n);
    carpetesMap[prefixClau + "_" + n.replace(/\s+/g, '')] = f.getId();
  });
}
// Code.gs - FASE 2: GESTIÓ DE MATÈRIES INTERNES I VINCULACIÓ CURRICULAR

var SHEET_MATERIES_NAME = "BDD_Materies";

/**
 * 1. INICIALITZA O ADAPTA LA PESTANYA 'BDD_Materies'
 */
function generarMateriesInicialsDesDeCursos(cursos) {
  var rows = [];
  var idCounter = 1;

  if (!cursos || cursos.length === 0) return rows;

  cursos.forEach(function(curs) {
    if (curs.blocs && Array.isArray(curs.blocs)) {
      curs.blocs.forEach(function(bloc) {
        var isInter = bloc.interdisciplinari ? "SÍ" : "NO";
        var blocUpper = String(bloc.nom).toUpperCase().trim();

        // Si l'àmbit és Multidisciplinari (STEAM, VALS, Transversal), creem UNA SOTA FILA
        if (bloc.interdisciplinari || blocUpper === "STEAM" || blocUpper === "VALS" || blocUpper === "TRANSVERSAL") {
          var avaluablesStr = "";

          if (blocUpper === "STEAM") {
  avaluablesStr = "Matemàtiques; Biologia i Geologia; Física i Química; Tecnologia i Digitalització";
} else if (blocUpper === "VALS") {
  avaluablesStr = "Llengua Catalana i Literatura; Lengua Castellana y Literatura; Llengua Estrangera (Anglès); Geografia i Història";
} else if (blocUpper === "TRANSVERSAL") {
  avaluablesStr = "Competència Personal, Social i d'Aprendre a Aprendre; Competència Digital";
}

          rows.push([
            "MAT_" + (idCounter++),
            curs.nom,
            bloc.nom,
            bloc.nom, // El nom del subbloc és el mateix nom de l'Àmbit
            avaluablesStr,
            "SÍ",
            "Actiu"
          ]);
        } else {
          // Si és Monodisciplinari / Altres: subblocs interns específics
          var subblocsExemple = ["Optativa 1", "Optativa 2"];

          subblocsExemple.forEach(function(sbNom) {
            rows.push([
              "MAT_" + (idCounter++),
              curs.nom,
              bloc.nom,
              sbNom,
              "", // Sense matèries avaluables fins que l'usuari les assigni
              "NO",
              "Actiu"
            ]);
          });
        }
      });
    }
  });

  return rows;
}

/**
 * Força el restabliment i inicialització neta de la BDD_Materies
 */
function inicialitzarBDDMateries() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);

    if (!sheet) {
      sheet = ss.insertSheet(SHEET_MATERIES_NAME);
    }

    sheet.clearContents();
    sheet.appendRow(["ID", "Nivell", "Ambit", "MateriaInterna", "MateriesAvaluables", "Interdisciplinari", "Estat"]);
    sheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#e2e8f0");

    var configInfo = obtenirInfoGeneral();
    var cursos = configInfo.cursos || [];
    var dadesInicials = generarMateriesInicialsDesDeCursos(cursos);

    if (dadesInicials.length > 0) {
      sheet.getRange(2, 1, dadesInicials.length, 7).setValues(dadesInicials);
    }

    return { success: true, message: "BDD_Materies inicialitzada i unificada correctament." };
  } catch (err) {
    Logger.log("Error inicialitzant BDD_Materies: " + err.toString());
    return { success: false, error: err.toString() };
  }
}

/**
 * 2. OBTENIR TOTES LES MATÈRIES/SUBBLOCS REGISTRATS
 */
function obtenirTotesMateriesBDD() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);

    if (!sheet) {
      inicialitzarBDDMateries();
      sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    }

    var data = sheet.getDataRange().getValues();
    var llista = [];

    for (var i = 1; i < data.length; i++) {
      if (data[i][0]) {
        llista.push({
          id: String(data[i][0]),
          nivell: String(data[i][1]),
          ambit: String(data[i][2]),
          materia: String(data[i][3]),
          materiesAvaluables: String(data[i][4] || ""),
          interdisciplinari: String(data[i][5]).toUpperCase() === "SÍ" || data[i][5] === true,
          estat: String(data[i][6] || "Actiu")
        });
      }
    }

    return { success: true, data: llista };
  } catch (err) {
    return { success: false, error: err.toString() };
  }
}

/**
 * 3. AFEGIR MATÈRIES / SUBBLOCS EN MASSIVA (SEPARATS PER COMES O PUNTS I COMES)
 */
/**
 * Unificada: Afegeix matèries tant de text lliure com del catàleg oficial.
 * Si ve del catàleg (payload.isCataleg = true), assigna automàticament les competències transversals.
 */
function afegirMateriesMultiplesBDD(payload) {
  try {
    if (!payload || !payload.nivells || !payload.ambit) {
      return { success: false, error: "Dades de la petició incompletes." };
    }

    var itemsList = payload.items || payload.materies || [];
    if (!Array.isArray(itemsList) || itemsList.length === 0) {
      return { success: false, error: "No s'ha seleccionat cap matèria." };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    if (!sheet) {
      inicialitzarBDDMateries();
      sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    }

    var data = sheet.getDataRange().getValues();
    var isInterStr = payload.interdisciplinari ? "SÍ" : "NO";
    var isCataleg = payload.isCataleg || false;
    var transversals = "Competència Personal, Social i d'Aprendre a Aprendre; Competència Digital; Competència Emprenedora; Competència ciutadana";
    var nousRegistres = 0;

    payload.nivells.forEach(function(nivell) {
      itemsList.forEach(function(itemNom) {
        var matTrimmed = String(itemNom).trim();
        if (!matTrimmed) return;

        // Si ve del catàleg oficial, assignem nom + transversals. Si no, queda buit per a assignar des del modal.
         if (nivell.includes("ESO")){
          var avaluablesAuto = isCataleg ? (matTrimmed + "; " + transversals) : "";
         } else if (nivell.includes("Batxillerat")){
          var avaluablesAuto = isCataleg ? (matTrimmed) : "";
         }
        

        var jaExisteix = false;
        for (var i = 1; i < data.length; i++) {
          if (data[i][1] === nivell && data[i][2] === payload.ambit && data[i][3] === matTrimmed) {
            if (isCataleg) {
              sheet.getRange(i + 1, 5).setValue(avaluablesAuto);
            }
            sheet.getRange(i + 1, 6).setValue(isInterStr);
            jaExisteix = true;
            break;
          }
        }

        if (!jaExisteix) {
          var nouId = "MAT_" + new Date().getTime() + "_" + Math.floor(Math.random() * 1000);
          sheet.appendRow([
            nouId,
            nivell,
            payload.ambit,
            matTrimmed,
            avaluablesAuto,
            isInterStr,
            "Actiu"
          ]);
          nousRegistres++;
        }
      });
    });

    return { 
      success: true, 
      message: "Processat correctament. S'han afegit " + nousRegistres + " registres als cursos seleccionats." 
    };
  } catch (err) {
    Logger.log("Error en afegirMateriesMultiplesBDD: " + err.toString());
    return { success: false, error: err.toString() };
  }
}
/**
 * 4. ACTUALITZAR LES MATÈRIES AVALUABLES D'UN SUBBLOC CONCRET
 */
function desarMateriesAvaluablesBDD(id, avaluablesText) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    if (!sheet) return { success: false, error: "Fulla no trobada." };

    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == id) {
        sheet.getRange(i + 1, 5).setValue(avaluablesText);
        return { success: true };
      }
    }

    return { success: false, error: "Registre no trobat." };
  } catch (err) {
    return { success: false, error: err.toString() };
  }
}

/**
 * 5. CATÀLEG DE MATÈRIES AVALUABLES OFICIALS DEL CURRÍCULUM
 */
function obtenirLlistaMateriesOficialsCurriculum() {
  return [
    "Matemàtiques",
    "Llengua Catalana i Literatura",
    "Lengua Castellana y Literatura",
    "Llengua Estrangera (Anglès)",
    "Geografia i Història",
    "Biologia i Geologia",
    "Física i Química",
    "Tecnologia i Digitalització",
    "Educació Física",
    "Educació Plàstica, Visual i Audiovisual",
    "Música",
    "Cultura i Valors Ètics",
    "Competència Digital",
    "Competència Personal, Social i d'Aprendre a Aprendre",
    "Emprenedoria i Activitat Comercial"
  ];
}
function eliminarMateriaBDD(id) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    if (!sheet) return { success: false, error: "Fulla BDD_Materies no trobada." };

    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == id) {
        sheet.deleteRow(i + 1);
        return { success: true };
      }
    }

    return { success: false, error: "Matèria no trobada a la BDD." };
  } catch (err) {
    return { success: false, error: err.toString() };
  }
}
/**
 * Afegeix matèries del catàleg específic (4t ESO / Batxillerat)
 * assignant automàticament com a avaluables la pròpia matèria + les competències transversals (CPSAA i CD).
 */
function afegirMateriesEspecifiquesBDD(payload) {
  try {
    if (!payload || !payload.nivells || !payload.ambit) {
      return { success: false, error: "Dades de la petició incompletes." };
    }

    var itemsList = payload.items || payload.materies || [];
    if (!Array.isArray(itemsList) || itemsList.length === 0) {
      return { success: false, error: "No s'ha seleccionat cap matèria." };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    if (!sheet) {
      inicialitzarBDDMateries();
      sheet = ss.getSheetByName(SHEET_MATERIES_NAME);
    }

    var data = sheet.getDataRange().getValues();
    var isInterStr = payload.interdisciplinari ? "SÍ" : "NO";
    var nousRegistres = 0;
    var transversals = "Competència Personal, Social i d'Aprendre a Aprendre; Competència Digital";

    payload.nivells.forEach(function(nivell) {
      itemsList.forEach(function(itemNom) {
        var matTrimmed = String(itemNom).trim();
        if (!matTrimmed) return;

        // Autoassignar matèries avaluables: Nom de la matèria + Competències Transversals
        var avaluablesAuto = matTrimmed + "; " + transversals;

        var jaExisteix = false;
        for (var i = 1; i < data.length; i++) {
          if (data[i][1] === nivell && data[i][2] === payload.ambit && data[i][3] === matTrimmed) {
            sheet.getRange(i + 1, 5).setValue(avaluablesAuto);
            sheet.getRange(i + 1, 6).setValue(isInterStr);
            jaExisteix = true;
            break;
          }
        }

        if (!jaExisteix) {
          var nouId = "MAT_" + new Date().getTime() + "_" + Math.floor(Math.random() * 1000);
          sheet.appendRow([
            nouId,
            nivell,
            payload.ambit,
            matTrimmed,
            avaluablesAuto,
            isInterStr,
            "Actiu"
          ]);
          nousRegistres++;
        }
      });
    });

    return { 
      success: true, 
      message: "Processat correctament. S'han integrat les matèries del catàleg oficial amb avaluables transversals assignades." 
    };
  } catch (err) {
    Logger.log("Error a afegirMateriesEspecifiquesBDD: " + err.toString());
    return { success: false, error: err.toString() };
  }
}
/**
 * Obté els subblocs i els cursos associats des de la BDD de Projectes
 */
function obtenirSubblocsProjectesBDD() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var fullProjectes = ss.getSheetByName("Projectes"); // Nom del full de la BDD
    if (!fullProjectes) return [];

    var dades = fullProjectes.getDataRange().getValues();
    if (dades.length <= 1) return []; // Full buit o només capçalera

    var capcalera = dades[0];
    
    // Identificar columnes (adapta els noms segons la teva capçalera real)
    var colId = capcalera.indexOf("ID");
    var colNom = capcalera.indexOf("MateriaInterna");
    var colNivells = capcalera.indexOf("Nivell"); // Ex: "1ESO,2ESO,3ESO" o "TOTA_ESO"

    if (colNom === -1) colNom = 1; // Columna B per defecte si no troba la capçalera
    if (colNivells === -1) colNivells = 2;

    var subblocs = [];
    var mapaProcessats = {}; // Per evitar duplicats

    for (var i = 1; i < dades.length; i++) {
      var fila = dades[i];
      var idSubbloc = colId !== -1 && fila[colId] ? String(fila[colId]).trim() : "SUB_" + i;
      var nomSubbloc = String(fila[colNom] || "").trim();
      var cursosRaw = String(fila[colNivells] || "").trim();

      if (!nomSubbloc) continue;

      // Normalitzar els cursos associats al subbloc
      var llistaNivells = normalitzarNivells(cursosRaw);

      if (!mapaProcessats[nomSubbloc]) {
        var objecteSubbloc = {
          id: idSubbloc,
          nom: nomSubbloc,
          nivells: llistaNivells
        };
        mapaProcessats[nomSubbloc] = objecteSubbloc;
        subblocs.push(objecteSubbloc);
      } else {
        // Si el subbloc es repeteix en diferents files/projectes, fusionem els cursos
        llistaNivells.forEach(function(n) {
          if (!mapaProcessats[nomSubbloc].nivells.includes(n)) {
            mapaProcessats[nomSubbloc].nivells.push(n);
          }
        });
      }
    }

    return subblocs;

  } catch (e) {
    Logger.log("Error en obtenirSubblocsProjectesBDD: " + e.message);
    return [];
  }
}

/**
 * Funció auxiliar per normalitzar cadenes de text de cursos a codis estàndard
 */
function normalitzarNivells(cadenaCursos) {
  if (!cadenaCursos) return ["1ESO", "2ESO", "3ESO", "4ESO", "1BATX", "2BATX"];
  
  var text = cadenaCursos.toUpperCase();
  if (text.includes("TOTS") || text.includes("TOTAL")) {
    return ["1ESO", "2ESO", "3ESO", "4ESO", "1BATX", "2BATX"];
  }
  if (text.includes("ESO") && !text.includes("1ESO") && !text.includes("2ESO")) {
    return ["1ESO", "2ESO", "3ESO", "4ESO"];
  }
  if (text.includes("BATX") && !text.includes("1BATX")) {
    return ["1BATX", "2BATX"];
  }

  var resultat = [];
  var opcions = ["1ESO", "2ESO", "3ESO", "4ESO", "1BATX", "2BATX"];
  opcions.forEach(function(opt) {
    if (text.includes(opt)) resultat.push(opt);
  });

  return resultat.length > 0 ? resultat : opcions;
}
/**
 * Carrega totes les matèries/subblocs de la BDD (1 fila per matèria i curs).
 * Retorna: [{ id: "...", nom: "STEAM", curs: "1ESO" }, { id: "...", nom: "STEAM", curs: "2ESO" }, ...]
 */
function carregarTotesLesMateriesBDD() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var full = ss.getSheetByName("BDD_Materies") || ss.getSheetByName("Materies");
    if (!full) return [];

    var dades = full.getDataRange().getValues();
    if (dades.length <= 1) return []; // Full buit o només capçalera

    var capcalera = dades[0].map(function(c) { return String(c).trim().toUpperCase(); });

    // Cercar índexs de les columnes
    var colID = capcalera.indexOf("ID") !== -1 ? capcalera.indexOf("SUBBLOC") : capcalera.indexOf("MATERIA");
    Logger.log(colID)
    var colCurs = capcalera.indexOf("NIVELL") !== -1 ? capcalera.indexOf("CURS") : capcalera.indexOf("NIVELL");
    Logger.log(colCurs)
    var colNom = capcalera.indexOf("MATERIAINTERNA") !== -1 ? capcalera.indexOf("MATERIAINTERNA") : capcalera.indexOf("MATERIAINTERNA");
    Logger.log(colNom)
    var colAv= capcalera.indexOf("MATERIESAVALUABLES")
    if (colNom === -1) colNom = 3;  // Columna A per defecte
    if (colCurs === -1) colCurs = 1; // Columna B per defecte
    if(colID===-1) colID= 0;

    var llistaMateries = [];

    for (var i = 1; i < dades.length; i++) {
      var fila = dades[i];
      var nom= String(fila[colNom]||"").trim()
      var id = String(fila[colID] || "").trim();
      var curs = String(fila[colCurs] || "").trim();
      var matAv= String(fila[colAv]||"").trim()

      if (nom) {
        llistaMateries.push({
          id: id,
          nom: nom,
          curs: curs,
          matAv: matAv
        });
      }
    }
    Logger.log(llistaMateries)
    return llistaMateries;

  } catch (e) {
    Logger.log("Error en carregarTotesLesMateriesBDD: " + e.message);
    return [];
  }
}
/**
 * SERVIDOR (Codi.gs) - Gestió de la Configuració de Plantilles
 */

// Plantilles obligatòries del sistema
var PLANTILLES_OBLIGATORIES = [
  { id: "PL_SEGUIMENT", nom: "Seguiment d'activitats", tipus: "SEGUIMENT", obligatoria: true },
  { id: "PL_AVALUACIO", nom: "Avaluació", tipus: "AVALUACIO", obligatoria: true },
  { id: "PL_PLANIFICACIO", nom: "Planificació", tipus: "PLANIFICACIO", obligatoria: true }
];

/**
 * Carrega la llista de plantilles i la seva configuració des del Google Sheet.
 * Si no n'hi ha cap de gravada, retorna la configuració per defecte.
 */
function carregarConfiguracioPlantillesBDD() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var full = ss.getSheetByName("CONFIG_PLANTILLES");
    
    // Si la pestanya no existeix, la creem amb les capçaleres bàsiques
    if (!full) {
      full = ss.insertSheet("CONFIG_PLANTILLES");
      full.appendRow([
        "ID", "Nom", "Tipus", "Obligatòria", "Aplica a Cursos", 
        "Visible Famílies", "Visible Alumnes", "Nom Full", 
        "Fila Inici Activitats", "Num Files Capçalera", "Detall Capçaleres (JSON)"
      ]);
    }
    
    var dades = full.getDataRange().getValues();
    var plantillaMap = {};

    // Llegim dades existents a la BDD (omptint la capçalera)
    for (var i = 1; i < dades.length; i++) {
      var id = dades[i][0];
      if (id) {
        var detallCapcaleres = [];
        try { detallCapcaleres = JSON.parse(dades[i][10] || "[]"); } catch(e) {}

        plantillaMap[id] = {
          id: id,
          nom: dades[i][1],
          tipus: dades[i][2],
          obligatoria: dades[i][3] === true || dades[i][3] === "TRUE",
          aplicaCursos: dades[i][4] || "TOTS",
          visibleFamilies: dades[i][5] === true || dades[i][5] === "TRUE",
          visibleAlumnes: dades[i][6] === true || dades[i][6] === "TRUE",
          nomFull: dades[i][7] || "",
          filaIniciActivitat: dades[i][8] || 2,
          numFilesCapcalera: dades[i][9] || 1,
          detallCapcaleres: detallCapcaleres
        };
      }
    }

    // Unim les plantilles obligatòries si no estaven guardades encara
    var resultat = [];
    PLANTILLES_OBLIGATORIES.forEach(function(pOb) {
      if (plantillaMap[pOb.id]) {
        resultat.push(plantillaMap[pOb.id]);
      } else {
        // Configuració per defecte de les obligatòries
        resultat.push({
          id: pOb.id,
          nom: pOb.nom,
          tipus: pOb.tipus,
          obligatoria: true,
          aplicaCursos: "TOTS",
          visibleFamilies: true,
          visibleAlumnes: true,
          nomFull: pOb.tipus === "AVALUACIO" ? "Avaluació" : "",
          filaIniciActivitat: 4,
          numFilesCapcalera: 2,
          detallCapcaleres: ["Criteris d'Avaluació", "Competències / Pes (%)"]
        });
      }
    });

    return resultat;
  } catch (e) {
    Logger.log("Error en carregarConfiguracioPlantillesBDD: " + e.toString());
    return [];
  }
}

/**
 * Desa o actualitza la configuració d'una plantilla a la BDD
 */
function desarConfiguracioPlantillaBDD(config) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var full = ss.getSheetByName("CONFIG_PLANTILLES");
    if (!full) return { success: false, missatge: "No s'ha trobat la pestanya CONFIG_PLANTILLES" };

    var dades = full.getDataRange().getValues();
    var filaTrobada = -1;

    for (var i = 1; i < dades.length; i++) {
      if (dades[i][0] === config.id) {
        filaTrobada = i + 1;
        break;
      }
    }

    var valorsFila = [
      config.id,
      config.nom,
      config.tipus,
      config.obligatoria,
      config.aplicaCursos || "TOTS",
      config.visibleFamilies,
      config.visibleAlumnes,
      config.nomFull || "",
      config.filaIniciActivitat || 1,
      config.numFilesCapcalera || 1,
      JSON.stringify(config.detallCapcaleres || [])
    ];

    if (filaTrobada > 0) {
      full.getRange(filaTrobada, 1, 1, valorsFila.length).setValues([valorsFila]);
    } else {
      full.appendRow(valorsFila);
    }

    return { success: true, missatge: "Configuració desada correctament!" };
  } catch (e) {
    return { success: false, missatge: "Error en desar: " + e.toString() };
  }
}
/**
 * Desa o actualitza la configuració d'una plantilla a la fulla 'BBDD_Plantilles'.
 * Si la fulla no existeix, la crea automàticament amb les capçaleres.
 * 
 * @param {Object} dadesPlantilla Objecte rebut des del formulari frontend
 * @return {Object} Confirmació de l'operació
 */
function guardarPlantillaBasicaServer(dadesPlantilla) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = "BBDD_Plantilles";
    var sheet = ss.getSheetByName(sheetName);

    // 1. Si la pestanya no existeix, la creem i definim les capçaleres
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow([
        "Clau", 
        "ID Document", 
        "Nom Plantilla", 
        "URL Plantilla", 
        "Classificació", 
        "Visible Pares/Alumnes", 
        "Aplicat A", 
        "Última Actualització"
      ]);
      
      // Estil bàsic per a la capçalera
      sheet.getRange(1, 1, 1, 8).setFontWeight("bold").setBackground("#f1f5f9");
      sheet.setFrozenRows(1);
    }

    // 2. Extraure l'ID del fitxer des de la URL
    var docId = extreureIdGoogleDrive(dadesPlantilla.url);

    // 3. Comprovar si la plantilla ja existeix a la BBDD per actualitzar-la o crear-ne una de nova
    var data = sheet.getDataRange().getValues();
    var filaTrobada = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === dadesPlantilla.clave) {
        filaTrobada = i + 1; // +1 perquè l'índex de Google Sheets comença a 1
        break;
      }
    }

    var dataActualitzacio = new Date();
    var filaValors = [
      dadesPlantilla.clave,
      docId,
      dadesPlantilla.nom,
      dadesPlantilla.url,
      dadesPlantilla.classificacio,
      dadesPlantilla.visibleParesAlumnes ? "SÍ" : "NO",
      dadesPlantilla.aplicatA || "Tots els cursos i matèries",
      dataActualitzacio
    ];

    // 4. Gravació a la fulla de càlcul
    if (filaTrobada > 0) {
      // Actualitza la fila existent si ja hi era
      sheet.getRange(filaTrobada, 1, 1, filaValors.length).setValues([filaValors]);
    } else {
      // Si no existeix, la crea com a nova fila
      sheet.appendRow(filaValors);
    }

    return {
      success: true,
      message: "Plantilla desada amb èxit",
      id: docId
    };

  } catch (e) {
    throw new Error("Error en desar a la BBDD_Plantilles: " + e.message);
  }
}

/**
 * Funció auxiliar per obtenir l'ID net d'un document o carpeta de Google Drive a partir d'una URL
 */
function extreureIdGoogleDrive(url) {
  if (!url) return "";
  
  // Cerca el patró estàndard de Google Drive (/d/ID_DOCUMENT/ o id=ID_DOCUMENT)
  var match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return match[1];
  }
  
  var matchAlt = url.match(/id=([a-zA-Z0-9_-]+)/);
  if (matchAlt && matchAlt[1]) {
    return matchAlt[1];
  }
  
  return url; // Retorna el text intacte si no matetxa amb cap patró de URL
}
/**
 * Retorna totes les plantilles registrades a BBDD_Plantilles
 */
function obtenirTotesPlantilles() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("BBDD_Plantilles");

    if (!sheet) return [];

    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return []; // Només capçaleres

    var plantilles = [];

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      
      // Parsejar JSON de capçaleres si existeix
      var detallCap = [];
      if (row[12]) {
        try {
          detallCap = JSON.parse(row[12]);
        } catch (e) {
          detallCap = [];
        }
      }

      plantilles.push({
        clave: row[0],
        id: row[1],
        nom: row[2],
        url: row[3],
        classificacio: row[4],
        visibleParesAlumnes: row[5],
        aplicatA: row[6],
        pestanya: row[8] || "",
        colActivitats: row[9] || "",
        filaAlumnes: row[10] || "",
        numCapcaleres: row[11] || 0,
        detallCapcaleres: detallCap
      });
    }

    return plantilles;
  } catch (e) {
    throw new Error("Error en llegir BBDD_Plantilles: " + e.message);
  }
}

/**
 * Actualitza la configuració avançada d'una plantilla (visibilitat, pestanya, estructures)
 */
function guardarConfigAvançadaPlantillaServer(configData) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("BBDD_Plantilles");

    if (!sheet) {
      throw new Error("La fulla BBDD_Plantilles no existeix.");
    }

    // Assegurar que les capçaleres de les columnes addicionals hi són
    var headers = sheet.getRange(1, 1, 1, 13).getValues()[0];
    if (headers.length < 13 || !headers[8]) {
      sheet.getRange(1, 9, 1, 5).setValues([[
        "Nom Pestanya", 
        "Columna Activitats", 
        "Fila Alumnes", 
        "Num Files Capçalera", 
        "Detall Capçaleres (JSON)"
      ]]);
    }

    var data = sheet.getDataRange().getValues();
    var filaTrobada = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === configData.clave) {
        filaTrobada = i + 1;
        break;
      }
    }

    if (filaTrobada === -1) {
      throw new Error("No s'ha trobat la plantilla amb clau: " + configData.clave);
    }

    // Actualitzar Visibilitat (Columna F / índex 6)
    sheet.getRange(filaTrobada, 6).setValue(configData.visibleParesAlumnes);
    
    // Actualitzar data de modificació (Columna H / índex 8)
    sheet.getRange(filaTrobada, 8).setValue(new Date());

    // Actualitzar columnes avançades d'Avaluació/Seguiment (Columnes I a M)
    sheet.getRange(filaTrobada, 9, 1, 5).setValues([[
      configData.pestanya || "",
      configData.colActivitats || "",
      configData.filaAlumnes || "",
      configData.numCapcaleres || 0,
      JSON.stringify(configData.detallCapcaleres || [])
    ]]);

    return { success: true, message: "Configuració avançada desada correctament." };

  } catch (e) {
    throw new Error("Error en desar la configuració avançada: " + e.message);
  }
}
function obtenirLideratges(){
  var ss= SpreadsheetApp.getActiveSpreadsheet()
  var infoSheet= ss.getSheetByName("info_General")
  if (!infoSheet) return []
  var infoArray= infoSheet.getDataRange().getValues()
  if (infoArray.length <= 1) return []
  var values= infoArray.slice(1)
  var jsArray= values.map(function(row){
    return {
      clau: row[0],
      valor: row[1],
      actualitzacio: row[2]
    }
  })
var url=jsArray.filter(url=>url.clau==="Url_PlaniAnual").map(p=>p.valor)
Logger.log(url[0])
let id= extreureIdDrive(url[0])
var lidss= SpreadsheetApp.openById(id)
var data= lidss.getSheetByName("Master_Projectes").getDataRange().getValues()
var rows= data.slice(1)
var projArray= rows.map(function(row){
  return{
id_projecte:row[0],
titol_projecte:row[1],
curs: row[2],
linia: row[3],
periode: row[4],
trimestre: row[5],
liders_email: row[6]
  }
})
Logger.log(projArray)
var docSheet= lidss.getSheetByName("Docents").getDataRange().getValues()
var user= Session.getActiveUser().getEmail()
var docName= docSheet.find(r=>r[2]==user)[0]
Logger.log(docName)
return {
  masterProjectes: projArray,
  docent: docName
}
}
function getBlocinfo(curs){
  var ss= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("info_General").getDataRange().getValues()
  var ss1= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("BDD_Materies").getDataRange().getValues()
  var rows= ss1.slice(1)
  var matArray= rows.map(function(row){
    return{
      id: row[0],
      nivell: row[1],
      ambit: row[2],
      materiainterna: row[3],
      materiesavaluables: row[4],
      interdisciplinari: row[5],
      estat: row[6],
    }
  })
  Logger.log(matArray)
  return {
    blocs: JSON.parse(ss.find(r=>r[0]=="Cursos_Blocs")[1]),
    materies: matArray
}
}
function carregarDocentsAlStart(){
  var ss= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Inf_Docents").getDataRange().getValues()

  var rows= ss.slice(1)
  var docArray= rows.map(function(row){
    return{
      id: row[0],
      nom: row[1],
      cognoms: row[2],
      email: row[3],
    }
  })
Logger.log(docArray)
return docArray
}
/**
 * Llegeix el full BBDD_Plantilles i retorna la llista de plantilles
 */
var MAPA_CODIS_MATERIES = {
  // Competències Transversals
  "Competència Personal, Social i d'Aprendre a Aprendre": "CPSAA",
  "Competència Digital": "CD",
  "Competència ciutadana":"CC",
  "Competència emprenedora":"CE",

  
  // ESO General (1r - 3r ESO)
  "Matemàtiques": "MAT",
  "Llengua Catalana i Literatura": "CAT",
  "Lengua Castellana y Literatura": "CAST",
  "Llengua Estrangera (Anglès)": "ANG",
  "Geografia i Història": "GH",
  "Biologia i Geologia": "BG",
  "Física i Química": "FQ",
  "Tecnologia i Digitalització": "TEC",
  "Educació Física": "EF",
  "Educació Plàstica, Visual i Audiovisual": "EPVA",
  "Música": "MUS",
  "Cultura i Valors Ètics": "CVE",
  
  // 4t ESO
  "Llatí": "LAT",
  "Economia Bàsica": "ECO",
  "Emprenedoria":"ENP",
  "Formació i Orientació Personal i Professional": "FOPP",
  "Digitalització": "DIG",
  "Tecnologia": "TEC4",
  "Segona Llengua Estrangera (Francès)": "FRA",
  "Arts Escèniques i Dansa": "AED",
  "Cultura clàssica":"CCL",
  "Expressió Artística":"EAR",
  
  // Batxillerat - Comunes
  "Llengua Catalana I": "CAT1",
  "Llengua Catalana II": "CAT2",
  "Lengua Castellana I": "CAST1",
  "Lengua Castellana II": "CAST2",
  "Llengua Estrangera I (Anglès)": "ANG1",
  "Llengua Estrangera II (Anglès)": "ANG2",
  "Filosofia": "FIL",
  "Història de la Filosofia": "HFIL",
  "Història d'Espanya": "HIS",
  "Educació Física (Batxillerat)": "EFB",
  
  // Batxillerat - Modalitat i Optatives
  "Llengua Catalana I": "CAT1",
  "Llengua Catalana II": "CAT2",
  "Lengua Castellana I": "CAST1",
  "Lengua Castellana II": "CAST2",
  "Llengua Estrangera I (Anglès)": "ANG1",
  "Llengua Estrangera II (Anglès)": "ANG2",
  "Filosofia": "FIL",
  "Història de la Filosofia": "HFIL",
  "Història d'Espanya": "HE",
  "Educació Física":"EF",
  "Matemàtiques I": "MAT1",
  "Matemàtiques II": "MAT2",
  "Física II": "FIS2",
  "Física i Química": "FQ",
  "Biologia, Geologia i Ciències Ambientals": "BGCA",
  "Química II": "QUI2",
  "Biologia II": "BIO2",
  "Dibuix Tècnic I": "DT1",
  "Dibuix Tècnic II": "DT2",
  "Tecnologia i Enginyeria I": "TEI1",
  "Tecnologia i Enginyeria II": "TEI2",
  "Geologia i Ciències Ambientals": "GCA",
  "Llatí I": "LLAT1",
  "Llatí II": "LLAT2",
  "Grec I": "GREC1",
  "Grec II": "GREC2",
  "Història del Món Contemporani": "HMC",
  "Economia": "ECO",
  "Empresa i Disseny de Models de Negoci": "EDMN",
  "Funcionament de l'Empresa": "FE",
  "Matemàtiques Aplicades a les Ciències Socials I": "MACS1",
  "Matemàtiques Aplicades a les Ciències Socials II": "MACS2",
  "Dibuix Artístic I": "DA1",
  "Anàlisi Musical I": "AM1",
  "Cultura Audiovisual": "CAV",
  "Biomedicina": "BIOM",
  "Formació i Orientació Personal i Professional": "FOPP",
  "Món Clàssic": "MCLA",
  "Programació": "PROG",
  "Psicologia": "PSI",
  "Segona Llengua Estrangera I": "SLE1",
  "Ampliació de Biologia": "ABIO",
  "Ampliació de Física": "AFIS",
  "Ampliació de Geologia i Ciències Ambientals": "AGCA",
  "Ampliació de Química": "AQUI",
  "Matemàtiques Generals": "MATG",
  "Ciències Generals": "CIG",
  "Literatura Universal": "LU",
  "Geografia": "GEO",
  "Història de l'Art": "HA",
  "Literatura Catalana": "LCAT",
  "Literatura Castellana": "LCAST",
  "Ciutadania, Política i Dret": "CPD",
  "Comunicació Audiovisual": "COMA",
  "Creació Literària": "CLT",
  "Matemàtica Aplicada": "MAPL",
  "Problemàtiques Socials": "PSOC",
  "Reptes Científics Actuals (Biologia i Geologia)": "RCA_BG",
  "Reptes Científics Actuals (Física i Química)": "RCA_FQ",
  "Robòtica": "ROB",
  "Taller de Creació Escènica": "TCE"
};
function getPlantillesBBDD() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("BBDD_Plantilles");
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];

    const headers = data[0].map(h => String(h).trim().toLowerCase());
    const idxClau = headers.findIndex(h => h.includes('clau') || h.includes('key') || h.includes('id'));
    const idxNom = headers.findIndex(h => h.includes('nom') || h.includes('titol') || h.includes('plantilla'));

    const plantilles = [];
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const clauVal = idxClau !== -1 ? String(row[idxClau] || '').trim() : String(row[0] || '').trim();
      const nomVal = idxNom !== -1 ? String(row[idxNom] || '').trim() : (row[1] ? String(row[1]).trim() : clauVal);

      if (clauVal || nomVal) {
        plantilles.push({
          clau: clauVal,
          nom: nomVal
        });
      }
    }

    return plantilles;
  } catch (e) {
    Logger.log("Error llegint BBDD_Plantilles: " + e.message);
    return [];
  }
}
var NAME_BBDD_PROJECTES="BBDD_Projectes"
function guardarProjecteBackend(dadesProjecte) {
  Logger.log(dadesProjecte)
  if (!dadesProjecte.materiaInterna){
    dadesProjecte.materiaInterna=dadesProjecte.bloc
  }
  var nivell= dadesProjecte.nivell
  var buscdorcap= "Projectes_"+nivell.replace(" ","")
  var ss= SpreadsheetApp.getActiveSpreadsheet()
  var matBBDD= ss.getSheetByName("BDD_Materies")
  var infoBBDD= ss.getSheetByName("info_General")
  var tempBBDD= ss.getSheetByName("BBDD_Plantilles")
  var tempAlum= ss.getSheetByName("Info_Alum").getDataRange().getValues()
  var alumdata= tempAlum.slice(1)
  var headersAl= tempAlum[0]
  let alumJSON= crearJSON(headersAl,alumdata)
  var alumCurs= alumJSON.filter(r=>r["Curs"]==dadesProjecte.nivell)
  var llistatAlum= alumCurs.map(function(fila){
        return [fila["Nom Llista"]]
      })
  var info_General= infoBBDD.getDataRange().getValues()
  var jsonCarp= info_General.find(r=>r[0]=="Carpetes_IDs")[1]
  var carpetes= JSON.parse(jsonCarp)
  var id_carpeta_curs= carpetes[buscdorcap]
  var matData= matBBDD.getDataRange().getValues()
  var rows= matData.slice(1)
  var matArray= rows.map(function(row){
    return{
      id: row[0],
      nivell: row[1],
      ambit: row[2],
      materiainterna: row[3],
      materiesavaluables: row[4],
      interdisciplinari: row[5],
      estat: row[6],
      id_carpeta: row[7]
    }
  })
  var tempData= tempBBDD.getDataRange().getValues()
  var tRows= tempData.slice(1)
  var tHeaders= tempData[0]
  var tempArray= crearJSON(tHeaders,tRows)
  var projBBDD= ss.getSheetByName(NAME_BBDD_PROJECTES)
  if(!projBBDD) {
    projBBDD= ss.insertSheet(NAME_BBDD_PROJECTES)
    projBBDD.appendRow([
        "ID_projectes", 
        "Nom",
        "Nivell", 
        "Bloc", 
        "materiesAvaluables", 
        "líders", 
      ]);
    
    }
    var projid= "Pr_"+dadesProjecte.titol+"_"+generarPin(4)
    var index123EsoFold= ["STEAM","VALS","Transversal","Altres"]
    var index4ESOFold=["VALS","Matemàtiques","Optativa Itinerari","Optativa Anual","Altres"]
    var foldercurs= DriveApp.getFolderById(id_carpeta_curs)
    var matInfo= matArray.filter(c=>c.ambit==dadesProjecte.bloc && c.materiainterna==dadesProjecte.materiaInterna && c.nivell== dadesProjecte.nivell)
  if(!dadesProjecte.interdisciplinari){
      var bloc= dadesProjecte.materiaInterna
      if(!matInfo[0].id_carpeta){
        var indexNivell= nivell.replace(/\D/g, "")
        if (nivell.includes("ESO")){
          if (indexNivell<4){
            var numFold= index123EsoFold.indexOf(matInfo[0].ambit)+1
          } else if(indexNivell==4){
            numFold= index4ESOFold.indexOf(matInfo[0].ambit)+1
          }
        }
        var foldName= numFold+". "+matInfo[0].ambit
        var masterFolder= foldercurs.getFoldersByName(foldName)
        if (!masterFolder.hasNext()){
          var masterFolderId= foldercurs.createFolder(foldName).getId()
          masterFolder= DriveApp.getFolderById(masterFolderId)
        } else {
          masterFolder= masterFolder.next()
        }
        var folders= masterFolder.getFolders()
        var folderslength=[]
        while (folders.hasNext()){
          folderslength.push(folders.next())
        }
        var length= folderslength.length+1
        var nomFold= length+". "+matInfo[0].materiainterna
        var folderId= masterFolder.createFolder(nomFold).getId()
        let fila= buscarFilaPerDada(matInfo[0].id,matBBDD)
        matBBDD.getRange(fila,8).setValue(folderId)
        
        } else {
          var folderId= matInfo[0].id_carpeta
        }   
      } else {
        var bloc= dadesProjecte.bloc
        if(!matInfo[0].id_carpeta){
          var indexNivell= nivell.replace(/\D/g, "")
          if (nivell.includes("ESO")){
          if (indexNivell<4){
            var numFold= index123EsoFold.indexOf(matInfo[0].ambit)+1
          } else if(indexNivell==4){
            numFold= index4ESOFold.indexOf(matInfo[0].ambit)+1
          }
        }
        var foldName= numFold+". "+matInfo[0].ambit
        var masterFolder= foldercurs.getFoldersByName(foldName)
        if (!masterFolder.hasNext()){
        var folderId= foldercurs.createFolder(foldName).getId()
        let fila= buscarFilaPerDada(matInfo[0].id,matBBDD)
        matBBDD.getRange(fila,8).setValue(folderId)
        } 
        } else {
          var folderId= matInfo[0].id_carpeta
        }
      }
  var projecteFolderID= DriveApp.getFolderById(folderId).createFolder(dadesProjecte.titol).getId()
  var infoFolders= crearCarpetesProjecte(projecteFolderID)
  var templates= dadesProjecte.plantilles
  var infoTempV=[]
  var infoTempI=[]
  Logger.log(templates.length)
  var sistemCode= false
  Logger.log(tempArray)
    templates.forEach(function(template){
    var tempid= tempArray.filter(c=>c.clau==template)
    Logger.log(tempid)
    if (template.includes("planificacio")){
      var destFolder= DriveApp.getFolderById(infoFolders.organitzacio)
      var name="Planificació_"+dadesProjecte.titol+"_26/27"
    } else if (template.includes("seguiment")||template.includes("avaluacio")){
      var destFolder= DriveApp.getFolderById(infoFolders.avaluacio)
      if(template=="seguiment"){
      var name= "Seguiment d'activitats_"+dadesProjecte.titol+"_26/27"
      sistemCode= true
      } else if (template.includes("avaluacio" )&& !template.includes("junts")){
       var name= "Avaluació/Qualificació_"+dadesProjecte.titol+"_26/27"
       sistemCode= true 
      } else if (template.includes("seguiment")&&template.includes("altra")){
       var name= tempid[0].nom+"_"+dadesProjecte.titol+"_26/27" 
      } else if (template.includes("avaluacio")&& template.includes("junts")){
       var name= "Seguiment/Qualificació_"+dadesProjecte.titol+"_26/27"
       sistemCode= true
    }}
    var id=DriveApp.getFileById(tempid[0].id).makeCopy(name,destFolder).getId()
    if (sistemCode){
      var spreadSheet= SpreadsheetApp.openById(id)
      var sistSheet= spreadSheet.getSheetByName("Sistem")
      if (!sistSheet){
        var sistSheet= spreadSheet.getSheetByName("Reference")
      }
      var codes=[]
      dadesProjecte.materiesAvaluables.forEach(function(materia){
        codes.push(MAPA_CODIS_MATERIES[materia])
      })
      for (i=0;i<codes.length;i++){
        sistSheet.getRange(i+1,1).setValue(codes[i])
      }

    }
    var semfSheet= SpreadsheetApp.openById(id).getSheetByName("Semàfor")
    if(semfSheet){
      semfSheet.getRange(tempid[0].fila_Alumnes,1,llistatAlum.length,1).setValues(llistatAlum)
    }
    var dadaArxiu={
        id: id,
        nom: name
    }

    if (tempid[0].visible=="SÍ"){
      infoTempV.push(dadaArxiu)
    } else if(tempid[0].visible=="NO"){
            infoTempI.push(dadaArxiu)
    }

  })
  if (dadesProjecte.crearSite){
    var resource={
      title: dadesProjecte.titol+"_26/27",
      mimeType: MimeType.GOOGLE_SITES
    }
    var siteId= Drive2.Files.insert(resource).getId()
    var siteURLa= DriveApp.getFileById(siteId).getUrl()
       DriveApp.getFileById(siteId).moveTo(DriveApp.getFolderById(projecteFolderID))
  }
  var competencies=""
  var estat="desenvolupament"
    projBBDD.appendRow([
      projid,
      dadesProjecte.titol,
      dadesProjecte.nivell,
      bloc,
      JSON.stringify(dadesProjecte.materiesAvaluables),
      JSON.stringify(dadesProjecte.docents),
      projecteFolderID,
      JSON.stringify(infoFolders),
      JSON.stringify(infoTempV),
      JSON.stringify(infoTempI),
      siteURLa,
      "",
      competencies,
      estat])
      /*var correus=[]
  dadesProjecte.docents.forEach(function(docent){
    correus.push(docent.email)
  })
var destinataris = correus.join(",");
var assumpte = `S'ha creat el projecte ${dadesProjecte.titol}`;
var cos = `Algun dels líders del projecte ha creat el projecte ${dadesProjecte.titol}`;
var urlCarpeta = DriveApp.getFileById(projecteFolderID).getUrl();
var cosHTML = `<p>Podeu accedir a la <a href="${urlCarpeta}">carpeta del projecte</a> per poder veure la documentació.</p>`;
GmailApp.sendEmail(destinataris, assumpte, cos, {
  htmlBody: cosHTML
});*/
  }
  function buscarFilaPerDada(dadaABuscar,spreadSheet) {
  // 1. Obrir la sheet activa (o pots usar openById)
  const full = spreadSheet
  
  // 2. Crear un cercador per a aquest text específic
  const cercador = full.createTextFinder(dadaABuscar);
  
  // 3. Trobar la primera coincidència
  const cellaTrobada = cercador.findNext();
  
  // 4. Si la troba, retorna el número de fila. Si no, retorna -1
  if (cellaTrobada) {
    return cellaTrobada.getRow();
  } else {
    return -1; // Indica que la dada no s'ha trobat
  }
}
var CARPETES_PROJECTE= ["1. Organització","2. Avaluació","3. Recursos","4. Memoria","5. Programació"]
function crearCarpetesProjecte(id){
  var projfolder= DriveApp.getFolderById(id)
  var idCarpetes= {}
  CARPETES_PROJECTE.forEach(function(carpeta){
    var id= projfolder.createFolder(carpeta).getId()
    var nomNum= carpeta.replace(/^\d+\.\s*/,"").trim().toLowerCase()
    var nom= nomNum.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "")
    idCarpetes[nom]= id
  })
return idCarpetes
}
function generarPin(digits) {
  var min = Math.pow(10, digits - 1);
  var max = Math.pow(10, digits) - 1;
  return Math.floor(Math.random() * (max - min + 1) + min).toString();
}
var MAILS_ALUMNES={
 "1r ESO":"",
 "2n ESO":"",
 "3r ESO":"admin3@iefeixes.cat",
 "4t ESO":"" 
}
function enviarMail(){
  var ss= SpreadsheetApp.getActiveSpreadsheet()
  var projectSheet= ss.getSheetByName("BBDD_Projectes")
  var horarisSheet= ss.getSheetByName("BBDD_HorarisGrups")
  var projectData= projectSheet.getDataRange().getValues()
  var horarisData= horarisSheet.getDataRange().getValues()
  var slicedprojData= projectData.slice(1)
  var timeZone= SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  var date= Utilities.formatDate(new Date(), timeZone, "yyyy-MM-dd")
  Logger.log(date)
  var projectesAEnviar= {}
  var projBuscar={}
  var diaSetmana= new Date().toLocaleDateString("ca-ES",{ weekday: "long" })
  Logger.log(diaSetmana)
  for (i=0;i<slicedprojData.length;i++){
    if (slicedprojData[i][13]=="programat"){
      var data_activiacio= slicedprojData[i][14]
    if (Utilities.formatDate(new Date(data_activiacio), timeZone,"yyyy-MM-dd")==date){
      projectesAEnviar=JSON.parse(slicedprojData[i][15])
      projBuscar= slicedprojData[i][3]+slicedprojData[i][2].replace(" ","")
      var horariHeader= horarisData[0].indexOf(diaSetmana)
      var matchrow= horarisData.find(r=>r[0]==projBuscar)

      for (j=0;j<6;j++){
        var test= matchrow[horariHeader+j]
        Logger.log(test)
          if(test=="x"){
          var hora= horarisData[1][horariHeader+j]
          break
    }
  }
  Logger.log(projectesAEnviar.cos)
      var hora_activacio=new Date(hora)
      var datatrigger= new Date(data_activiacio)
      datatrigger.setHours(hora_activacio.getHours(),hora_activacio.getMinutes(),0,0)
      Logger.log(datatrigger)
      var nouTrigger= ScriptApp.newTrigger("sendEmail").timeBased().at(datatrigger).create()
      projectSheet.getRange(i+2,17).setValue(nouTrigger.getUniqueId())
      }
    }
  }
    }
    

function sendEmail(e){
  var trigger= e.triggerUid
 var ss= SpreadsheetApp.getActiveSpreadsheet()
  var projectSheet= ss.getSheetByName("BBDD_Projectes")
  var projectData= projectSheet.getDataRange().getValues()
  for (i=0;i<projectData.length;i++){
    var idTest= projectData[i][16]

    if (idTest==trigger){
      var mailInfo= JSON.parse(projectData[i][15])
      Logger.log(mail)
      var curs= projectData[i][2]
      var mail= MAILS_ALUMNES[curs]
      MailApp.sendEmail(mail,mailInfo.assumpte,mailInfo.cos)
    }
  }
}
function trigger(date,destinatari,assumpe,cos){
  ScriptApp.newTrigger("enviarMail").timeBased().at(date).create()
}
var PROJECT_ID=""
function generarMail(){
  PROJECT_ID="Pr_TEST_2053"

}
function carregarProjectes(){
 var ss= SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NAME_BBDD_PROJECTES)
 var data= ss.getDataRange().getValues()
 var rows= data.slice(1)
 var projectes= rows.map(function(row){
  return {
    id_projectes: row[0],
    nom: row[1],
nivell: row[2],
bloc: row[3],
materiesavaluables: JSON.parse(row[4]),
liders: JSON.parse(row[5]),
id_carpetaprojecte: row[6],
idscaprtes: JSON.parse(row[7]),
arxius_visibles: row[8],
arxius_invisibles: row[9],
siteedicio: row[10],
sitevisualitzacio: row[11],
competencies: row[12],
estat: row[13],
avaluacio: row[17],
seguiment: row[18]
  }
 })
return projectes
}
/**
 * Guarda tots els canvis al Google Sheet i gestiona la programació/permissos
 */

function crearJSON(headers,data){
var dataJSON=[]
  data.forEach(function(row){
    var objectJSON= {}
    headers.forEach(function(header,i){
      objectJSON[header]= row[i]
    })
    dataJSON.push(objectJSON)
  })
return dataJSON
}
function actualitzarDadesProjecteCompletes(p) {
  Logger.log(p)
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("BBDD_Projectes");
  var data = sheet.getDataRange().getValues();
  var headers= data[0]
  var colId = headers.indexOf("ID_projectes");
  var colNom = headers.indexOf("Nom");
  var colEstat = headers.indexOf("estat");
  var colDataAct = headers.indexOf("data_activacio");
  var colSiteVis = headers.indexOf("siteVisualització");
  var colLiders = headers.indexOf("líders");
  var colComp = headers.indexOf("competències");
  var colVis= headers.indexOf("arxius_visibles")
  var colInVis= headers.indexOf("arxius_invisibles")
  var colCurs= headers.indexOf("Nivell") 
  for (var i = 1; i < data.length; i++) {
    if (data[i][colId] === p.id_projectes) {
      var row = i + 1;
      var oldCompetencies= sheet.getRange(row,colComp+1).getValue()
      var curs= sheet.getRange(row,colCurs+1).getValue()
      if (colNom !== -1) sheet.getRange(row, colNom + 1).setValue(p.nom);
      if (colEstat !== -1) sheet.getRange(row, colEstat + 1).setValue(p.estat);
      if (colDataAct !== -1) sheet.getRange(row, colDataAct + 1).setValue(p.data_activacio || "");
      if (colSiteVis !== -1) sheet.getRange(row, colSiteVis + 1).setValue(p.sitevisualitzacio || "");
      if (colLiders !== -1) sheet.getRange(row, colLiders + 1).setValue(JSON.stringify(p.liders || []));
      if (colComp !== -1) sheet.getRange(row, colComp + 1).setValue(JSON.stringify(p.competencies || []));
      if(p.competencies && (oldCompetencies==""||oldCompetencies!= p.competencies)){
        var arxius_invisibles= JSON.parse(sheet.getRange(row,colInVis+1).getValue())
        var arxius_Visibles= JSON.parse(sheet.getRange(row,colVis+1).getValue())
         actualitzarcompetenciesProjecte(p,arxius_invisibles,arxius_Visibles)
      }
     
      // LÒGICA DE PROGRAMACIÓ / ACTIVACIÓ AUTOMÀTICA
      if (p.estat === "programat") {
        
        // 1. Crear esborrany de correu si s'ha definit text
        if (p.correu_esborrany) {
          GmailApp.createDraft(
            "", // Es pot especificar la llista de distribució dels alumnes del curs
            "🚀 Inici del Projecte: " + p.nom,
            p.correu_esborrany
          );
        }

        // 2. Aplicar/Programar permissos de visualitzador a la carpeta de Recursos
        var idRecursosFolder = (p.idscaprtes && p.idscaprtes.recursos) ? p.idscaprtes.recursos : p.id_carpetaprojecte;
        if (idRecursosFolder) {
          assignarPermissosVisualitzadorSenseNotificar(idRecursosFolder);
        }
      }

      return { success: true };
    }
  }
  throw new Error("No s'ha trobat el projecte.");
}
/**Lògica per col·locar competències als fulls d'avaluació */
function actualitzarcompetenciesProjecte(projecte,ainVis,aVis,){
  let arxiusVisllista= aVis.filter(arxiu=>arxiu.nom.toLowerCase().includes("seguiment")||arxiu.nom.toLowerCase().includes("avaluació"))
  let arxiuInVisllista= ainVis.filter(arxiu=>arxiu=>arxiu.nom.toLowerCase().includes("seguiment")||arxiu.nom.toLowerCase().includes("avaluació"))
  let competencies= projecte.competencies
  let materies= Object.keys(competencies)  
  arxiusVisllista.forEach(function(file){
    let ss= SpreadsheetApp.openById(file.id)
    let sistSheet= ss.getSheetByName("Sistem")
    let sistSheetdata= sistSheet.getDataRange().getValues()
    var taulaComp= materies.map(function(materia){
      return{
      codi: MAPA_CODIS_MATERIES[materia],
      comp: competencies[materia]
      }
    })
      taulaComp.forEach(function(row){
          sistSheetdata.forEach(function(r,index){
            if(r[0]==row.codi){
              Logger.log(row)
              comps=row.comp.split(",")
             comps.forEach(function(c,indexc){
                sistSheet.getRange(index+1,indexc+2).setValue(c)
             }) 
            }
    })
    })
    })
    
}

/**
 * Comparteix la carpeta de Recursos per a qualsevol persona de l'organització com a visualitzador SENSE NOTIFICAR
 */
function assignarPermissosVisualitzadorSenseNotificar(folderId) {
  try {
    var folder = DriveApp.getFolderById(folderId);
    
    // Assigna permís de visualització del domini/organització sense enviar cap correu de notificació
    folder.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log("Error assignant permissos silenciosos: " + e.toString());
  }
}

/**
 * Copia un arxiu o una carpeta sencera a partir de la seva URL de Google Drive
 */
function copiarRecursPerURL(urlDrive, idCarpetaDesti) {
  var idExtret = extreureIdDrive(urlDrive);
  if (!idExtret) throw new Error("No s'ha pogut reconèixer una ID vàlida a la URL de Drive.");

  var carpetaDesti = DriveApp.getFolderById(idCarpetaDesti);

  // Intentar tractar-ho com a Arxiu primer, i si falla, com a Carpeta
  try {
    var file = DriveApp.getFileById(idExtret);
    var copia = file.makeCopy(file.getName(), carpetaDesti);
    return { nom: copia.getName(), esCarpeta: false };
  } catch (e) {
    // Si no és arxiu, serà carpeta
    var carpetaOrigen = DriveApp.getFolderById(idExtret);
    var novaSubCarpeta = carpetaDesti.createFolder(carpetaOrigen.getName());
    
    copiarCarpetaRecursivament(carpetaOrigen, novaSubCarpeta);
    return { nom: novaSubCarpeta.getName(), esCarpeta: true };
  }
}

/**
 * Extreu la ID d'un arxiu o carpeta a partir de qualsevol enllaç de Drive
 */
function extreureIdDrive(url) {
  var match = url.match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

/**
 * Funció auxiliar per duplicar estructures de carpetes senceres
 */
function copiarCarpetaRecursivament(origen, desti) {
  var files = origen.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    f.makeCopy(f.getName(), desti);
  }

  var subfolders = origen.getFolders();
  while (subfolders.hasNext()) {
    var sf = subfolders.next();
    var novaSub = desti.createFolder(sf.getName());
    copiarCarpetaRecursivament(sf, novaSub);
  }
}
function obtenirTotsElsEsdeveniments() {
  // Obté automàticament el correu del docent que està visualitzant l'App
  var emailUsuari = Session.getActiveUser().getEmail();

  // Si per proves estàs en local o no el detecta, usa el de defecte
  if (!emailUsuari) {
    emailUsuari = "otolusic.prof@iefeixes.cat";
  }

  var data = new Date();

  // 1. DÍA
  var inicioDia = new Date(data.getFullYear(), data.getMonth(), data.getDate(), 0, 0, 0);
  var finDia = new Date(data.getFullYear(), data.getMonth(), data.getDate(), 23, 59, 59, 999);

  // 2. SETMANA ACTUAL
  var diaSemana = data.getDay();
  var diffLunes = data.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
  var inicioSemanaActual = new Date(data.getFullYear(), data.getMonth(), diffLunes, 0, 0, 0);
  var finSemanaActual = new Date(inicioSemanaActual);
  finSemanaActual.setDate(inicioSemanaActual.getDate() + 6);
  finSemanaActual.setHours(23, 59, 59, 999);

  // 3. SETMANA SEGÜENT
  var inicioSemanaSeguent = new Date(inicioSemanaActual);
  inicioSemanaSeguent.setDate(inicioSemanaActual.getDate() + 7);
  var finSemanaSeguent = new Date(inicioSemanaSeguent);
  finSemanaSeguent.setDate(inicioSemanaSeguent.getDate() + 6);
  finSemanaSeguent.setHours(23, 59, 59, 999);

  // 4. MES ACTUAL
  var inicioMesActual = new Date(data.getFullYear(), data.getMonth(), 1, 0, 0, 0);
  var finMesActual = new Date(data.getFullYear(), data.getMonth() + 1, 0, 23, 59, 59, 999);

  // 5. MES SEGÜENT
  var inicioMesSeguent = new Date(data.getFullYear(), data.getMonth() + 1, 1, 0, 0, 0);
  var finMesSeguent = new Date(data.getFullYear(), data.getMonth() + 2, 0, 23, 59, 59, 999);

  return {
    Events_diaAvui: formatejarEventos(inicioDia, finDia, emailUsuari),
    Events_setmanaActual: formatejarEventos(inicioSemanaActual, finSemanaActual, emailUsuari),
    Events_setmanaSeguent: formatejarEventos(inicioSemanaSeguent, finSemanaSeguent, emailUsuari),
    Events_mesActual: formatejarEventos(inicioMesActual, finMesActual, emailUsuari),
    Events_mesSeguent: formatejarEventos(inicioMesSeguent, finMesSeguent, emailUsuari),
    inicioSemanaActualISO: inicioSemanaActual.toISOString(),
    inicioSemanaSeguentISO: inicioSemanaSeguent.toISOString(),
    diaAvuiISO: data.toISOString()
  };
}
function formatejarEventos(inicio, fin, emailUsuari) {
  if (!emailUsuari) {
    emailUsuari = Session.getActiveUser().getEmail() || "otolusic.prof@iefeixes.cat";
  }

  // 1. Obtenir el token d'accés impersonant el docent
  var token = getAccessTokenForUser(emailUsuari);

  // 2. Carregar esdeveniments del calendari PERSONAL del docent
  var eventsPersonal = consultarCalendarAPI(token, emailUsuari, inicio, fin, false);

  // 3. Carregar esdeveniments del calendari COMPARTIT del centre
  var eventsCentre = consultarCalendarAPI(token, ID_CALENDARI_CENTRE, inicio, fin, true);

  // 4. Fusionar els dos arrays d'esdeveniments
  return eventsPersonal.concat(eventsCentre);
}

// Funció auxiliar per fer la petició HTTP a la REST API d'un calendari concret
function consultarCalendarAPI(token, calendarId, inicio, fin, esCentre) {
  var url = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(calendarId) + '/events' +
    '?timeMin=' + encodeURIComponent(inicio.toISOString()) +
    '&timeMax=' + encodeURIComponent(fin.toISOString()) +
    '&singleEvents=true' +
    '&orderBy=startTime';

  var options = {
    method: 'get',
    headers: {
      Authorization: 'Bearer ' + token
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var result = JSON.parse(response.getContentText());

  // Si l'usuari no té accés o el calendari no existeix, retornem un array buit per no bloquejar l'App
  if (result.error) {
    Logger.log("Avís al carregar el calendari " + calendarId + ": " + result.error.message);
    return [];
  }

  var items = result.items || [];

  return items.map(function(item) {
    var todoElDia = !item.start.dateTime && !!item.start.date;
    var startISO = item.start.dateTime || new Date(item.start.date + 'T00:00:00').toISOString();
    var endISO = item.end.dateTime || new Date(item.end.date + 'T23:59:59').toISOString();

    return {
      titulo: item.summary || '(Sense títol)',
      startISO: startISO,
      endISO: endISO,
      todoElDia: todoElDia,
      ubicacion: item.location || '',
      esCentre: esCentre // <--- Etiqueta per saber si és de personal o de centre
    };
  });
}
var SERVICE_ACCOUNT_CONFIG = {
  client_email: "calendar@superb-joy-511317-j6.iam.gserviceaccount.com",
  private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC1DWUY/Hoa3/sK\nv5F6d6g6ZCrxUe0hWnXoe6BBs+dP/+/lXBZULeUJswKv3qJVUIiCo2IU8kSkqrmv\nnZPFbWhOQHZkxgYGKA6RcY32Lm9geve24CHyYFR3vDxlpeCjn9BKJ0f4F+Fa/o81\noecSHIiB36pLbNY/AAlTTcZGqKS0FZa803gFxI1v2T8BKWO0OtEUGkTEVsWpOIAa\noj+dgElPH5h7T1AfGdCPlbUkSrM3bNfBGkbpO2d+pjZ+94DVQcaRqV4ipAwmDDlr\nnToZYA21i1EImrdtTBHlXEZ5ajF0itLjm69ZIIsgPJ+Lz9Xt8I4TQriag84vR77L\nlQuHyLFzAgMBAAECggEAC4oUBHirC6V06aV2DzkrJrWVqxXOqE6Mr0mZ2DYwKwAj\n+RlabvkR3QFkzXLCI+/jE3h4Wt9qEpizBwdjELU9badcJGYeoivRaeGz65ngDWUo\n/qXgZANRvuPncY8V9zfLXb6NLrnO6i7JT+DGyne5F5X6053XNeK5tW6CkaRUAwo1\npEgm62vS+4y0/EdzR/PQzc0li1HP2wkCsKsYaeSlyZ1+yPQ2ZMTQ7qif6QLNgIdM\nOLkVA479hEh6TV40COLEzCHu4iI6y+FkCOyDE4+RjllUlXfH9MDp4ZqR53HF6dmf\nBFaKHdt/1X+pBALNTjCOOPBFmNhvMhI4HdIQNpdmQQKBgQDtBcrIyqKEHuKGOl4X\nrHFZvvcG/lIXOxV2QYRMt+1I8qwCBpjMyJCjhd2EsDZViRUX0ohgtCOdbTVzV/02\nlNmZBDoYJIe91JCN2USTV85Z1thJZ5MCVr5RhcRYrOQMc7gPgpXtIN6ToXwuyKKs\npgtaDvFp6xXamZznEQg6zvxXEwKBgQDDjGPeYzsjxQ/wjKqYnaFWYhKMvsO0kYIc\n7alfvrbAe6E5BoRrYCUsFuxu3fEIWQrJjYhLDFYNpuwZZNj8aQ2NabhjlzN6IemA\n5VunjGSWZTvEeEBPvwrc1zMzmuaHVQ/AvwESqqUG8Jg0OuIQZf8Knf9kzZTOOrDG\nsC5uAg+oIQKBgQC1gA71zT2/oIrkMIPm6vTtvW8amtsv0N2xbaAqw1lf1/xhnL2b\nayZfId4sgmdI/qz5Tg2Cx87R+VPJ3KIZDsjGBNebrzWG5uQ+yxZZIg7w+rUrGLYZ\nP2WDtcRSByqmYmKa9etq5xWpxSn8BUWUoZ3lu7Wf3xYgDCt7Qa6koeXXowKBgC5a\nZgX+QbON7+RWg83fd7IRV1JTmfKAl3YiBAc1Hv7rj2EEIXmOdeFIocz6ATu4V61F\nRmx7xR5BVjACzsiuYk8GI3ZADizCQyaRt7M0vVdFMfC1jJEauQl2XaW67zBfQnev\nDyMMnkfR2lJvLs0yUE2E/Fg5vy9PjD3c33SmOm3hAoGASCvq5Akv8LUYuWozGc6n\nDPnm22FrZZ0C6E+0ydurSXbB9kE9ZyHXvZcoh9tcgTgqVCNY3YerBwU24zOFduPw\nsa44a/J+p4oLm50mtg/ablnvHn2m32h0DCJYuOCOelbu9E1PVRR77jzPIQU9Hqz2\nN0fCg4Hualbo5vMGKabtpis=\n-----END PRIVATE KEY-----\n"
};
var ID_CALENDARI_CENTRE = "insjc.cat_4m3ujoht191bqbcnlfkik5fbm0@group.calendar.google.com";
function getAccessTokenForUser(emailUsuari) {
  var now = Math.floor(Date.now() / 1000);

  var header = {
    alg: "RS256",
    typ: "JWT"
  };

  var claimSet = {
    iss: SERVICE_ACCOUNT_CONFIG.client_email,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
    sub: emailUsuari // Impersonació de l'usuari
  };

  var encodedHeader = base64UrlEncode(JSON.stringify(header));
  var encodedClaimSet = base64UrlEncode(JSON.stringify(claimSet));
  var toSign = encodedHeader + "." + encodedClaimSet;

  // Signatura digital RSA-SHA256
  var signatureBytes = Utilities.computeRsaSha256Signature(toSign, SERVICE_ACCOUNT_CONFIG.private_key);
  var jwt = toSign + "." + base64UrlEncodeBytes(signatureBytes);

  // Petició del Token d'accés
  var options = {
    method: "post",
    contentType: "application/x-www-form-urlencoded",
    payload: {
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", options);
  var json = JSON.parse(response.getContentText());

  if (json.error) {
    throw new Error("Error OAuth2: " + (json.error_description || json.error));
  }

  return json.access_token;
}

// Funcions auxiliars d'encodatge Base64URL
function base64UrlEncode(string) {
  return Utilities.base64EncodeWebSafe(string).replace(/=+$/, '');
}

function base64UrlEncodeBytes(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}
function guardarTasca(dades) {
  try {
    var emailCreador = Session.getActiveUser().getEmail() || "otolusic.prof@iefeixes.cat";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Assegurar que les taules existeixen
    var fullTasques = obrirOCrearFull(ss, 'Agenda_Tasques', [
      'ID_Tasca', 'Titol', 'Descripcio', 'DataInici', 'DataFi', 'TotElDia', 
      'Creador_ID', 'Estat', 'Tipus', 'Sync_GoogleCalendar', 'Google_Event_ID', 'Data_Creacio'
    ]);

    var fullAssignacions = obrirOCrearFull(ss, 'Tasques_Assignades', [
      'ID_Assignacio', 'ID_Tasca', 'Docent_Destinari_ID', 'Llegida', 'Estat_Docent', 'Data_Notificacio'
    ]);

    // 2. Crear ID únic de la tasca
    var idTasca = 'TSK_' + new Date().getTime();
    var googleEventId = '';

    // 3. Crear a Google Calendar si s'ha marcat la casella
    if (dades.syncCalendar) {
      googleEventId = crearEsdevenimentCalendarAPI(emailCreador, dades);
    }

    // 4. Inserir registre a 'Agenda_Tasques'
    var dataCreacio = new Date().toISOString();
    fullTasques.appendRow([
      idTasca,
      dades.titol,
      dades.descripcio || '',
      dades.dataIniciISO,
      dades.dataFiISO,
      dades.totElDia ? true : false,
      emailCreador,
      'Pendent',
      dades.tipus || 'Tasca Personal',
      dades.syncCalendar ? true : false,
      googleEventId,
      dataCreacio
    ]);

    // 5. Inserir assignacions/notificacions per a altres docents
    if (dades.destinaris && dades.destinaris.length > 0) {
      for (var i = 0; i < dades.destinaris.length; i++) {
        var idAssignacio = 'ASN_' + new Date().getTime() + '_' + i;
        var emailDestinari = dades.destinaris[i];

        fullAssignacions.appendRow([
          idAssignacio,
          idTasca,
          emailDestinari,
           dataCreacio,
          'Pendent',
          false, // Llegida = false
          false, //Avis: false
          emailCreador
        ]);
      }
    }

    return { ok: true, idTasca: idTasca };

  } catch (err) {
    Logger.log("Error a guardarTasca: " + err.message);
    return { ok: false, error: err.message };
  }
}

// Funció auxiliar per crear l'esdeveniment via REST API de Google Calendar
function crearEsdevenimentCalendarAPI(emailCreador, dades) {
  var token = getAccessTokenForUser(emailCreador);

  var payload = {
    summary: dades.titol,
    description: dades.descripcio || ''
  };

  if (dades.totElDia) {
    payload.start = { date: dades.dataIniciISO.split('T')[0] };
    payload.end = { date: dades.dataFiISO.split('T')[0] };
  } else {
    payload.start = { dateTime: dades.dataIniciISO };
    payload.end = { dateTime: dades.dataFiISO };
  }

  // Si hi ha destinataris compartits, els afegim com a convidats al Calendar
  if (dades.destinaris && dades.destinaris.length > 0) {
    payload.attendees = dades.destinaris.map(function(email) {
      return { email: email };
    });
  }

  var url = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(emailCreador) + '/events';
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var json = JSON.parse(response.getContentText());

  if (json.error) {
    Logger.log("Error creant event a Calendar: " + json.error.message);
    return '';
  }

  return json.id || '';
}

// Funció utilitària per garantir que la pestanya i les capçaleres existeixen
function obrirOCrearFull(ss, nomFull, capcaleres) {
  var full = ss.getSheetByName(nomFull);
  if (!full) {
    full = ss.insertSheet(nomFull);
    full.appendRow(capcaleres);
    full.getRange(1, 1, 1, capcaleres.length).setFontWeight('bold').setBackground('#f1f5f9');
  }
  return full;
}
function getNotifications(){
var user= Session.getActiveUser().getEmail()
if (!user){
  //throw new Error("usuari no autenticat")
  user= "admin3@iefeixes.cat"
}
var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Agenda_Tasques")

var header= notSheet.getRange(1,1,1,notSheet.getLastColumn()).getValues()
Logger.log(header)
var mailCol= header[0].indexOf("Docent_Destinari_ID")
var estatCol= header[0].indexOf("Avis")
var idCol= header[0].indexOf("ID_Tasca")
var content= notSheet.getDataRange().getValues()
var assingment= content.slice(1)

var notificacions= assingment.filter(function(notificacio){
  Logger.log(notificacio[estatCol])
  return notificacio[mailCol]==user && notificacio[estatCol]== false
})
var ids=[]
notificacions.forEach(function(not){
ids.push(not[idCol])
}) 
Logger.log(ids)
var taksData= taskSheet.getDataRange().getValues()
var taskiSlice= taksData.slice(1)
var taskJSON= taskiSlice.map(function(row){
return{
id_taska:row[0],
titol:row[1],
descripcio: row[2],
dataFi: row[4],
creador: row[6],
}
})
Logger.log(taskJSON)
var tasks=[]
ids.forEach(function(id){
  Logger.log(id)
  task=taskJSON.find(r=>r.id_taska==id)
  tasks.push(task)
})
return tasks
}
function marcarNotificacionLeidaServer(idTaska){
  var user= Session.getActiveUser().getEmail()
  var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
  var taksData= taskSheet.getDataRange().getValues()
  var idCol= taksData[0].indexOf("ID_Tasca")
  var userCol= taksData[0].indexOf("Docent_Destinari_ID")
  var avisCol= taksData[0].indexOf("Avis")
  var taskRow= {} 
  for (i=0;i<taksData.length;i++){
    var id= taksData[i][idCol]
    var userData= taksData[i][userCol]
    if (id==idTaska && userData==user){
       taskRow= i+1
       break 
    }

  }
 taskSheet.getRange(taskRow,avisCol+1).setValue("TRUE")
}
function getTasks(){
  var user= Session.getActiveUser().getEmail()
if (!user){
  //throw new Error("usuari no autenticat")
  user= "admin3@iefeixes.cat"
}
var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Agenda_Tasques")

var header= notSheet.getRange(1,1,1,notSheet.getLastColumn()).getValues()
Logger.log(header)
var mailCol= header[0].indexOf("Docent_Destinari_ID")
var idCol= header[0].indexOf("ID_Tasca")
var lectCol= header[0].indexOf("Llegida")
var statCol= header[0].indexOf("Estat_Docent")
var content= notSheet.getDataRange().getValues()
var assingment= content.slice(1)

var notificacions= assingment.filter(function(notificacio){
  Logger.log(notificacio[lectCol])
  return notificacio[mailCol]==user && notificacio[statCol]=="Pendent"
})
var ids=[]
notificacions.forEach(function(not){
ids.push([not[idCol],not[lectCol]])
}) 
Logger.log(ids)
var taksData= taskSheet.getDataRange().getValues()
var taskiSlice= taksData.slice(1)
var taskJSON= taskiSlice.map(function(row){
return{
id_taska:row[0],
titol:row[1],
descripcio: row[2],
dataFi: row[4],
creador: row[6],
}
})
Logger.log(taskJSON)
var tasks=[]
ids.forEach(function(id){
  originalTask=taskJSON.find(r=>r.id_taska==id[0])
  var llegida= id[1]
  if (originalTask){
    Logger.log("true")
var task = {
      id_taska: originalTask.id_taska,
      titol: originalTask.titol,
      descripcio: originalTask.descripcio,
      dataFi: originalTask.dataFi,
      creador: originalTask.creador,
      llegida: llegida // Aquí afegim la nova dada que tu volies
    };
    tasks.push(task);
  }

})
Logger.log(tasks)
return tasks
}
function marcarLlegida(taskId){
  var user= Session.getActiveUser().getEmail()
if (!user){
  //throw new Error("usuari no autenticat")
  user= "admin3@iefeixes.cat"
}
var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Agenda_Tasques")
var header= notSheet.getRange(1,1,1,notSheet.getLastColumn()).getValues()
var data= notSheet.getDataRange().getValues()
Logger.log(header)
var mailCol= header[0].indexOf("Docent_Destinari_ID")
var idCol= header[0].indexOf("ID_Tasca")
var lectCol= header[0].indexOf("Llegida")
var content= notSheet.getDataRange().getValues()
 for (i=0;i<data.length;i++){
  if (data[i][idCol]==taskId&& data[i][mailCol]==user){
    break
  }

 }
 var row= i+1
 notSheet.getRange(row,lectCol+1).setValue(true)


}
function getAssignedTasks(){
  var user= Session.getActiveUser().getEmail()
if (!user){
  //throw new Error("usuari no autenticat")
  user= "admin3@iefeixes.cat"
}
var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Agenda_Tasques")

var header= notSheet.getRange(1,1,1,notSheet.getLastColumn()).getValues()
Logger.log(header)
var mailCol= header[0].indexOf("Docent_Destinari_ID")
var idCol= header[0].indexOf("ID_Tasca")
var lectCol= header[0].indexOf("Llegida")
var statCol= header[0].indexOf("Estat_Docent")
var creadorCol= header[0].indexOf("Docent_Creador")
var asignId= header[0].indexOf("ID_Assignacio")
var content= notSheet.getDataRange().getValues()
var assingment= content.slice(1)

var notificacions= assingment.filter(function(notificacio){
  Logger.log(notificacio[lectCol])
  return notificacio[creadorCol]==user && notificacio[statCol]=="Pendent"
})
var ids=[]
notificacions.forEach(function(not){
ids.push([not[idCol],not[statCol],not[mailCol],not[asignId]])
}) 
Logger.log(ids)
var taksData= taskSheet.getDataRange().getValues()
var taskiSlice= taksData.slice(1)
var taskJSON= taskiSlice.map(function(row){
return{
id_taska:row[0],
titol:row[1],
descripcio: row[2],
dataFi: row[4],
creador: row[6],
}
})
Logger.log(taskJSON)
var pendingTasks=[]
ids.forEach(function(id){
  originalTask=taskJSON.find(r=>r.id_taska==id[0])
  var llegida= id[1]
  var destinatari= id[2]
  var idAssignacio= id[3]
  if (originalTask){
    Logger.log("true")
var task = {
      id_taska: originalTask.id_taska,
      titol: originalTask.titol,
      descripcio: originalTask.descripcio,
      dataFi: originalTask.dataFi,
      creador: originalTask.creador,
      estat: llegida, // Aquí afegim la nova dada que tu volies
      destinatari: destinatari,
      idAssignacio: idAssignacio
    };
    pendingTasks.push(task);
  }

})
Logger.log(pendingTasks)
return pendingTasks
}
function setTaskSolved(taskaID, destinatari){
  if (!taskaID){
    taskaID="TSK_1791746281068"
  }
  if (!destinatari){
    destinatari="otolusic.prof@iefeixes.cat"
  }
  Logger.log([taskaID,destinatari])
  var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
  var taskData= notSheet.getDataRange().getValues()
  var header= taskData[0]
  var mailCol= header.indexOf("Docent_Destinari_ID")
  var idCol= header.indexOf("ID_Tasca")
  var estatCol= header.indexOf("Estat_Docent")
  for (i=1;i<taskData.length;i++){
    var task= taskData[i]
    Logger.log(task)
    if (task[mailCol]== destinatari && task[idCol]==taskaID){
      var row=i+1
      break
    }
  }
  notSheet.getRange(row,estatCol+1).setValue("Resolta")
  checkAllSameTaks(taskaID)
  return "Taska Marca com a Resolta"
}
function checkAllSameTaks(id){
  var taskaID= id
  Logger.log(taskaID)
  var notSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Tasques_Assignades")
  var taskSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Agenda_Tasques")
  var notData= notSheet.getDataRange().getValues()
  var header= notData[0]
  var mailCol= header.indexOf("Docent_Destinari_ID")
  var idCol= header.indexOf("ID_Tasca")
  var estatCol= header.indexOf("Estat_Docent")
  var taskData= taskSheet.getDataRange().getValues()
  var taskHeader= taskData[0]
  var taskIdCol= taskHeader.indexOf("ID_Tasca")
  var taskEstatCol= taskHeader.indexOf("Estat")
  var data=notData.slice(1)
  var dataJSON= data.map(function(taska){
    return{
      id: taska[idCol],
      estat: taska[estatCol]
    }
  })
  Logger.log(dataJSON)
  var taskes= dataJSON.filter(c=>c.id==taskaID)
  var check= taskes.filter(r=>r.estat=="Pendent")
  Logger.log(check.length)
  if (check.length==0){
    for (j=1;j<taskData.length;j++){
      var agend= taskData[j]
      if (agend[taskIdCol]==taskaID){
        taskSheet.getRange(j+1,taskEstatCol+1).setValue("Resolta")
      }
    }
  }
}
/**
 * Afegeix una nova columna d'activitat al full "Semàfor" del full de seguiment
 */
/**
 * Busca la primera columna buida a la Fila 2 (a partir de la columna D) 
 * i hi afegeix les dades de la nova activitat.
 */
function afegirActivitatSeguiment(fileId, dades) {
  try {
    var ss = SpreadsheetApp.openById(fileId);
    var sheet = ss.getSheetByName("Semàfor") || ss.getSheets()[0];
    
    // Obtenir la Fila 2 completa per trobar la primera columna lliure (a partir de la columna D / índex 3)
    var maxCols = Math.max(sheet.getLastColumn() + 5, 100);
    var fila2Valors = sheet.getRange(2, 1, 1, maxCols).getValues()[0];
    
    var columnaDesti = -1;
    for (var c = 3; c < fila2Valors.length; c++) {
      var val = fila2Valors[c];
      if (!val || val.toString().trim() === "") {
        columnaDesti = c + 1; // Convertir a 1-based index
        break;
      }
    }
    
    if (columnaDesti === -1) {
      columnaDesti = Math.max(sheet.getLastColumn() + 1, 4);
    }

    // Obtenir el codi de la matèria amb protecció contra valors nuls o no trobats
    var matCode = (typeof MAPA_CODIS_MATERIES !== 'undefined' && MAPA_CODIS_MATERIES[dades.materia]) 
                  ? MAPA_CODIS_MATERIES[dades.materia] 
                  : dades.materia;

    // 1. Escriure primer el Nom de l'activitat i el Codi de la Matèria
    sheet.getRange(2, columnaDesti).setValue(dades.nom);      // Fila 2: Nom
    sheet.getRange(3, columnaDesti).setValue(matCode);  // Fila 3: Matèria (Codificada)

    // 2. FORÇAR L'ESCRIPTURA IMMEDIATA perquè Google Sheets recalculi la validació condicional de la Fila 4
    SpreadsheetApp.flush();
    Utilities.sleep(2000); // Pausa breu per seguretat en la propagació de dades

    // 3. Escriure la resta de dades (Competència, Corrector i Tipus)
    sheet.getRange(4, columnaDesti).setValue(dades.competencia || ""); // Fila 4: Competència
    sheet.getRange(5, columnaDesti).setValue(dades.corrector || "");   // Fila 5: Corrector
    sheet.getRange(6, columnaDesti).setValue(dades.tipus || "Qual");   // Fila 6: Tipus d'Avaluació

    return "Activitat '" + dades.nom + "' afegida a la columna " + columnaDesti + " (Fila 2)!";
  } catch (err) {
    throw new Error("Error en afegir activitat al full: " + err.message);
  }
}

/**
 * Llegeix la matriu d'activitats i la llista d'alumnes amb l'Espai d'Aprenentatge (Columna C)
 */
function obtenirDadesSeguiment(fileId) {
  try {
    var ss = SpreadsheetApp.openById(fileId);
    var sheet = ss.getSheetByName("Semàfor") || ss.getSheets()[0];
    var data = sheet.getDataRange().getValues();

    if (data.length < 6) {
      return { activitats: [], alumnes: [] };
    }

    var activitats = [];
    var rowNom = data[1];       // Fila 2: Nom Activitat
    var rowMateria = data[2];   // Fila 3: Matèria
    var rowComp = data[3];      // Fila 4: Competència
    var rowCorrector = data[4]; // Fila 5: Corrector
    var rowTipus = data[5];     // Fila 6: Tipus

    for (var c = 3; c < rowNom.length; c++) {
      var nomAct = rowNom[c];
      if (nomAct && nomAct.toString().trim() !== "") {
        activitats.push({
          colIndex: c,
          nom: nomAct.toString().trim(),
          materia: rowMateria[c] ? rowMateria[c].toString().trim() : "",
          competencia: rowComp[c] ? rowComp[c].toString().trim() : "",
          corrector: rowCorrector[c] ? rowCorrector[c].toString().trim() : "",
          tipus: rowTipus[c] ? rowTipus[c].toString().trim() : ""
        });
      }
    }

    var alumnes = [];
    for (var r = 6; r < data.length; r++) {
      var nomAlumne = data[r][0];   // Columna A: Alumne/a
      var grupAlumne = data[r][1];  // Columna B: Grup
      var espaiAlumne = data[r][2]; // Columna C: Espai d'Aprenentatge (URL o ID)

      if ((nomAlumne && nomAlumne.toString().trim() !== "") || (grupAlumne && grupAlumne.toString().trim() !== "")) {
        var notesObj = {};
        for (var a = 0; a < activitats.length; a++) {
          var actInfo = activitats[a];
          notesObj[actInfo.nom] = data[r][actInfo.colIndex] !== undefined ? data[r][actInfo.colIndex] : "";
        }

        alumnes.push({
          nom: nomAlumne ? nomAlumne.toString().trim() : "Grup " + grupAlumne,
          grup: grupAlumne ? grupAlumne.toString().trim() : "",
          espai: espaiAlumne ? espaiAlumne.toString().trim() : "",
          notes: notesObj
        });
      }
    }

    return {
      activitats: activitats,
      alumnes: alumnes
    };
  } catch (err) {
    throw new Error("Error en llegir dades de seguiment: " + err.message);
  }
}
/**
 * Desa les qualificacions d'UNA SOLA activitat al full "Semàfor" (Molt més ràpid)
 */
function guardarQualificacionsActivitat(fileId, nomActivitat, llistaNotes) {
  try {
    var ss = SpreadsheetApp.openById(fileId);
    var sheet = ss.getSheetByName("Semàfor") || ss.getSheets()[0];
    var data = sheet.getDataRange().getValues();

    if (data.length < 6 || !llistaNotes || llistaNotes.length === 0) {
      return "Sense dades per actualitzar.";
    }

    // 1. Cercar la columna exacta de l'activitat a la Fila 2 (data[1])
    var columnaDesti = -1;
    var rowNom = data[1]; // Fila 2 (0-based)
    for (var c = 3; c < rowNom.length; c++) {
      if (rowNom[c] && rowNom[c].toString().trim() === nomActivitat.trim()) {
        columnaDesti = c + 1; // Indexació 1-based per a Google Sheets
        break;
      }
    }

    if (columnaDesti === -1) {
      throw new Error("No s'ha trobat l'activitat '" + nomActivitat + "' a la Fila 2 del full de càlcul.");
    }

    // 2. Mapatge de files per nom d'alumne / grup (Fila 7+ / data[6]+)
    var mapFilaAlumnes = {};
    for (var r = 6; r < data.length; r++) {
      var nomAlumne = data[r][0] ? data[r][0].toString().trim() : "";
      var grupAlumne = data[r][1] ? data[r][1].toString().trim() : "";

      var clauAlumne = nomAlumne || ("Grup " + grupAlumne);
      if (clauAlumne) {
        mapFilaAlumnes[clauAlumne] = r + 1; // Indexació 1-based per a Sheet
      }
    }

    // 3. Escriure les qualificacions només en aquesta columna trobada
    var comptador = 0;
    for (var i = 0; i < llistaNotes.length; i++) {
      var item = llistaNotes[i];
      var filaSheet = mapFilaAlumnes[item.alumne];

      if (filaSheet) {
        sheet.getRange(filaSheet, columnaDesti).setValue(item.nota);
        comptador++;
      }
    }

    return "S'han desat " + comptador + " qualificacions per a '" + nomActivitat + "' correctament!";
  } catch (err) {
    throw new Error("Error en desar les qualificacions de l'activitat: " + err.message);
  }
}
/**
 * Desa totes les qualificacions de la matriu completa al full 'Semàfor'
 * 
 * @param {string} fileId - ID del full de càlcul de seguiment
 * @param {Array<Object>} llistaNotes - Array d'objectes {alumne, activitat, nota}
 * @return {string} Missatge de confirmació amb el nombre de qualificacions desades
 */
/**
 * Desa les qualificacions de la matriu completa al full 'Semàfor' cel·la per cel·la
 * 
 * @param {string} fileId - ID del full de càlcul de seguiment
 * @param {Array<Object>} llistaNotes - Array d'objectes {alumne, activitat, nota}
 * @return {string} Missatge de confirmació
 */
function guardarQualificacionsSeguiment(fileId, llistaNotes) {
  try {
    var ss = SpreadsheetApp.openById(fileId);
    var sheet = ss.getSheetByName("Semàfor") || ss.getSheets()[0];
    var data = sheet.getDataRange().getValues();

    if (data.length < 6 || !llistaNotes || llistaNotes.length === 0) {
      return "Sense dades per actualitzar.";
    }

    // 1. Mapatge de columnes per nom d'activitat (Fila 2 / data[1], 1-based index)
    var mapColActivitats = {};
    var rowNom = data[1]; // Fila 2 (0-based)
    for (var c = 3; c < rowNom.length; c++) {
      var nomAct = rowNom[c] ? rowNom[c].toString().trim() : "";
      if (nomAct) {
        mapColActivitats[nomAct] = c + 1; // Indexació 1-based per a Google Sheets
      }
    }

    // 2. Mapatge de files per nom d'alumne / grup (Fila 7+ / data[6]+, 1-based index)
    var mapFilaAlumnes = {};
    for (var r = 6; r < data.length; r++) {
      var nomAlumne = data[r][0] ? data[r][0].toString().trim() : "";
      var grupAlumne = data[r][1] ? data[r][1].toString().trim() : "";

      var clauAlumne = nomAlumne || ("Grup " + grupAlumne);
      if (clauAlumne) {
        mapFilaAlumnes[clauAlumne] = r + 1; // Indexació 1-based per a Google Sheets
      }
    }

    // 3. Escriure cel·la per cel·la (evita conflictes amb cel·les combinades i fórmules)
    var comptador = 0;
    for (var i = 0; i < llistaNotes.length; i++) {
      var item = llistaNotes[i];
      var filaSheet = mapFilaAlumnes[item.alumne];
      var colSheet = mapColActivitats[item.activitat];

      if (filaSheet && colSheet) {
        sheet.getRange(filaSheet, colSheet).setValue(item.nota);
        comptador++;
      }
    }

    return "S'han desat " + comptador + " qualificacions de la matriu correctament!";
  } catch (err) {
    throw new Error("Error en desar les qualificacions del seguiment: " + err.message);
  }
}
function activarAvaluacio(fileId){
  try{
  var ss= SpreadsheetApp.openById(fileId)
  var sistSheet= ss.getSheetByName("Sistem")
  var coverSheet= ss.getSheetByName("Avaluació Eines/criteris")
  var semfSheet= ss.getSheetByName("Semàfor")
  var activitatsRaw= semfSheet.getRange(2,4,2,semfSheet.getLastColumn()-3).getValues()
var activitats = activitatsRaw[0]
  .map(function(nomAct, i) {
    return {
      activitat: (nomAct || "").toString().trim(),
      materia: (activitatsRaw[1][i] || "").toString().trim()
    };
  })
  .filter(function(item) {
    return item.activitat !== ""; // Omet les columnes on no hi ha nom d'activitat
  });
  Logger.log(activitats)
  var codesRaw= sistSheet.getRange(1,1,9).getValues()
  var codes= codesRaw.filter(subarray => 
  subarray.length > 0 && subarray.some(element => element !== null && element !== undefined && element !== "")
);
  const mapaInvertit = {};
  for (const [materia, codi] of Object.entries(MAPA_CODIS_MATERIES)) {
    mapaInvertit[codi] = materia;
  }
  Logger.log(codes)
  const materies= codes.map(code=>{
    return mapaInvertit[code] || `Codi desconegut (${codi})`;
  })
  Logger.log(materies)
  materies.forEach(function(materia,index){
    var ambitNum= index+1
    var ambName= "Àmbit "+ambitNum
    var sheet= ss.getSheetByName("Àmbit "+ambitNum)
    var coverRow= buscarFilaPerDada(ambName,coverSheet)
    coverSheet.getRange(coverRow,1).setValue(materia)
    sheet.setName(materia)
    sheet.showSheet()
  })
  var llistacodis= codes.map(function(c){
    return Array.isArray(c) ? c[0]:c
  })
var resultat= materies.map(function(materia,index){
  var code= llistacodis[index]
  var llistaActivitats = activitats
    .filter(function(act) {
      return (act.materia || '').toString().trim() === code;
    })
    .map(function(act) {
      return act.activitat;
    });
    return {
      materia: materia,
      codi: code,
      activitats: llistaActivitats
    }
})
return resultat
  } catch (err) {
    throw new Error("Error al incialitzar l'avaluació: " + err.message)
  }
}
function guardarSeleccioActivitatsAvaluacio(fileId, payload, projId){
  Logger.log(projId)
  var ss= SpreadsheetApp.openById(fileId)
  var activeSS= SpreadsheetApp.getActiveSpreadsheet()
  var semfSheet= ss.getSheetByName("Semàfor")
    var projSheet= activeSS.getSheetByName("BBDD_Projectes")
  var projData= projSheet.getDataRange().getValues()
  var projheader= projData[0]
  var avCol= projheader.indexOf("avaluacio")+1
  var row= -1
  for (i=0;i<projData.length;i++){
    var id= projData[i][0]
    if (id===projId){
      row=i+1
    }
  }
  Logger.log([row,avCol])
  var semfData= semfSheet.getDataRange().getValues()
  var actHeader= semfData[1]
  payload.forEach(function(activitat){
    var materia= activitat.materia
    var activitats= activitat.activitats
    var matsheet= ss.getSheetByName(materia)
    var matsheetData= matsheet.getRange("C1:V1").getValues()
    var matsheetDataArray= matsheetData.map(function(r){
      return Array.isArray(r) ? r[0]:r
    })
    var matheaderClean= matsheetDataArray.filter(Boolean)
    var columnaInicial= 2*(matheaderClean.length) + 3 
    activitats.forEach(function(act,index){
      var colN= actHeader.indexOf(act)
      var comp= semfSheet.getRange(4,colN+1).getValue()
      var col= colN+1
      var colA1= numALletraColumna(col)
      var filaInicialSemafor = 7;
      var ultimAlumneFila = semfSheet.getLastRow();
      var totalAlumnes = ultimAlumneFila - filaInicialSemafor + 1;
      // 2. Construir la matriu 2D de fórmules (N files x 1 columna)
      var formules = [];
      for (var i = 0; i < totalAlumnes; i++) {
      var filaSemafor = filaInicialSemafor + i; // 7, 8, 9, 10...
      formules.push(["='Semàfor'!" + colA1 + filaSemafor]); // Ex: "='Semàfor'!D7"
      }
      var coldesti= columnaInicial+ index*2
      matsheet.getRange(1,coldesti).setValue(act)
      matsheet.getRange(2,coldesti).setValue(comp)
      matsheet.getRange(4,coldesti,formules.length,1).setFormulas(formules)
    })
  })
materies= payload.map(function(activitats){
  return activitats.materia
})
let dades= obtenirDadesAvaluacioFinal(fileId, materies)
projSheet.getRange(row,avCol).setValue("TRUE")
return dades
}
function numALletraColumna(col) {
  var lletra = "";
  while (col > 0) {
    var temp = (col - 1) % 26;
    lletra = String.fromCharCode(65 + temp) + lletra;
    col = Math.floor((col - temp - 1) / 26);
  }
  return lletra;
}
function obtenirDadesAvaluacioFinal(fileId, materies) {
  var ss = SpreadsheetApp.openById(fileId);
  var dadesAvaluacio = {};

  materies.forEach(function(nomMateria) {
    var sheet = ss.getSheetByName(nomMateria);
    if (!sheet) return;

    var meFila = sheet.getLastRow();
    var meCol = sheet.getLastColumn();
    if (meFila < 4 || meCol < 3) return;

    var valors = sheet.getRange(1, 1, meFila, meCol).getValues();

    var activitats = [];
    for (var c = 2; c < meCol && c < 22; c += 2) {
      var nomAct = valors[0][c] ? valors[0][c].toString().trim() : "";
      if (nomAct !== "") {
        var ceVal = valors[1][c] ? valors[1][c].toString().trim() : "";
        var pctRaw = valors[2][c];
        var pctVal = 0;
        if (typeof pctRaw === 'number') {
          pctVal = pctRaw <= 1 ? Math.round(pctRaw * 100) : Math.round(pctRaw);
        }

        activitats.push({
          id: nomAct,
          ce: ceVal,
          colIndexQual: c + 1,
          colIndexNum: c + 2,
          percentatge: pctVal
        });
      }
    }

    if (activitats.length === 0) return;

    var alumnes = [];
    var colX_Assoliment = 23; // Columna X (0-based: 23)
    var colY_Comentari = 24;  // Columna Y (0-based: 24)

    for (var f = 3; f < valors.length; f++) {
      var nomAlumne = valors[f][0] ? valors[f][0].toString().trim() : "";
      if (nomAlumne === "") continue;

      var mapNotes = {};
      var sumaCalculada = 0;

      activitats.forEach(function(act) {
        var notaNum = parseFloat(valors[f][act.colIndexNum - 1]) || 0;
        mapNotes[act.id] = notaNum;
        sumaCalculada += (notaNum * (act.percentatge / 100));
      });

      alumnes.push({
        fila: f + 1,
        nom: nomAlumne,
        notes: mapNotes,
        notaPonderada: sumaCalculada.toFixed(1),
        assoliment: valors[f][colX_Assoliment] ? valors[f][colX_Assoliment].toString().trim() : "",
        comentari: valors[f][colY_Comentari] ? valors[f][colY_Comentari].toString().trim() : ""
      });
    }

    var codiMateria = MAPA_CODIS_MATERIES[nomMateria];
    dadesAvaluacio[codiMateria] = {
      nomMateria: nomMateria,
      codi: codiMateria,
      activitats: activitats,
      alumnes: alumnes
    };
  });

  return dadesAvaluacio;
}
/**
 * Llegeix totes les matèries i activitats del projecte des de la pestanya 'Semàfor'
 * 
 * @param {string} fileId - ID del Google Sheet de seguiment del projecte
 * @param {string} projId - ID del projecte
 * @return {Object} Objecte JSON { materies: [ { codi, materia, activitats: [] } ] }
 */
function obtenirTotesActivitatsIMateriesProjecte(fileId, projId) {
  var ss= SpreadsheetApp.openById(fileId)
  var semfSheet= ss.getSheetByName("Semàfor")
  var sistSheet= ss.getSheetByName("Sistem") 
    var activitatsRaw= semfSheet.getRange(2,4,2,semfSheet.getLastColumn()-3).getValues()
var activitats = activitatsRaw[0]
  .map(function(nomAct, i) {
    return {
      activitat: (nomAct || "").toString().trim(),
      materia: (activitatsRaw[1][i] || "").toString().trim()
    };
  })
  .filter(function(item) {
    return item.activitat !== ""; // Omet les columnes on no hi ha nom d'activitat
  });
  var codesRaw= sistSheet.getRange(1,1,9).getValues()
  var codes= codesRaw.filter(subarray => 
  subarray.length > 0 && subarray.some(element => element !== null && element !== undefined && element !== "")
);
  const mapaInvertit = {};
  for (const [materia, codi] of Object.entries(MAPA_CODIS_MATERIES)) {
    mapaInvertit[codi] = materia;
  }
  Logger.log(codes)
  const materies= codes.map(code=>{
    return mapaInvertit[code] || `Codi desconegut (${codi})`;
  })
  Logger.log(materies)
var resultatMateries= materies.map(function(nomMateria, index){
  codi= MAPA_CODIS_MATERIES[nomMateria]
  var activitatsMateria= activitats.filter(function(item){
    return (item.materia || "").toString().trim() === codi;
  }).map(function(item){
    return item.activitat
  })
  return {
    codi: codi,
    materia: nomMateria,
    activitats: activitatsMateria
  }
})
Logger.log(resultatMateries)
return {
  materies: resultatMateries
}
}
function afegirActivitatExtraBackend(payload, fileId){
  var ss= SpreadsheetApp.openById(fileId)
  var semfSheet= ss.getSheetByName("semàfor")
  var semfData= semfSheet.getDataRange().getValues()
  var actHeader= semfData[1]
  var materia= payload.nomMateria
  var matsheet= ss.getSheetByName(materia)
  var activitat= payload.activitat
  var colN= actHeader.indexOf(activitat)
      var comp= semfSheet.getRange(4,colN+1).getValue()
      var col= colN+1
      var colA1= numALletraColumna(col)
      var filaInicialSemafor = 7;
      var ultimAlumneFila = semfSheet.getLastRow();
      var totalAlumnes = ultimAlumneFila - filaInicialSemafor + 1;
      // 2. Construir la matriu 2D de fórmules (N files x 1 columna)
      var formules = [];
      for (var i = 0; i < totalAlumnes; i++) {
      var filaSemafor = filaInicialSemafor + i; // 7, 8, 9, 10...
      formules.push(["='Semàfor'!" + colA1 + filaSemafor]); // Ex: "='Semàfor'!D7"
      }
  var matsheetData= matsheet.getRange("C1:V1").getValues()
    var matsheetDataArray= matsheetData.map(function(r){
      return Array.isArray(r) ? r[0]:r
    })
    var matheaderClean= matsheetDataArray.filter(Boolean)
    var coldesti= 2*(matheaderClean.length) + 3
    matsheet.getRange(1,coldesti).setValue(activitat)
    matsheet.getRange(2,coldesti).setValue(comp)
    matsheet.getRange(4,coldesti,formules.length,1).setFormulas(formules)

  
}
function guardarAvaluacioFinalMateria(payload, fileId){
  var ss= SpreadsheetApp.openById(fileId)
  var materia= payload.nomMateria
  var matsheet= ss.getSheetByName(materia)
  var matsheetData= matsheet.getDataRange().getValues()
  var matHeader= matsheetData[0]
  var colAss= matHeader.indexOf("Assoliment")+1
  var colCom= matHeader.indexOf("Observacions")+1
var percentatges = payload.percentatges;

Object.keys(percentatges).forEach(function(actNom) {
  var pctValor = percentatges[actNom]; // Ex: 50
  var index= matHeader.indexOf(actNom) + 1
  matsheet.getRange(3,index).setValue(pctValor/100)
  // La teva lògica per escriure al full de càlcul
});
  var dades= payload.avaluacioAlumnes
  dades.forEach(function(alumne){
    var row= alumne.fila
    var assoliment= alumne.assoliment
    var comentari= alumne.comentari
    matsheet.getRange(row,colAss).setValue(assoliment)
    matsheet.getRange(row,colCom).setValue(comentari)
  })
}
function crearFullSeguimentDiariBackend(payload){
  var ssAv= SpreadsheetApp.openById(payload.fileId)
  var ssSeg= ssAv.getSheetByName("Seguiment_Diari")
  var projSheet= SpreadsheetApp.getActiveSpreadsheet().getSheetByName("BBDD_Projectes")
  var projId= payload.projId
  var items= payload.items
  var projData= projSheet.getDataRange().getValues()
  var projheader= projData[0]
  var segCol= projheader.indexOf("seguiment")
  var prorow= -1
  for (i=0;i<projData.length;i++){
    var id= projData[i][0]
    if (id===projId){
      prorow=i+1
    }
  }
  Logger.log(items.length)
  if (items.length>1){
    for (i=1;i<items.length;i++){
    var maxCol= ssSeg.getMaxColumns()
    var maxRows= ssSeg.getMaxRows()
    ssSeg.insertColumnAfter(maxCol)
    var colToCop= ssSeg.getRange(1,maxCol,maxRows-7,1)
    var destCol= ssSeg.getRange(1,maxCol+1,maxRows-7,1)
    colToCop.copyTo(destCol)
    }
  for (j=0;j<items.length;j++){
    var length= items.length
    var maxCol= ssSeg.getMaxColumns()
    ssSeg.getRange(4,maxCol-j).setValue(items[j][0])
  }
  ssSeg.getRange(2,4,1,items.length).mergeAcross()
  ssSeg.getRange("C3").setValue(items.length)
  var check= ssSeg.isSheetHidden()
  if (check){
    ssSeg.showSheet()
  }
  projSheet.getRange(prorow,segCol+1).setValue("TRUE")

  }
}
/**
 * Llegeix la pestanya 'Seguiment Diari' i retorna ÚNICAMENT les columnes que tenen data assignada a la Fila 2.
 * 
 * @param {string} fileId - ID del Google Sheet de seguiment del projecte
 * @return {Object} { entrades: [...], alumnes: [...] }
 */
/**
 * Llegeix la pestanya 'Seguiment_Diari' tenint en compte el nombre d'ítems a C3
 * i propagant la data entre les cel·les combinades de la Fila 2.
 */
function obtenirDadesSeguimentDiari(fileId) {
  try {
    if (!fileId) throw new Error("ID d'arxiu no especificat.");

    var ss = SpreadsheetApp.openById(fileId);
    var sheet = ss.getSheetByName("Seguiment_Diari");
    
    if (!sheet) {
      return { entrades: [], alumnes: [], fullExisteix: false };
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();

    if (lastRow < 7 || lastCol < 2) {
      return { entrades: [], alumnes: [], fullExisteix: true };
    }

    var dataMatrix = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();

    // 1. Nombre d'ítems configurats a la casella C3 (Fila 3, Columna C -> índex [2][2])
    var numItemsConfigats = parseInt(dataMatrix[2][2], 10) || 1;

    // 2. Extraure ÚNICAMENT les columnes d'activitat (Columna D / Índex 3 en endavant)
    var entrades = [];
    var columnesValidesIndices = [];
    var currentDataSessio = "";

    if (lastCol >= 4) {
      for (var colIdx = 3; colIdx < lastCol; colIdx++) {
        
        // Fila 2 (índex 1): Data/Setmana de la sessió. 
        // Si la cel·la està combinada (merged), només la 1a cel·la té valor. 
        // Propaguem el valor a les columnes següents del mateix bloc.
        var dataSessioVal = (dataMatrix[1][colIdx] || "").toString().trim();
        if (dataSessioVal !== "") {
          currentDataSessio = dataSessioVal;
        }

        // Si la columna no té data assignada, l'ignorem
        if (!currentDataSessio) continue;

        // Fila 4 (índex 3): Nom de l'Ítem ("C", "H", etc.)
        var nomItem = (dataMatrix[3][colIdx] || "").toString().trim();
        if (!nomItem) {
          nomItem = (dataMatrix[4][colIdx] || ("Ítem " + (colIdx - 2))).toString().trim();
        }

        var idCol = "col_" + (colIdx + 1);

        entrades.push({
          idCol: idCol,
          colIndex: colIdx + 1,
          data: currentDataSessio,
          item: nomItem
        });

        columnesValidesIndices.push(colIdx);
      }
    }

    // 3. Extraure alumnes (Fila 7 en endavant) i les notes de cada columna vàlida
    var alumnes = [];
    for (var r = 6; r < lastRow; r++) {
      var nomAlumne = (dataMatrix[r][0] || "").toString().trim(); // Columna A
      var grupAlumne = (dataMatrix[r][1] || "").toString().trim(); // Columna B

      if (!nomAlumne) continue;

      var notesObj = {};
      columnesValidesIndices.forEach(function(c) {
        var idColKey = "col_" + (c + 1);
        var valorNota = (dataMatrix[r][c] !== undefined && dataMatrix[r][c] !== null) 
          ? dataMatrix[r][c].toString().trim() 
          : "";
        
        notesObj[idColKey] = valorNota;
      });

      alumnes.push({
        nom: nomAlumne,
        grup: grupAlumne,
        notes: notesObj
      });
    }

    return {
      entrades: entrades,
      alumnes: alumnes,
      numItems: numItemsConfigats,
      fullExisteix: true
    };

  } catch (err) {
    throw new Error("Error al backend en llegir el Seguiment Diari: " + err.message);
  }
}

/**
 * Afegeix un nou bloc de columnes respectant els ítems definits a C3 i la Fila 4
 */
function afegirColumnesSeguimentDiariBackend(payload){
 var ss= SpreadsheetApp.openById(payload.fileId)
 var segSheet= ss.getSheetByName("Seguiment_Diari")
 var items= Number(segSheet.getRange("C3").getValue())
 var maxCol= segSheet.getMaxColumns()
 var maxRows= segSheet.getMaxRows()
 var segData= segSheet.getRange(2,4,1,maxCol-4).getValues()
 var segDataClean= segData.filter(subarray => 
  subarray.length > 0 && subarray.some(element => element !== null && element !== undefined && element !== "")
)
if (segDataClean.length>0){
    var maxRows= segSheet.getMaxRows()
    for (i=0;i<items;i++){
      segSheet.insertColumnAfter(maxCol)
    }
    var colToCop= segSheet.getRange(1,maxCol-1,maxRows-7,items)
    var destCol= segSheet.getRange(1,maxCol+1,maxRows-7,items)
    colToCop.copyTo(destCol)
}
maxCol= segSheet.getMaxColumns()
var index= maxCol-items+1
Logger.log([payload,index])
var value= payload.tipus
var header=""
var data= Utilities.formatDate(new Date(payload.data),'GMT+1',"dd-MM-yyyy")
if(value=="setmana"){
  header= "Setmana del "+data
} else {
  header= data
}
segSheet.getRange(2,index).setValue(header)
}