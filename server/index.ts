import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleDemo } from "./routes/demo";
import { handleChatbotSearch } from "./routes/chatbot-search";
import { handleFetchNews } from "./routes/fetch-news";
import { handleMarketNews } from "./routes/market-news";
import { handleMarketNewsCompress } from "./routes/market-news-compress";
import { handleCompress } from "./routes/compress";
import { handleGenerateThesis } from "./routes/generate-thesis";
import { handleGenerateAiAnalysis } from "./routes/generate-ai-analysis";
import { handleInsightGraph } from "./routes/insight-graph";
import { handleMarketPrices } from "./routes/market-prices";
import {
  handleAddTokenSavings,
  handleChatSummary,
  handleCreateChat,
  handleCreateMessage,
  handleDeleteChat,
  handleGetChat,
  handleListChats,
  handleListMessages,
} from "./routes/chats";
import {
  handleLogin,
  handleMe,
  handleSignup,
  handleUpdatePassword,
  handleUpdateProfile,
} from "./routes/auth";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);

  // Auth routes
  app.post("/api/auth/signup", handleSignup);
  app.post("/api/auth/login", handleLogin);
  app.get("/api/auth/me", handleMe);
  app.put("/api/auth/profile", handleUpdateProfile);
  app.put("/api/auth/password", handleUpdatePassword);

  // PolyDesk API routes
  app.post("/api/chatbot-search", handleChatbotSearch);
  app.post("/api/fetch-news", handleFetchNews);
  app.post("/api/market-news", handleMarketNews);
  app.post("/api/market-news-compress", handleMarketNewsCompress);
  app.post("/api/compress", handleCompress);
  app.post("/api/generate-thesis", handleGenerateThesis);
  app.post("/api/generate-ai-analysis", handleGenerateAiAnalysis);
  app.post("/api/insight-graph", handleInsightGraph);
  app.post("/api/market-prices", handleMarketPrices);

  // Chat persistence routes
  app.get("/api/chats", handleListChats);
  app.post("/api/chats", handleCreateChat);
  app.get("/api/chats/summary", handleChatSummary);
  app.get("/api/chats/:id", handleGetChat);
  app.delete("/api/chats/:id", handleDeleteChat);
  app.get("/api/chats/:id/messages", handleListMessages);
  app.post("/api/chats/:id/messages", handleCreateMessage);
  app.post("/api/chats/:id/token-savings", handleAddTokenSavings);

  return app;
}
