import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
    LayoutDashboard,
    Users,
    UserPlus,
    CalendarCheck,
    FileBarChart,
    LogOut,
    Menu,
    X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function HRLayout() {
    const { signOut } = useAuth();
    const navigate = useNavigate();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    const handleSignOut = async () => {
        await signOut();
        navigate("/");
    };

    const navItems = [
        { icon: LayoutDashboard, label: "Dashboard", href: "/hr/dashboard" },
        { icon: Users, label: "Employees", href: "/hr/employees" },
        { icon: UserPlus, label: "Invite Employee", href: "/hr/invite" },
        { icon: CalendarCheck, label: "Leave Requests", href: "/hr/leave-requests" },
        { icon: FileBarChart, label: "Reports", href: "/hr/reports" },
    ];

    return (
        <div className="min-h-screen bg-gray-50 flex">
            {/* Mobile Sidebar Overlay */}
            {!isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 md:hidden"
                    onClick={() => setIsSidebarOpen(true)}
                />
            )}

            {/* Sidebar */}
            <aside
                className={cn(
                    "fixed md:static inset-y-0 left-0 z-50 w-64 bg-white border-r shadow-sm transition-transform duration-300 ease-in-out flex flex-col",
                    !isSidebarOpen ? "-translate-x-full md:translate-x-0" : "translate-x-0"
                )}
            >
                <div className="p-6 border-b flex items-center justify-between">
                    <h1 className="text-xl font-bold text-primary">Akshara HR</h1>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="md:hidden"
                        onClick={() => setIsSidebarOpen(false)}
                    >
                        <X className="h-5 w-5" />
                    </Button>
                </div>

                <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.href}
                            to={item.href}
                            className={({ isActive }) =>
                                cn(
                                    "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                                    isActive
                                        ? "bg-primary text-primary-foreground"
                                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                                )
                            }
                        >
                            <item.icon className="h-5 w-5" />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="p-4 border-t">
                    <Button
                        variant="outline"
                        className="w-full gap-2 justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={handleSignOut}
                    >
                        <LogOut className="h-5 w-5" />
                        Logout
                    </Button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
                <header className="bg-white border-b h-16 flex items-center px-6 sticky top-0 z-30">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="md:hidden mr-4"
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    >
                        <Menu className="h-5 w-5" />
                    </Button>
                    <div className="ml-auto flex items-center gap-4">
                        {/* Add profile dropdown or notifications here later */}
                        <span className="text-sm text-gray-500">HR Admin</span>
                    </div>
                </header>
                <div className="flex-1 overflow-auto p-6">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
