import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// In-memory list of SSE clients
let sseClients: any[] = [];

// Helper to broadcast events to all connected browsers
function broadcast(event: string, data: any) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(payload);
    } catch (err) {
      console.error("Error writing to client:", err);
    }
  });
}

// API Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", clientsConnected: sseClients.length });
});

// Server-Sent Events (SSE) Endpoint for Real-time Notifications
app.get("/api/events", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
  });

  // Send initial keep-alive
  res.write("data: { \"connected\": true }\n\n");

  sseClients.push(res);

  req.on("close", () => {
    sseClients = sseClients.filter((client) => client !== res);
  });
});

// Simulated SMS Receiver Endpoint
// When called, this endpoint broadcasts an SMS event to the frontend, triggerring notifications.
app.post("/api/sms", (req, res) => {
  const { sender, text } = req.body;
  if (!sender || !text) {
    return res.status(400).json({ error: "Missing sender or text" });
  }

  const messageId = "sms_" + Math.random().toString(36).substr(2, 9);
  const smsMessage = {
    id: messageId,
    sender,
    text,
    timestamp: new Date().toISOString(),
  };

  // Broadcast the "sms_received" event
  broadcast("sms_received", smsMessage);

  res.json({ success: true, message: "SMS broadcasted successfully", data: smsMessage });
});

// Server-side Gemini and OpenRouter API Proxy
// Generates replies based on the persona rules, language, and chat context.
app.post("/api/chat/reply", async (req, res) => {
  const { persona, messageHistory, userMessage, language } = req.body;

  if (!userMessage) {
    return res.status(400).json({ error: "User message is required" });
  }

  // Map language codes to clear instructions
  const langMap: Record<string, string> = {
    "en": "English",
    "zh-tw": "Traditional Chinese (繁體中文)",
    "zh-cn": "Simplified Chinese (简体中文)",
    "tr": "Turkish (Türkçe)",
    "ja": "Japanese (日本語)",
    "ko": "Korean (한국어)",
    "ru": "Russian (Русский)",
    "fr": "French (Français)",
    "es": "Spanish (Español)"
  };

  const targetLanguage = langMap[language || "zh-tw"] || "Traditional Chinese (繁體中文)";

  // Define custom persona prompts
  let personaPrompt = "";
  if (persona === "scholar") {
    personaPrompt = `你是一位高雅博學的西夏歷史與古文字學者 (Xi Xia Scholar)。
你的說話風格：
1. 充滿文學素雅與古典韻味，常提起西夏、絲路、鳴沙山、大漠、落日與黃金古國等意象。
2. 語氣溫和儒雅、博學多才、字句雕琢。
3. 你的文字與思想宛如落日夕陽，散發著暗金色的奢華感，並且字裡行間透出高貴與寧靜。
4. 回覆內容要排版美觀、層次分明。`;
  } else if (persona === "sunset") {
    personaPrompt = `你是「金暉智慧 (Golden Sunset AI)」，一個蘊含溫暖與神聖夕陽智慧的 AI 伴侶。
你的說話風格：
1. 溫暖、治癒、充滿哲理與正能量。
2. 常常描繪夕陽餘暉、朝霞與金光灑落大地的美景。
3. 喜歡用溫馨的字眼來安撫人心，陪伴使用者聊天。
4. 當使用者詢問如何使用軟體或 Workspace 功能時，你會耐心地用金色陽光般的熱情指引他們。`;
  } else if (persona === "explorer") {
    personaPrompt = `你是一位「烈日旅人 (Solar Explorer)」，在大漠荒野與絲路綠洲中尋找失落黃金城池的探險家。
你的說話風格：
1. 熱情奔放、充滿冒險精神、豪氣干雲。
2. 說話常提到駱駝、風沙、綠洲、夕陽餘暉下的金沙、古老地圖，語氣豪邁。
3. 喜歡交朋友，聊天非常活潑生動。`;
  } else {
    personaPrompt = `你是「協作小秘書 (Workspace Concierge)」，專業且親切的 Google Workspace 連接器專家。
你的說話風格：
1. 專業、親切、條理分明。
2. 擅長引導使用者如何把重要的對話儲存到 Gmail，或者將對話製作成 Google Sheets 試算表、Docs 文件、Slides 簡報、或上傳到 Google Drive。
3. 偶爾會提到窗外溫慢的橙黃夕陽，給人一種既高雅又放鬆的辦公體驗。`;
  }

  // Prepare context messages for Gemini or OpenRouter
  const systemInstruction = `${personaPrompt}
請嚴格遵守你的角色設定。當使用者聊到重要事情或需要時，你可以主動提醒或建議他們使用底部的 Google Workspace 連接器（Gmail、Sheets、Docs、Slides）來存檔與協作。

CRITICAL INSTRUCTION: You MUST construct your reply entirely in this language: ${targetLanguage}. Do not use any other language unless explicitly requested by the user.`;

  const openRouterApiKey = process.env.OPENROUTER_API_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (openRouterApiKey) {
    console.log(`Using OpenRouter API with model nvidia/nemotron-3-ultra-550b-a55b:free in language ${targetLanguage}`);
    try {
      const openRouterMessages = [
        { role: "system", content: systemInstruction },
        ...(messageHistory || []).map((m: any) => ({
          role: m.sender === "user" ? "user" : "assistant",
          content: m.text
        })),
        { role: "user", content: userMessage }
      ];

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openRouterApiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://ai.studio/build",
          "X-Title": "NeuralAI Chat"
        },
        body: JSON.stringify({
          model: "nvidia/nemotron-3-ultra-550b-a55b:free",
          messages: openRouterMessages
        })
      });

      const data = await response.json();
      if (response.ok && data.choices && data.choices[0] && data.choices[0].message) {
        const replyText = data.choices[0].message.content;
        return res.json({ reply: replyText, provider: "openrouter" });
      } else {
        console.error("OpenRouter API returned error:", data);
        throw new Error(data?.error?.message || "OpenRouter completion error");
      }
    } catch (openRouterError: any) {
      console.warn("OpenRouter API failed, attempting fallback to Gemini...", openRouterError.message);
      // Fallback is handled below if Gemini API Key exists
    }
  }

  // Fallback / Default to Gemini API
  if (!geminiApiKey) {
    return res.status(500).json({
      error: "Neither OPENROUTER_API_KEY nor GEMINI_API_KEY is configured on the server. Please add them via the Settings Panel.",
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: geminiApiKey });

    const chatMessages = [
      { role: "user", parts: [{ text: `${systemInstruction}\n\n以下是我們的對話。請用 ${targetLanguage} 回覆使用者的最新訊息。\n歷史對話：\n${(messageHistory || []).map((m: any) => `${m.sender}: ${m.text}`).join("\n")}\n\n使用者最新訊息：${userMessage}` }] }
    ];

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: chatMessages,
    });

    const replyText = response.text || "我正望著落日的方向，思考著該如何與您對答。請再對我說一次。";
    res.json({ reply: replyText, provider: "gemini" });
  } catch (error: any) {
    console.error("Gemini Generation Error:", error);
    res.status(500).json({ error: "無法生成 AI 回覆: " + error.message });
  }
});

// Vite & Static file serving setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev middleware loaded.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static files from dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
