import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Loader2, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: balance, isLoading: loadingBalance } = useQuery({
    queryKey: ["my-balance"],
    queryFn: async () => {
      if (!user) return null;
      // Fetch balance, if not exists, create default (per requirement "Automatically create default row")
      // Actually, we moved creation to Invite step, but "If no leave_balance row exists: Automatically create default row"
      // is still a requirement for non-invited/legacy users perhaps?
      // Let's safe fetch or create.

      let { data, error } = await supabase
        .from("leave_balances")
        .select("*")
        .eq("user_id", user.id)
        .eq("year", new Date().getFullYear())
        .maybeSingle();

      if (!data && !error) {
        // Create default
        const { data: newData, error: createError } = await supabase
          .from("leave_balances")
          .insert({
            user_id: user.id,
            email: user.email, // Link email just in case
            year: new Date().getFullYear(),
            general_leave: 18,
            general_used: 0,
            flexi_leave: 2,
            flexi_used: 0
          })
          .select()
          .single();
        if (createError) throw createError;
        data = newData;
      }

      return data;
    },
    enabled: !!user
  });

  const { data: holidays } = useQuery({
    queryKey: ["holidays"],
    queryFn: async () => {
      const { data } = await supabase.from("holidays").select("*").eq("year", new Date().getFullYear()).order("date");
      return data;
    }
  });

  const { data: myLeaves } = useQuery({
    queryKey: ["my-leaves"],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      return data;
    },
    enabled: !!user
  });

  if (loadingBalance) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8 p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">My Dashboard</h1>
        <Button onClick={() => navigate("/employee/apply")}>
          <Plus className="mr-2 h-4 w-4" />
          Apply Leave
        </Button>
      </div>

      {/* Balances */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">General Leave</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {balance ? balance.general_leave - balance.general_used : '-'}
              <span className="text-sm font-normal text-muted-foreground ml-2">
                / {balance?.general_leave}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Flexi Leave</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {balance ? balance.flexi_leave - balance.flexi_used : '-'}
              <span className="text-sm font-normal text-muted-foreground ml-2">
                / {balance?.flexi_leave}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Holidays List */}
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Holidays 2026</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 max-h-[400px] overflow-auto">
              {holidays?.map((h) => (
                <div key={h.id} className="flex justify-between items-center border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium">{h.name}</p>
                    <p className="text-sm text-muted-foreground">{format(new Date(h.date), "MMM d, yyyy")}</p>
                  </div>
                  <Badge variant={h.type === 'fixed' ? 'default' : 'outline'}>
                    {h.type}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Leave History */}
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Leave History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 max-h-[400px] overflow-auto">
              {myLeaves?.map((req) => (
                <div key={req.id} className="flex justify-between items-center border-b pb-2 last:border-0">
                  <div>
                    <p className="font-medium capitalize">{req.leave_type} Leave</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(req.start_date), "MMM d")} - {format(new Date(req.end_date), "MMM d, yyyy")}
                    </p>
                  </div>
                  <Badge
                    className="capitalize"
                    variant={
                      req.status === 'approved' ? 'default' :
                        req.status === 'rejected' ? 'destructive' : 'secondary'
                    }
                  >
                    {req.status}
                  </Badge>
                </div>
              ))}
              {(!myLeaves || myLeaves.length === 0) && (
                <p className="text-center text-muted-foreground py-4">No leave history found.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
