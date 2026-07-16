import { RouterProvider } from "react-router/dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { router } from "./routes";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { appQueryClient } from "./queryClient";

import { EmployeeNotificationPanel } from "./components/ui/EmployeeNotificationPanel";
import { AppChromeEffects } from "./components/ui/AppChromeEffects";
import { UserThemeApplier } from "./components/ui/UserThemeApplier";
import { Toaster } from "./components/ui/sonner";
import { AppBootstrapGate } from "./components/loading/AppBootstrapGate";

export default function App() {
  return (
    <QueryClientProvider client={appQueryClient}>
      <ThemeProvider>
        <AuthProvider>
          <UserThemeApplier />
          <AppChromeEffects />
          <AppBootstrapGate>
            <RouterProvider router={router} />
          </AppBootstrapGate>
          <EmployeeNotificationPanel />
          <Toaster />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
