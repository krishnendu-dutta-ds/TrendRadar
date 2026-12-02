import ExcelJS from "exceljs";

import { csvEscape, handleRouteError, jsonError } from "@/lib/api";
import { getApiUser, unauthorized } from "@/lib/auth";
import { DATA_RETENTION_DAYS, dataRetentionCutoff, dateKeyDaysAgo, utcDateKey } from "@/lib/store/dates";
import { getStore } from "@/lib/store";
import { isSupportedGeo, DEFAULT_GEO } from "@/lib/countries";
import { statusLabel } from "@/lib/trend-analysis";

export const runtime = "nodejs";

const DAY_MS = 24 * 60 * 60 * 1000;

function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function safeCsvCell(value: unknown): string {
  if (typeof value === "string" && /^\s*[=+\-@]/.test(value)) {
    return csvEscape(`'${value}`);
  }
  return csvEscape(value);
}

const HEADERS = [
  "Observed at",
  "Keyword",
  "Country",
  "Geo",
  "Rank",
  "Approx traffic (source)",
  "Rank index (derived)",
  "Growth % (derived)",
  "Category (current)",
  "Trend status (current)",
  "Provider",
];

export async function GET(request: Request) {
  try {
    const user = await getApiUser(request);
    if (!user) return unauthorized();

    const url = new URL(request.url);
    const geoParam = (url.searchParams.get("geo") ?? DEFAULT_GEO).toUpperCase();
    if (!isSupportedGeo(geoParam)) return jsonError("Select a supported country to export.", 400);

    const today = utcDateKey();
    const from = url.searchParams.get("from") ?? dateKeyDaysAgo(DATA_RETENTION_DAYS - 1);
    const to = url.searchParams.get("to") ?? today;
    const format = url.searchParams.get("format") ?? "csv";
    if (format !== "csv" && format !== "xlsx") return jsonError("Format must be csv or xlsx.", 400);
    if (!isDateKey(from) || !isDateKey(to)) return jsonError("Choose valid start and end dates.", 400);

    const fromTime = new Date(`${from}T00:00:00.000Z`).getTime();
    const toTime = new Date(`${to}T23:59:59.999Z`).getTime();
    const minimumDate = dateKeyDaysAgo(DATA_RETENTION_DAYS - 1);
    if (from > to) return jsonError("Start date must be on or before the end date.", 400);
    if (from < minimumDate || fromTime < dataRetentionCutoff().getTime()) {
      return jsonError(`Exports are limited to the last ${DATA_RETENTION_DAYS} days.`, 400);
    }
    if (to > today) return jsonError("End date cannot be in the future.", 400);
    if ((toTime - fromTime) / DAY_MS >= DATA_RETENTION_DAYS) {
      return jsonError(`Choose a date range of ${DATA_RETENTION_DAYS} days or less.`, 400);
    }

    const store = getStore();
    await store.pruneHistoricalData(dataRetentionCutoff().toISOString());
    const { items } = await store.listTrends({
      geo: geoParam,
      since: new Date(fromTime).toISOString(),
      sort: "recent",
      limit: 600,
    });

    const rows = items.flatMap((trend) =>
      trend.snapshots
        .filter((point) => {
          const observedAt = new Date(point.at).getTime();
          return observedAt >= fromTime && observedAt <= toTime;
        })
        .map((point) => [
          point.at,
          trend.query,
          trend.country,
          trend.geo,
          point.rank,
          point.approxTraffic,
          point.rankIndex,
          point.growthPct === null ? null : Math.round(point.growthPct * 10) / 10,
          trend.category,
          statusLabel(trend.status),
          trend.providerLabel,
        ]),
    ).sort((a, b) => String(b[0]).localeCompare(String(a[0])) || Number(a[4]) - Number(b[4]));

    const filename = `trendradar-${geoParam}-${from}-to-${to}`;
    if (format === "csv") {
      const csv = [
        HEADERS.map(safeCsvCell).join(","),
        ...rows.map((row) => row.map(safeCsvCell).join(",")),
      ].join("\r\n");
      return new Response(`\uFEFF${csv}`, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}.csv"`,
          "Cache-Control": "no-store",
          "X-Exported-Records": String(rows.length),
        },
      });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "TrendRadar";
    workbook.created = new Date();
    const worksheet = workbook.addWorksheet("Trend observations");
    worksheet.addRow(HEADERS);
    worksheet.addRows(rows);
    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.autoFilter = { from: "A1", to: "K1" };
    worksheet.columns.forEach((column, index) => {
      column.width = [24, 34, 20, 8, 10, 24, 22, 20, 20, 24, 22][index] ?? 18;
    });
    const buffer = await workbook.xlsx.writeBuffer();
    return new Response(Buffer.from(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
        "Cache-Control": "no-store",
        "X-Exported-Records": String(rows.length),
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
