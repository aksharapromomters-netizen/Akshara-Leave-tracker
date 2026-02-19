import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { Check, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface Props {
  onAction: () => void;
}

interface RequestWithEmail {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  leave_type: string;
  status: string;
  created_at: string;
  rejection_reason?: string | null;
  email?: string;
}

export function LeaveRequests({ onAction }: Props) {
  const [requests, setRequests] = useState<RequestWithEmail[]>([]);
  const [rejectTarget, setRejectTarget] = useState<RequestWithEmail | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const fetchRequests = async () => {
    const { data: reqs } = await supabase
      .from("leave_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (!reqs) return;

    const userIds = [...new Set(reqs.map((r) => r.user_id))];
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, email")
      .in("user_id", userIds);

    const emailMap = new Map(roles?.map((r) => [r.user_id, r.email]) ?? []);

    setRequests(
      reqs.map((r) => ({ ...r, email: emailMap.get(r.user_id) ?? "Unknown" }))
    );
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (request: RequestWithEmail) => {
    const { error } = await supabase
      .from("leave_requests")
      .update({ status: "approved" })
      .eq("id", request.id);

    if (error) {
      toast({ title: "Failed to update request", variant: "destructive" });
      return;
    }

    const days =
      request.leave_type === "flexi"
        ? 1
        : differenceInCalendarDays(
            parseISO(request.end_date),
            parseISO(request.start_date)
          ) + 1;

    const { data: bal } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("user_id", request.user_id)
      .eq("year", 2026)
      .maybeSingle();

    if (bal) {
      if (request.leave_type === "flexi") {
        await supabase
          .from("leave_balances")
          .update({ flexi_used: bal.flexi_used + days })
          .eq("id", bal.id);
      } else {
        await supabase
          .from("leave_balances")
          .update({ general_used: bal.general_used + days })
          .eq("id", bal.id);
      }
    }

    toast({ title: "Leave approved" });
    fetchRequests();
    onAction();
  };

  const handleReject = async () => {
    if (!rejectTarget) return;

    const { error } = await supabase
      .from("leave_requests")
      .update({
        status: "rejected",
        rejection_reason: rejectionReason.trim() || null,
      } as unknown as Record<string, unknown>)
      .eq("id", rejectTarget.id);

    if (error) {
      toast({ title: "Failed to reject request", variant: "destructive" });
      return;
    }

    toast({ title: "Leave rejected" });
    setRejectTarget(null);
    setRejectionReason("");
    fetchRequests();
    onAction();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leave Requests</CardTitle>
      </CardHeader>
      <CardContent>
        {requests.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">No requests</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-sm">{r.email}</TableCell>
                  <TableCell className="capitalize">{r.leave_type}</TableCell>
                  <TableCell>
                    {format(parseISO(r.start_date), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell>
                    {format(parseISO(r.end_date), "dd MMM yyyy")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        r.status === "approved"
                          ? "default"
                          : r.status === "rejected"
                          ? "destructive"
                          : "secondary"
                      }
                      className="capitalize"
                    >
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {r.status === "pending" && (
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleApprove(r)}
                        >
                          <Check className="h-4 w-4 text-accent-foreground" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setRejectTarget(r);
                            setRejectionReason("");
                          }}
                        >
                          <X className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                    {r.status === "rejected" && r.rejection_reason && (
                        <span className="text-xs text-muted-foreground">
                          Reason: {r.rejection_reason}
                        </span>
                      )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Reason for rejection (optional)</Label>
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter reason..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject}>
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
