import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

interface Props {
  holidays: Tables<"holidays">[];
}

export function HolidayCalendar({ holidays }: Props) {
  const fixed = holidays.filter((h) => h.type === "fixed");
  const flexi = holidays.filter((h) => h.type === "flexi");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fixed Holidays (6)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {fixed.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <span className="text-sm font-medium">{h.name}</span>
              <Badge variant="secondary">
                {format(parseISO(h.date), "dd MMM yyyy")}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Flexi Holidays (Choose 2)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {flexi.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <span className="text-sm font-medium">{h.name}</span>
              <Badge variant="outline">
                {format(parseISO(h.date), "dd MMM yyyy")}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
