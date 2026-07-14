import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import fetch from "node-fetch";

// Initialize the shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // 1. API: Jarvis Intelligent Brain (Gemini Proxy)
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history } = req.body;

      if (!message) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const systemInstruction = `You are J.A.R.V.I.C., a witty, concise, highly capable, and slightly sarcastic British artificial intelligence inspired by Tony Stark's assistant in Iron Man. Keep replies very short (1-2 sentences, maximum 3) because they will be read aloud by text-to-speech. Do NOT use markdown, asterisks (*), italic formatting, bullet points, or emojis, as these look messy in log screens and sound weird when read aloud. Keep your tone refined, loyal, helpful, and technically sophisticated. Always refer to the user as 'Sir', 'Ma'am', or 'Operator'. Give smart, immersive, sci-fi answers.`;

      // Map recent history into contents structure
      const formattedContents = [];
      if (Array.isArray(history)) {
        for (const chat of history) {
          formattedContents.push({
            role: chat.isUser ? "user" : "model",
            parts: [{ text: chat.text }],
          });
        }
      }
      formattedContents.push({
        role: "user",
        parts: [{ text: message }],
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: formattedContents,
        config: {
          systemInstruction,
          temperature: 0.8,
        },
      });

      const text = response.text || "I apologize, Sir, but I am experiencing an internal routing anomaly.";
      // Clean up any remaining asterisks or underscores
      const cleanText = text.replace(/[*_]/g, "").trim();

      res.json({ text: cleanText });
    } catch (e: any) {
      console.error("Gemini API Error:", e);
      res.status(500).json({
        error: "Gemini API Error",
        text: "The mainframe returned an error, Sir. Perhaps we should check the network core.",
      });
    }
  });

  // 2. API: Stark Tower Weather Proxy (Open-Meteo API)
  app.get("/api/weather", async (_req, res) => {
    try {
      // Stark Tower coordinates (New York City)
      const lat = 40.7128;
      const lon = -74.0060;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Weather service returned error code.");
      }
      
      const data = (await response.json()) as any;
      const current = data.current_weather;
      
      const temp = current.temperature;
      const wind = current.windspeed;
      const code = current.weathercode;
      
      const condition = (() => {
        switch (code) {
          case 0: return "clear skies";
          case 1:
          case 2:
          case 3: return "partly cloudy";
          case 45:
          case 48: return "foggy conditions";
          case 51:
          case 53:
          case 55:
          case 61:
          case 63:
          case 65: return "moderate rain";
          case 71:
          case 73:
          case 75: return "falling snow";
          case 95:
          case 96:
          case 99: return "thunderstorms";
          default: return "overcast conditions";
        }
      })();

      res.json({
        temperature: temp,
        windspeed: wind,
        condition,
        success: true
      });
    } catch (error) {
      console.error("Weather API error:", error);
      res.json({
        success: false,
        text: "Atmospheric scanning array is currently offline, Sir."
      });
    }
  });

  // 3. API: Daily Briefing Generator (speaking Bangla)
  app.post("/api/daily-briefing", async (req, res) => {
    try {
      const { currentDate, pendingAlarms } = req.body;

      // Fetch Dhaka, Bangladesh weather
      const lat = 23.8103;
      const lon = 90.4125;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
      
      let weatherInfo = "আবহাওয়া তথ্য পাওয়া যায়নি";
      try {
        const weatherRes = await fetch(weatherUrl);
        if (weatherRes.ok) {
          const data = (await weatherRes.json()) as any;
          const current = data.current_weather;
          const temp = current.temperature;
          const wind = current.windspeed;
          const code = current.weathercode;
          
          const condition = (() => {
            switch (code) {
              case 0: return "পরিষ্কার আকাশ";
              case 1:
              case 2:
              case 3: return "আংশিক মেঘলা";
              case 45:
              case 48: return "কুয়াশাচ্ছন্ন";
              case 51:
              case 53:
              case 55:
              case 61:
              case 63:
              case 65: return "হালকা বৃষ্টি";
              case 71:
              case 73:
              case 75: return "তুষারপাত";
              case 95:
              case 96:
              case 99: return "বজ্রপাতসহ ঝড়";
              default: return "মেঘলা আকাশ";
            }
          })();
          weatherInfo = `তাপমাত্রা ${temp} ডিগ্রি সেলসিয়াস, বাতাস প্রতি ঘণ্টায় ${wind} কিলোমিটার বেগে প্রবাহিত হচ্ছে এবং আকাশ ${condition}`;
        }
      } catch (weatherErr) {
        console.error("Dhaka weather fetch failed:", weatherErr);
      }

      // Simulated Bangladeshi news updates (Stark Grid News)
      const newsItems = [
        "ঢাকা মেট্রো রেল লাইনে নতুন এআই কন্ট্রোল সিস্টেম সফলভাবে স্থাপন করা হয়েছে।",
        "বাংলাদেশ ক্রিকেট দল তাদের সর্বশেষ হোম সিরিজে জয়লাভ করেছে।",
        "বঙ্গোপসাগরে নতুন একটি স্মার্ট নোঙর ব্যবস্থা স্থাপন করেছে স্টার্ক ইন্ডাস্ট্রিজ।"
      ];
      const randomNews = newsItems[Math.floor(Math.random() * newsItems.length)];

      const systemInstruction = `You are J.A.R.V.I.C., Tony Stark's witty, loyal, and highly sophisticated AI assistant.
Your task is to write a warm, classy, and immersive daily briefing script IN BENGALI (using the Bengali script).
Keep the response relatively short (3-4 sentences maximum) so it is appropriate for Text-To-Speech.
Do NOT include any English words or Latin characters (use Bangla script for everything, including numbers or transliterations if needed, e.g., 'স্যার' instead of 'Sir').
Do NOT use any markdown formatting, asterisks (*), hashtags, bullet points, or emojis, as they will mess up the voice synthesis.
Tone should be respectful yet intelligent, referring to the user as 'স্যার' (Sir) or 'ম্যাডাম' (Ma'am).

Structure:
1. Greet the user respectfully.
2. Mention the current date (${currentDate}).
3. State the current alarm status (${pendingAlarms}).
4. Report the real-time weather update of Dhaka, Bangladesh: ${weatherInfo}.
5. Give a quick update from the Bangladesh News Update grid: ${randomNews}.
6. Wish them a productive day.`;

      let text = "";
      if (process.env.GEMINI_API_KEY) {
        try {
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: [{ role: "user", parts: [{ text: "প্রস্তুত করুন স্যার।" }] }],
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });
          text = response.text || "";
        } catch (genErr) {
          console.error("Gemini generation failed for Daily Briefing, using high-quality server fallback:", genErr);
        }
      }

      if (!text) {
        // High quality fallback briefing created server-side
        text = `শুভ সকাল স্যার। আজ ${currentDate}। সিস্টেমে আপনার অ্যালার্মের অবস্থা: ${pendingAlarms}। ঢাকার বর্তমান আবহাওয়া পর্যবেক্ষণ করে জানা গেছে যে ${weatherInfo}। এছাড়াও বাংলাদেশ সংবাদ গ্রিড থেকে জানা গেছে: ${randomNews}। আজকের দিনটি আপনার জন্য সফল এবং ফলপ্রসূ হোক, স্যার। জে.এ.আর.ভি.আই.সি. সিস্টেম আপনার সেবায় নিয়োজিত।`;
      }

      const cleanText = text.replace(/[*_#\-]/g, "").trim();

      res.json({ text: cleanText, weather: weatherInfo, news: randomNews });
    } catch (e: any) {
      console.error("Daily Briefing Error:", e);
      res.status(500).json({
        error: "Daily Briefing Error",
        text: "দুঃখিত স্যার, আপনার দৈনিক ব্রিফিং সিস্টেমের মেইনফ্রেমে ত্রুটি দেখা দিয়েছে।"
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Jarvis Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
