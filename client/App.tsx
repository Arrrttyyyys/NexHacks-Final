import "./global.css";

import { Toaster } from "@/components/ui/toaster";
import { createRoot } from "react-dom/client";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import ChatbotHome from "./pages/ChatbotHome";
import ChatbotThread from "./pages/ChatbotThread";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Profile from "./pages/Profile";
import ProtectedRoute from "./components/ProtectedRoute";
import StrategyMap from "./pages/StrategyMap";

const queryClient = new QueryClient();

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<Signup />} />
    <Route
      path="/profile"
      element={
        <ProtectedRoute>
          <Profile />
        </ProtectedRoute>
      }
    />
    <Route
      path="/strategy-map"
      element={
        <ProtectedRoute>
          <StrategyMap />
        </ProtectedRoute>
      }
    />
    <Route
      path="/chatbot"
      element={
        <ProtectedRoute>
          <ChatbotHome />
        </ProtectedRoute>
      }
    />
    <Route
      path="/chatbot/:chatId"
      element={
        <ProtectedRoute>
          <ChatbotThread />
        </ProtectedRoute>
      }
    />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <BrowserRouter>
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <Sonner />
      <AppRoutes />
    </QueryClientProvider>
  </BrowserRouter>
);

// Only create root once
const rootElement = document.getElementById("root");
if (rootElement && !rootElement.hasChildNodes()) {
  createRoot(rootElement).render(<App />);
}
