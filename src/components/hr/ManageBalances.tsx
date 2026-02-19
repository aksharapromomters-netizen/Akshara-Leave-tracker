import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Save } from "lucide-react";

interface BalanceRow {
  id: string;
  user_id: string;
  year: number;
  general_leave: number;
  general_used: number;
  flexi_leave: number;
  flexi_used: number;
  email?: string;
}

export function ManageBalances() {
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [edits, setEdits] = useState<Record<string, Partial<BalanceRow>>>({});

  const fetchBalances = async () => {
    const { data: bals } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("year", 2026);

    if (!bals) return;

    const userIds = bals.map((b) => b.user_id);
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, email")
      .in("user_id", userIds);

    const emailMap = new Map(roles?.map((r) => [r.user_id, r.email]) ?? []);

    setBalances(
      bals.map((b) => ({ ...b, email: emailMap.get(b.user_id) ?? "Unknown" }))
    );
  };

  useEffect(() => {
    fetchBalances();
  }, []);

  const handleEdit = (id: string, field: string, value: number) => {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const handleSave = async (id: string) => {
    const edit = edits[id];
    if (!edit) return;

    const { error } = await supabase
      .from("leave_balances")
      .update(edit)
      .eq("id", id);

    if (error) {
      toast({ title: "Failed to update balance", variant: "destructive" });
      return;
    }

    toast({ title: "Balance updated" });
    setEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    fetchBalances();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leave Balances — 2026</CardTitle>
      </CardHeader>
      <CardContent>
        {balances.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">
            No balances found. Add employees first.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>General Total</TableHead>
                <TableHead>General Used</TableHead>
                <TableHead>Flexi Total</TableHead>
                <TableHead>Flexi Used</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {balances.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="text-sm">{b.email}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-20"
                      defaultValue={b.general_leave}
                      onChange={(e) =>
                        handleEdit(b.id, "general_leave", +e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-20"
                      defaultValue={b.general_used}
                      onChange={(e) =>
                        handleEdit(b.id, "general_used", +e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-20"
                      defaultValue={b.flexi_leave}
                      onChange={(e) =>
                        handleEdit(b.id, "flexi_leave", +e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-20"
                      defaultValue={b.flexi_used}
                      onChange={(e) =>
                        handleEdit(b.id, "flexi_used", +e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    {edits[b.id] && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleSave(b.id)}
                      >
                        <Save className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
