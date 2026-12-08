"""
MOTOR D'HORARIS (Google OR-Tools CP-SAT) — versió 3: millor horari possible + informe de conflictes.

El model SEMPRE té solució: cada condició que no es pot complir es viola amb un cost.
El cost reflecteix la prioritat (de més a menys important):

  1. Hores de classe que falten (una activitat ha de fer les seves hores)      2.000.000 per hora
  2. Docents que falten a una franja (pool insuficient)                         400.000 per docent
  3. Restriccions OBLIGATÒRIES de grup o activitat                              900.000
  4. Restriccions OBLIGATÒRIES de docent o professorat                          100.000
  5. Preferències de grup o activitat (Preferible/Possible) × pes              1.000 × pes
  6. Preferències de docent o professorat (Preferible/Possible) × pes            100 × pes
  7. Forats als horaris dels docents; reducció de docents a la tarda            (petit)

Les restriccions físiques no es violen mai: un grup mínim no pot fer dues coses a la vegada,
i un docent no pot estar en dues activitats a la mateixa franja.

Sortida:
  sessions            tot el que s'ha pogut col·locar (sessió = activitat, unitat, dia, hora, docents)
  complet             True només si no hi ha cap violació ni cap hora ni docent pendent
  violacions          restriccions que no es compleixen, amb la prioritat i el motiu
  hores_pendents      hores d'una activitat que no s'han pogut col·locar
  docents_pendents    franges on falten docents del pool
"""
import threading
import time

from ortools.sat.python import cp_model

# Control de parada: l'executa_job pot demanar que el càlcul s'aturi a mig camí.
_PARAR = threading.Event()
_SOLVER_ACTUAL = {"solver": None}


class _ComptadorSolucions(cp_model.CpSolverSolutionCallback if hasattr(cp_model, "CpSolverSolutionCallback") else object):
    """Compta les solucions que el solver va trobant pel camí i el temps en què les troba."""
    def __init__(self):
        if hasattr(cp_model, "CpSolverSolutionCallback"):
            cp_model.CpSolverSolutionCallback.__init__(self)
        self.solucions = 0
        self.primera_s = None
        self.inici = time.time()

    def on_solution_callback(self):
        self.solucions += 1
        if self.primera_s is None:
            self.primera_s = round(time.time() - self.inici, 1)


def _estadistiques(solver, cb, temps_total, estat):
    def g(nom):
        try:
            return getattr(solver, nom)
        except Exception:
            return None
    return {
        "temps_segons": round(temps_total, 1),
        "estat": solver.status_name(estat),
        "solucions_trobades": cb.solucions if cb is not None else None,
        "primera_solucio_a_segons": cb.primera_s if cb is not None else None,
        "conflictes": g("num_conflicts"),
        "branques": g("num_branches"),
        "cota_inferior": g("best_objective_bound"),
        "limit_segons": getattr(getattr(solver, "parameters", None), "max_time_in_seconds", None),
    }


def atura():
    """Demana aturar el càlcul en curs. Retorna immediatament."""
    _PARAR.set()
    s = _SOLVER_ACTUAL.get("solver")
    if s is not None and hasattr(s, "stop_search"):
        s.stop_search()


def reinicia():
    _PARAR.clear()
    _SOLVER_ACTUAL["solver"] = None

PES_GAP = 10
PES_REDUCCIO = 3
PES_PREF_DEFECTE = 5

W_FALTA_HORA = 2_000_000
W_DEFICIT_DOCENT = 3_000_000   # una classe sense docent costa més que una hora pendent: no es col·loca sense professor
W_OBL_GRUP = 900_000
W_OBL_DOCENT = 100_000
W_PREF_GRUP = 1_000
W_PREF_DOCENT = 100
W_HORES_DOCENT = 2_000_000   # hores que un docent no arriba a fer segons la seva assignació

NOM_DIA = {1: "Dilluns", 2: "Dimarts", 3: "Dimecres", 4: "Dijous", 5: "Divendres"}


def _hhmm(m):
    return f"{m // 60:02d}:{m % 60:02d}"


def _franja_txt(s):
    return f"{NOM_DIA.get(s[0], s[0])} {_hhmm(s[1])}-{_hhmm(s[2])}"


def _assigna_instancies(sessions):
    """
    Dona a cada hora col·locada un identificador propi: ACTIVITAT-hNN-UNITAT.
    NN és el número d'hora d'aquella activitat per a aquella unitat, en ordre de dia i hora.
    Així STEAM-h09-1ESO és la novena hora de STEAM per al 1r d'ESO, i no es confon amb cap altra.
    """
    ordre = sorted(range(len(sessions)), key=lambda k: (sessions[k]["dia"], sessions[k]["inici"]))
    comptador = {}
    for k in ordre:
        s = sessions[k]
        ids = []
        for u in s["unitats"]:
            clau = (s["activitat"], u)
            comptador[clau] = comptador.get(clau, 0) + 1
            ids.append(f"{s['activitat']}-h{comptador[clau]:02d}-{u}")
        s["instancies"] = ids
    return sessions


def encaixa_previ(res, s0):
    dies = res.get("dies") or ([res["dia"]] if res.get("dia") else [])
    if dies and s0[0] not in dies:
        return False
    if res.get("inici") is not None and s0[1] < res["inici"]:
        return False
    if res.get("fi") is not None and s0[2] > res["fi"]:
        return False
    return True


