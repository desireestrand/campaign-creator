import type { Metadata } from "next";
import AdminSetupForm from "@/components/auth/AdminSetupForm";

export const metadata: Metadata = { title: "Konfigurera superadmin · Flöda" };

export default function AdminSetupPage() {
  return <AdminSetupForm />;
}