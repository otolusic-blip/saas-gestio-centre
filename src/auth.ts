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
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");

        if (!email || !password) return null;

        const usuari = await prisma.usuari.findUnique({
          where: { email },
          include: { centre: true },
        });

        if (!usuari || !usuari.actiu || !usuari.password) {
          return null;
        }

        const esValida = await bcrypt.compare(password, usuari.password);
        if (!esValida) return null;

        return {
          id: usuari.id,
          email: usuari.email,
          name: usuari.nom,
          tipus: usuari.tipus,
          nivellDocent: usuari.nivellDocent,
          centreId: usuari.centreId,
          centreNom: usuari.centre.nom,
          cursActiu: usuari.centre.cursActiu,
          hasGestion: usuari.centre.hasGestion,
          hasHorarios: usuari.centre.hasHorarios,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as Record<string, unknown>;
        token.id = u.id;
        token.tipus = u.tipus;
        token.nivellDocent = u.nivellDocent;
        token.centreId = u.centreId;
        token.centreNom = u.centreNom;
        token.cursActiu = u.cursActiu;
        token.hasGestion = u.hasGestion;
        token.hasHorarios = u.hasHorarios;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const s = session.user as unknown as Record<string, unknown>;
        s.id = token.id;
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