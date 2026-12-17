import { redirect } from "next/navigation";
import { safeReturnPath } from "@/lib/oidc";

export const dynamic = "force-dynamic";

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.returnTo, "/");
  redirect(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
}
