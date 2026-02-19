import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "./pages/Login";
import Unauthorized from "./pages/Unauthorized";
import NoAccess from "./pages/NoAccess";
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";
import ApplyLeave from "./pages/employee/ApplyLeave";
import HRDashboard from "./pages/hr/HRDashboard";
import EmployeeList from "./pages/hr/EmployeeList";
import InviteEmployee from "./pages/hr/InviteEmployee";
import LeaveRequests from "./pages/hr/LeaveRequests";
import NotFound from "./pages/NotFound";
import HRLayout from "./components/layouts/HRLayout";
import EmployeeLayout from "./components/layouts/EmployeeLayout";
import EmployeeDetails from "./pages/hr/EmployeeDetails";
import EmployeeAnalytics from "./pages/hr/EmployeeAnalytics";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="/no-access" element={<NoAccess />} />

            {/* Employee Routes */}
            <Route
              path="/employee"
              element={
                <ProtectedRoute requiredRole="employee">
                  <EmployeeLayout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<EmployeeDashboard />} />
              <Route path="apply" element={<ApplyLeave />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>

            {/* HR Routes */}
            <Route
              path="/hr"
              element={
                <ProtectedRoute requiredRole="hr">
                  <HRLayout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<HRDashboard />} />
              <Route path="employees" element={<EmployeeList />} />
              <Route path="employees/:employeeId" element={<EmployeeDetails />} />
              <Route path="employees/:employeeId/analytics" element={<EmployeeAnalytics />} />
              <Route path="invite" element={<InviteEmployee />} />
              <Route path="leave-requests" element={<LeaveRequests />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
