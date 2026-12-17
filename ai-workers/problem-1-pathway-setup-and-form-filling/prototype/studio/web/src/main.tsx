import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { queryClient, ToastProvider } from "./lib/api";
import { MaintenanceGate } from "./components/maintenance-page";   // PF-113 part 2: the firm and client maintenance page
import { ConfirmHost } from "./components/ui/confirm-dialog";   // IR-15: the app's own confirm, one host
import { SampleRibbon } from "./components/sample-ribbon";   // IR-2a: one "Sample data" ribbon per page
import "./styles/index.css";
import { guardRepeatLinkClicks } from "./components/link-clicks";   // QA-1291: a double click on a link opens it once

guardRepeatLinkClicks(document);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider><MaintenanceGate><SampleRibbon /><App /></MaintenanceGate><ConfirmHost /></ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
