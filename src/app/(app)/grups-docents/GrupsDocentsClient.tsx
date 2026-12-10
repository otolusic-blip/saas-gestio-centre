"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getGroupPricing } from "@/lib/group-pricing";
import {
  convidarDocentsGrupAction,
  crearGrupDocentsAction,
} from "./actions";

interface GroupSummary {
  id: string;
  nom: string;
  membres: { compte: { email: string } }[];
  invitacions: { id: string; email: string; expiresAt: string }[];
}

interface InviteLink {
  email: string;
  url: string;
}

interface InviteLinkGroup {
  nom: string;
  invitacions: InviteLink[];
}

export default function GrupsDocentsClient({ groups }: { groups: GroupSummary[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [savingGroupId, setSavingGroupId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviteLinks, setInviteLinks] = useState<Record<string, InviteLinkGroup>>({});

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreating(true);
    const form = event.currentTarget;
    try {
      const result = await crearGrupDocentsAction(new FormData(form));
      if ("error" in result) {
        setError(result.error || "No s'ha pogut crear el grup.");
        return;
      }
      const invitacions = result.invitacions.map(({ email, token }) => ({
        email,
        url: `${window.location.origin}/grups-docents/invitacio?token=${token}`,
      }));
      setInviteLinks((current) => ({
        ...current,
        [result.grup.id]: { nom: result.grup.nom, invitacions },
      }));
      form.reset();
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'ha pogut crear el grup.");
    } finally {
      setCreating(false);
    }
  }

  async function inviteTeachers(event: FormEvent<HTMLFormElement>, grupId: string) {
    event.preventDefault();
    setError(null);
    setSavingGroupId(grupId);
    const form = event.currentTarget;
    try {
      const formData = new FormData(form);
      formData.set("grupId", grupId);
      const result = await convidarDocentsGrupAction(formData);
      if ("error" in result) {
        setError(result.error || "No s'han pogut crear les invitacions.");
        return;
      }
      const invitacions = result.invitacions.map(({ email, token }) => ({
        email,
        url: `${window.location.origin}/grups-docents/invitacio?token=${token}`,
      }));
      setInviteLinks((current) => ({
        ...current,
        [grupId]: {
          nom: groups.find((group) => group.id === grupId)?.nom || "grup",
          invitacions,
        },
      }));
      form.reset();
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'han pogut crear les invitacions.");
    } finally {
      setSavingGroupId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Grups de docents</h1>
        <p className="mt-1 text-sm text-slate-600">
          Crea un espai de treball Premium compartit amb agenda i avaluacions en codocència.
        </p>
      </header>

      <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-950">
        <h2 className="font-semibold">Descompte Premium per docent</h2>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>De 2 a 5 docents: 10% de descompte.</li>
          <li>De 6 a 15 docents: 20% de descompte.</li>
          <li>Més de 15 docents: cal contractar l&apos;opció de centre.</li>
        </ul>
        <p className="mt-2 text-xs text-blue-800">
          Es compten els membres i les invitacions vigents. El pagament en línia encara no està connectat.
        </p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Crear grup Premium</h2>
        <form onSubmit={createGroup} className="mt-4 grid gap-3">
          <label className="text-sm font-medium text-slate-700">
            Nom del grup
            <input name="nom" required maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Correus dels docents (separats per comes, punt i coma o línies)
            <textarea name="emails" required rows={4} placeholder="docent1@example.cat, docent2@example.cat" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <p className="text-xs text-slate-500">El grup comença amb tu i pot tenir fins a 15 docents. Les invitacions caduquen al cap de 7 dies.</p>
          <button type="submit" disabled={creating} className="w-fit rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {creating ? "Creant..." : "Crear grup i invitacions"}
          </button>
        </form>
      </section>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {Object.entries(inviteLinks).map(([groupId, linkGroup]) => {
        return (
          <section key={groupId} className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
            <h2 className="font-semibold">Invitacions per a «{linkGroup.nom}»</h2>
            <p className="mt-1">Comparteix cada enllaç amb el docent corresponent; no hi ha enviament automàtic de correus.</p>
            <p className="mt-1">Per entrar a l&apos;espai nou, tanca la sessió i torna a iniciar-la seleccionant el grup.</p>
            <ul className="mt-3 space-y-3">
              {linkGroup.invitacions.map(({ email, url }) => (
                <li key={`${email}-${url}`} className="break-all">
                  <span className="font-medium">{email}</span>
                  <br />
                  <a className="underline" href={url}>
                    {url}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Els teus grups</h2>
        {groups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">Encara no has creat cap grup.</p>
        ) : (
          groups.map((group) => {
            const memberCount = group.membres.length + group.invitacions.length;
            const pricing = getGroupPricing(memberCount);
            return (
              <article key={group.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{group.nom}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {group.membres.length} membres actius · {group.invitacions.length} invitacions pendents
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {pricing.requiresCentrePlan ? "Pla de centre" : `${pricing.discountPercent}% de descompte`}
                  </span>
                </div>
                {group.invitacions.length > 0 && (
                  <p className="mt-3 text-xs text-slate-500">
                    Invitacions pendents: {group.invitacions.map((invite) => invite.email).join(", ")}
                  </p>
                )}
                <form onSubmit={(event) => inviteTeachers(event, group.id)} className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <label className="text-xs font-medium text-slate-700">
                    Convidar més docents
                    <textarea name="emails" required rows={2} placeholder="docent@example.cat" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </label>
                  <button type="submit" disabled={savingGroupId === group.id} className="self-end rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                    {savingGroupId === group.id ? "Preparant..." : "Generar invitació"}
                  </button>
                </form>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
