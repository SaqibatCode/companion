export type Role = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: Role;
  content: string;
}

export interface ChatRequestBody {
  messages: ChatMessage[];   // user + assistant history (no system)
  persona?: string;           // e.g., "Nova"
  mode?: 'friendly' | 'flirty' | 'spicy';
}