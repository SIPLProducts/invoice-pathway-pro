import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";
import { RequirePermission } from "@/components/RequirePermission";
import { BrandLoadingOverlay } from "@/components/BrandLoadingOverlay";
import { AuthProvider } from "@/lib/auth";
import Dashboard from "./pages/Dashboard";
import DMRDetail from "./pages/DMRDetail";
import SapGateEntries from "./pages/SapGateEntries";
import DMRUpdate from "./pages/DMRUpdate";
import DMRNew from "./pages/DMRNew";
import OCRCapture from "./pages/OCRCapture";
import GRN from "./pages/GRN";
import AllMatDoc from "./pages/AllMatDoc";
import AllPoList from "./pages/AllPoList";
import DMR2GRN from "./pages/DMR2GRN";
import GRNCreate from "./pages/GRNCreate";
import SESCreate from "./pages/SESCreate";
import Tracker from "./pages/Tracker";
import Approvals from "./pages/Approvals";
import Documents from "./pages/Documents";
import Reports from "./pages/Reports";
import Admin from "./pages/Admin";
import LLMSettings from "./pages/LLMSettings";
import SAPSettings from "./pages/SAPSettings";
import SAPSyncMonitor from "./pages/SAPSyncMonitor";
import SAPApiEdit from "./pages/SAPApiEdit";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} themes={["light", "glassy"]} storageKey="dmr-appearance">
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrandLoadingOverlay />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route element={<RequireAuth><AppShell /></RequireAuth>}>
              <Route path="/" element={<RequirePermission screen="dashboard" label="Dashboard"><Dashboard /></RequirePermission>} />
              <Route path="/dmr" element={<Navigate to="/dmr/sap-gate-entries" replace />} />
              <Route path="/dmr/sap-gate-entries" element={<RequirePermission screen="dmr_all" label="All DMR"><SapGateEntries /></RequirePermission>} />
              <Route path="/dmr/new" element={<RequirePermission screen="dmr_create" label="Create DMR"><DMRNew /></RequirePermission>} />
              <Route path="/dmr/update" element={<RequirePermission screen="dmr_change" label="Change DMR"><DMRUpdate /></RequirePermission>} />
              <Route path="/dmr/:id" element={<RequirePermission screen="dmr_display" label="Display DMR"><DMRDetail /></RequirePermission>} />
              <Route path="/ocr" element={<RequirePermission screen="gate_entries" label="Gate Entries"><OCRCapture /></RequirePermission>} />
              <Route path="/grn/new" element={<RequirePermission screen="grn_create" label="Create GRN"><GRNCreate /></RequirePermission>} />
              <Route path="/ses/new" element={<RequirePermission screen="ses_create" label="Create SES"><SESCreate /></RequirePermission>} />
              <Route path="/grn" element={<RequirePermission screen="grn_list" label="GRN"><GRN /></RequirePermission>} />
              <Route path="/grn/material-documents" element={<RequirePermission screen="grn_material_documents" label="All Mat Doc"><AllMatDoc /></RequirePermission>} />
              <Route path="/grn/po-list" element={<RequirePermission screen="grn_po_list" label="All Po List"><AllPoList /></RequirePermission>} />
              <Route path="/dmr2grn" element={<RequirePermission screen="dmr2grn" label="DMR2GRN"><DMR2GRN /></RequirePermission>} />
              <Route path="/tracker" element={<RequirePermission screen="sap_tracker" label="SAP Tracker"><Tracker /></RequirePermission>} />
              <Route path="/approvals" element={<RequirePermission screen="approvals" label="Approvals"><Approvals /></RequirePermission>} />
              <Route path="/documents" element={<RequirePermission screen="documents" label="Documents"><Documents /></RequirePermission>} />
              <Route path="/reports" element={<RequirePermission screen="reports" label="Reports"><Reports /></RequirePermission>} />
              <Route path="/sap/settings" element={<RequirePermission screen="sap_settings" label="API Settings"><SAPSettings /></RequirePermission>} />
              <Route path="/sap/settings/edit/:id" element={<RequirePermission screen="sap_settings" action="edit" label="API Settings"><SAPApiEdit /></RequirePermission>} />
              <Route path="/sap/monitor" element={<RequirePermission screen="sap_monitor" label="Sync Monitor"><SAPSyncMonitor /></RequirePermission>} />
              <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
              <Route path="/admin/users" element={<Admin />} />
              <Route path="/admin/llm-settings" element={<RequirePermission screen="llm_settings" label="LLM Settings"><LLMSettings /></RequirePermission>} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
