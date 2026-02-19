import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Calendar, User, Clock, CheckCircle2, XCircle } from "lucide-react";
import { format, parseISO, isSameMonth, isSameYear, getMonth, getYear } from "date-fns";

export default function EmployeeAnalytics() {
    const { employeeId } = useParams();
    const navigate = useNavigate();
    const now = new Date();

    // 1. Fetch Basic Info & Balances
    const { data: employee, isLoading: isProfileLoading } = useQuery({
        queryKey: ["employee", employeeId],
        queryFn: async () => {
            // We reuse the existing powerful RPC
            const { data, error } = await supabase.rpc("get_employee_balances");
            if (error) throw error;
            return data.find((e: any) => e.user_id === employeeId);
        },
    });

    // 2. Fetch Full History
    const { data: history, isLoading: isHistoryLoading } = useQuery({
        queryKey: ["employee-analytics-history", employeeId],
        queryFn: async () => {
            const { data, error } = await supabase.rpc("get_employee_leave_history", {
                target_user_id: employeeId
            });
            if (error) throw error;
            return data;
        },
        enabled: !!employeeId
    });

    if (isProfileLoading || isHistoryLoading) {
        return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
    }

    if (!employee) return <div>Employee not found</div>;

    // --- CALCULATIONS ---

    // Filter Approved Only for Stats
    const approvedLeaves = history?.filter((l: any) => l.status === 'approved') || [];

    // 1. Leaves This Month
    const leavesThisMonth = approvedLeaves.filter((l: any) =>
        isSameMonth(parseISO(l.start_date), now) && isSameYear(parseISO(l.start_date), now)
    ).reduce((acc: number, val: any) => acc + val.days_count, 0);

    // 2. Leaves This Year
    const leavesThisYear = approvedLeaves.filter((l: any) =>
        isSameYear(parseISO(l.start_date), now)
    ).reduce((acc: number, val: any) => acc + val.days_count, 0);

    // 3. Pending Requests
    const pendingCount = history?.filter((l: any) => l.status === 'pending').length || 0;

    // 4. Group by Month for Table
    // Structure: { "2023-10": { name: "October 2023", general: 2, flexi: 1 } }
    const monthlyStats: Record<string, { name: string, general: number, flexi: number }> = {};

    approvedLeaves.forEach((leave: any) => {
        const date = parseISO(leave.start_date);
        const key = format(date, "yyyy-MM");
        const name = format(date, "MMMM yyyy");

        if (!monthlyStats[key]) {
            monthlyStats[key] = { name, general: 0, flexi: 0 };
        }

        if (leave.leave_type === 'general') monthlyStats[key].general += leave.days_count;
        if (leave.leave_type === 'flexi') monthlyStats[key].flexi += leave.days_count;
    });

    // Sort months descending
    const sortedMonths = Object.keys(monthlyStats).sort().reverse();


    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate("/hr/employees")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Analytics: {employee.email}</h1>
                    <p className="text-muted-foreground">Detailed leave analysis and attendance metrics.</p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Leaves This Month</CardTitle>
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{leavesThisMonth}</div>
                        <p className="text-xs text-muted-foreground">Days in {format(now, "MMMM")}</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Leaves This Year</CardTitle>
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{leavesThisYear}</div>
                        <p className="text-xs text-muted-foreground">Total approved days</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Yearly Usage</CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-sm font-medium">General: {employee.general_used} / {employee.general_leave}</div>
                        <div className="text-sm font-medium mt-1">Flexi: {employee.flexi_used} / {employee.flexi_leave}</div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
                        <Clock className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{pendingCount}</div>
                        <p className="text-xs text-muted-foreground">Awaiting approval</p>
                    </CardContent>
                </Card>
            </div>

            {/* Monthly Breakdown Table */}
            <Card className="mt-6">
                <CardHeader>
                    <CardTitle>Monthly Breakdown</CardTitle>
                    <CardDescription>Approved leave days grouped by month.</CardDescription>
                </CardHeader>
                <CardContent>
                    {!sortedMonths.length ? (
                        <div className="text-center py-8 text-muted-foreground">No approved leave data available.</div>
                    ) : (
                        <div className="rounded-md border">
                            <div className="grid grid-cols-3 bg-muted p-3 font-medium text-sm">
                                <div>Month</div>
                                <div className="text-center">General Leaves</div>
                                <div className="text-center">Flexi Leaves</div>
                            </div>
                            {sortedMonths.map(key => {
                                const m = monthlyStats[key];
                                return (
                                    <div key={key} className="grid grid-cols-3 p-3 border-t text-sm hover:bg-muted/50">
                                        <div className="font-medium">{m.name}</div>
                                        <div className="text-center">{m.general}</div>
                                        <div className="text-center">{m.flexi}</div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