def _resoldre(dades, dures=False):
    p = dict(dades.get("parametres") or {})
    pes_gap = int(p.get("pes_gap", PES_GAP))
    pes_red = int(p.get("pes_reduccio", PES_REDUCCIO))
    temps = int(p.get("temps_segons", 60))

    # ---------- marc ----------
    slots, info = set(), {}
    for f in dades["franges"]:
        s = (f["dia"], f["inici"], f["fi"])
        slots.add(s)
        info.setdefault(s, {"etapes": set(), "tarda": {}})
        info[s]["etapes"].add(f["etapa"])
        info[s]["tarda"][f["etapa"]] = bool(f.get("tarda"))
    slots = sorted(slots)
    if not slots:
        return _buit("ERROR", "No hi ha franges de classe al marc horari.")

    permesos = {}
    for s in slots:
        for e in info[s]["etapes"]:
            permesos.setdefault(e, set()).add(s)

    docents = {d["codi"]: d for d in dades["docents"]}
    tot = dades["activitats"]
    # Blocs (p. ex. modalitat): el pare ocupa el grup Hores_setmana hores; les matèries (fills) fan
    # les seves hores DINS d'aquestes hores del bloc, i cada hora del bloc ha de tenir almenys un docent.
    blocs = {a["id"]: a for a in tot if a.get("bloc_pare")}
    activitats = [a for a in tot if not a.get("bloc_pare")]
    grups = {g["codi"]: set(g["minims"]) for g in dades.get("grups", [])}

    def pool_de(a):
        if a.get("docents_fixos") is not None:   # [] també és vàlid: activitat sense docents assignats
            return [c for c in a["docents_fixos"] if c in docents]
        fam = a.get("familia") or ""
        return [c for c, d in docents.items() if fam == "" or (d.get("familia") or "") in ("", fam)]

    def franges_unitat(u):
        if "etapes" in u:   # activitat sense grup: només les franges de les etapes dels seus docents (buit = cap)
            return {s0 for s0 in slots if info[s0]["etapes"] & set(u["etapes"])}
        return permesos.get(u.get("etapa"), set(slots)) if u.get("etapa") else set(slots)

    # Diagnòstic previ de compatibilitat: per a cada activitat, quants docents del pool estan lliures a cada franja
    # (sense comptar les seves altres activitats). Si cap franja té prou docents, és incompatible a priori.
    prohibits = {}
    for res in dades.get("restriccions", []):
        if res.get("estat") != "Validada" or res.get("nivell") != "Obligatòria":
            continue
        if res.get("aplica") == "Docent" and res.get("objecte") in docents:
            tocats = [res["objecte"]]
        elif res.get("aplica") == "Professorat":
            tocats = [t for t, d in docents.items() if d.get("familia") == res.get("objecte")]
        else:
            continue
        for t in tocats:
            for s0 in slots:
                if res["tipus"] == "Evitar franja" and encaixa_previ(res, s0) or \
                   res["tipus"] == "Dia lliure" and not res.get("valor") and s0[0] in (res.get("dies") or [res.get("dia")]):
                    prohibits.setdefault(t, set()).add(s0)

    diagnostic = []
    for a in activitats:
        m = int(a.get("min_docents", 0))
        pool = pool_de(a)
        if m and pool and franges_unitat(a["units"][0]):
            lliures_max = max(sum(1 for t in pool if s0 not in prohibits.get(t, set())) for s0 in franges_unitat(a["units"][0]))
            if lliures_max < m:
                diagnostic.append({"activitat": a["nom"],
                                   "motiu": f"Incompatible a priori: calen {m} docents lliures a la mateixa hora i com a molt n'hi ha {lliures_max} en una franja (pool de {len(pool)}, descomptant les obligatòries de docent)."})
        if a.get("docents_fixos"):
            absents = [c for c in a["docents_fixos"] if c not in docents]
            if absents:
                diagnostic.append({"activitat": a["nom"], "motiu": "Docents assignats que no existeixen: " + ", ".join(absents)})
        for u in a["units"]:
            if not franges_unitat(u):
                diagnostic.append({"activitat": a["nom"], "motiu": f"La unitat {u['codi']} no té cap franja de classe al marc horari."})
            elif m and len(pool) < m:
                diagnostic.append({"activitat": a["nom"],
                                   "motiu": f"Cal {m} docents a cada hora de {u['codi']} i el pool només en té {len(pool)}: {', '.join(pool) or 'cap'}."})
                break

    # ---------- variables ----------
    model = cp_model.CpModel()
    x, y, r = {}, {}, {}
    faltes = {}          # (i,ui) -> llista de bools: hora pendent
    deficits = {}        # (i,s) -> llista de bools: docent pendent
    penal = []
    violacions_v = []    # (bool, info)

    for i, a in enumerate(activitats):
        for ui, u in enumerate(a["units"]):
            for s in franges_unitat(u):
                x[i, ui, s] = model.new_bool_var(f"x_{i}_{ui}_{slots.index(s)}")
                if u.get("etapa") and info[s]["tarda"].get(u["etapa"]) and int(a.get("min_docents", 0)) > 0 and a.get("reduccio", 1):
                    r[i, ui, s] = model.new_bool_var(f"r_{i}_{ui}_{slots.index(s)}")
                    model.add(r[i, ui, s] <= x[i, ui, s])
    for i, a in enumerate(activitats):
        for s in slots:
            us = [ui for ui in range(len(a["units"])) if (i, ui, s) in x]
            if not us:
                continue
            for t in pool_de(a):
                y[t, i, s] = model.new_bool_var(f"y_{t}_{i}_{slots.index(s)}")
                model.add(y[t, i, s] <= sum(x[i, ui, s] for ui in us))

    # ---------- blocs de hores seguides: projectes de tota la ESO i activitats amb Sessio_mode = Obligatori ----------
    # Una hora de bloc només es posa dins d'un bloc complet del MATEIX activitat (p. ex. STEAM + STEAM, mai STEAM + VALS).
    # Les hores que no completen cap bloc es poden posar soltes (singles).
    dinars_l = dades.get("dinars", [])

    def seguent(s0):
        """Franja contigua a s0: la que comença quan acaba s0; o, si s0 acaba on comença el dinar, la de després del dinar."""
        for q in slots:
            if q[0] == s0[0] and q != s0 and q[1] == s0[2]:
                return q
        for dn in dinars_l:
            if dn["dia"] == s0[0] and s0[2] == dn["inici"]:
                for q in slots:
                    if q[0] == s0[0] and q[1] == dn["fi"]:
                        return q
        return None

    def cadena(s0, k0):
        out = [s0]
        while len(out) < k0:
            n0 = seguent(out[-1])
            if n0 is None:
                return None
            out.append(n0)
        return out

    for i, a in enumerate(activitats):
        if a.get("sessio_mode") == "Obligatori":
            k = int(a.get("sessio_hores", 2) or 2)
        elif a.get("sincronitzat") or a.get("bloc_2h"):
            k = 2
        else:
            continue
        if k < 2:
            continue
        H = int(a["hores"])
        nb = H // k
        left = H - nb * k
        for ui in range(len(a["units"])):
            allowed = [s0 for s0 in slots if (i, ui, s0) in x]
            if not allowed:
                continue
            starts = {}
            for q in allowed:
                ch = cadena(q, k)
                if ch and all((i, ui, c) in x for c in ch):
                    starts[q] = ch
            p = {q: model.new_bool_var(f"bp_{i}_{ui}_{slots.index(q)}") for q in starts}
            sg = {s0: model.new_bool_var(f"bs_{i}_{ui}_{slots.index(s0)}") for s0 in allowed} if left else {}
            if p:
                model.add(sum(p.values()) <= nb)
            if sg:
                model.add(sum(sg.values()) <= left)
            for s0 in allowed:
                cobertura = [p[q] for q in starts if s0 in starts[q]]
                expr = sum(cobertura) + (sg[s0] if s0 in sg else 0)
                model.add(x[i, ui, s0] == expr)

    # ---------- desdoblaments: bloc de 2 hores seguides; cada subgrup fa STEAM a una hora i laboratori a l'altra ----------
    idx_act = {a["id"]: i for i, a in enumerate(activitats)}
    for dd in dades.get("desdoblaments", []):
        ib, il = idx_act.get(dd["base"]), idx_act.get(dd["lab"])
        isa, isc = idx_act.get(dd["sub_ab"]), idx_act.get(dd["sub_cd"])
        if None in (ib, il, isa, isc):
            continue
        uab = next((ui for ui, u in enumerate(activitats[il]["units"]) if u["codi"] == dd["ab"]), None)
        ucd = next((ui for ui, u in enumerate(activitats[il]["units"]) if u["codi"] == dd["cd"]), None)
        ug = next((ui for ui, u in enumerate(activitats[ib]["units"]) if u["codi"] == dd["grup"]), None)
        if None in (uab, ucd, ug):
            continue
        # Primera hora (s1): laboratori AB i STEAM CD. Segona hora (s2, contigua): STEAM AB i laboratori CD.
        parells = [(s1, seguent(s1)) for s1 in slots
                   if seguent(s1) is not None and (isc, 0, s1) in x and (il, uab, s1) in x
                   and (isa, 0, seguent(s1)) in x and (il, ucd, seguent(s1)) in x]
        if not parells:
            continue
        bq = {q: model.new_bool_var(f"dd_{ib}_{slots.index(q[0])}") for q in parells}
        model.add(sum(bq.values()) == 1)
        for s0 in slots:
            pre = [bq[q] for q in parells if q[0] == s0]
            pos = [bq[q] for q in parells if q[1] == s0]
            if (isc, 0, s0) in x:
                model.add(x[isc, 0, s0] == sum(pre))
            if (il, uab, s0) in x:
                model.add(x[il, uab, s0] == sum(pre))
            if (isa, 0, s0) in x:
                model.add(x[isa, 0, s0] == sum(pos))
            if (il, ucd, s0) in x:
                model.add(x[il, ucd, s0] == sum(pos))
            cobert = [bq[q] for q in parells if s0 in q]
            if (ib, ug, s0) in x and cobert:
                model.add(x[ib, ug, s0] + sum(cobert) <= 1)

    # ---------- activitats de tota la ESO: sincronitzades entre cursos (mateixa franja) ----------
    # Només es poden separar fins a Hores_separables hores per curs (p. ex. VALS: 2 de les 10).
    for i, a in enumerate(activitats):
        if not a.get("sincronitzat") or len(a["units"]) < 2:
            continue
        sep = int(a.get("hores_separables", 0) or 0)
        for ui in range(1, len(a["units"])):
            difs = []
            for s in slots:
                ha0, hai = (i, 0, s) in x, (i, ui, s) in x
                if ha0 and hai:
                    d = model.new_bool_var(f"sep_{i}_{ui}_{slots.index(s)}")
                    model.add(d >= x[i, 0, s] - x[i, ui, s])
                    model.add(d >= x[i, ui, s] - x[i, 0, s])
                    difs.append(d)
                elif ha0 or hai:
                    v = x[i, 0, s] if ha0 else x[i, ui, s]
                    d = model.new_bool_var(f"sep1_{i}_{ui}_{slots.index(s)}")
                    model.add(d >= v)
                    difs.append(d)
            if difs:
                # Hores separades per curs: com a màxim Hores_separables (p. ex. VALS12 + VALS34).
                # A la fase estricta és una regla dura; a la relaxada, una penalització.
                if dures and not dades.get("sep_tova"):
                    model.add(sum(difs) <= 2 * sep)
                else:
                    penal.append((30_000 if sep == 0 else 1_000) * sum(difs))

    # ---------- agrupacions inicials: grup mínim/subconjunt que cobreixen el mateix curs junts ----------
    # Una activitat de subconjunt (p. ex. EF 3CD) s'agrupa amb les de grup mínim del mateix curs que
    # cobreixen la resta (3A, 3B). Les agrupades comparteixen franja.
    singles = [i for i, a in enumerate(activitats)
               if len(a["units"]) == 1 and not a.get("sincronitzat") and a["units"][0]["minims"] and not a.get("bloc")]
    tots_minims = {m for a in activitats for u in a["units"] for m in u["minims"]}
    for i in singles:
        S = set(activitats[i]["units"][0]["minims"])
        cursos = {m[:1] for m in S}
        if len(cursos) != 1:
            continue
        c = next(iter(cursos))
        C = {m for m in tots_minims if m[:1] == c} - S
        if not C:
            continue
        cobert, triats = set(), []
        for j in singles:
            if j == i:
                continue
            mj = set(activitats[j]["units"][0]["minims"])
            if mj <= C and not (mj & cobert):
                triats.append(j)
                cobert |= mj
        if triats and cobert == C:
            for j in triats:
                for s in slots:
                    ha, hb = (i, 0, s) in x, (j, 0, s) in x
                    if ha and hb:
                        dg = model.new_bool_var(f"grup_{i}_{j}_{slots.index(s)}")
                        model.add(x[i, 0, s] - x[j, 0, s] <= dg)
                        model.add(x[j, 0, s] - x[i, 0, s] <= dg)
                        penal.append(50_000 * dg)
                    elif ha:
                        dg = model.new_bool_var(f"grupx_{i}_{slots.index(s)}")
                        model.add(x[i, 0, s] <= dg)
                        penal.append(50_000 * dg)
                    elif hb:
                        dg = model.new_bool_var(f"grupy_{j}_{slots.index(s)}")
                        model.add(x[j, 0, s] <= dg)
                        penal.append(50_000 * dg)

    # ---------- pista: l'últim horari desat com a punt de partida del solver ----------
    idmap_p = {a["id"]: i for i, a in enumerate(activitats)}
    if hasattr(model, "add_hint"):
        for p in dades.get("pista", []):
            i = idmap_p.get(p["activitat"])
            if i is None:
                continue
            s_p = next((q for q in slots if q[0] == p["dia"] and q[1] == p["inici"]), None)
            if s_p is None:
                continue
            for ui, u in enumerate(activitats[i]["units"]):
                if (i, ui, s_p) in x and (not p.get("unitats") or u["codi"] in p["unitats"]):
                    model.add_hint(x[i, ui, s_p], 1)
            for t in p.get("docents", []):
                if (t, i, s_p) in y:
                    model.add_hint(y[t, i, s_p], 1)

    # ---------- sessions fixades per una fase anterior (condicions dures) ----------
    idmap = {a["id"]: i for i, a in enumerate(activitats)}
    for fx in dades.get("fixades", []):
        i = idmap.get(fx["activitat"])
        if i is None:
            continue
        s_fix = next((q for q in slots if q[0] == fx["dia"] and q[1] == fx["inici"]), None)
        if s_fix is None:
            continue
        for ui, u in enumerate(activitats[i]["units"]):
            if (i, ui, s_fix) in x and (not fx.get("unitats") or u["codi"] in fx["unitats"]):
                model.add(x[i, ui, s_fix] == 1)
        for t in (fx.get("docents") or []):
            if (t, i, s_fix) in y:
                model.add(y[t, i, s_fix] == 1)

    # ---------- ocupació dels blocs: el grup està ocupat hores del bloc, no les hores de cada matèria ----------
    xb, fb_bloc = {}, {}
    for bid, b in blocs.items():
        for ui, u in enumerate(b["units"]):
            for s in franges_unitat(u):
                xb[bid, ui, s] = model.new_bool_var(f"xb_{len(xb)}")
            vs = [xb[bid, ui, s] for s in franges_unitat(u)]
            H = int(b["hores"])
            fs = [model.new_bool_var(f"fb_{bid}_{ui}_{k}") for k in range(H)]
            fb_bloc[bid, ui] = fs
            model.add(sum(vs) + sum(fs) == H)
            penal.append(W_FALTA_HORA * sum(fs))
    for i, a in enumerate(activitats):
        b = a.get("bloc")
        if not b or b not in blocs:
            continue
        for ui in range(len(a["units"])):
            for s in slots:
                if (i, ui, s) in x:
                    if (b, ui, s) in xb:
                        model.add(x[i, ui, s] <= xb[b, ui, s])
                    else:
                        model.add(x[i, ui, s] == 0)
        for ui in range(len(blocs[b]["units"])):
            for s in slots:
                if (b, ui, s) in xb:
                    fills = [x[j, ui, s] for j, aa in enumerate(activitats) if aa.get("bloc") == b and (j, ui, s) in x]
                    if fills:
                        model.add(sum(fills) >= xb[b, ui, s])
                    else:
                        model.add(xb[b, ui, s] == 0)
            break   # els blocs tenen una sola unitat

    # ---------- hores per unitat (les que no es poden fer compten com a pendents) ----------
    for i, a in enumerate(activitats):
        for ui, u in enumerate(a["units"]):
            H = int((a.get("hores_per_unitat") or {}).get(u["codi"], a["hores"]))
            vs = [x[i, ui, s] for s in slots if (i, ui, s) in x]
            fs = [model.new_bool_var(f"f_{i}_{ui}_{k}") for k in range(H)]
            faltes[i, ui] = fs
            model.add(sum(vs) + sum(fs) == H)
            penal.append(W_FALTA_HORA * sum(fs))
            if a.get("max_per_dia"):
                for dia in sorted({s[0] for s in slots}):
                    vd = [x[i, ui, s] for s in slots if s[0] == dia and (i, ui, s) in x]
                    if vd:
                        v = model.new_bool_var(f"maxdia_{i}_{ui}_{dia}")
                        model.add(sum(vd) <= int(a["max_per_dia"]) + len(vd) * v)
                        violacions_v.append((v, W_OBL_GRUP, {
                            "aplica": "Activitat", "objecte": a["nom"], "tipus": "Màxim hores al dia",
                            "detall": f"{a['nom']} ({u['codi']}) té més hores el {NOM_DIA[dia]} que el màxim de {a['max_per_dia']}.",
                            "nivell": "Obligatòria"}))

    # ---------- docents per franja (els que falten es comptabilitzen) ----------
    for i, a in enumerate(activitats):
        m = int(a.get("min_docents", 0))
        if m == 0:
            continue
        U = len(a["units"])
        for s in slots:
            xs = [x[i, ui, s] for ui in range(U) if (i, ui, s) in x]
            if not xs:
                continue
            ys = [y[t, i, s] for t in pool_de(a) if (t, i, s) in y]
            rs = [r[i, ui, s] for ui in range(U) if (i, ui, s) in r]
            ds = [model.new_bool_var(f"d_{i}_{slots.index(s)}_{k}") for k in range(m * U)]
            deficits[i, s] = ds
            model.add(sum(ys) + sum(rs) + sum(ds) >= m * sum(xs))
            penal.append(W_DEFICIT_DOCENT * sum(ds))

    # ---------- hores assignades per docent i activitat (objectiu) ----------
    act_per_id = {a["id"]: i for i, a in enumerate(activitats)}
    hores_docent_pend = []
    for ob in dades.get("objectius", []):
        i = act_per_id.get(ob["activitat"])
        t = ob["docent"]
        if i is None or t not in docents:
            continue
        H = int(ob["hores"])
        vs = [y[t, i, s] for s in slots if (t, i, s) in y]
        if not vs:
            continue
        fs = [model.new_bool_var(f"fh_{t}_{i}_{k}") for k in range(H)]
        model.add(sum(vs) + sum(fs) == H)
        penal.append(W_HORES_DOCENT * sum(fs))
        hores_docent_pend.append((t, i, H, fs))

    # ---------- un docent, una activitat per franja (física: sempre dura) ----------
    for t in docents:
        for s in slots:
            ys = [y[t, i, s] for i in range(len(activitats)) if (t, i, s) in y]
            if len(ys) > 1:
                model.add(sum(ys) <= 1)

    # ---------- un grup mínim, una cosa per franja (física: sempre dura) ----------
    per_minim = {}
    for i, a in enumerate(activitats):
        if a.get("bloc"):
            continue
        for ui, u in enumerate(a["units"]):
            for mnm in u["minims"]:
                per_minim.setdefault(mnm, []).append(("x", i, ui))
    for bid, b in blocs.items():
        for mnm in b["units"][0]["minims"]:
            per_minim.setdefault(mnm, []).append(("b", bid, 0))
    for mnm, llista in per_minim.items():
        for s in slots:
            xs = []
            for tipus_, a1, a2 in llista:
                if tipus_ == "x" and (a1, a2, s) in x:
                    xs.append(x[a1, a2, s])
                if tipus_ == "b" and (a1, a2, s) in xb:
                    xs.append(xb[a1, a2, s])
            if len(xs) > 1:
                model.add(sum(xs) <= 1)

    # ---------- dinar: als slots de dinar d'una etapa només hi van reunions (no classes), si es pot evitar ----------
    for dn in dades.get("dinars", []):
        for i, a in enumerate(activitats):
            if a.get("sense_grup"):
                continue
            for ui, u in enumerate(a["units"]):
                if u.get("etapa") != dn.get("etapa"):
                    continue
                for s0 in slots:
                    if (i, ui, s0) in x and s0[0] == dn["dia"] and s0[1] < dn["fi"] and s0[2] > dn["inici"]:
                        penal.append(15_000 * x[i, ui, s0])

    # ---------- hores de grup aïllades: una hora d'un grup mínim sense cap hora seguida del mateix grup es penalitza ----------
    # Així les activitats d'una hora s'agrupen en parelles seguides i queden blocs de 2 hores lliures.
    dinars_iso = dades.get("dinars", [])

    def franja_abans(s0):
        for q in slots:
            if q[0] == s0[0] and q != s0 and q[2] == s0[1]:
                return q
        for dn in dinars_iso:
            if dn["dia"] == s0[0] and s0[1] == dn["fi"]:
                for q in slots:
                    if q[0] == s0[0] and q[2] == dn["inici"]:
                        return q
        return None

    def franja_despres(s0):
        for q in slots:
            if q[0] == s0[0] and q != s0 and q[1] == s0[2]:
                return q
        for dn in dinars_iso:
            if dn["dia"] == s0[0] and s0[2] == dn["inici"]:
                for q in slots:
                    if q[0] == s0[0] and q[1] == dn["fi"]:
                        return q
        return None

    for mnm, llista in per_minim.items():
        ocup = {}
        for s0 in slots:
            vs = []
            for tipus_, a1, a2 in llista:
                if tipus_ == "x" and (a1, a2, s0) in x:
                    vs.append(x[a1, a2, s0])
                if tipus_ == "b" and (a1, a2, s0) in xb:
                    vs.append(xb[a1, a2, s0])
            if vs:
                ocup[s0] = vs
        for s0, vs in ocup.items():
            veins = []
            for q in (franja_abans(s0), franja_despres(s0)):
                if q is not None and q in ocup:
                    veins += ocup[q]
            iso = model.new_bool_var(f"iso_{mnm}_{slots.index(s0)}")
            model.add(iso >= sum(vs) - sum(veins))
            penal.append(20_000 * iso)

    # ---------- utilitats d'expressions per a les restriccions ----------
    z = {}
    for t in docents:
        for s in slots:
            ys = [y[t, i, s] for i in range(len(activitats)) if (t, i, s) in y]
            if ys:
                z[t, s] = sum(ys)

    # ---------- dinar dels docents: si un docent fa tarda un dia, no pot tenir classe en la finestra de dinar ----------
    dinars = dades.get("dinars", [])
    if dinars:
        tard = {}
        dies = sorted({s[0] for s in slots})
        for t in docents:
            for dia in dies:
                tard[t, dia] = model.new_bool_var(f"tard_{t}_{dia}")
        for t in docents:
            for s in slots:
                if (t, s) in z and any(info[s]["tarda"].values()):
                    model.add(z[t, s] <= tard[t, s[0]])
        for dn in dinars:
            for s in slots:
                if s[0] == dn["dia"] and s[1] < dn["fi"] and s[2] > dn["inici"]:
                    for t in docents:
                        if (t, s) in z:
                            model.add(z[t, s] + tard[t, s[0]] <= 1)

    def us_grup(codi, s):
        """Expressió: quantes unitats del grup 'codi' fan alguna cosa a la franja s."""
        mins = grups.get(codi, {codi})
        return sum(x[i, ui, s] for i, a in enumerate(activitats) for ui, u in enumerate(a["units"])
                   if (i, ui, s) in x and set(u["minims"]) & mins)

    def us_activitat(objecte, s):
        return sum(x[i, ui, s] for i, a in enumerate(activitats) if a.get("base", a["id"]) == objecte
                   for ui in range(len(a["units"])) if (i, ui, s) in x)

    def encaixa(res, s):
        dies = res.get("dies") or ([res["dia"]] if res.get("dia") else [])
        if dies and s[0] not in dies:
            return False
        if res.get("inici") is not None and s[1] < res["inici"]:
            return False
        if res.get("fi") is not None and s[2] > res["fi"]:
            return False
        return True

    # Restriccions validades, una per àmbit i objectiu
    casos = []   # (aplica, objecte, res, funcio_expressio(s) -> LinExpr, nom_objectiu)
    for res in dades.get("restriccions", []):
        if res.get("estat") != "Validada":
            continue
        ap = res["aplica"]
        if ap == "Docent" and res["objecte"] in docents:
            casos.append(("Docent", res["objecte"], res))
        elif ap == "Professorat":
            for t, d in docents.items():
                if d.get("familia") == res["objecte"]:
                    casos.append(("Docent", t, dict(res, _origen=res["objecte"])))
        elif ap == "Grup":
            casos.append(("Grup", res["objecte"], res))
        elif ap == "Activitat" and any(a.get("base", a["id"]) == res["objecte"] for a in activitats):
            casos.append(("Activitat", res["objecte"], res))

    def cost(res, aplica):
        dura = res["nivell"] == "Obligatòria"
        if dura:
            return W_OBL_GRUP if aplica in ("Grup", "Activitat") else W_OBL_DOCENT
        pes = int(res.get("pes") or PES_PREF_DEFECTE)
        return pes * (W_PREF_GRUP if aplica in ("Grup", "Activitat") else W_PREF_DOCENT)

    def registra(v, c, aplica, objecte, res, detall):
        violacions_v.append((v, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": res["tipus"],
                                    "nivell": res["nivell"], "detall": detall}))

    for aplica, objecte, res in casos:
        c = cost(res, aplica)
        tipus = res["tipus"]
        if tipus == "Preferir franja" and res["nivell"] == "Obligatòria":
            # Obligatòria «ha de ser dins la finestra»: almenys UNA hora dins la finestra (no a totes)
            exprs = []
            for s in slots:
                if not encaixa(res, s):
                    continue
                if aplica == "Docent":
                    if (objecte, s) in z:
                        exprs.append(z[objecte, s])
                elif aplica == "Grup":
                    exprs.append(us_grup(objecte, s))
                else:
                    exprs.append(us_activitat(objecte, s))
            v = model.new_bool_var("prd")
            if exprs:
                model.add(sum(exprs) + v >= 1)
            else:
                model.add(v == 1)
            violacions_v.append((v, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": tipus,
                                        "nivell": res["nivell"],
                                        "detall": f"{objecte} hauria de tenir almenys una hora dins la finestra indicada."}))
            continue
        if tipus in ("Evitar franja", "Preferir franja"):
            for s in slots:
                if not encaixa(res, s):
                    continue
                if aplica == "Docent":
                    if (objecte, s) not in z:
                        if tipus == "Preferir franja":
                            v = model.new_bool_var("pv")
                            model.add(v == 1)   # no es pot complir mai: és una violació fixa
                            violacions_v.append((v, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": tipus, "nivell": res["nivell"],
                                                        "detall": f"{objecte} no té cap activitat el {_franja_txt(s)} (preferit)."}))
                        continue
                    e = z[objecte, s]
                elif aplica == "Grup":
                    e = us_grup(objecte, s)
                else:
                    e = us_activitat(objecte, s)
                if tipus == "Evitar franja":
                    v = model.new_bool_var("ev")
                    model.add(e <= v)
                    violacions_v.append((v, c, {"aplica": aplica, "objecte": objecte, "tipus": tipus, "nivell": res["nivell"],
                                                "detall": f"{objecte} no hauria de tenir res el {_franja_txt(s)}."}))
                else:
                    v = model.new_bool_var("pr")
                    model.add(e + v >= 1)
                    violacions_v.append((v, c, {"aplica": aplica, "objecte": objecte, "tipus": tipus, "nivell": res["nivell"],
                                                "detall": f"{objecte} hauria de tenir classe el {_franja_txt(s)}."}))
        elif tipus == "Dia lliure" and aplica == "Docent" and not res.get("valor"):
            dies = res.get("dies") or ([res["dia"]] if res.get("dia") else [])
            for dia in dies:
                for s in [q for q in slots if q[0] == dia]:
                    if (objecte, s) in z:
                        v = model.new_bool_var("dl")
                        model.add(z[objecte, s] <= v)
                        violacions_v.append((v, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": tipus, "nivell": res["nivell"],
                                                    "detall": f"{objecte} hauria de tenir lliure el {NOM_DIA[dia]}."}))
        elif tipus == "Dia lliure" and aplica == "Docent" and res.get("valor"):
            n = int(res["valor"])
            lliures = []
            for dia in sorted({q[0] for q in slots}):
                lb = model.new_bool_var(f"ll_{objecte}_{dia}")
                lliures.append(lb)
                for s in [q for q in slots if q[0] == dia]:
                    if (objecte, s) in z:
                        model.add(lb + z[objecte, s] <= 1)
            v = model.new_bool_var("dlv")
            model.add(sum(lliures) + n * v >= n)
            violacions_v.append((v, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": tipus, "nivell": res["nivell"],
                                        "detall": f"{objecte} no pot tenir {n} dia(es) lliure(s) segons l'horari."}))
        elif tipus == "Màxim hores seguides" and aplica == "Docent":
            n = int(res.get("valor") or 99)
            for dia in sorted({q[0] for q in slots}):
                ordenades = sorted([q for q in slots if q[0] == dia], key=lambda q: q[1])
                for k in range(len(ordenades) - n):
                    fin = [z[objecte, s] for s in ordenades[k:k + n + 1] if (objecte, s) in z]
                    if len(fin) <= n:
                        continue
                    b = model.new_bool_var("seg")
                    model.add(sum(fin) <= n + b * len(fin))
                    violacions_v.append((b, c, {"aplica": aplica, "objecte": res.get("_origen") or objecte, "tipus": tipus, "nivell": res["nivell"],
                                                "detall": f"{objecte} té més de {n} hores seguides el {NOM_DIA[dia]} a partir de {_hhmm(ordenades[k][1])}."}))
        elif tipus == "Màxim hores al dia" and aplica in ("Docent", "Grup"):
            n = int(res.get("valor") or 99)
            for dia in sorted({q[0] for q in slots}):
                ds = [q for q in slots if q[0] == dia]
                if aplica == "Docent":
                    fin = [z[objecte, s] for s in ds if (objecte, s) in z]
                else:
                    fin = [us_grup(objecte, s) for s in ds]
                if not fin:
                    continue
                b = model.new_bool_var("mdia")
                model.add(sum(fin) <= n + b * len(fin))
                violacions_v.append((b, c, {"aplica": aplica, "objecte": objecte, "tipus": tipus, "nivell": res["nivell"],
                                            "detall": f"{objecte} té més de {n} hores el {NOM_DIA[dia]}."}))

    # ---------- forats dels docents ----------
    franges_dia = {}
    for s in slots:
        franges_dia.setdefault(s[0], []).append(s)
    for t in docents:
        for dia, ds in franges_dia.items():
            ordenades = sorted(ds, key=lambda q: q[1])
            zs = [z.get((t, s)) for s in ordenades]
            for k, zk in enumerate(zs):
                if zk is None:
                    continue
                abans = [q for q in zs[:k] if q is not None]
                despres = [q for q in zs[k + 1:] if q is not None]
                if not abans or not despres:
                    continue
                ab = model.new_bool_var(f"ab_{t}_{dia}_{k}")
                de = model.new_bool_var(f"de_{t}_{dia}_{k}")
                model.add_max_equality(ab, abans)
                model.add_max_equality(de, despres)
                gap = model.new_bool_var(f"gap_{t}_{dia}_{k}")
                model.add(gap >= ab + de - zk - 1)
                penal.append(pes_gap * gap)

    for rv in r.values():
        penal.append(pes_red * rv)
    for v, c, _ in violacions_v:
        penal.append(c * v)

    # Obligatòries en mode estricte: són condicions dures (no es poden violar)
    if dures:
        for v, c, info_v in violacions_v:
            if info_v["nivell"] == "Obligatòria":
                model.add(v == 0)

    model.minimize(sum(penal))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = temps
    solver.parameters.num_workers = 8
    if _PARAR.is_set():
        return _buit("CANCELAT", "Càlcul aturat per l'usuari abans de començar.", diagnostic)
    _SOLVER_ACTUAL["solver"] = solver
    cb = _ComptadorSolucions()
    t0 = time.time()
    try:
        estat = solver.solve(model, cb)
    except TypeError:   # substitut de prova sense callback
        cb = None
        estat = solver.solve(model)
    temps_total = time.time() - t0
    _SOLVER_ACTUAL["solver"] = None
    if _PARAR.is_set():
        return _buit("CANCELAT", "Càlcul aturat per l'usuari: no hi ha horari final.", diagnostic)
    nom = solver.status_name(estat)
    if estat not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        if dures:
            return _buit(nom, "Hi ha obligatòries que no es poden complir alhora.", diagnostic)
        return _buit(nom, f"El motor no ha trobat cap horari (estat del solver: {nom}).", diagnostic)

    # ---------- sortida: un pool de docents per franja (els grups no es lliguen a docents) ----------
    sessions = []
    for i, a in enumerate(activitats):
        for s in slots:
            actius = [ui for ui in range(len(a["units"])) if (i, ui, s) in x and solver.value(x[i, ui, s])]
            if not actius:
                continue
            triats = [t for t in pool_de(a) if (t, i, s) in y and solver.value(y[t, i, s])]
            reduits = [a["units"][ui]["codi"] for ui in actius if (i, ui, s) in r and solver.value(r[i, ui, s])]
            minims = sorted({m for ui in actius for m in a["units"][ui]["minims"]})
            sessions.append({"activitat": a["id"], "nom": a["nom"], "dia": s[0], "inici": s[1], "fi": s[2],
                             "unitats": [a["units"][ui]["codi"] for ui in actius], "minims": minims,
                             "docents": triats, "reduccio": reduits})
    sessions.sort(key=lambda q: (q["dia"], q["inici"], q["nom"]))

    hores_docent_pendents = []
    for (t, i, H, fs) in hores_docent_pend:
        n = sum(solver.value(f) for f in fs)
        if n:
            hores_docent_pendents.append({"docent": t, "activitat": activitats[i]["nom"], "falten": n, "assignades": H})

    def explica_pendent(i_act, ui_act):
        """Per a una hora pendent: quantes franges té i en quantes hi ha prou docents lliures."""
        act = activitats[i_act]
        possibles = franges_unitat(act["units"][ui_act])
        mm = int(act.get("min_docents", 0))
        pool = pool_de(act)
        amb = sum(1 for s0 in possibles if sum(1 for t in pool if s0 not in prohibits.get(t, set())) >= mm) if mm else len(possibles)
        tarda = sum(1 for s0 in possibles if any(info[s0]["tarda"].values()))
        return {"franges_possibles": len(possibles), "franges_amb_docents": amb, "franges_de_tarda": tarda}

    hores_pend = []
    for (bid, ui), fs in fb_bloc.items():
        n = sum(solver.value(f) for f in fs)
        if n:
            hores_pend.append({"activitat": blocs[bid]["nom"], "unitat": blocs[bid]["units"][ui]["codi"], "falten": n})
    for (i, ui), fs in faltes.items():
        n = sum(solver.value(f) for f in fs)
        if n:
            a = activitats[i]
            hores_pend.append(dict({"activitat": a["nom"], "unitat": a["units"][ui]["codi"], "falten": n}, **explica_pendent(i, ui)))

    docents_pend = []
    for (i, s), ds in deficits.items():
        n = sum(solver.value(d) for d in ds)
        if n:
            a = activitats[i]
            docents_pend.append({"activitat": a["nom"], "franja": _franja_txt(s), "falten": n,
                                 "min_docents": int(a.get("min_docents", 0))})

    violacions = []
    for v, c, info_v in violacions_v:
        if solver.value(v):
            prioritat = "Grup o activitat" if info_v["aplica"] in ("Grup", "Activitat") else "Docent"
            violacions.append(dict(info_v, prioritat=prioritat, obligatoria=info_v["nivell"] == "Obligatòria"))
    violacions.sort(key=lambda q: (not q["obligatoria"], q["prioritat"] != "Grup o activitat"))

    complet = not violacions and not hores_pend and not docents_pend
    missatge = ("Horari complet: totes les condicions es compleixen." if complet else
                f"Horari millor possible: {len(violacions)} condicions no es compleixen, {len(hores_pend)} activitats amb hores pendents i {len(docents_pend)} franges sense prou docents.")
    optim = estat == cp_model.OPTIMAL
    estadistiques = _estadistiques(solver, cb, temps_total, estat)
    if not optim:
        missatge += " (el motor s'ha aturat pel temps límit: l'horari és bo però no demostrat òptim; es pot tornar a calcular amb més temps.)"
    complet = complet and not hores_docent_pendents
    _assigna_instancies(sessions)
    return {"estat": nom, "complet": complet, "missatge": missatge, "valor": solver.objective_value,
            "optim": optim, "estadistiques": estadistiques, "cota_inferior": getattr(solver, "best_objective_bound", None),
            "sessions": sessions, "violacions": violacions, "hores_pendents": hores_pend,
            "docents_pendents": docents_pend, "hores_docent_pendents": hores_docent_pendents, "diagnostic": diagnostic,
            "limitacions": ["Les unitats s'emplenen de forma independent; per lligar-les a la mateixa hora cal una vinculació (pendent).",
                            "Els blocs de hores seguides obligatòries no es modelen en aquesta versió.",
                            "El topall d'hores lectives per contracte no es modela en aquesta versió."]}


