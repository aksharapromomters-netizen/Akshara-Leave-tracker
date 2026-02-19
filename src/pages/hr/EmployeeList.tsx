import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, BarChart3 } from "lucide-react";

export default function EmployeeList() {
    const navigate = useNavigate();
    const { data: employees, isLoading } = useQuery({
        queryKey: ["employees"],
        queryFn: async () => {
            const { data, error } = await supabase.rpc("get_employee_balances");
            if (error) throw error;
            return data;
        },
    });

    if (isLoading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Employees</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Email</TableHead>
                                <TableHead>Role</TableHead>
                                <TableHead className="text-center">General Leave (Used/Total)</TableHead>
                                <TableHead className="text-center">Flexi Leave (Used/Total)</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {employees?.map((emp: any) => {
                                // Data comes flat from RPC
                                // Handle null/undefined safely
                                const hasGeneral = emp.general_leave != null; // Checks null and undefined
                                const hasFlexi = emp.flexi_leave != null;

                                const generalDisplay = hasGeneral ? `${emp.general_used} / ${emp.general_leave}` : '- / -';
                                const flexiDisplay = hasFlexi ? `${emp.flexi_used} / ${emp.flexi_leave}` : '- / -';

                                // Prevent navigation if user_id is missing (Unsynced Invite)
                                const isClickable = !!emp.user_id;

                                return (
                                    <TableRow
                                        key={emp.email}
                                        className={isClickable ? "cursor-pointer hover:bg-muted/50 transition-colors" : "opacity-70"}
                                        onClick={() => isClickable && navigate(`/hr/employees/${emp.user_id}`)}
                                    >
                                        <TableCell className="font-medium">
                                            {emp.email}
                                            {!isClickable && <span className="ml-2 text-xs text-amber-500">(Pending Join)</span>}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="capitalize">
                                                {emp.role}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {generalDisplay}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {flexiDisplay}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={emp.balance_status === "Active" ? "default" : "secondary"}>
                                                {emp.balance_status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={!isClickable}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigate(`/hr/employees/${emp.user_id}/analytics`);
                                                }}
                                            >
                                                <BarChart3 className="h-4 w-4 mr-2" />
                                                View Analytics
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                            {employees?.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-muted-foreground h-24">
                                        No employees found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
