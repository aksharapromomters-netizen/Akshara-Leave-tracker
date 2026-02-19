import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const inviteSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    generalLeave: z.coerce.number().min(0, "Cannot be negative"),
    flexiLeave: z.coerce.number().min(0, "Cannot be negative"),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export default function InviteEmployee() {
    const [isLoading, setIsLoading] = useState(false);

    const form = useForm<InviteFormValues>({
        resolver: zodResolver(inviteSchema),
        defaultValues: {
            name: "",
            email: "",
            generalLeave: 18,
            flexiLeave: 2,
        },
    });

    const onSubmit = async (values: InviteFormValues) => {
        setIsLoading(true);
        try {
            // 1. Insert into user_roles
            // user_id is nullable (via migration), so this allows pre-inviting
            const { error: roleError } = await supabase
                .from("user_roles")
                .insert({
                    email: values.email,
                    role: "employee",
                });

            if (roleError) {
                if (roleError.code === '23505') { // Unique violation
                    throw new Error("User with this email already exists.");
                }
                throw roleError;
            }

            // 2. Insert into leave_balances
            // user_id is nullable, email is added (via migration)
            const { error: balanceError } = await supabase
                .from("leave_balances")
                .insert({
                    email: values.email,
                    year: new Date().getFullYear(),
                    general_leave: values.generalLeave,
                    flexi_leave: values.flexiLeave,
                    general_used: 0,
                    flexi_used: 0,
                });

            if (balanceError) throw balanceError;

            // Optional: We could store the name in a profiles table if one existed, 
            // but for now we rely on the user providing it on signup or just referencing the invite.

            toast.success("Employee invited successfully");
            form.reset();
        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to invite employee");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto">
            <Card>
                <CardHeader>
                    <CardTitle>Invite New Employee</CardTitle>
                    <CardDescription>
                        Add a new employee to the system. They will be able to login with their Google account.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Full Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="John Doe" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Email Address (Gmail)</FormLabel>
                                        <FormControl>
                                            <Input placeholder="john.doe@gmail.com" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    control={form.control}
                                    name="generalLeave"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>General Leave Balance</FormLabel>
                                            <FormControl>
                                                <Input type="number" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="flexiLeave"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Flexi Leave Balance</FormLabel>
                                            <FormControl>
                                                <Input type="number" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Inviting...
                                    </>
                                ) : (
                                    "Invite Employee"
                                )}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    );
}
