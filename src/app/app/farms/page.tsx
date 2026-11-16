import { redirect } from "next/navigation";

/** Multi-farm list retired: one farm per user in the UI mockup. */
export default function FarmsRedirectPage() {
  redirect("/app/farm");
}
