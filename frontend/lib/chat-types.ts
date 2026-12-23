export interface ChatMessage {
  id: string;
  senderUsername: string;
  receiverUsername: string;
  content: string;
  isRead: boolean;
  isOwnMessage: boolean;
  createdAt: string;
  timestamp: string;
}

export interface ConversationSummary {
  username: string;
  fullName: string;
  roleLine: string;
  unitLine: string;
  avatarUrl?: string | null;
  initials: string;
  lastMessage: string;
  lastTimestamp: string;
  unreadCount: number;
  isOnline: boolean;
}

export type ChatWsEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "presence"; username: string; isOnline: boolean; presenceStatus?: string }
  | { type: "read_receipt"; by: string };