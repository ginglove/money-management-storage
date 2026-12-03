import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user && !user.isGuest) redirect("/dashboard");
  return <AuthForm mode="register" guestName={user?.isGuest ? user.name : null} />;
}
