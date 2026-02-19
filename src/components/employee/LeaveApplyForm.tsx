import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { differenceInCalendarDays, parseISO, format, isWeekend, eachDayOfInterval } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

interface Props {
  balance: Tables<"leave_balances"> | null;
  holidays: Tables<"holidays">[];
  onSuccess: () => void;
}

export function LeaveApplyForm({ balance, holidays, onSuccess }: Props) {
  const { user } = useAuth();
  const [leaveType, setLeaveType] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flexiDate, setFlexiDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fixedDates = holidays
    .filter((h) => h.type === "fixed")
    .map((h) => h.date);

  const flexiHolidays = holidays.filter((h) => h.type === "flexi");
  const flexiDisabled = balance ? balance.flexi_used >= balance.flexi_leave : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !balance) return;

    setSubmitting(true);

    try {
      if (leaveType === "general") {
        if (!startDate || !endDate) {
          toast({ title: "Please select start and end dates", variant: "destructive" });
          return;
        }

        const start = parseISO(startDate);
        const end = parseISO(endDate);

        if (end < start) {
          toast({ title: "End date must be after start date", variant: "destructive" });
          return;
        }

        const allDays = eachDayOfInterval({ start, end });
        const weekendDay = allDays.find((d) => isWeekend(d));
        if (weekendDay) {
          toast({ title: "Leave range includes a weekend. Please exclude weekends.", variant: "destructive" });
          return;
        }

        const fixedConflict = allDays.find((d) => fixedDates.includes(format(d, "yyyy-MM-dd")));
        if (fixedConflict) {
          toast({ title: "This is a company fixed holiday.", variant: "destructive" });
          return;
        }

        // Check overlapping existing requests
        const { data: existing } = await supabase
          .from("leave_requests")
          .select("start_date, end_date")
          .eq("user_id", user.id)
          .in("status", ["pending", "approved"]);

        const overlap = existing?.find((ex) => {
          const exStart = parseISO(ex.start_date);
          const exEnd = parseISO(ex.end_date);
          return start <= exEnd && end >= exStart;
        });

        if (overlap) {
          toast({
            title: `Overlaps with existing leave (${format(parseISO(overlap.start_date), "dd MMM")} - ${format(parseISO(overlap.end_date), "dd MMM")})`,
            variant: "destructive",
          });
          return;
        }

        const days = differenceInCalendarDays(end, start) + 1;
        const remaining = balance.general_leave - balance.general_used;

        if (days > remaining) {
          toast({ title: `Insufficient general leave. ${remaining} days remaining.`, variant: "destructive" });
          return;
        }

        const { error } = await supabase.from("leave_requests").insert({
          user_id: user.id,
          start_date: startDate,
          end_date: endDate,
          leave_type: "general",
        });

        if (error) throw error;
      } else if (leaveType === "flexi") {
        if (!flexiDate) {
          toast({ title: "Please select a flexi holiday", variant: "destructive" });
          return;
        }

        if (flexiDisabled) {
          toast({ title: "You have used all flexi holidays.", variant: "destructive" });
          return;
        }

        const daysUntil = differenceInCalendarDays(parseISO(flexiDate), new Date());
        if (daysUntil < 7) {
          toast({ title: "Flexi leave must be applied at least 7 days in advance.", variant: "destructive" });
          return;
        }

        const { error } = await supabase.from("leave_requests").insert({
          user_id: user.id,
          start_date: flexiDate,
          end_date: flexiDate,
          leave_type: "flexi",
        });

        if (error) throw error;
      }

      toast({ title: "Leave request submitted successfully." });
      setStartDate("");
      setEndDate("");
      setFlexiDate("");
      setLeaveType("");
      onSuccess();
    } catch {
      toast({ title: "Failed to submit leave request.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Apply for Leave</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Leave Type</Label>
            <Select value={leaveType} onValueChange={setLeaveType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General Leave</SelectItem>
                <SelectItem value="flexi" disabled={flexiDisabled}>
                  Flexi Holiday {flexiDisabled ? "(exhausted)" : ""}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {leaveType === "general" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          )}

          {leaveType === "flexi" && (
            <div>
              <Label>Select Flexi Holiday</Label>
              <Select value={flexiDate} onValueChange={setFlexiDate}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a flexi holiday" />
                </SelectTrigger>
                <SelectContent>
                  {flexiHolidays.map((h) => (
                    <SelectItem key={h.id} value={h.date}>
                      {h.name} — {format(parseISO(h.date), "dd MMM yyyy")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {leaveType && (
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Request"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
