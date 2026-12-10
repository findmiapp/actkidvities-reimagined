import { createHash } from "node:crypto";
import { familyContext } from "@/lib/family";

const privateHeaders = { "Cache-Control": "private, no-store" };

function calendarText(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

function foldLine(line: string) {
  const parts: string[] = [];
  let segment = "";
  let octets = 0;
  for (const character of line) {
    const width = Buffer.byteLength(character);
    if (octets + width > 75) {
      parts.push(segment);
      segment = " ";
      octets = 1;
    }
    segment += character;
    octets += width;
  }
  return [...parts, segment].join("\r\n");
}

export async function GET() {
  const context = await familyContext();
  if (!context?.user) {
    return new Response("Sign in to download your family calendar.", { status: 401, headers: privateHeaders });
  }

  const userId = context.user.id;
  const { data, error } = await context.client.from("family_items")
    .select("listing_slug,listing_title,planned_for,created_at")
    .eq("owner_id", userId).eq("kind", "planned")
    .order("planned_for").limit(500);
  if (error) {
    return new Response("The family calendar is temporarily unavailable.", { status: 503, headers: privateHeaders });
  }

  const entries = (data ?? []).flatMap((item) => {
    if (!item.planned_for || !/^\d{4}-\d{2}-\d{2}$/.test(item.planned_for)) return [];
    const uid = createHash("sha256").update(userId + "/" + item.listing_slug).digest("hex");
    const day = item.planned_for.replaceAll("-", "");
    const stamp = new Date(item.created_at).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    return [
      "BEGIN:VEVENT",
      "UID:" + uid + "@actkidvities-reimagined.vercel.app",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + day,
      "SUMMARY:" + calendarText(item.listing_title),
      "END:VEVENT",
    ];
  });

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Actkidvities Reimagined//Family Plans//EN",
    "CALSCALE:GREGORIAN",
    ...entries,
    "END:VCALENDAR",
  ];
  return new Response(lines.map(foldLine).join("\r\n") + "\r\n", {
    headers: {
      ...privateHeaders,
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="actkidvities-family-calendar.ics"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
