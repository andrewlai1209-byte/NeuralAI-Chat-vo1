import { useState, useEffect, useRef, FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Send,
  Sparkles,
  Mail,
  FileText,
  FileSpreadsheet,
  Presentation,
  CheckCircle,
  Plus,
  X,
  Bell,
  LogOut,
  Cloud,
  Download,
  Star,
  MessageSquare,
  Share2,
  Smartphone,
  ChevronRight,
  ExternalLink,
  Upload,
  UserCheck,
  Search,
  Check
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth, googleSignIn, logout } from "./lib/auth";
import {
  createGmailDraft,
  sendGmailMessage,
  createGoogleDoc,
  createGoogleSheet,
  listDriveFiles,
  uploadFileToDrive
} from "./lib/workspace";
import { Message, Thread, SMS, DriveFile } from "./types";
import { Language, translations } from "./translations";

// Dynamic Web Audio Golden Chime Synthesizer
const playGoldenChime = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    // Golden major pentatonic scale chime sequence
    const playNote = (freq: number, delay: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);

      gainNode.gain.setValueAtTime(0, ctx.currentTime + delay);
      gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + delay + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    };

    // Major Pentatonic notes
    playNote(1046.50, 0, 1.2);    // C6
    playNote(1318.51, 0.12, 1.2); // E6
    playNote(1567.98, 0.24, 1.2); // G6
    playNote(2093.00, 0.36, 1.8); // C7
  } catch (err) {
    console.error("Audio Chime Error:", err);
  }
};

const loginErrorWarnings: Record<Language, { iframeNotice: string; openNewTabBtn: string; genericError: string }> = {
  "zh-tw": {
    iframeNotice: "提示：由於應用程式目前運行在預覽框架（Iframe）中，安全限制可能會阻止 Google 登入彈出視窗。請點擊下方按鈕在新分頁中打開本程式，即可正常登入並連線 Google 帳戶。",
    openNewTabBtn: "在新分頁中打開此應用程式 ↗",
    genericError: "登入失敗。這通常是由於彈出視窗被瀏覽器阻擋，或在完成登入前被關閉。請點擊上方按鈕在新分頁中打開並重試。"
  },
  "zh-cn": {
    iframeNotice: "提示：由于应用目前运行在预览框架（Iframe）中，安全限制可能会阻止 Google 登录弹出窗口。请点击下方按钮在新标签页中打开本程序，即可正常登录并连接 Google 帐户。",
    openNewTabBtn: "在新标签页中打开此应用 ↗",
    genericError: "登录失败。这通常由于弹出窗口被浏览器拦截，或在完成登录前被关闭。请点击上方按钮在新标签页中打开并重试。"
  },
  "en": {
    iframeNotice: "Notice: Since the application is running inside a preview iframe, security restrictions may prevent the Google login popup. Please click below to open the application in a new tab, where you can log in and link your Google account normally.",
    openNewTabBtn: "Open App in New Tab ↗",
    genericError: "Login failed. This is usually because the popup was blocked by your browser, or closed before completion. Please click the button above to open in a new tab and try again."
  },
  "tr": {
    iframeNotice: "Bilgi: Uygulama önizleme iframe'i içinde çalıştığı için güvenlik kısıtlamaları Google giriş penceresini engelleyebilir. Lütfen Google hesabınızı normal şekilde bağlamak için uygulamayı yeni sekmede açın.",
    openNewTabBtn: "Uygulamayı Yeni Sekmede Aç ↗",
    genericError: "Giriş başarısız oldu. Bu genellikle pencerenin tarayıcınız tarafından engellenmesinden veya tamamlanmadan kapatılmasından kaynaklanır. Lütfen yeni sekmede açıp tekrar deneyin."
  },
  "ja": {
    iframeNotice: "注意：現在プレビューの iframe 内で実行されているため、セキュリティ制限により Google ログインのポップアップがブロックされる場合があります。正常にログインするには、以下のボタンをクリックして新しいタブで開いてください。",
    openNewTabBtn: "新しいタブでアプリを開く ↗",
    genericError: "ログインに失敗しました。これは通常、ポップアップがブラウザによってブロックされたか、完了前に閉じられたためです。新しいタブで開いて再試行してください。"
  },
  "ko": {
    iframeNotice: "안내: 현재 미리보기 프레임(Iframe) 내에서 앱이 실행 중이므로 보안 제한으로 인해 Google 로그인 팝업이 차단될 수 있습니다. 정상적인 로그인을 위해 아래 버튼을 클릭하여 새 탭에서 열어주세요.",
    openNewTabBtn: "새 탭에서 앱 열기 ↗",
    genericError: "로그인에 실패했습니다. 보통 팝업이 브라우저에 의해 차단되었거나 완료 전에 닫혔기 때문입니다. 새 탭에서 열고 다시 시도해 주세요."
  },
  "ru": {
    iframeNotice: "Примечание: Поскольку приложение работает во фрейме предварительного просмотра (iframe), ограничения безопасности могут блокировать всплывающее окно входа Google. Пожалуйста, откройте приложение в новой вкладке, чтобы войти в аккаунт.",
    openNewTabBtn: "Открыть приложение в новой вкладке ↗",
    genericError: "Ошибка входа. Это обычно происходит из-за блокировки всплывающего окна браузером или его закрытия до завершения. Откройте в новой вкладке и попробуйте снова."
  },
  "fr": {
    iframeNotice: "Remarque : Comme l'application s'exécute dans un iframe de prévisualisation, des restrictions de sécurité peuvent bloquer la fenêtre contextuelle de connexion Google. Veuillez ouvrir l'application dans un nouvel onglet pour vous connecter normalement.",
    openNewTabBtn: "Ouvrir l'application dans un nouvel onglet ↗",
    genericError: "Échec de la connexion. Cela est généralement dû au fait que la fenêtre contextuelle a été bloquée par le navigateur, ou fermée avant la fin. Veuillez ouvrir dans un nouvel onglet et réessayer."
  },
  "es": {
    iframeNotice: "Aviso: Dado que la aplicación se ejecuta dentro de un iframe de vista previa, las restricciones de seguridad pueden bloquear la ventana emergente de inicio de sesión de Google. Por favor, abra la aplicación en una nueva pestaña para iniciar sesión normalmente.",
    openNewTabBtn: "Abrir aplicación en nueva pestaña ↗",
    genericError: "Error de inicio de sesión. Esto suele ocurrir porque el navegador bloqueó la ventana emergente o se cerró antes de completar. Abra en una nueva pestaña e intente de nuevo."
  }
};

