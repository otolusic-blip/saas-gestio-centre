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
        membershipId: { label: "Centre", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");
        const membershipId = String(credentials?.membershipId || "");

        if (!email || !password) return null;

        const compte = await prisma.compteUsuari.findUnique({
          where: { email },
          include: {
            membresies: {
              where: { actiu: true },
              include: { centre: true },
            },
          },
        });

        if (!compte?.password) {
          return null;
        }

        const esValida = await bcrypt.compare(password, compte.password);
        if (!esValida) return null;

        const membresia = membershipId
          ? compte.membresies.find((item) => item.id === membershipId)
          : compte.membresies.length === 1
            ? compte.membresies[0]
            : null;

        if (!membresia) return null;

        return {
          id: compte.id,
          membershipId: membresia.id,
          email: compte.email,
          name: membresia.nom,
          tipus: membresia.tipus,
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
        token.membershipId = String(u.membershipId);
        token.tipus = String(u.tipus);
        token.nivellDocent =
          typeof u.nivellDocent === "string" ? u.nivellDocent : null;
        token.centreId = String(u.centreId);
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