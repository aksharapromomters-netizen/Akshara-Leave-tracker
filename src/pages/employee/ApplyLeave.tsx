import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Calendar as CalendarIcon } from "lucide-react";
import { format, addDays, isBefore, startOfDay } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const applyLeaveSchema = z.object({
    type: z.enum(["general", "flexi"]),
    startDate: z.date(),
    endDate: z.date(),
    reason: z.string().optional(),
    flexiHolidayId: z.string().optional(), // For flexi leaves
});

type ApplyLeaveFormValues = z.infer<typeof applyLeaveSchema>;

export default function ApplyLeave() {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(false);

    // Fetch Flexi Holidays
    const { data: flexiHolidays } = useQuery({
        queryKey: ["flexi-holidays"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("holidays")
                .select("*")
                .eq("type", "flexi")
                .eq("year", new Date().getFullYear());
            if (error) throw error;
            return data;
        },
    });

    const form = useForm<ApplyLeaveFormValues>({
        resolver: zodResolver(applyLeaveSchema),
        defaultValues: {
            type: "general",
        },
    });

    const leaveType = form.watch("type");

    const onSubmit = async (values: ApplyLeaveFormValues) => {
        if (!user) return;
        setIsLoading(true);
        try {
            // 1. Validation Logic

            if (values.type === "flexi") {
                if (!values.flexiHolidayId) {
                    throw new Error("Please select a flexi holiday.");
                }

                const selectedHoliday = flexiHolidays?.find(h => h.id === values.flexiHolidayId);
                if (!selectedHoliday) throw new Error("Invalid holiday selected.");

                const holidayDate = new Date(selectedHoliday.date);

                // Rule: 7 days in advance
                const minDate = addDays(startOfDay(new Date()), 7);
                if (isBefore(holidayDate, minDate)) {
                    throw new Error("Flexi leaves must be applied at least 7 days in advance.");
                }

                // Rule: Max 2 flexi leaves per year
                // Check existing requests/used count
                const { count, error: countError } = await supabase
                    .from("leave_requests")
                    .select("*", { count: "exact", head: true })
                    .eq("user_id", user.id)
                    .eq("leave_type", "flexi")
                    .neq("status", "rejected"); // Pending or Approved count

                if (countError) throw countError;

                if ((count || 0) >= 2) {
                    throw new Error("You have already used or applied for 2 flexi leaves this year.");
                }

                // Rule: Duplicate check (already applied for this specific holiday?)
                // We can check if they have a request for this date
                const { data: duplicate } = await supabase
                    .from("leave_requests")
                    .select("*")
                    .eq("user_id", user.id)
                    .eq("start_date", selectedHoliday.date)
                    .neq("status", "rejected")
                    .single();

                if (duplicate) {
                    throw new Error("You have already applied for this holiday.");
                }

                // Set dates strictly to holiday date
                values.startDate = holidayDate;
                values.endDate = holidayDate;
            }

            // General Leave Validation could be added here (e.g. sufficient balance check)
            // But usually we let them apply and HR rejects if insufficient, or we check balance UI side.

            // 2. Submit Request
            const { error } = await supabase
                .from("leave_requests")
                .insert({
                    user_id: user.id,
                    leave_type: values.type,
                    start_date: format(values.startDate, "yyyy-MM-dd"), // PostgREST expects string for DATE
                    end_date: format(values.endDate, "yyyy-MM-dd"),
                    status: "pending"
                });

            if (error) throw error;

            toast.success("Leave application submitted successfully");
            form.reset();
            queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
            navigate("/employee/dashboard"); // Redirect to dashboard

        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to submit leave application");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto">
            <Card>
                <CardHeader>
                    <CardTitle>Apply for Leave</CardTitle>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Leave Type</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select leave type" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="general">General Leave</SelectItem>
                                                <SelectItem value="flexi">Flexi Leave</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {leaveType === "flexi" ? (
                                <FormField
                                    control={form.control}
                                    name="flexiHolidayId"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Select Flexi Holiday</FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Choose a holiday" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {flexiHolidays?.map((h) => (
                                                        <SelectItem key={h.id} value={h.id}>
                                                            {h.name} ({format(new Date(h.date), "MMM d")})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            ) : (
                                <div className="grid gap-4">
                                    <FormField
                                        control={form.control}
                                        name="startDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>Start Date</FormLabel>
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                        <FormControl>
                                                            <Button
                                                                variant={"outline"}
                                                                className={cn(
                                                                    "w-full pl-3 text-left font-normal",
                                                                    !field.value && "text-muted-foreground"
                                                                )}
                                                            >
                                                                {field.value ? (
                                                                    format(field.value, "PPP")
                                                                ) : (
                                                                    <span>Pick a date</span>
                                                                )}
                                                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                            </Button>
                                                        </FormControl>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0" align="start">
                                                        <Calendar
                                                            mode="single"
                                                            selected={field.value}
                                                            onSelect={field.onChange}
                                                            disabled={(date) =>
                                                                date < new Date() || date < new Date("1900-01-01")
                                                            }
                                                            initialFocus
                                                        />
                                                    </PopoverContent>
                                                </Popover>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="endDate"
                                        render={({ field }) => (
                                            <FormItem className="flex flex-col">
                                                <FormLabel>End Date</FormLabel>
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                        <FormControl>
                                                            <Button
                                                                variant={"outline"}
                                                                className={cn(
                                                                    "w-full pl-3 text-left font-normal",
                                                                    !field.value && "text-muted-foreground"
                                                                )}
                                                            >
                                                                {field.value ? (
                                                                    format(field.value, "PPP")
                                                                ) : (
                                                                    <span>Pick a date</span>
                                                                )}
                                                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                            </Button>
                                                        </FormControl>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0" align="start">
                                                        <Calendar
                                                            mode="single"
                                                            selected={field.value}
                                                            onSelect={field.onChange}
                                                            disabled={(date) =>
                                                                date < new Date() || date < new Date("1900-01-01")
                                                            }
                                                            initialFocus
                                                        />
                                                    </PopoverContent>
                                                </Popover>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}

                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Submitting...
                                    </>
                                ) : (
                                    "Submit Application"
                                )}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    );
}
