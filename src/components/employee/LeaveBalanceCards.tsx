import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Tables } from "@/integrations/supabase/types";

interface Props {
  balance: Tables<"leave_balances"> | null;
}

export function LeaveBalanceCards({ balance }: Props) {
  const generalRemaining = balance
    ? balance.general_leave - balance.general_used
    : 0;
  const flexiRemaining = balance
    ? balance.flexi_leave - balance.flexi_used
    : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            General Leave
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{generalRemaining}</div>
          <p className="text-xs text-muted-foreground">
            of {balance?.general_leave ?? 18} remaining
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Flexi Holidays
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{flexiRemaining}</div>
          <p className="text-xs text-muted-foreground">
            of {balance?.flexi_leave ?? 2} remaining
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Used This Year
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {(balance?.general_used ?? 0) + (balance?.flexi_used ?? 0)}
          </div>
          <p className="text-xs text-muted-foreground">total days taken</p>
        </CardContent>
      </Card>
    </div>
  );
}
