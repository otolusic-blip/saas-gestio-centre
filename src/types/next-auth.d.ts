import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      rol: string;
      centreId: string;
      centreNom?: string;
      cursActiu?: string;
      hasGestio?: boolean;
      hasDrive?: boolean;
      hasHoraris?: boolean;
      opcionsGestio?: Record<string, boolean>;
    } & DefaultSession["user"];
  }

  interface User {
    rol: string;
    centreId: string;
  }
}
