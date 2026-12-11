import { redirect } from "next/navigation";

// La secció s'obre sempre a la gestió de projectes.
export default function ProjectesPage() {
  redirect("/quaderns-personals");
}
