# Estructura de Base de Datos: Full de càlcul sense títol

## Pestaña: `Full 1` (Filas: 0)
- *(Pestaña vacía)*

## Pestaña: `Incidencies_motor` (Filas: 34)
- **Cabeceras:** `Prioritat` | `Tipus` | `Aplica` | `Objecte` | `Detall` | `Nivell`
- **Ejemplo Fila 2:** `Grup o activitat` | `Evitar franja` | `Activitat` | `A069` | `A069 no hauria de tenir res el Dimarts 12:30-13:30.` | `Preferible`

## Pestaña: `Horaris_motor` (Filas: 484)
- **Cabeceras:** `Activitat` | `Nom` | `Dia` | `Inici` | `Fi` | `Minim` | `Unitats` | `Docents` | `Reduccio`
- **Ejemplo Fila 2:** `A005@1ECD` | `Educació Física (1ECD)` | `1` | `08:00` | `09:00` | `1EC` | `1ECD` | `Adrián` | ``

## Pestaña: `Configuracio` (Filas: 5)
- **Cabeceras:** `Clau` | `Valor`
- **Ejemplo Fila 2:** `URL_formulari` | `https://script.google.com/a/iefeixes.cat/macros/s/AKfycbwnO4NRjmryBGD92QzHJorX7XU0zd3JApjkqQiQMDRO59tSQy9FJuJ6jOLWJ2bqFGMDhA/exec`

## Pestaña: `Restriccions` (Filas: 23)
- **Cabeceras:** `Id` | `Aplica_a` | `Objecte` | `Tipus` | `Dies` | `Inici_min` | `Fi_min` | `Valor` | `Descripcio` | `Nivell` | `Pes` | `Origen` | `Estat`
- **Ejemplo Fila 2:** `R002` | `Activitat` | `A012` | `Preferir franja` | `5` | `750` | `870` | `` | `` | `Obligatòria` | `` | `Cap d'estudis` | `Validada`

## Pestaña: `Formularis` (Filas: 3)
- **Cabeceras:** `Docent` | `Token` | `Estat` | `Enviat_ms` | `Respost_ms` | `Nivells_preferits` | `Nivells_evitar` | `Tutoria` | `Comentaris`
- **Ejemplo Fila 2:** `OLUS` | `623eb569-2f00-4aa9-af05-5ddd2b905b39` | `Respost` | `1793172696816` | `1793172824698` | `B1,B2,3E,4E` | `1E` | `Vull ser tutor/a` | ``

## Pestaña: `Admins` (Filas: 3)
- **Cabeceras:** `Email`
- **Ejemplo Fila 2:** `admin3@iefeixes.cat`

## Pestaña: `Desdoblaments` (Filas: 2)
- **Cabeceras:** `Id` | `Nom` | `Grup` | `Activitats` | `Cicles` | `Franges` | `Notes`
- **Ejemplo Fila 2:** `D001` | `Laboratori matemàtic` | `4E` | `A001,A057` | `1` | `` | ``

## Pestaña: `Franges` (Filas: 134)
- **Cabeceras:** `Etapa` | `Dia` | `Inici_min` | `Fi_min` | `Tipus` | `Minuts_docent` | `Docents_guardia`
- **Ejemplo Fila 2:** `ESO` | `4` | `480` | `540` | `Classe` | `` | ``

## Pestaña: `Parametres` (Filas: 2)
- **Cabeceras:** `Clau` | `Valor` | `Notes`
- **Ejemplo Fila 2:** `Guardia_aula_docents` | `1` | `Docents de guàrdia d'aula que es volen a cada franja de classe (objectiu)`

## Pestaña: `Dedicacions` (Filas: 5)
- **Cabeceras:** `Concepte` | `Hores` | `Notes`
- **Ejemplo Fila 2:** `Tutor` | `1` | `Hores lectives de dedicació per a cada docent que és tutor`

## Pestaña: `Nivells` (Filas: 16)
- **Cabeceras:** `Etapa` | `Nivell` | `Prefix` | `Codi_nivell` | `Grups_minims` | `Subconjunts`
- **Ejemplo Fila 2:** `Primària` | `1r` | `1r` | `1r` | `2` | `0`

## Pestaña: `Docents` (Filas: 69)
- **Cabeceras:** `Codi` | `Nom` | `Jornada` | `Direccio` | `Notes` | `Tutor` | `Carrecs` | `Email` | `Etapa_docent`
- **Ejemplo Fila 2:** `AGOM` | `ANNA GÓMEZ` | `1` | `Cap` | `` | `false` | `0` | `` | ``

## Pestaña: `Tipus_activitat` (Filas: 10)
- **Cabeceras:** `Tipus` | `Lectiva` | `Requereix_grup`
- **Ejemplo Fila 2:** `Classe` | `Sí` | `Sí`

## Pestaña: `Activitats` (Filas: 66)
- **Cabeceras:** `Id` | `Nom` | `Tipus` | `Abast` | `Destinataris` | `Unitat` | `Unitats` | `Hores_setmana` | `Min_docents` | `Hores_separables` | `Max_per_dia` | `Periode` | `Hores_docent_necessaries` | `Notes` | `Es_bloc` | `Bloc` | `Sessio_mode` | `Sessio_hores`
- **Ejemplo Fila 2:** `A001` | `Projecte STEAM` | `Projecte` | `nivell` | `ESO` | `Nivell` | `4` | `10` | `3` | `2` | `3` | `Curs` | `120` | `` | `false` | `` | `Preferible` | `2`

## Pestaña: `Assignacions` (Filas: 254)
- **Cabeceras:** `Id_activitat` | `Docent` | `Hores` | `Periode` | `Grup`
- **Ejemplo Fila 2:** `A006` | `STOR` | `4` | `Curs` | ``

## Pestaña: `Vincles` (Filas: 1)
- **Cabeceras:** `Id` | `Activitat_A` | `Activitat_B` | `Tipus` | `Notes`

## Pestaña: `Normativa` (Filas: 3)
- **Cabeceras:** `Familia` | `Etapes` | `Hores_lectives_jornada_completa` | `Hores_presencials_jornada_completa` | `Notes`
- **Ejemplo Fila 2:** `Infantil/Primària` | `Infantil,Primària` | `24` | `30` | `Omple les hores segons la normativa que us aplica`

## Pestaña: `Historial` (Filas: 673)
- **Cabeceras:** `Data` | `Usuari` | `Accio` | `Detall`
- **Ejemplo Fila 2:** `Sat Oct 17 2026 10:56:44 GMT+0200 (hora de verano de Europa central)` | `admin3@iefeixes.cat` | `Desa nivell` | `1`
