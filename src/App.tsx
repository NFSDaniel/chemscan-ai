import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import MainLayout from "./components/MainLayout";

import { SettingsProvider } from "./contexts/SettingsContext";

// Secondary pages are split into their own chunks and loaded on demand.
const Compare = lazy(() => import("./pages/Compare"));
const DidYouKnow = lazy(() => import("./pages/DidYouKnow"));

const App = () => (
  <SettingsProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter basename="/chemscan-demo-3252026">
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Index />} />
            <Route path="scan" element={<Index />} />
            <Route path="compare" element={<Compare />} />
            <Route path="facts" element={<DidYouKnow />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </SettingsProvider>
);

export default App;