def _buit(estat, missatge, diagnostic=None):
    return {"estat": estat, "complet": False, "missatge": missatge, "sessions": [], "violacions": [],
            "hores_pendents": [], "docents_pendents": [], "diagnostic": diagnostic or []}


def resoldre(dades):
    """
    1r intent: les restriccions OBLIGATÒRIES són dures (es col·loquen primer i no es poden trencar).
    Si no hi ha cap horari que les compleixi totes, es torna a calcular amb el model que
    viola les obligatòries només quan no hi ha més remei, i s'informa de quines.
    """
    r = _resoldre(dades, dures=True)
    if r["estat"] in ("OPTIMAL", "FEASIBLE"):
        r["obligatories_respectades"] = True
        return r
    r = _resoldre(dades, dures=False)
    r["obligatories_respectades"] = False
    r["missatge"] = "Les obligatòries no es poden complir totes alhora: " + r.get("missatge", "") + \
                    " Mira l'informe per veure quines s'han hagut de saltar."
    return r


# ====================================================================
#  AUDITORIA: comprova el resultat abans de desar-lo.
#  Si una regla bàsica no es compleix, ho retorna com a error, perquè
#  mai no es presenti com a bon horari un resultat que la trenca.
# ====================================================================
VERSIO_MOTOR = "v31"


