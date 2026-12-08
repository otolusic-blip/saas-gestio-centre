import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      membershipId?: string;
      contextType?: string;
      personalWorkspaceId?: string;
      personalStaffId?: string;
      tipus: string;
      nivellDocent?: string | null;
      centreId?: string;
      centreNom?: string;
      cursActiu?: string;
      hasGestio?: boolean;
      hasDrive?: boolean;
      hasHoraris?: boolean;
      hasGestion?: boolean;
      hasHorarios?: boolean;
      opcionsGestio?: Record<string, boolean>;
    } & DefaultSession["user"];
  }

  interface User {
    membershipId?: string;
    contextType: string;
    personalWorkspaceId?: string;
    personalStaffId?: string;
    tipus: string;
    nivellDocent?: string | null;
    centreId?: string;
    centreNom: string;
    cursActiu: string;
    hasGestion: boolean;
    hasHorarios: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    membershipId?: string;
    contextType?: string;
    personalWorkspaceId?: string;
    personalStaffId?: string;
    tipus?: string;
    nivellDocent?: string | null;
    centreId?: string;
    centreNom?: string;
    cursActiu?: string;
    hasGestion?: boolean;
    hasHorarios?: boolean;
  }
}
