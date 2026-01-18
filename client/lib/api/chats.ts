import { getToken } from "@/lib/auth";
import { ChatThreadSummary, UIMessage } from "@shared/polypilot-ui";

type ThreadApi = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  tokenSavings: number;
};

type MessageApi = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  clickers?: any[];
  attachments?: any[];
};

function authHeaders() {
  const token = getToken();
  if (!token) {
    throw new Error("Not authenticated");
  }
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function mapThread(thread: ThreadApi): ChatThreadSummary & { tokenSavings?: number } {
  return {
    id: thread.id,
    title: thread.title,
    updatedAt: new Date(thread.updatedAt),
    messageCount: thread.messageCount,
    tokenSavings: thread.tokenSavings,
  };
}

function mapMessage(message: MessageApi): UIMessage {
  return {
    id: message.id,
    role: message.role,
    text: message.text,
    createdAt: new Date(message.createdAt),
    clickers: message.clickers ?? undefined,
    attachments: message.attachments ?? undefined,
  };
}

export async function listChats(): Promise<Array<ChatThreadSummary & { tokenSavings?: number }>> {
  const response = await fetch("/api/chats", {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to load chats");
  }
  const data = await response.json();
  return (data.threads || []).map(mapThread);
}

export async function getChatSummary(): Promise<{ totalTokensSaved: number; chatCount: number }> {
  const response = await fetch("/api/chats/summary", {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to load summary");
  }
  return (await response.json()) as { totalTokensSaved: number; chatCount: number };
}

export async function createChat(title?: string) {
  const response = await fetch("/api/chats", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ title }),
  });
  if (!response.ok) {
    throw new Error("Failed to create chat");
  }
  const data = await response.json();
  return mapThread(data.thread);
}

export async function getChat(chatId: string) {
  const response = await fetch(`/api/chats/${chatId}`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to load chat");
  }
  const data = await response.json();
  return mapThread(data.thread);
}

export async function deleteChat(chatId: string) {
  const response = await fetch(`/api/chats/${chatId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to delete chat");
  }
}

export async function listMessages(chatId: string): Promise<UIMessage[]> {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to load messages");
  }
  const data = await response.json();
  return (data.messages || []).map(mapMessage);
}

export async function addMessage(chatId: string, message: UIMessage) {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      id: message.id,
      role: message.role,
      text: message.text,
      createdAt: message.createdAt instanceof Date ? message.createdAt.toISOString() : message.createdAt,
      clickers: message.clickers,
      attachments: message.attachments,
    }),
  });
  if (!response.ok) {
    throw new Error("Failed to save message");
  }
  const data = await response.json();
  return mapMessage(data.message);
}

export async function addTokenSavings(chatId: string, tokensSaved: number) {
  if (tokensSaved <= 0) return;
  const response = await fetch(`/api/chats/${chatId}/token-savings`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ tokensSaved }),
  });
  if (!response.ok) {
    throw new Error("Failed to update token savings");
  }
  const data = await response.json();
  return data.tokenSavings as number;
}

