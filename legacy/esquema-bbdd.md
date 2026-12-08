# Estructura de Base de Datos: BDD_Feixes_2627

## Pestaña: `Inf_Docents` (Filas: 6)
- **Cabeceras:** `ID_Docent` | `Nom` | `Cognoms` | `Email` | `Nivell_Permisos` | `Rol_Nom` | `Estat` | `Data_Alta` | `SACE` | `STEAM/VALS` | `Info_inici`
- **Ejemplo Fila 2:** `DOC-001` | `Admin` | `Admin` | `admin3@iefeixes.cat` | `5` | `Administrador` | `ACTIU` | `Tue Sep 22 2026 00:00:00 GMT+0200 (hora de verano de Europa central)` | `` | `` | ``

## Pestaña: `Agenda_Tasques` (Filas: 5)
- **Cabeceras:** `ID_Tasca` | `Titol` | `Descripcio` | `DataInici` | `DataFi` | `TotElDia` | `Creador_ID` | `Estat` | `Tipus` | `Sync_GoogleCalendar` | `Google_Event_ID` | `Data_Creacio`
- **Ejemplo Fila 2:** `TSK_1791746281068` | `TESt reunió` | `sdasas` | `2026-10-11T07:00:00.000Z` | `2026-10-11T08:00:00.000Z` | `false` | `admin3@iefeixes.cat` | `Resolta` | `Tasca Personal` | `true` | `7k29fk39mfoa1tr4ksv2mar4ak` | `2026-10-11T19:18:01.662Z`

## Pestaña: `Tasques_Assignades` (Filas: 6)
- **Cabeceras:** `ID_Assignacio` | `ID_Tasca` | `Docent_Destinari_ID` | `Data_Notificacio` | `Estat_Docent` | `Llegida` | `Avis` | `Docent_Creador`
- **Ejemplo Fila 2:** `ASN_1791746281802_0` | `TSK_1791746281068` | `admin3@iefeixes.cat` | `2026-10-11T19:18:01.662Z` | `Resolta` | `true` | `true` | `admin3@iefeixes.cat`

## Pestaña: `BBDD_Projectes` (Filas: 14)
- **Cabeceras:** `ID_projectes` | `Nom` | `Nivell` | `Bloc` | `materiesAvaluables` | `líders` | `id_CarpetaProjecte` | `idsCaprtes` | `arxius_visibles` | `arxius_invisibles` | `SiteEdició` | `siteVisualització` | `competències` | `estat` | `data_activacio` | `` | `` | `avaluacio` | `seguiment`
- **Ejemplo Fila 2:** `Pr_TEST_2053` | `TEST` | `3r ESO` | `STEAM` | `["Competència Personal, Social i d'Aprendre a Aprendre","Competència ciutadana","Matemàtiques","Biologia i Geologia","Física i Química"]` | `[{"id":"DOC-001","cognoms":"Admin","nom":"Admin","email":"admin3@iefeixes.cat"},{"email":"paupuig.prof@iefeixes.cat","nom":"Pau","cognoms":"Puig Torres","id":"DOC-004"}]` | `1su4Uo7itzi73usAETyCKPbfg4aPFFSP-` | `{"organitzacio":"1U1BEi9qWVBi_X4mYCwL7W6jA9DDAd9hL","avaluacio":"15l6QzKnCBZptzQ0ARmICFoKwog11FrRm","recursos":"1VlLpjEBJxNh_jeRYJh_wbHqX3JbicZSq","memoria":"1zHfZ9Yn6jUrd_BbEwPw0GwbG-CgIWHlk","programacio":"1EzIaFUgLC1rfE4rmwZ2jM1Hu-qexa_cP"}` | `["1dmUfTl4nlIJuGJBCON81oU20kDVbhoidSJOdy47egM8","1nUu_gkHCL73TOUX9w99YazesUXvqxZ_TlXqkLUEVzeg","1aNKhFKcUgJbHA7Z78FHKf-9bP2JSYE_yWb3MXhpgWKQ","1VctXvZk0zpbqrnvGIb328wL3a0JGCvRNo6S5IA2MuOM"]` | `["1qmEHbzS5ZisdTLBqlI7DHA_HbN8DUJf2gP9wmozz0_A"]` | `https://sites.google.com/d/1npk4mIRqfSer57iMY5ubfTAl5YTAYj7z/edit` | `https://sites.google.com/iefeixes.cat/test2627/p%C3%A0gina-principal` | `"{\"Biologia i Geologia\":\"CE3, CE2\",\"Competència Personal, Social i d'Aprendre a Aprendre\":\"CE4, CE3\",\"Física i Química\":\"CE1, CE2\",\"Matemàtiques\":\"CE2, CE10, CE4\",\"Competència ciutadana\":\"CE1, CE2\"}"` | `inactiu` | `Wed Oct 07 2026 00:00:00 GMT+0200 (hora de verano de Europa central)` | `{"assumpte":"Projecte Test","cos":"TEST enviament autòmatic"}` | `6064934830267695104` | `false` | `false`

