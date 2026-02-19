import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Check, X } from "lucide-react";
import { format } from "date-fns";

export default function LeaveRequests() {
    const queryClient = useQueryClient();

    const { data: requests, isLoading } = useQuery({
        queryKey: ["leave-requests"],
        queryFn: async () => {
            // Use the secure RPC to get requests with joined email
            const { data, error } = await supabase.rpc("get_admin_leave_requests");

            if (error) throw error;

            // Transform for UI (it expects a nested user object)
            return data.map((req: any) => ({
                ...req,
                user: { email: req.email }
            }));
        },
    });

    const approveMutation = useMutation({
        mutationFn: async ({ id, userId, type, days }: { id: string, userId: string, type: 'general' | 'flexi', days: number }) => {
            // 1. Deduct balance
            // We need to fetch current balance first or use an RPC.
            // Let's use an RPC for atomic operation if possible, or just two steps with optimistic checks.
            // Requirements said: "On Approve: Deduct leave from leave_balances... Update leave_requests.status"

            // Fetch balance row
            // Fetch balance row
            let { data: balanceData, error: balanceFetchError } = await supabase
                .from("leave_balances")
                .select("*")
                .eq("user_id", userId)
                .eq("year", new Date().getFullYear())
                .maybeSingle(); // Use maybeSingle to not throw on null

            if (balanceFetchError) throw new Error("Error fetching user balance: " + balanceFetchError.message);

            // AUTO-CREATE BALANCE IF MISSING
            if (!balanceData) {
                console.log("Balance missing for user, creating default...");
                // Insert new balance
                const { data: newBalance, error: createError } = await supabase
                    .from("leave_balances")
                    .insert({
                        user_id: userId,
                        year: new Date().getFullYear(),
                        general_leave: 18,
                        general_used: 0,
                        flexi_leave: 2,
                        flexi_used: 0
                    })
                    .select()
                    .single();

                if (createError) throw new Error("Could not create balance for user: " + createError.message);
                balanceData = newBalance;
            }

            const currentUsed = type === 'general' ? balanceData.general_used : balanceData.flexi_used;
            const total = type === 'general' ? balanceData.general_leave : balanceData.flexi_leave;

            if (currentUsed + days > total) {
                throw new Error("Insufficient balance to approve this request.");
            }

            // Update balance
            const updateData = type === 'general'
                ? { general_used: currentUsed + days }
                : { flexi_used: currentUsed + days };

            const { error: updateBalanceError } = await supabase
                .from("leave_balances")
                .update(updateData)
                .eq("id", balanceData.id);

            if (updateBalanceError) throw updateBalanceError;

            // 2. Update status
            const { error: updateStatusError } = await supabase
                .from("leave_requests")
                .update({ status: "approved" })
                .eq("id", id);

            if (updateStatusError) throw updateStatusError;
        },
        onSuccess: () => {
            toast.success("Leave request approved");
            queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
        },
        onError: (error) => {
            toast.error(error.message);
        }
    });

    const rejectMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase
                .from("leave_requests")
                .update({ status: "rejected" })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Leave request rejected");
            queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
        },
        onError: (error) => {
            toast.error(error.message);
        }
    });

    const handleApprove = (request: any) => {
        const start = new Date(request.start_date);
        const end = new Date(request.end_date);
        // Calculate days (inclusive)
        const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        approveMutation.mutate({
            id: request.id,
            userId: request.user_id,
            type: request.leave_type,
            days
        });
    };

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
                    <CardTitle>Pending Leave Requests</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Employee</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Dates</TableHead>
                                <TableHead>Days</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {requests?.map((req: any) => {
                                const start = new Date(req.start_date);
                                const end = new Date(req.end_date);
                                const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

                                return (
                                    <TableRow key={req.id}>
                                        <TableCell className="font-medium">
                                            {req.user?.email}
                                        </TableCell>
                                        <TableCell className="capitalize">{req.leave_type}</TableCell>
                                        <TableCell>
                                            {format(start, "MMM d, yyyy")} - {format(end, "MMM d, yyyy")}
                                        </TableCell>
                                        <TableCell>{days}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="text-yellow-600 bg-yellow-50 border-yellow-200">
                                                {req.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="text-green-600 hover:bg-green-50 hover:text-green-700"
                                                    onClick={() => handleApprove(req)}
                                                    disabled={approveMutation.isPending}
                                                >
                                                    <Check className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                                    onClick={() => rejectMutation.mutate(req.id)}
                                                    disabled={rejectMutation.isPending}
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                            {requests?.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center text-muted-foreground h-24">
                                        No pending requests.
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
