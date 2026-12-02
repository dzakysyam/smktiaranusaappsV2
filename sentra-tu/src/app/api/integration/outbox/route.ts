import { NextRequest } from "next/server";
import * as oidc from "openid-client";
import { oidcConfig } from "@/lib/auth";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { deliverReport } from "@/lib/report-delivery";
import { signServiceJwt } from "@/lib/service-jwt";
import { flushOutbox, isTuHeadRole, DomainError } from "@/lib/workflow";

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    if (user.role !== "tu_staff" && !isTuHeadRole(user.role)) {
      throw new DomainError(403, "Akses ditolak");
    }
    const url = process.env.HUMANIS_REPORT_URL;
    const servicePrivateKey = process.env.SERVICE_PRIVATE_KEY_PEM;
    const issuer = process.env.OIDC_ISSUER;
    const audience = process.env.OIDC_SERVICE_AUDIENCE || "smk-tiara-nusa-services";

    if (!url || (!servicePrivateKey && !process.env.OIDC_CLIENT_SECRET)) {
      throw new DomainError(503, "Pengiriman laporan belum dikonfigurasi");
    }

    const allowLocalhostHttp =
      process.env.NODE_ENV !== "production" &&
      process.env.INTEGRATION_ALLOW_LOCALHOST_HTTP === "true";

    await flushOutbox(store, async (payload, eventId) => {
      const token = servicePrivateKey && issuer
        ? await signServiceJwt({
            privateKeyPem: servicePrivateKey,
            issuer,
            subject: "sentra-tu",
            audience,
            scope: "reports:submit",
          })
        : (await oidc.clientCredentialsGrant(await oidcConfig(), { scope: "reports:submit" }))
            .access_token;

      await deliverReport(payload, eventId, { url, token, allowLocalhostHttp });
    });

    return { ok: true };
  });
}
