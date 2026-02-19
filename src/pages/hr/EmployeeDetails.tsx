import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Calendar, User, Mail } from "lucide-react";
import { format, parseISO, getMonth, getYear } from "date-fns";

export default function EmployeeDetails() {
    const { employeeId } = useParams();
    const navigate = useNavigate();

    // 1. Fetch Employee Profile & Balance (Reusing existing secure RPC)
    const { data: employee, isLoading: isProfileLoading } = useQuery({
        queryKey: ["employee", employeeId],
        queryFn: async () => {
            const { data, error } = await supabase.rpc("get_employee_balances");
            if (error) throw error;
            return data.find((e: any) => e.user_id === employeeId);
        },
    });

    // 2. Fetch Leave History (Reusing existing secure RPC)
    const { data: history, isLoading: isHistoryLoading } = useQuery({
        queryKey: ["employee-history", employeeId],
        queryFn: async () => {
            // We use get_admin_leave_requests because it securely joins names/emails 
            // and we can filter it client-side for this specific user.
            // Ideally we'd make a strictly filtered RPC, but this is safe and reuses tested code.
            const { data, error } = await supabase.rpc("get_admin_leave_requests");
            if (error) throw error;
            // Filter for this user and only APPROVED leaves count for attendance/salary
            return data.filter((req: any) => req.user_id === employeeId && req.status === "approved");
        },
    });

    if (isProfileLoading || isHistoryLoading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!employee) {
        return (
            <div className="p-8 text-center">
                <h2 className="text-xl font-bold text-red-500">Employee not found</h2>
                <Button variant="ghost" onClick={() => navigate("/hr/employees")} className="mt-4">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to List
                </Button>
            </div>
        );
    }

    // Group History by Month/Year for Salary View
    const groupedHistory = history?.reduce((acc: any, leave: any) => {
        const date = parseISO(leave.start_date);
        const key = format(date, "MMMM yyyy"); // e.g., "October 2023"

        if (!acc[key]) acc[key] = { leaves: [], totalDays: 0 };

        // Calculate days (Rough approximation for display, backend logic usually handles strict calc)
        // For visual history, simple difference is strictly okay? 
        // Better to rely on "leave_type" and count.
        // Let's just list them for now.
        acc[key].leaves.push(leave);

        // Simple day calc (inclusive)
        const start = new Date(leave.start_date);
        const end = new Date(leave.end_date);
        const diffTime = Math.abs(end.getTime() - start.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

        acc[key].totalDays += diffDays;

        return acc;
    }, {});

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate("/hr/employees")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Employee Details</h1>
                    <p className="text-muted-foreground">View profile, balances, and attendance history.</p>
                </div>
            </div>

            {/* Profile Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <User className="h-5 w-5 text-primary" />
                        {employee.email || "Unknown Email"}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-2">
                        <Badge variant="outline">{employee.role}</Badge>
                        <span className={employee.balance_status === "Active" ? "text-green-600" : "text-yellow-600"}>
                            • {employee.balance_status} Status
                        </span>
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg border bg-card text-card-foreground shadow-sm">
                        <h3 className="text-sm font-medium text-muted-foreground mb-1">General Leave</h3>
                        <div className="text-2xl font-bold">
                            {employee.general_leave != null
                                ? `${employee.general_used} / ${employee.general_leave}`
                                : "- / -"}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Used / Total</p>
                    </div>
                    <div className="p-4 rounded-lg border bg-card text-card-foreground shadow-sm">
                        <h3 className="text-sm font-medium text-muted-foreground mb-1">Flexi Leave</h3>
                        <div className="text-2xl font-bold">
                            {employee.flexi_leave != null
                                ? `${employee.flexi_used} / ${employee.flexi_leave}`
                                : "- / -"}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Used / Total</p>
                    </div>
                </CardContent>
            </Card>

            {/* Attendance History */}
            <h2 className="text-xl font-semibold mt-8 mb-4">Attendance History (Approved Leaves)</h2>

            {!groupedHistory || Object.keys(groupedHistory).length === 0 ? (
                <div className="text-center p-8 border rounded-lg bg-muted/20 text-muted-foreground">
                    No approved leave history found.
                </div>
            ) : (
                <div className="grid gap-6">
                    {Object.entries(groupedHistory).map(([month, data]: [string, any]) => (
                        <Card key={month}>
                            <CardHeader className="pb-2">
                                <div className="flex justify-between items-center">
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Calendar className="h-4 w-4" /> {month}
                                    </CardTitle>
                                    <Badge variant="secondary" className="px-3 py-1">
                                        {data.totalDays} Days Taken
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    {data.leaves.map((leave: any) => (
                                        <div key={leave.id} className="flex justify-between items-center text-sm p-2 rounded hover:bg-muted/50 transition-colors">
                                            <div className="flex flex-col">
                                                <span className="font-medium capitalize text-foreground">{leave.leave_type} Leave</span>
                                                <span className="text-xs text-muted-foreground">
                                                    Applied on {format(parseISO(leave.created_at), "MMM d, yyyy")}
                                                </span>
                                            </div>
                                            <div className="text-right">
                                                <span className="font-mono">
                                                    {format(parseISO(leave.start_date), "MMM d")} - {format(parseISO(leave.end_date), "MMM d")}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
