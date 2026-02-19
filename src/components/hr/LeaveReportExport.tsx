import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Download } from "lucide-react";
import { format, parseISO } from "date-fns";

interface EmployeeOption {
  user_id: string | null;
  email: string;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function LeaveReportExport() {
  const [month, setMonth] = useState<string>("");
  const [year] = useState(2026);
  const [employeeId, setEmployeeId] = useState<string>("all");
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    supabase.from("user_roles").select("user_id, email").then(({ data }) => {
      if (data) setEmployees(data);
    });
  }, []);

  const handleExport = async () => {
    if (!month) {
      toast({ title: "Please select a month", variant: "destructive" });
      return;
    }

    setExporting(true);

    try {
      const monthIndex = MONTHS.indexOf(month);
      const startDate = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
      const endMonth = monthIndex === 11 ? 1 : monthIndex + 2;
      const endYear = monthIndex === 11 ? year + 1 : year;
      const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

      let query = supabase
        .from("leave_requests")
        .select("*")
        .gte("start_date", startDate)
        .lt("start_date", endDate)
        .order("start_date", { ascending: true });

      if (employeeId !== "all") {
        query = query.eq("user_id", employeeId);
      }

      const { data: requests, error } = await query;
      if (error) throw error;

      if (!requests || requests.length === 0) {
        toast({ title: "No leave records found for this period" });
        setExporting(false);
        return;
      }

      const userIds = [...new Set(requests.map((r) => r.user_id))];
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, email")
        .in("user_id", userIds);

      const emailMap = new Map(roles?.map((r) => [r.user_id, r.email]) ?? []);

      const csvRows = [
        ["Employee", "Leave Type", "From", "To", "Days", "Status", "Applied On", "Rejection Reason"].join(","),
        ...requests.map((r) => {
          const days =
            r.leave_type === "flexi"
              ? 1
              : Math.abs(
                  Math.ceil(
                    (new Date(r.end_date).getTime() - new Date(r.start_date).getTime()) /
                      (1000 * 60 * 60 * 24)
                  )
                ) + 1;

          return [
            emailMap.get(r.user_id) ?? "Unknown",
            r.leave_type,
            format(parseISO(r.start_date), "dd MMM yyyy"),
            format(parseISO(r.end_date), "dd MMM yyyy"),
            days,
            r.status,
            format(parseISO(r.created_at), "dd MMM yyyy"),
            (r as unknown as Record<string, unknown>).rejection_reason ?? "",
          ]
            .map((v) => `"${v}"`)
            .join(",");
        }),
      ];

      const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `leave-report-${month}-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast({ title: "Report exported successfully" });
    } catch {
      toast({ title: "Failed to export report", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export Leave Report</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <Label>Month</Label>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger>
                <SelectValue placeholder="Select month" />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-56">
            <Label>Employee</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger>
                <SelectValue placeholder="All employees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Employees</SelectItem>
                {employees
                  .filter((e) => e.user_id)
                  .map((e) => (
                    <SelectItem key={e.user_id!} value={e.user_id!}>
                      {e.email}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleExport} disabled={exporting}>
            <Download className="mr-1 h-4 w-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