## Pestaña: `BBDD_Plantilles` (Filas: 5)
- **Cabeceras:** `clau` | `id` | `nom_Plantilla` | `url_plantilla` | `classificacio` | `visible` | `aplicacio` | `Última Actualització` | `Nom_Pestanya` | `Columna_Activitats` | `fila_Alumnes` | `Num_Files_Capçalera` | `Detall_Capçaleres (JSON)`
- **Ejemplo Fila 2:** `planificacio` | `1t1RGNDv3c_fSLjCmqY7JCdJWIbhPqHJ1m2mw5lkDUP4` | `Plantilla de Planificació` | `https://docs.google.com/spreadsheets/d/1t1RGNDv3c_fSLjCmqY7JCdJWIbhPqHJ1m2mw5lkDUP4/edit` | `Plantilla de Planificació` | `SÍ` | `Tots els cursos i matèries` | `Tue Sep 29 2026 18:49:34 GMT+0200 (hora de verano de Europa central)` | `` | `` | `` | `` | ``

## Pestaña: `BDD_Materies` (Filas: 70)
- **Cabeceras:** `ID` | `Nivell` | `Ambit` | `MateriaInterna` | `MateriesAvaluables` | `Interdisciplinari` | `Estat` | `IDCarpeta`
- **Ejemplo Fila 2:** `MAT_1` | `1r ESO` | `STEAM` | `STEAM` | `Competència Personal, Social i d'Aprendre a Aprendre; Competència Digital; Competència ciutadana; Competència emprenedora; Matemàtiques; Biologia i Geologia; Física i Química; Tecnologia i Digitalització` | `SÍ` | `Actiu` | ``

## Pestaña: `Info_Alum` (Filas: 206)
- **Cabeceras:** `ID_Alumne` | `Nom` | `Primer_Cognom` | `Segon_Cognom` | `Nom Llista` | `Email` | `Mails Familia` | `Curs` | `Estat` | `Data_Alta` | `Tutor` | `SACE` | `Desdoblament` | `Matrícula` | `ID_carpeta` | `EVA`
- **Ejemplo Fila 2:** `ALU-fc7db2ad` | `Yassir` | `Al Mahroufi` | `Hatmi` | `Al Mahroufi, Yassir` | `yassirelmahroufi@iefeixes.cat` | `` | `1r ESO` | `ACTIU` | `Thu Nov 05 2026 00:00:00 GMT+0100 (hora estándar de Europa central)` | `` | `` | `` | `Ordinària` | `1B5lTXfM_vrgRgpS4_iArfC-LeucyzB-c` | ``

## Pestaña: `info_General` (Filas: 15)
- **Cabeceras:** `Clau` | `Valor` | `Ultima_Actualitzacio` | `` | `Clau`
- **Ejemplo Fila 2:** `Nom_Centre` | `` | `Sat Sep 26 2026 16:07:42 GMT+0200 (hora de verano de Europa central)` | `` | `Valor`

## Pestaña: `BBDD_HorarisGrups` (Filas: 3)
- **Cabeceras:** `` | `Dilluns` | `` | `` | `` | `` | `` | `Dimarts` | `` | `` | `` | `` | `` | `dimecres` | `` | `` | `` | `` | `` | `Dijous` | `` | `` | `` | `` | `` | `Divendres` | `` | `` | `` | `` | ``
- **Ejemplo Fila 2:** `` | `8` | `9` | `10` | `11` | `Sat Dec 30 1899 12:30:00 GMT-0014 (hora estándar de Europa central)` | `15` | `8` | `9` | `10` | `11` | `Sat Dec 30 1899 12:30:00 GMT-0014 (hora estándar de Europa central)` | `15` | `8` | `9` | `10` | `11` | `Sat Dec 30 1899 12:30:00 GMT-0014 (hora estándar de Europa central)` | `Sat Dec 30 1899 22:41:00 GMT-0014 (hora estándar de Europa central)` | `8` | `9` | `10` | `11` | `Sat Dec 30 1899 12:30:00 GMT-0014 (hora estándar de Europa central)` | `Sat Dec 30 1899 13:30:00 GMT-0014 (hora estándar de Europa central)` | `8` | `9` | `10` | `11` | `Sat Dec 30 1899 12:30:00 GMT-0014 (hora estándar de Europa central)` | `Sat Dec 30 1899 13:30:00 GMT-0014 (hora estándar de Europa central)`
