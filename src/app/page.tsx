import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Welcome } from "@/components/welcome";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return <Welcome />;
}