export default function App() {
  // Multilingual state
  const [currentLanguage, setCurrentLanguage] = useState<Language>("zh-tw");

  // Authentication & token states
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Notifications permission state
  const [notificationGranted, setNotificationGranted] = useState(false);

  // App notification toasts queue
  const [toasts, setToasts] = useState<{ id: string; sender: string; text: string; timestamp: string }[]>([]);

  // Active threads and messages
  const [threads, setThreads] = useState<Thread[]>([
    {
      id: "scholar",
      name: "嵬名賢 ｜ 西夏學者",
      avatar: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=150&auto=format&fit=crop&q=80",
      bio: "專研西夏古籍、絲路金石文字，喜在落日下探尋荒涼之美。",
      persona: "scholar",
      unreadCount: 0,
      messages: [
        {
          id: "m_init_scholar",
          text: "尊客，您好。看那窗外落日熔金，大漠無垠，我們何不煮一壺熱茶，聊聊那段黃金西夏古國的璀璨歲月？",
          sender: "scholar",
          senderName: "嵬名賢",
          timestamp: new Date(Date.now() - 3600000).toISOString()
        }
      ]
    },
    {
      id: "sunset",
      name: "朝歌 ｜ 金暉伴侶",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80",
      bio: "落日暉光凝結的智慧型 AI，以暖橙與金輝的哲理溫暖每一刻。",
      persona: "sunset",
      unreadCount: 0,
      messages: [
        {
          id: "m_init_sunset",
          text: "你好，我是金暉。不論今天遇到了什麼風雨，在太陽緩緩落下的時刻，一切都會化作溫暖的金色餘暉。今天想聊些什麼溫馨的事呢？",
          sender: "sunset",
          senderName: "朝歌",
          timestamp: new Date(Date.now() - 3000000).toISOString()
        }
      ]
    },
    {
      id: "explorer",
      name: "拓跋羽 ｜ 大漠探險家",
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80",
      bio: "穿越黃沙萬里與金色駝隊的絲路探險家，尋找失落的古文明綠洲。",
      persona: "explorer",
      unreadCount: 0,
      messages: [
        {
          id: "m_init_explorer",
          text: "嘿！我的駱駝剛在綠洲喝飽水，夕陽把整個沙丘照得像黃金鑄造的一樣！你準備好開啟新的大漠探險了嗎？",
          sender: "explorer",
          senderName: "拓跋羽",
          timestamp: new Date(Date.now() - 2400000).toISOString()
        }
      ]
    },
    {
      id: "concierge",
      name: "婉兒 ｜ 協作使者",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
      bio: "精通 Gmail、試算表、文件與簡報協作，隨時幫您在落日下整理文案。",
      persona: "concierge",
      unreadCount: 0,
      messages: [
        {
          id: "m_init_concierge",
          text: "您好！我是您的 Google Workspace 協作使者。我隨時可以為您把重要聊天內容轉存至 Gmail, Sheets, Docs, Slides，或連線 Google Drive 檔案。需要我的時候隨時呼喚我！",
          sender: "concierge",
          senderName: "婉兒",
          timestamp: new Date(Date.now() - 1800000).toISOString()
        }
      ]
    }
  ]);

  const [activeThreadId, setActiveThreadId] = useState<string>("scholar");
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAiReplying, setIsAiReplying] = useState(false);

  // SMS simulator states
  const [smsSender, setSmsSender] = useState("+886 912 345 678");
  const [smsText, setSmsText] = useState("提醒您：西夏落日研討會將在傍晚舉行，請確認已將講義上傳至雲端硬碟。");
  const [isSmsSending, setIsSmsSending] = useState(false);

  // Workspace integration states
  const [exportingMessage, setExportingMessage] = useState<Message | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportType, setExportType] = useState<"gmail_draft" | "gmail_send" | "doc" | "sheet">("gmail_draft");
  const [gmailRecipient, setGmailRecipient] = useState("");
  const [exportLoading, setExportLoading] = useState(false);
  const [exportSuccessInfo, setExportSuccessInfo] = useState<{ type: string; link: string; title: string } | null>(null);

  // Google Drive integration drawer states
  const [driveOpen, setDriveOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [customFileName, setCustomFileName] = useState("夕陽下的西夏對話錄.txt");
  const [customFileContent, setCustomFileContent] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Autoscroll chat history
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threads, activeThreadId, isAiReplying]);

  // Request notifications permission
  const requestPermission = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then((permission) => {
        setNotificationGranted(permission === "granted");
        if (permission === "granted") {
          playGoldenChime();
          new Notification("落日金暉 ｜ SunGlow Chat", {
            body: "即時簡訊與對話通知已成功啟用！"
          });
        }
      });
    }
  };

  // 1. Hook up Authentication
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setGmailRecipient(currentUser.email || "");
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Check notification permission state on mount
  useEffect(() => {
    if ("Notification" in window) {
      setNotificationGranted(Notification.permission === "granted");
    }
  }, []);

  // 2. Establish Server-Sent Events (SSE) connection for real-time notifications
  useEffect(() => {
    // Only connect if user is logged in
    if (!user) return;

    const eventSource = new EventSource("/api/events");

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.connected) {
          console.log("Real-time notifications connection established.");
        }
      } catch (err) {
        console.error("SSE parse error:", err);
      }
    };

    // Listen for custom "sms_received" events pushed from Express
    eventSource.addEventListener("sms_received", (event: any) => {
      try {
        const sms = JSON.parse(event.data) as SMS;

        // 1. Play Dynamic Audio chime
        playGoldenChime();

        // 2. Browser native desktop notifications
        if (Notification.permission === "granted") {
          new Notification(`【落日金暉 簡訊】${sms.sender}`, {
            body: sms.text,
            tag: sms.id
          });
        }

        // 3. Add to internal toasts queue
        setToasts((prev) => [
          ...prev,
          {
            id: sms.id,
            sender: sms.sender,
            text: sms.text,
            timestamp: sms.timestamp
          }
        ]);

        // Auto remove toast after 8 seconds
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== sms.id));
        }, 8000);

      } catch (err) {
        console.error("SMS notification processing error:", err);
      }
    });

    return () => {
      eventSource.close();
    };
  }, [user]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setGmailRecipient(result.user.email || "");
        playGoldenChime();
        // Request notification permission automatically after login
        if ("Notification" in window && Notification.permission === "default") {
          setTimeout(requestPermission, 1500);
        }
      }
    } catch (err: any) {
      console.error("Login Error:", err);
      setLoginError(err?.message || String(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
  };

  // 3. Send message & generate AI response
  const handleSendMessage = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isAiReplying) return;

    const currentText = inputText;
    setInputText("");

    const activeThread = threads.find((t) => t.id === activeThreadId)!;
    const userMsgId = "msg_user_" + Math.random().toString(36).substr(2, 9);
    const userMessageObj: Message = {
      id: userMsgId,
      text: currentText,
      sender: "user",
      senderName: user?.displayName || "尊客",
      timestamp: new Date().toISOString()
    };

    // Update locally with user's message
    const updatedThreads = threads.map((t) => {
      if (t.id === activeThreadId) {
        return {
          ...t,
          messages: [...t.messages, userMessageObj]
        };
      }
      return t;
    });
    setThreads(updatedThreads);

    // Call server API for Gemini AI Reply
    setIsAiReplying(true);
    try {
      const res = await fetch("/api/chat/reply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          persona: activeThread.persona,
          messageHistory: activeThread.messages.slice(-8), // Send last 8 messages for context
          userMessage: currentText,
          language: currentLanguage
        })
      });

      const responseData = await res.json();
      if (!res.ok) {
        throw new Error(responseData.error || "AI reply failed");
      }

      const aiMsgId = "msg_ai_" + Math.random().toString(36).substr(2, 9);
      const aiMessageObj: Message = {
        id: aiMsgId,
        text: responseData.reply,
        sender: activeThread.id,
        senderName: activeThread.name.split(" ｜ ")[0],
        timestamp: new Date().toISOString()
      };

      setThreads((prevThreads) =>
        prevThreads.map((t) => {
          if (t.id === activeThreadId) {
            return {
              ...t,
              messages: [...t.messages, aiMessageObj]
            };
          }
          return t;
        })
      );
    } catch (err: any) {
      console.error("AI Generation Error:", err);
      // Append fail message
      const aiMsgId = "msg_ai_err_" + Math.random().toString(36).substr(2, 9);
      const errMessageObj: Message = {
        id: aiMsgId,
        text: `【大漠風暴起 ｜ 連線中斷】抱歉，似乎黃沙遮蔽了傳輸的秘語。請確認您的服務器密鑰 (GEMINI_API_KEY) 是否已於 Secrets 設定，或稍後再試。`,
        sender: activeThread.id,
        senderName: activeThread.name.split(" ｜ ")[0],
        timestamp: new Date().toISOString()
      };
      setThreads((prevThreads) =>
        prevThreads.map((t) => {
          if (t.id === activeThreadId) {
            return {
              ...t,
              messages: [...t.messages, errMessageObj]
            };
          }
          return t;
        })
      );
    } finally {
      setIsAiReplying(false);
    }
  };

  // 4. Simulated SMS trigger endpoint
  const handleSimulateSMS = async () => {
    if (!smsSender.trim() || !smsText.trim() || isSmsSending) return;
    setIsSmsSending(true);

    try {
      const res = await fetch("/api/sms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sender: smsSender,
          text: smsText
        })
      });
      if (!res.ok) {
        throw new Error("Failed to send simulated SMS");
      }
    } catch (err) {
      console.error("Simulated SMS Error:", err);
    } finally {
      setIsSmsSending(false);
    }
  };

  // 5. Google Workspace Export implementation
  const triggerExportModal = (message: Message) => {
    setExportingMessage(message);
    setExportSuccessInfo(null);
    setExportModalOpen(true);
  };

  const executeWorkspaceExport = async () => {
    if (!token || !exportingMessage) return;
    setExportLoading(true);
    setExportSuccessInfo(null);

    const confirmationText = `落日金暉即將在您的 Google Workspace 執行新操作：將訊息「${exportingMessage.text.slice(0, 15)}...」寫入新文檔。您確認執行此操作嗎？`;
    if (!window.confirm(confirmationText)) {
      setExportLoading(false);
      return;
    }

    try {
      let resultLink = "";
      let resultTitle = "";

      if (exportType === "gmail_draft") {
        const title = `【落日金暉備忘】來自 ${exportingMessage.senderName} 的對話`;
        const html = `
          <div style="font-family: 'Times New Roman', serif, 'Songti TC'; background-color: #FFFDF9; border: 1px solid #D97706; padding: 24px; border-radius: 8px;">
            <h2 style="color: #991B1B; border-bottom: 2px solid #D97706; padding-bottom: 8px;">落日金暉 ｜ SunGlow Chat 備忘對話紀錄</h2>
            <p style="color: #111111; font-size: 16px; line-height: 1.6; background-color: #FFF; padding: 12px; border-left: 4px solid #EA580C;">
              ${exportingMessage.text}
            </p>
            <hr style="border: none; border-top: 1px solid #FBBF24; margin-top: 24px;" />
            <p style="font-size: 12px; color: #D97706; text-align: right;">
              匯出時間：${new Date().toLocaleString()}<br />
              發送人：${exportingMessage.senderName} ｜ 系統：落日金暉
            </p>
          </div>
        `;
        const draft = await createGmailDraft(token, gmailRecipient || user?.email || "", title, html);
        resultLink = `https://mail.google.com/mail/#drafts`;
        resultTitle = "Gmail 草稿備忘";
      } else if (exportType === "gmail_send") {
        const title = `【落日金暉即時】對話訊息紀錄`;
        const html = `
          <div style="font-family: 'Times New Roman', serif, 'Songti TC'; background-color: #FFFDF9; border: 1px solid #D97706; padding: 24px; border-radius: 8px;">
            <h2 style="color: #991B1B; border-bottom: 2px solid #D97706; padding-bottom: 8px;">落日金暉 ｜ SunGlow Chat 傳遞</h2>
            <p style="color: #111111; font-size: 16px; line-height: 1.6;">
              ${exportingMessage.text}
            </p>
            <hr style="border: none; border-top: 1px solid #FBBF24; margin-top: 24px;" />
            <p style="font-size: 12px; color: #D97706; text-align: right;">
              由 ${user?.displayName} 即時以郵件傳送 ｜ ${new Date().toLocaleString()}
            </p>
          </div>
        `;
        await sendGmailMessage(token, gmailRecipient, title, html);
        resultLink = `https://mail.google.com/mail/`;
        resultTitle = "Gmail 已傳送郵件";
      } else if (exportType === "doc") {
        const title = `落日金暉備忘錄-${exportingMessage.senderName}-${new Date().toLocaleDateString()}`;
        const content = `落日金暉 ｜ SunGlow Chat 備忘紀錄\n\n對話發言人：${exportingMessage.senderName}\n時間：${new Date(exportingMessage.timestamp).toLocaleString()}\n\n對話內容：\n${exportingMessage.text}\n\n----------------------------\n本文件由落日金暉 (SunGlow Chat) 協作系統自動生成。`;
        const docResult = await createGoogleDoc(token, title, content);
        resultLink = docResult.docUrl;
        resultTitle = docResult.title;
      } else if (exportType === "sheet") {
        const title = `落日金暉對話紀錄試算表-${new Date().toLocaleDateString()}`;
        const headers = ["發言者", "訊息內容", "發送時間"];
        const rows = [[exportingMessage.senderName, exportingMessage.text, new Date(exportingMessage.timestamp).toLocaleString()]];
        const sheetResult = await createGoogleSheet(token, title, headers, rows);
        resultLink = sheetResult.sheetUrl;
        resultTitle = title;
      }

      // Add to exported badges list inside the message
      const exportItemObj = {
        type: exportType === "gmail_draft" || exportType === "gmail_send" ? ("gmail" as const) : exportType === "doc" ? ("doc" as const) : ("sheet" as const),
        link: resultLink,
        title: resultTitle,
        timestamp: new Date().toISOString()
      };

      setThreads((prevThreads) =>
        prevThreads.map((t) => {
          return {
            ...t,
            messages: t.messages.map((m) => {
              if (m.id === exportingMessage.id) {
                return {
                  ...m,
                  exports: [...(m.exports || []), exportItemObj]
                };
              }
              return m;
            })
          };
        })
      );

      setExportSuccessInfo({
        type: exportType,
        link: resultLink,
        title: resultTitle
      });

      playGoldenChime();
    } catch (err: any) {
      console.error("Export Error:", err);
      alert("匯出失敗，請確認您的權限或稍後重試。錯誤：" + err.message);
    } finally {
      setExportLoading(false);
    }
  };

  // Export full thread history to Google Sheet
  const handleExportFullThreadToSheet = async () => {
    if (!token) return;
    const activeThread = threads.find((t) => t.id === activeThreadId)!;
    if (activeThread.messages.length === 0) return;

    if (!window.confirm(`確認將「${activeThread.name}」的所有對話紀錄（共 ${activeThread.messages.length} 筆）匯出成 Google Sheet 試算表？`)) return;

    setExportLoading(true);
    try {
      const title = `對話紀錄-${activeThread.name.split(" ｜ ")[0]}-${new Date().toLocaleDateString()}`;
      const headers = ["發言時間", "發言人", "訊息內容"];
      const rows = activeThread.messages.map((m) => [
        new Date(m.timestamp).toLocaleString(),
        m.senderName,
        m.text
      ]);

      const sheetResult = await createGoogleSheet(token, title, headers, rows);
      playGoldenChime();
      window.open(sheetResult.sheetUrl, "_blank");
    } catch (err: any) {
      console.error(err);
      alert("全線匯出試算表失敗: " + err.message);
    } finally {
      setExportLoading(false);
    }
  };

  // Export full thread history to Google Doc
  const handleExportFullThreadToDoc = async () => {
    if (!token) return;
    const activeThread = threads.find((t) => t.id === activeThreadId)!;
    if (activeThread.messages.length === 0) return;

    if (!window.confirm(`確認將「${activeThread.name}」的所有對話紀錄（共 ${activeThread.messages.length} 筆）編譯成 Google Doc 文件？`)) return;

    setExportLoading(true);
    try {
      const title = `大漠閣對話集-${activeThread.name.split(" ｜ ")[0]}-${new Date().toLocaleDateString()}`;
      let textContent = `落日金暉 ｜ SunGlow Chat 對話彙編錄\n==========================================\n\n`;
      textContent += `對話主體：${activeThread.name}\n備忘時間：${new Date().toLocaleString()}\n參與成員：${user?.displayName}、${activeThread.name.split(" ｜ ")[0]}\n\n`;
      textContent += `--- 對話歷史錄 ---\n\n`;

      activeThread.messages.forEach((m) => {
        textContent += `【${new Date(m.timestamp).toLocaleString()}】${m.senderName}：\n${m.text}\n\n`;
      });

      textContent += `\n==========================================\n落日夕霞黃金高級協作系統 彙整。`;

      const docResult = await createGoogleDoc(token, title, textContent);
      playGoldenChime();
      window.open(docResult.docUrl, "_blank");
    } catch (err: any) {
      console.error(err);
      alert("全線彙整 Docs 失敗: " + err.message);
    } finally {
      setExportLoading(false);
    }
  };

  // Toggle favorite / important flag
  const toggleMessageImportant = (messageId: string) => {
    setThreads((prevThreads) =>
      prevThreads.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            messages: t.messages.map((m) => {
              if (m.id === messageId) {
                return { ...m, isImportant: !m.isImportant };
              }
              return m;
            })
          };
        }
        return t;
      })
    );
  };

  // 6. Google Drive list and upload methods
  const loadDriveFiles = async () => {
    if (!token) return;
    setLoadingDrive(true);
    try {
      const files = await listDriveFiles(token);
      setDriveFiles(files);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDrive(false);
    }
  };

  const handleUploadFileToDrive = async () => {
    if (!token || !customFileName || !customFileContent.trim() || uploadingFile) return;
    setUploadingFile(true);

    try {
      const result = await uploadFileToDrive(token, customFileName, customFileContent);
      playGoldenChime();
      setCustomFileContent("");
      await loadDriveFiles(); // refresh list
      
      // Automatically share it into the chat
      const activeThread = threads.find((t) => t.id === activeThreadId)!;
      const shareMsgId = "msg_drive_share_" + Math.random().toString(36).substr(2, 9);
      const shareText = `【雲端檔案共享】我已上傳並共享了 Google Drive 檔案：『${result.name}』。您可以點擊下方連結直接查看此協作檔案。`;
      const shareMessageObj: Message = {
        id: shareMsgId,
        text: shareText,
        sender: "user",
        senderName: user?.displayName || "尊客",
        timestamp: new Date().toISOString(),
        exports: [
          {
            type: "drive",
            link: result.webViewLink,
            title: result.name,
            timestamp: new Date().toISOString()
          }
        ]
      };

      setThreads((prevThreads) =>
        prevThreads.map((t) => {
          if (t.id === activeThreadId) {
            return {
              ...t,
              messages: [...t.messages, shareMessageObj]
            };
          }
          return t;
        })
      );
    } catch (err: any) {
      alert("上傳 Google Drive 失敗: " + err.message);
    } finally {
      setUploadingFile(false);
    }
  };

  // Open Drive Drawer & fetch files
  useEffect(() => {
    if (driveOpen && token) {
      loadDriveFiles();
    }
  }, [driveOpen, token]);

  // Filter threads based on search query
  const filteredThreads = threads.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.bio.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeThread = threads.find((t) => t.id === activeThreadId)!;

  // Render Login Component (Sunrise Crest/Aesthetic)
  if (needsAuth) {
    const isInIframe = typeof window !== "undefined" && window.self !== window.top;

    return (
      <div className="min-h-screen bg-sunset-black flex flex-col items-center justify-center p-6 relative overflow-hidden font-roman select-none">
        {/* Abstract Glowing Sun Background Decoration */}
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-sunset-red/35 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-sunset-orange/25 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] rounded-full bg-sunset-yellow/10 blur-3xl pointer-events-none" />

        {/* Elegant Gold-Border Container */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-full max-w-md gold-border p-8 text-center bg-sunset-charcoal/90 backdrop-blur-md relative z-10 rounded-2xl"
        >
          {/* Language Selector inside login card */}
          <div className="flex justify-end mb-4">
            <select
              value={currentLanguage}
              onChange={(e) => setCurrentLanguage(e.target.value as Language)}
              className="bg-sunset-black/50 border border-sunset-gold/30 text-sunset-yellow rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-sunset-yellow font-songti cursor-pointer"
            >
              <option value="zh-tw">繁體中文 (ZH-TW)</option>
              <option value="zh-cn">简体中文 (ZH-CN)</option>
              <option value="en">English (EN)</option>
              <option value="tr">Türkçe (TR)</option>
              <option value="ja">日本語 (JA)</option>
              <option value="ko">한국어 (KO)</option>
              <option value="ru">Русский (RU)</option>
              <option value="fr">Français (FR)</option>
              <option value="es">Español (ES)</option>
            </select>
          </div>

          {/* Glowing central Sun icon */}
          <div className="relative inline-block mb-6">
            <div className="absolute inset-0 bg-sunset-yellow/30 blur-xl rounded-full scale-125" />
            <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-sunset-red via-sunset-orange to-sunset-yellow flex items-center justify-center border-2 border-sunset-yellow shadow-2xl">
              <Sparkles className="w-10 h-10 text-sunset-white animate-pulse" />
            </div>
          </div>

          <h1 className="text-4xl tracking-widest text-sunset-white uppercase font-display gold-glow mb-2 font-bold">
            {translations[currentLanguage].title}
          </h1>
          <p className="text-sm tracking-wider text-sunset-yellow/80 uppercase font-roman mb-6">
            {translations[currentLanguage].subtitle}
          </p>

          <p className="text-sm leading-relaxed text-sunset-white/70 font-songti mb-8 text-justify border-y border-sunset-gold/30 py-4">
            {translations[currentLanguage].loginDesc}
          </p>

          {isInIframe && (
            <div className="mb-6 p-4 rounded-xl bg-sunset-yellow/10 border border-sunset-gold/30 text-left">
              <p className="text-xs text-sunset-yellow font-songti leading-relaxed mb-2.5">
                {loginErrorWarnings[currentLanguage]?.iframeNotice}
              </p>
              <button
                onClick={() => window.open(window.location.href, "_blank")}
                className="w-full py-2 bg-sunset-yellow/20 hover:bg-sunset-yellow/30 border border-sunset-gold text-sunset-white font-semibold text-xs rounded-lg transition-all font-sans cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{loginErrorWarnings[currentLanguage]?.openNewTabBtn}</span>
              </button>
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="w-full gsi-material-button py-3 cursor-pointer hover:scale-[1.02] transition-transform duration-200 active:scale-95 flex items-center justify-center gap-3 bg-white text-gray-800 rounded-lg shadow-xl"
            id="login-btn"
          >
            {isLoggingIn ? (
              <div className="w-5 h-5 border-2 border-sunset-gold border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                </svg>
                <span className="font-sans font-medium text-gray-800">{translations[currentLanguage].loginButton}</span>
              </>
            )}
          </button>

          {loginError && (
            <div className="mt-4 p-4 rounded-xl bg-sunset-red/10 border border-sunset-red/30 text-left text-xs text-sunset-yellow font-songti leading-relaxed">
              <p className="font-bold text-sunset-red/90 mb-1">
                {currentLanguage === "en" ? "Authentication Notice:" : "登入提示："}
              </p>
              <p className="mb-3 text-sunset-white/80">
                {loginErrorWarnings[currentLanguage]?.genericError}
              </p>
              <p className="text-[10px] text-sunset-white/50 bg-black/35 p-2 rounded-md font-mono overflow-auto max-h-16 mb-2">
                {loginError}
              </p>
              {!isInIframe && (
                <button
                  onClick={() => window.open(window.location.href, "_blank")}
                  className="w-full py-1.5 bg-sunset-yellow/20 hover:bg-sunset-yellow/30 border border-sunset-gold text-sunset-white text-xs rounded-md transition-all font-sans cursor-pointer flex items-center justify-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{loginErrorWarnings[currentLanguage]?.openNewTabBtn}</span>
                </button>
              )}
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  // Render Full application UI
  return (
    <div className="h-screen bg-sunset-black flex flex-col overflow-hidden font-roman text-sunset-charcoal">
      
      {/* Toast notifications container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className="pointer-events-auto w-full bg-sunset-charcoal/95 border-2 border-sunset-yellow text-sunset-white p-4 rounded-xl shadow-2xl flex gap-3 items-start relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-sunset-yellow to-sunset-orange" />
              <div className="bg-sunset-red/30 p-2 rounded-lg text-sunset-yellow">
                <Bell className="w-5 h-5 animate-bounce" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase tracking-widest text-sunset-yellow">{translations[currentLanguage].smsSimulatorTitle}</span>
                  <span className="text-[10px] text-white/50">{new Date(toast.timestamp).toLocaleTimeString()}</span>
                </div>
                <h4 className="text-sm font-semibold font-songti text-sunset-white">傳送人：{toast.sender}</h4>
                <p className="text-xs text-white/80 font-songti mt-1">{toast.text}</p>
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-white/40 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Primary Header */}
      <header className="bg-sunset-charcoal border-b border-sunset-gold/30 px-6 py-4 flex items-center justify-between text-sunset-white shrink-0 relative">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-sunset-red to-sunset-yellow flex items-center justify-center border border-sunset-yellow shadow-inner">
            <Sparkles className="w-5 h-5 text-sunset-white" />
          </div>
          <div>
            <h1 className="text-2xl font-display tracking-widest text-sunset-white gold-glow font-bold leading-none">
              {translations[currentLanguage].title}
            </h1>
            <span className="text-[10px] uppercase text-sunset-yellow/80 tracking-wider">
              {translations[currentLanguage].subtitle}
            </span>
          </div>
        </div>

        {/* User context & header actions */}
        <div className="flex items-center gap-4">
          {/* Notification permission button */}
          {!notificationGranted && (
            <button
              onClick={requestPermission}
              className="text-xs flex items-center gap-1.5 bg-sunset-red/20 border border-sunset-red text-sunset-yellow hover:bg-sunset-red/40 px-3 py-1.5 rounded-lg transition-all"
            >
              <Bell className="w-3.5 h-3.5 animate-pulse" />
              <span className="font-songti font-medium">{translations[currentLanguage].notificationsBtn}</span>
            </button>
          )}

          {notificationGranted && (
            <span className="hidden md:flex items-center gap-1.5 text-xs text-emerald-500 bg-emerald-500/10 px-2 py-1 border border-emerald-500/20 rounded-md">
              <Check className="w-3.5 h-3.5" />
              <span className="font-songti">{translations[currentLanguage].notificationsEnabled}</span>
            </span>
          )}

          <div className="h-6 w-[1px] bg-sunset-gold/30" />

          {/* Language Switcher Dropdown */}
          <select
            value={currentLanguage}
            onChange={(e) => setCurrentLanguage(e.target.value as Language)}
            className="bg-sunset-black/50 border border-sunset-gold/30 text-sunset-yellow rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-sunset-yellow font-songti cursor-pointer"
          >
            <option value="zh-tw">繁體中文</option>
            <option value="zh-cn">简体中文</option>
            <option value="en">English</option>
            <option value="tr">Türkçe</option>
            <option value="ja">日本語</option>
            <option value="ko">한국어</option>
            <option value="ru">Русский</option>
            <option value="fr">Français</option>
            <option value="es">Español</option>
          </select>

          <div className="h-6 w-[1px] bg-sunset-gold/30" />

          {/* User profile capsule */}
          <div className="flex items-center gap-2">
            <img
              src={user?.photoURL || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80"}
              alt="Avatar"
              className="w-8 h-8 rounded-full border border-sunset-yellow"
            />
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-sunset-white truncate max-w-[120px]">
                {user?.displayName}
              </p>
              <p className="text-[9px] text-sunset-yellow/80 truncate max-w-[120px]">
                {user?.email}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="登出"
            className="p-1.5 hover:bg-sunset-red/20 hover:text-sunset-red rounded-lg transition-colors border border-transparent hover:border-sunset-red/30"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Side Navigation Panel: Threads & Search */}
        <aside className="w-80 border-r border-sunset-gold/20 bg-sunset-black flex flex-col shrink-0">
          <div className="p-4 border-b border-sunset-gold/10">
            <div className="relative">
              <Search className="w-4 h-4 text-sunset-gold absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder={translations[currentLanguage].searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-sunset-charcoal/50 border border-sunset-gold/20 text-sunset-white placeholder-sunset-gold/40 pl-9 pr-4 py-2 rounded-xl text-sm font-songti focus:outline-none focus:border-sunset-yellow/50"
              />
            </div>
          </div>

          {/* Contact Threads List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredThreads.map((thread) => {
              const isActive = thread.id === activeThreadId;
              const lastMsg = thread.messages[thread.messages.length - 1];
              return (
                <button
                  key={thread.id}
                  onClick={() => setActiveThreadId(thread.id)}
                  className={`w-full text-left p-3.5 rounded-xl transition-all flex gap-3 relative ${
                    isActive
                      ? "bg-sunset-charcoal/90 border border-sunset-gold shadow-lg"
                      : "hover:bg-sunset-charcoal/30 border border-transparent text-sunset-white/70 hover:text-sunset-white"
                  }`}
                >
                  <div className="relative">
                    <img
                      src={thread.avatar}
                      alt={thread.name}
                      className="w-12 h-12 rounded-full border-2 border-sunset-gold/40 object-cover"
                    />
                    {isActive && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-sunset-yellow rounded-full border-2 border-sunset-black animate-pulse" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <h3 className="text-sm font-bold font-songti text-sunset-white truncate">
                        {thread.name.split(" ｜ ")[0]}
                      </h3>
                      <span className="text-[10px] text-sunset-gold/80">
                        {thread.name.split(" ｜ ")[1]}
                      </span>
                    </div>
                    <p className="text-xs font-songti text-sunset-gold/70 italic truncate mb-1">
                      {thread.bio}
                    </p>
                    <p className="text-[11px] font-songti text-sunset-white/50 truncate">
                      {lastMsg ? lastMsg.text : translations[currentLanguage].noMessages}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Info Box in Left panel footer */}
          <div className="p-4 border-t border-sunset-gold/10 bg-sunset-charcoal/20">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-sunset-yellow mb-1">
              {translations[currentLanguage].workspaceConsoleTitle}
            </h4>
            <p className="text-[10px] text-sunset-white/60 font-songti leading-relaxed">
              {translations[currentLanguage].workspaceConsoleDesc}
            </p>
          </div>
        </aside>

        {/* Central Chat Thread Stage */}
        <main className="flex-1 bg-sunset-white flex flex-col overflow-hidden relative">
          
          {/* Thread header */}
          <div className="bg-sunset-cream border-b border-sunset-gold/20 px-6 py-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <img
                src={activeThread.avatar}
                alt={activeThread.name}
                className="w-10 h-10 rounded-full border-2 border-sunset-gold object-cover"
              />
              <div>
                <h2 className="text-lg font-bold font-songti text-sunset-red leading-tight">
                  {activeThread.name}
                </h2>
                <p className="text-xs text-sunset-gold/80 italic font-songti">
                  {activeThread.bio}
                </p>
              </div>
            </div>

            {/* Quick full-thread compile tools */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportFullThreadToDoc}
                disabled={activeThread.messages.length === 0}
                className="p-2 hover:bg-sunset-yellow/20 border border-sunset-gold/30 rounded-lg text-sunset-gold text-xs flex items-center gap-1.5 font-songti font-medium disabled:opacity-40 font-bold"
                title={translations[currentLanguage].compileDocBtn}
              >
                <FileText className="w-4 h-4" />
                <span>{translations[currentLanguage].compileDocBtn}</span>
              </button>
              <button
                onClick={handleExportFullThreadToSheet}
                disabled={activeThread.messages.length === 0}
                className="p-2 hover:bg-sunset-yellow/20 border border-sunset-gold/30 rounded-lg text-sunset-gold text-xs flex items-center gap-1.5 font-songti font-medium disabled:opacity-40 font-bold"
                title={translations[currentLanguage].compileSheetBtn}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{translations[currentLanguage].compileSheetBtn}</span>
              </button>
            </div>
          </div>

          {/* Active dialogue scroll stage */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[radial-gradient(#F59E0B08_1px,transparent_1px)] [background-size:16px_16px]">
            {activeThread.messages.map((msg) => {
              const isUser = msg.sender === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-[85%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"}`}
                >
                  {/* Chat Avatar */}
                  {!isUser && (
                    <img
                      src={activeThread.avatar}
                      alt="Avatar"
                      className="w-9 h-9 rounded-full border border-sunset-gold shrink-0 object-cover mt-1"
                    />
                  )}

                  {/* Speech bubble */}
                  <div className="space-y-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold font-songti ${isUser ? "text-sunset-gold" : "text-sunset-red"}`}>
                        {msg.senderName}
                      </span>
                      <span className="text-[8px] text-sunset-charcoal/40">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </span>
                      {msg.isImportant && (
                        <Star className="w-3.5 h-3.5 fill-sunset-yellow text-sunset-gold" />
                      )}
                    </div>

                    <div
                      className={`p-4 rounded-2xl relative group ${
                        isUser
                          ? "bg-gradient-to-br from-sunset-red to-sunset-orange text-sunset-white rounded-tr-none shadow-md"
                          : "bg-white border border-sunset-gold/30 text-sunset-charcoal rounded-tl-none shadow-sm"
                      }`}
                    >
                      <p className="text-sm font-songti leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </p>

                      {/* Display attached workspace export files */}
                      {msg.exports && msg.exports.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-sunset-gold/10 flex flex-wrap gap-2">
                          {msg.exports.map((exp, i) => (
                            <a
                              key={i}
                              href={exp.link}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] inline-flex items-center gap-1 bg-sunset-yellow/10 border border-sunset-yellow text-sunset-gold py-1 px-2 rounded-md hover:bg-sunset-yellow/20"
                            >
                              {exp.type === "gmail" ? (
                                <Mail className="w-3 h-3" />
                              ) : exp.type === "doc" ? (
                                <FileText className="w-3 h-3" />
                              ) : exp.type === "drive" ? (
                                <Cloud className="w-3 h-3" />
                              ) : (
                                <FileSpreadsheet className="w-3 h-3" />
                              )}
                              <span className="font-songti truncate max-w-[120px]">{exp.title}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Micro actions overlay on hover */}
                      <div
                        className={`absolute top-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1.5 ${
                          isUser ? "-left-20" : "-right-20"
                        }`}
                      >
                        <button
                          onClick={() => toggleMessageImportant(msg.id)}
                          className="p-1.5 bg-white border border-sunset-gold/20 hover:border-sunset-yellow text-sunset-gold rounded-full shadow-md transition-colors"
                          title="標記為重要"
                        >
                          <Star className={`w-3.5 h-3.5 ${msg.isImportant ? "fill-sunset-yellow" : ""}`} />
                        </button>
                        <button
                          onClick={() => triggerExportModal(msg)}
                          className="p-1.5 bg-white border border-sunset-gold/20 hover:border-sunset-red text-sunset-red rounded-full shadow-md transition-colors"
                          title="匯出至 Workspace"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* AI thinking state */}
            {isAiReplying && (
              <div className="flex gap-3 mr-auto max-w-[85%]">
                <img
                  src={activeThread.avatar}
                  alt="Avatar"
                  className="w-9 h-9 rounded-full border border-sunset-gold shrink-0 object-cover mt-1"
                />
                <div className="space-y-1 text-left">
                  <span className="text-[10px] font-bold font-songti text-sunset-red">
                    {activeThread.name.split(" ｜ ")[0]}
                  </span>
                  <div className="bg-white border border-sunset-gold/20 p-4 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-3">
                    <div className="flex space-x-1.5">
                      <div className="w-2 h-2 bg-sunset-red rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 bg-sunset-orange rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 bg-sunset-yellow rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                    <span className="text-xs text-sunset-gold italic font-songti">{translations[currentLanguage].aiReplying}</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Action Utilities: SMS Panel, Drive trigger */}
          <div className="bg-sunset-cream border-t border-sunset-gold/20 px-6 py-4 flex flex-col gap-4">
            
            {/* Quick trigger row */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Drive trigger */}
              <button
                onClick={() => setDriveOpen(true)}
                className="text-xs inline-flex items-center gap-1.5 bg-sunset-yellow/10 hover:bg-sunset-yellow/20 border border-sunset-yellow text-sunset-gold px-3.5 py-1.5 rounded-xl font-songti font-medium transition-colors font-bold"
              >
                <Cloud className="w-4 h-4" />
                <span>+ {translations[currentLanguage].driveDrawerTitle}</span>
              </button>

              {/* SMS Simulator collapsible launcher */}
              <div className="flex items-center gap-2 border border-sunset-gold/20 rounded-xl p-1.5 bg-sunset-black/5">
                <Smartphone className="w-4 h-4 text-sunset-red" />
                <span className="text-xs font-bold text-sunset-charcoal font-songti">{translations[currentLanguage].smsSimulatorTitle}</span>
                <input
                  type="text"
                  placeholder={translations[currentLanguage].smsSenderLabel}
                  value={smsSender}
                  onChange={(e) => setSmsSender(e.target.value)}
                  className="bg-white border border-sunset-gold/10 text-xs px-2 py-1 rounded w-32 font-roman focus:outline-none focus:border-sunset-gold"
                />
                <input
                  type="text"
                  placeholder={translations[currentLanguage].smsContentLabel}
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  className="bg-white border border-sunset-gold/10 text-xs px-2 py-1 rounded w-64 font-songti focus:outline-none focus:border-sunset-gold"
                />
                <button
                  onClick={handleSimulateSMS}
                  disabled={isSmsSending}
                  className="bg-gradient-to-r from-sunset-red to-sunset-orange hover:from-sunset-crimson text-sunset-white text-xs px-3 py-1 rounded-lg font-songti font-bold shadow-md transition-all disabled:opacity-50"
                >
                  {isSmsSending ? translations[currentLanguage].smsSimulating : translations[currentLanguage].smsSendBtn}
                </button>
              </div>
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="flex gap-3">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={translations[currentLanguage].inputPlaceholder}
                className="flex-1 bg-white border border-sunset-gold/30 text-sunset-charcoal pl-4 pr-4 py-3 rounded-2xl text-sm font-songti placeholder-sunset-gold/40 focus:outline-none focus:border-sunset-red focus:ring-1 focus:ring-sunset-red resize-none h-12"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
              />
              <button
                type="submit"
                className="bg-gradient-to-br from-sunset-red via-sunset-orange to-sunset-yellow hover:scale-[1.03] transition-transform text-sunset-white px-6 rounded-2xl flex items-center justify-center shadow-lg cursor-pointer"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>
        </main>
      </div>

      {/* Export Workspace Details Modal */}
      {exportModalOpen && exportingMessage && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-lg bg-sunset-cream border-2 border-sunset-gold p-6 rounded-2xl shadow-2xl relative text-left"
          >
            <button
              onClick={() => {
                setExportModalOpen(false);
                setExportSuccessInfo(null);
              }}
              className="absolute top-4 right-4 text-sunset-gold hover:text-sunset-red"
            >
              <X className="w-6 h-6" />
            </button>

            <h3 className="text-xl font-bold font-songti text-sunset-red border-b border-sunset-gold/20 pb-2 mb-4">
              {translations[currentLanguage].exportModalTitle}
            </h3>

            {/* Success display */}
            {exportSuccessInfo ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-600 border border-emerald-400">
                  <CheckCircle className="w-10 h-10" />
                </div>
                <h4 className="text-lg font-bold font-songti text-emerald-700">{translations[currentLanguage].exportModalSuccess}</h4>
                <p className="text-sm text-sunset-charcoal font-songti">
                  『<span className="font-bold">{exportSuccessInfo.title}</span>』
                </p>
                <div className="pt-4 flex justify-center gap-3">
                  <a
                    href={exportSuccessInfo.link}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-gradient-to-r from-sunset-gold to-sunset-orange hover:scale-105 transition-all text-sunset-white text-sm px-6 py-2.5 rounded-xl font-songti font-bold flex items-center gap-2 shadow-md"
                  >
                    <span>Link</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => {
                      setExportModalOpen(false);
                      setExportSuccessInfo(null);
                    }}
                    className="border border-sunset-gold/30 text-sunset-gold text-sm px-5 py-2.5 rounded-xl font-songti"
                  >
                    {translations[currentLanguage].exportModalClose}
                  </button>
                </div>
              </div>
            ) : (
              // Selection interface
              <div className="space-y-4 font-songti">
                <p className="text-xs text-sunset-charcoal/70 bg-sunset-yellow/10 border border-sunset-yellow/30 p-2.5 rounded-lg leading-relaxed">
                  {translations[currentLanguage].exportModalDesc}
                </p>

                {/* Target service selector tabs */}
                <div className="grid grid-cols-4 gap-2">
                  <button
                    onClick={() => setExportType("gmail_draft")}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                      exportType === "gmail_draft"
                        ? "bg-sunset-yellow/10 border-sunset-yellow text-sunset-gold"
                        : "bg-white border-sunset-gold/20 hover:border-sunset-yellow text-sunset-charcoal/60"
                    }`}
                  >
                    <Mail className="w-5 h-5" />
                    <span className="text-[10px] font-bold">Gmail</span>
                  </button>

                  <button
                    onClick={() => setExportType("gmail_send")}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                      exportType === "gmail_send"
                        ? "bg-sunset-yellow/10 border-sunset-yellow text-sunset-gold"
                        : "bg-white border-sunset-gold/20 hover:border-sunset-yellow text-sunset-charcoal/60"
                    }`}
                  >
                    <Send className="w-5 h-5" />
                    <span className="text-[10px] font-bold">Gmail Send</span>
                  </button>

                  <button
                    onClick={() => setExportType("doc")}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                      exportType === "doc"
                        ? "bg-sunset-yellow/10 border-sunset-yellow text-sunset-gold"
                        : "bg-white border-sunset-gold/20 hover:border-sunset-yellow text-sunset-charcoal/60"
                    }`}
                  >
                    <FileText className="w-5 h-5" />
                    <span className="text-[10px] font-bold">Docs</span>
                  </button>

                  <button
                    onClick={() => setExportType("sheet")}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                      exportType === "sheet"
                        ? "bg-sunset-yellow/10 border-sunset-yellow text-sunset-gold"
                        : "bg-white border-sunset-gold/20 hover:border-sunset-yellow text-sunset-charcoal/60"
                    }`}
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                    <span className="text-[10px] font-bold">Sheets</span>
                  </button>
                </div>

                {/* Gmail fields */}
                {(exportType === "gmail_draft" || exportType === "gmail_send") && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-sunset-charcoal">
                      {translations[currentLanguage].exportModalRecipientLabel}
                    </label>
                    <input
                      type="email"
                      value={gmailRecipient}
                      onChange={(e) => setGmailRecipient(e.target.value)}
                      placeholder="your-email@gmail.com"
                      className="w-full bg-white border border-sunset-gold/30 text-sunset-charcoal px-3 py-2 rounded-xl text-sm"
                    />
                  </div>
                )}

                <div className="pt-4 flex justify-end gap-3">
                  <button
                    onClick={() => setExportModalOpen(false)}
                    className="border border-sunset-gold/30 text-sunset-gold text-sm px-5 py-2 rounded-xl"
                  >
                    {translations[currentLanguage].exportModalClose}
                  </button>
                  <button
                    onClick={executeWorkspaceExport}
                    disabled={exportLoading}
                    className="bg-gradient-to-r from-sunset-red to-sunset-orange hover:from-sunset-crimson hover:scale-105 transition-all text-sunset-white text-sm px-6 py-2 rounded-xl font-bold flex items-center gap-1.5 shadow-md disabled:opacity-50"
                  >
                    {exportLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{translations[currentLanguage].exportModalConfirmBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Google Drive Collaborative Drawer */}
      {driveOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 flex justify-end">
          {/* Backdrop closer */}
          <div className="absolute inset-0" onClick={() => setDriveOpen(false)} />
          
          <motion.div
            initial={{ x: 350 }}
            animate={{ x: 0 }}
            exit={{ x: 350 }}
            className="relative w-full max-w-md bg-sunset-cream border-l-2 border-sunset-gold h-full z-50 flex flex-col shadow-2xl text-left"
          >
            {/* Header */}
            <div className="p-4 border-b border-sunset-gold/20 flex justify-between items-center bg-sunset-charcoal text-sunset-white">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-sunset-yellow" />
                <h3 className="text-md font-bold font-songti gold-glow">{translations[currentLanguage].driveDrawerTitle}</h3>
              </div>
              <button onClick={() => setDriveOpen(false)} className="text-white/60 hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Tabbed interface: 1) Browse, 2) Compile & Upload */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 font-songti text-sm">
              
              {/* Box 1: Compile Dialogue Transcript and Upload */}
              <div className="border border-sunset-gold/30 rounded-2xl p-4 bg-white space-y-3 shadow-sm">
                <h4 className="text-xs font-bold text-sunset-red uppercase tracking-wide flex items-center gap-1">
                  <Upload className="w-4 h-4" />
                  <span>{translations[currentLanguage].driveDrawerUploadTitle}</span>
                </h4>
                <p className="text-[11px] text-sunset-charcoal/60 leading-relaxed">
                  {translations[currentLanguage].workspaceConsoleDesc}
                </p>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">{translations[currentLanguage].driveDrawerFileNameLabel}：</label>
                  <input
                    type="text"
                    value={customFileName}
                    onChange={(e) => setCustomFileName(e.target.value)}
                    className="w-full bg-sunset-cream border border-sunset-gold/30 px-3 py-1.5 rounded-lg text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">{translations[currentLanguage].driveDrawerContentLabel}：</label>
                  <textarea
                    value={customFileContent}
                    onChange={(e) => setCustomFileContent(e.target.value)}
                    placeholder="..."
                    className="w-full h-24 bg-sunset-cream border border-sunset-gold/30 p-2.5 rounded-lg text-xs resize-none"
                  />
                </div>

                <button
                  onClick={handleUploadFileToDrive}
                  disabled={uploadingFile || !customFileContent.trim()}
                  className="w-full py-2 bg-gradient-to-r from-sunset-red to-sunset-orange hover:from-sunset-crimson text-white rounded-lg text-xs font-bold shadow transition-all disabled:opacity-50"
                >
                  {uploadingFile ? translations[currentLanguage].driveDrawerUploading : translations[currentLanguage].driveDrawerUploadBtn}
                </button>
              </div>

              {/* Box 2: Browse Google Drive and Share */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-sunset-red uppercase tracking-wide flex items-center gap-1">
                    <Cloud className="w-4 h-4" />
                    <span>{translations[currentLanguage].driveDrawerFileListTitle}</span>
                  </h4>
                  <button
                    onClick={loadDriveFiles}
                    className="text-[10px] text-sunset-gold underline"
                  >
                    Refresh
                  </button>
                </div>

                {loadingDrive ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="w-8 h-8 border-2 border-sunset-gold border-t-transparent rounded-full animate-spin mx-auto" />
                    <span className="text-xs text-sunset-gold">{translations[currentLanguage].driveDrawerLoadingFiles}</span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[250px] overflow-y-auto border border-sunset-gold/20 rounded-xl p-2 bg-white">
                    {driveFiles.length === 0 ? (
                      <p className="text-xs text-sunset-charcoal/50 text-center py-8">{translations[currentLanguage].driveDrawerNoFiles}</p>
                    ) : (
                      driveFiles.map((file) => (
                        <div
                          key={file.id}
                          className="p-2 border-b border-sunset-gold/10 last:border-b-0 hover:bg-sunset-yellow/5 flex justify-between items-center gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-sunset-charcoal truncate">{file.name}</p>
                            <p className="text-[9px] text-sunset-charcoal/50">
                              {new Date(file.createdTime || "").toLocaleDateString()} ｜ {file.mimeType.split(".").pop()?.toUpperCase()}
                            </p>
                          </div>
                          
                          <div className="flex gap-1.5">
                            {/* Insert reference into chat */}
                            <button
                              onClick={() => {
                                const activeThread = threads.find((t) => t.id === activeThreadId)!;
                                const shareMsgId = "msg_drive_share_" + Math.random().toString(36).substr(2, 9);
                                const shareMessageObj: Message = {
                                  id: shareMsgId,
                                  text: `【雲端檔案分享】我將 Google Drive 上的『${file.name}』共享至了當前頻道中。`,
                                  sender: "user",
                                  senderName: user?.displayName || "尊客",
                                  timestamp: new Date().toISOString(),
                                  exports: [
                                    {
                                      type: "drive",
                                      link: file.webViewLink || `https://drive.google.com/open?id=${file.id}`,
                                      title: file.name,
                                      timestamp: new Date().toISOString()
                                    }
                                  ]
                                };
                                setThreads((prevThreads) =>
                                  prevThreads.map((t) => {
                                    if (t.id === activeThreadId) {
                                      return {
                                        ...t,
                                        messages: [...t.messages, shareMessageObj]
                                      };
                                    }
                                    return t;
                                  })
                                );
                                setDriveOpen(false);
                              }}
                              className="text-[10px] bg-sunset-yellow/20 text-sunset-gold border border-sunset-gold/30 px-2 py-1 rounded hover:bg-sunset-yellow/30"
                            >
                              帶入對話
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
