import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format, parseISO } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

interface Props {
  requests: Tables<"leave_requests">[];
}

const statusVariant = (status: string) => {
  if (status === "approved") return "default";
  if (status === "rejected") return "destructive";
  return "secondary";
};

export function LeaveHistory({ requests }: Props) {
  if (requests.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No leave requests yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leave History</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applied</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="capitalize">{r.leave_type}</TableCell>
                <TableCell>{format(parseISO(r.start_date), "dd MMM yyyy")}</TableCell>
                <TableCell>{format(parseISO(r.end_date), "dd MMM yyyy")}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Badge variant={statusVariant(r.status)} className="capitalize w-fit">
                      {r.status}
                    </Badge>
                    {r.status === "rejected" &&
                      (r as unknown as Record<string, string>).rejection_reason && (
                        <span className="text-xs text-muted-foreground">
                          {(r as unknown as Record<string, string>).rejection_reason}
                        </span>
                      )}
                  </div>
                </TableCell>
                <TableCell>{format(parseISO(r.created_at), "dd MMM yyyy")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
