export interface WorkspaceExport {
  type: "gmail" | "doc" | "sheet" | "slide" | "drive";
  link: string;
  title: string;
  timestamp: string;
}

export interface Message {
  id: string;
  text: string;
  sender: "user" | string; // 'user' or the contact's ID
  senderName: string;
  timestamp: string;
  isImportant?: boolean;
  exports?: WorkspaceExport[];
}

export interface Thread {
  id: string;
  name: string;
  avatar: string;
  bio: string;
  persona: "scholar" | "sunset" | "explorer" | "concierge";
  messages: Message[];
  unreadCount: number;
}

export interface SMS {
  id: string;
  sender: string;
  text: string;
  timestamp: string;
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  createdTime?: string;
}
