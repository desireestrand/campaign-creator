import VerifyAdminForm from "@/components/VerifyAdminForm";

export const metadata = { title: "Verifiera admin-e-post · Flöda" };

export default async function VerifyAdminPage({ searchParams }) {
  const { token: tokenParam } = await searchParams;
  const token = typeof tokenParam === "string" ? tokenParam : "";
  return <VerifyAdminForm token={token} />;
}
