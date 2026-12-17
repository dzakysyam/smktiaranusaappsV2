import { RiasecLanding } from "@/components/riasec-landing";
import { isBkStaff } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, sp] = await Promise.all([getSession(), searchParams]);
  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  return (
    <RiasecLanding
      isSignedIn={Boolean(session)}
      isStaff={Boolean(session && isBkStaff(session.role))}
      userName={session?.name}
      errorCode={sp.error}
      humanisPortalUrl={humanisPortalUrl}
    />
  );
}
