import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

export default function NoAccess() {
    const { signOut, user, role } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (role === 'hr') {
            navigate('/hr/dashboard', { replace: true });
        } else if (role === 'employee') {
            navigate('/employee/dashboard', { replace: true });
        }
    }, [role, navigate]);

    const handleSignOut = async () => {
        await signOut();
        navigate("/", { replace: true });
    };

    const handleRefresh = () => {
        window.location.reload();
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
            <div className="text-center space-y-6 max-w-lg w-full bg-white p-8 rounded-xl shadow-lg border-2 border-orange-100">
                <div className="space-y-2">
                    <h1 className="text-3xl font-bold text-destructive">Access Check Required</h1>
                    <p className="text-muted-foreground">
                        Your account ({user?.email}) is not recognized with a role yet.
                    </p>
                </div>

                <div className="bg-slate-900 p-4 rounded-md text-left text-xs font-mono text-green-400 overflow-auto border border-slate-700">
                    <p className="border-b border-slate-700 pb-2 mb-2 font-bold text-white">System Diagnostics</p>
                    <p>User: {user?.email}</p>
                    <p>ID: {user?.id}</p>
                    <p>Role Detected: {role || "None"}</p>
                    <p>Time: {new Date().toLocaleTimeString()}</p>
                    <p className="text-yellow-400 mt-2">
                        If Role Detected is not None, you should be redirected automatically.
                    </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row justify-center">
                    <Button onClick={handleRefresh} className="gap-2">
                        Refresh Status
                    </Button>
                    <Button onClick={handleSignOut} variant="outline" className="gap-2">
                        <LogOut className="h-4 w-4" />
                        Sign Out
                    </Button>
                </div>
            </div>
        </div>
    );
}