def auditoria(resultat, dades):
    errors = []
    sessions = resultat.get("sessions", [])

    # 1. Un docent no pot estar en dues activitats a la mateixa franja
    vist = {}
    for s in sessions:
        for t in s["docents"]:
            k = (t, s["dia"], s["inici"])
            if k in vist:
                errors.append(f"DOCENT DOBLE: {t} a {s['nom']} i {vist[k]} el dia {s['dia']} a les {s['inici']}")
            vist[k] = s["nom"]

    # 2. Un docent no pot aparèixer dues vegades a la mateixa sessió
    for s in sessions:
        if len(set(s["docents"])) != len(s["docents"]):
            errors.append(f"DOCENT REPETIT a {s['nom']} el dia {s['dia']} a les {s['inici']}: {s['docents']}")

    # 3. Un grup mínim no pot tenir dues activitats a la mateixa franja
    bloc_de = {x["id"]: x.get("bloc") for x in dades.get("activitats", [])}
    vist_g = {}
    for s in sessions:
        for m in s["minims"]:
            k = (m, s["dia"], s["inici"])
            if k in vist_g and vist_g[k] != s["activitat"]:
                # Les matèries d'un mateix bloc poden coincidir a l'hora de grup (són el bloc)
                mateix_bloc = bloc_de.get(vist_g[k]) and bloc_de.get(vist_g[k]) == bloc_de.get(s["activitat"])
                if not mateix_bloc:
                    errors.append(f"GRUP DOBLE: {m} a {s['nom']} i {vist_g[k]} el dia {s['dia']} a les {s['inici']}")
            vist_g[k] = s["activitat"]

    # 4. Cada activitat ha de tenir Hores x unitats (unitats-hora), posades o declarades com a pendents.
    #    Es compta per identificador d'activitat (els noms poden repetir-se) i per unitat (una sessió
    #    pot agrupar diverses unitats a la mateixa franja).
    posades = {}
    for s in sessions:
        posades[s["activitat"]] = posades.get(s["activitat"], 0) + len(s["unitats"])
    pend = {}
    for h in resultat.get("hores_pendents", []):
        pend[h["activitat"]] = pend.get(h["activitat"], 0) + h["falten"]
    for a in dades.get("activitats", []):
        if a.get("bloc_pare"):
            continue
        n_unitats = len(a["units"]) or 1
        hpu = a.get("hores_per_unitat") or {}
        esperades = sum(int(hpu.get(u["codi"], a["hores"])) for u in a["units"]) if a["units"] else int(a["hores"])
        obtingudes = posades.get(a["id"], 0)
        falten = pend.get(a["nom"], 0)
        if obtingudes + falten != esperades:
            errors.append(f"HORES: {a['nom']} ({a['id']}) té {esperades} unitats-hora però l'horari en posa {obtingudes} i en declara {falten} pendents")

    # 4b. Hores assignades a cada docent: cada docent ha de tenir les hores que té assignades a l'activitat
    pend_doc = {}
    for hd in resultat.get("hores_docent_pendents", []):
        pend_doc[(hd["docent"], hd["activitat"])] = hd["falten"]
    for ob in dades.get("objectius", []):
        h_obt = sum(1 for s in sessions if s["activitat"] == ob["activitat"] and ob["docent"] in s["docents"])
        h_pend = pend_doc.get((ob["docent"], next((x["nom"] for x in dades.get("activitats", []) if x["id"] == ob["activitat"]), "")), 0)
        if h_obt + h_pend < int(ob["hores"]):
            errors.append(f"HORES DOCENT: {ob['docent']} té {ob['hores']} h assignades a {ob['activitat']} però només n'hi ha {h_obt} posades")

    # 5. Restriccions d'activitat obligatòries de finestra horària
    for res in dades.get("restriccions", []):
        if res.get("estat") != "Validada" or res.get("aplica") != "Activitat" or res.get("nivell") != "Obligatòria":
            continue
        dies = res.get("dies") or ([res["dia"]] if res.get("dia") else [])
        base_de = {x["id"]: x.get("base", x["id"]) for x in dades.get("activitats", [])}
        dins = [s for s in sessions if base_de.get(s["activitat"], s["activitat"]) == res["objecte"]
                and (not dies or s["dia"] in dies)
                and (res.get("inici") is None or s["inici"] >= res["inici"])
                and (res.get("fi") is None or s["fi"] <= res["fi"])]
        if res["tipus"] == "Preferir franja" and not dins:
            errors.append(f"OBLIGATÒRIA NO COMPLERTA: {res['objecte']} hauria de ser dins la finestra indicada")
        if res["tipus"] == "Evitar franja":
            fora = [s for s in sessions if base_de.get(s["activitat"], s["activitat"]) == res["objecte"] and (not dies or s["dia"] in dies)
                    and (res.get("inici") is None or s["fi"] > res["inici"])
                    and (res.get("fi") is None or s["inici"] < res["fi"])]
            if fora:
                errors.append(f"OBLIGATÒRIA NO COMPLERTA: {res['objecte']} no hauria de ser dins la franja prohibida")
    return errors


