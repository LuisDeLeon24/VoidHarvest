import { CkanConnector, CKAN_PORTALS } from "@/lib/connectors";
import {
  fetchIneAgronomy,
  fetchSenacytAgronomy,
} from "@/lib/services/agronomy-feed";
import type { CkanPackage, CkanPortal } from "@/types";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

function isPortal(value: string | null): value is CkanPortal {
  return value === "senacyt" || value === "ine";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const portalParam = searchParams.get("portal");

  if (!isPortal(portalParam)) {
    return Response.json(
      {
        ok: false,
        error: `Unknown portal. Use one of: ${Object.keys(CKAN_PORTALS).join(", ")}`,
      },
      { status: 400 },
    );
  }

  const query = searchParams.get("q") ?? "";
  const rows = Math.min(
    Math.max(Number(searchParams.get("rows") ?? 12) || 12, 1),
    50,
  );
  const all = searchParams.get("all") === "1";
  const resourceId = searchParams.get("resource");

  if (resourceId) {
    const limit = Math.min(
      Math.max(Number(searchParams.get("limit") ?? 10) || 10, 1),
      50,
    );

    try {
      const result = await CkanConnector.forPortal(portalParam).datastoreSearch(
        resourceId,
        { limit },
      );
      return Response.json({
        ok: true,
        portal: portalParam,
        resource: resourceId,
        fields: result.fields,
        total: result.total,
        data: result.records,
      });
    } catch (error) {
      return Response.json(
        { ok: false, error: message(error) },
        { status: 502 },
      );
    }
  }

  try {
    let packages: CkanPackage[];
    if (all || query) {
      packages = (
        await CkanConnector.forPortal(portalParam).searchPackages(query, rows)
      ).results;
    } else if (portalParam === "senacyt") {
      packages = await fetchSenacytAgronomy(rows);
    } else {
      packages = await fetchIneAgronomy();
    }

    return Response.json({
      ok: true,
      portal: portalParam,
      filtered: !all && !query,
      count: packages.length,
      data: packages,
    });
  } catch (error) {
    return Response.json({ ok: false, error: message(error) }, { status: 502 });
  }
}
