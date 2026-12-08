import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credencials",
      credentials: {
        email: { label: "Correu", type: "email" },
        password: { label: "Contrasenya", type: "password" },
        contextId: { label: "Espai", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");
        const contextId = String(credentials?.contextId || "");

        if (!email || !password) return null;

        const compte = await prisma.compteUsuari.findUnique({
          where: { email },
          include: {
            membresies: {
              where: { actiu: true },
              include: { centre: true },
            },
            espaiPersonal: true,
            personalAplicacio: true,
          },
        });

        if (!compte?.password) {
          return null;
        }

        const esValida = await bcrypt.compare(password, compte.password);
        if (!esValida) return null;

        const contextes = [
          ...compte.membresies.map((membresia) => ({
            id: membresia.id,
            tipus: "CENTRE" as const,
            nom: membresia.nom,
            membre: membresia,
          })),
          ...(compte.espaiPersonal
            ? [
                {
                  id: `personal:${compte.espaiPersonal.id}`,
                  tipus: "PERSONAL" as const,
                  nom: compte.espaiPersonal.nom,
                  membre: undefined,
                },
              ]
            : []),
          ...(compte.personalAplicacio?.actiu
            ? [
                {
                  id: `plataforma:${compte.personalAplicacio.id}`,
                  tipus: "PLATAFORMA" as const,
                  nom: "Administració de l'aplicació",
                  membre: undefined,
                },
              ]
            : []),
        ];

        const context = contextId
          ? contextes.find((item) => item.id === contextId)
          : contextes.length === 1
            ? contextes[0]
            : null;
        if (!context) return null;

        if (context.tipus === "PERSONAL") {
          return {
            id: compte.id,
            email: compte.email,
            name: context.nom,
            tipus: "DOCENT",
            contextType: context.tipus,
            personalWorkspaceId: context.id.slice("personal:".length),
            centreNom: context.nom,
            cursActiu: "",
            hasGestion: true,
            hasHorarios: true,
          };
        }

        if (context.tipus === "PLATAFORMA") {
          return {
            id: compte.id,
            email: compte.email,
            name: context.nom,
            tipus: "PERSONAL_APP",
            contextType: context.tipus,
            personalStaffId: context.id.slice("plataforma:".length),
            centreNom: context.nom,
            cursActiu: "",
            hasGestion: false,
            hasHorarios: false,
          };
        }

        const membresia = context.membre;
        return {
          id: compte.id,
          membershipId: membresia.id,
          email: compte.email,
          name: membresia.nom,
          tipus: membresia.tipus,
          contextType: context.tipus,
          nivellDocent: membresia.nivellDocent,
          centreId: membresia.centreId,
          centreNom: membresia.centre.nom,
          cursActiu: membresia.centre.cursActiu,
          hasGestion: membresia.centre.hasGestio,
          hasHorarios: membresia.centre.hasHoraris,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as unknown as Record<string, unknown>;
        token.id = String(u.id);
        token.membershipId = String(u.membershipId || "");
        token.contextType = String(u.contextType);
        token.personalWorkspaceId = String(u.personalWorkspaceId || "");
        token.personalStaffId = String(u.personalStaffId || "");
        token.tipus = String(u.tipus);
        token.nivellDocent =
          typeof u.nivellDocent === "string" ? u.nivellDocent : null;
        token.centreId = String(u.centreId || "");
        token.centreNom = String(u.centreNom);
        token.cursActiu = String(u.cursActiu);
        token.hasGestion = Boolean(u.hasGestion);
        token.hasHorarios = Boolean(u.hasHorarios);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const s = session.user as unknown as Record<string, unknown>;
        s.id = token.id;
        s.membershipId = token.membershipId;
        s.contextType = token.contextType;
        s.personalWorkspaceId = token.personalWorkspaceId;
        s.personalStaffId = token.personalStaffId;
        s.tipus = token.tipus;
        s.nivellDocent = token.nivellDocent;
        s.centreId = token.centreId;
        s.centreNom = token.centreNom;
        s.cursActiu = token.cursActiu;
        s.hasGestion = token.hasGestion;
        s.hasHorarios = token.hasHorarios;
      }
      return session;
    },
  },
});