_resoldre_intern = resoldre


def _activitats_fixades(dades):
    """Noms d'activitats amb una obligatòria d'horari (tutoria, optativa internivell...)."""
    ids = set()
    for res in dades.get("restriccions", []):
        if res.get("estat") == "Validada" and res.get("nivell") == "Obligatòria" and res.get("aplica") == "Activitat":
            ids.add(res["objecte"])
    return ids


def _resoldre_per_fases(dades):
    """
    Seqüència de col·locació (cada fase manté les anteriors com a condició dura):
      1. Obligatòries d'horari amb els seus docents: fixes (franja i docents).
      2. Activitats amb docents i grups fixos (desiderates toves): fixes (franja i docents).
      3. Projectes de tota la ESO (blocs de 2 h) als forats: es fixa la franja; els docents del pool són lliures.
      4. Reunions i dedicacions als forats que queden: fixes (franja i docents).
      5. Final: es torna a resoldre amb totes les franges fixes; els docents dels pools (projectes) es poden moure
         per reduir forats, sense moure les activitats de docent fix.
    """
    acts = dades["activitats"]
    base_de = {a["id"]: a.get("base", a["id"]) for a in acts}
    base = lambda a: a.get("base", a["id"])
    f1 = _activitats_fixades(dades)
    fs = {base(a) for a in acts if a.get("sense_grup") and not a.get("bloc_pare") and base(a) not in f1}
    f2 = {base(a) for a in acts if a.get("docents_fixos") and not a.get("sincronitzat") and not a.get("sense_grup")
          and not a.get("bloc_pare") and not a.get("desdoblament") and base(a) not in f1}
    fp = {base(a) for a in acts if (a.get("sincronitzat") or a.get("desdoblament")) and not a.get("bloc_pare") and base(a) not in f1}
    tot = {base(a) for a in acts if not a.get("bloc_pare")}
    fases = [("1 obligatòries", f1, True), ("2 docents fixats", f2, True), ("3 projectes", fp, False),
             ("4 reunions i dedicacions", fs, True)]
    fases = [(n, c, dv) for n, c, dv in fases if c]
    if not fases:
        r = _resoldre_intern(dades)
        r["fases"] = "una fase"
        return r
    temps_tot = int((dades.get("parametres") or {}).get("temps_segons", 60))
    repartiment = {"1 obligatòries": 0.10, "2 docents fixats": 0.15, "3 projectes": 0.20, "4 reunions i dedicacions": 0.10}
    fixades, fixat_ids, resum = [], set(), []
    fixades_finals = []   # només les activitats que són fixes també a la fase final (no els projectes)
    r = None
    for nom, cur, fix_dv in fases:
        temps_k = max(10, int(temps_tot * repartiment.get(nom, 0.1)))
        membres = set(cur) | fixat_ids
        acts_k = [a for a in acts if base(a) in membres or a.get("bloc_pare") or (a.get("bloc") and a.get("bloc") in membres)]
        restr_k = [q for q in dades.get("restriccions", []) if q.get("aplica") != "Activitat" or q.get("objecte") in cur]
        d_k = dict(dades, activitats=acts_k, restriccions=restr_k, fixades=list(fixades),
                   parametres=dict(dades.get("parametres") or {}, temps_segons=temps_k))
        r = _resoldre_intern(d_k)
        resum.append(f"fase {nom}: {len(r.get('sessions', []))} sessions")
        for s in r.get("sessions", []):
            if base_de.get(s["activitat"], s["activitat"]) in cur:
                entrada = {"activitat": s["activitat"], "dia": s["dia"], "inici": s["inici"],
                           "unitats": s["unitats"], "docents": s["docents"] if fix_dv else None}
                fixades.append(entrada)
                if nom.startswith("1 "):   # només les obligatòries són fixes a la fase final
                    fixades_finals.append(entrada)
        fixat_ids |= cur
    # Fase 5: re-resolució final amb totes les activitats; franges fixes; docents dels pools lliures
    temps_k = max(10, int(temps_tot * 0.45))
    d_fin = dict(dades, activitats=acts, restriccions=dades.get("restriccions", []), fixades=list(fixades_finals), sep_tova=True,
                 parametres=dict(dades.get("parametres") or {}, temps_segons=temps_k))
    r_fin = _resoldre_intern(d_fin)
    if r_fin.get("sessions"):
        r = r_fin
        resum.append(f"fase 5 final (pools lliures): {len(r.get('sessions', []))} sessions")
    r["fases"] = " · ".join(resum)
    return r


def resoldre(dades):
    r = _resoldre_per_fases(dades)
    r["versio"] = VERSIO_MOTOR
    # Guàrdies (després de col·locar les classes): de les hores no lectives que queden a cada docent
    try:
        from guardies import assigna_guardies
        r["guardies"] = assigna_guardies(dades, r.get("sessions", []))
    except Exception as e:
        r["guardies"] = {"guardies": [], "resum": {}, "missatge": "Error de guàrdies: " + str(e)}
    if r.get("estadistiques") is not None:
        r["estadistiques"]["fases"] = r.get("fases")
    r["auditoria"] = auditoria(r, dades)
    if r["auditoria"]:
        r["complet"] = False
        r["missatge"] = "ERROR D'AUDITORIA: el resultat trenca regles bàsiques. " + r.get("missatge", "")
    return r
