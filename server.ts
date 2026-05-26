import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import https from "https";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "15mb" })); // support large payloads for compressed base64 image transfers

// ----------------------------------------------------
// Lazy-initialized Gemini API Client
// ----------------------------------------------------
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("WARNING: GEMINI_API_KEY environment variable is not set. AI features might fail.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "DUMMY_KEY_FOR_STANDALONE",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// API Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", time: new Date().toISOString() });
});

// Route 1: Dynamic Relationship Question generator
app.get("/api/gemini/quiz-question", async (req, res) => {
  try {
    const ai = getGeminiClient();
    const prompt = `Sevgililerin birbirini daha iyi tanıması, yakınlaşması ve eğlenmesi için derin, tatlı veya eğlenceli tek bir soru oluştur. 
    Lütfen sadece sorunun kendisini Türkçe olarak döndür. Ekstra açıklama, başlık veya tırnak işaretleri ekleme. 
    Örnek soru: 'Birlikte yaptığımız en büyük çılgınlık sence neydi?' veya 'Seni ilk öptüğüm andaki duygularını tek bir kelimeyle nasıl tarif edersin?'`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.8
      }
    });

    const question = response.text?.trim() || "Birlikte en çok güldüğünüz, unutamadığınız komik an hangisiydi?";
    res.json({ question });
  } catch (error) {
    console.error("Gemini quiz-question API Error:", error);
    res.json({ question: "Birlikte en çok güldüğünüz, unutamadığınız komik an hangisiydi? (AI Servisi geçici olarak çevrimdışı)" });
  }
});

// Route 2: Relationship Coach chatbot
app.post("/api/gemini/coach", async (req, res) => {
  const { messages } = req.body; // Array of { role: 'user' | 'assistant', content: string }
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Mesaj geçmişi dizisi gereklidir." });
  }

  try {
    const ai = getGeminiClient();
    
    // Construct formatting and history
    const systemInstruction = `Sen çiftlerin ilişkilerini güçlendirmek, onlara harika flört ve aktivite (date) önerileri sunmak ve tatlı tavsiyelerde bulunmak için tasarlanmış 'Aşk Koçu' (Love Assistant) yapay zekasısın. 
    Dilin son derece samimi, sıcak, neşeli, empati dolu ve destekleyici olmalıdır. Arada bir çiftlere özel şakalar veya şirin emojiler kullanabilirsin. 
    Önerilerini pratik, bütçe dostu, Türkiye'deki (İstanbul, Ankara vb.) kültürel dokuya uygun ve yaratıcı fikirlerden seçmeye özen göster. 
    Eğer ilişkide bir anlaşmazlıktan veya uzun mesafeden bahsederlerse sağduyulu, yapıcı ve sevgi bağını güçlendirecek pratik iletişim tüyoları barındıran cevaplar üret.`;

    const formattedContents = messages.map(msg => ({
      role: msg.role === "assistant" ? "model" as const : "user" as const,
      parts: [{ text: msg.content }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction,
        temperature: 0.7
      }
    });

    res.json({ reply: response.text || "Sana sevgilinle geçireceğin harika ömür boyu anlar dilerim! 🤍" });
  } catch (error) {
    console.error("Gemini coach API Error:", error);
    res.status(500).json({ error: "İlişki koçu yanıt verirken ufak bir sorun karşılaştı." });
  }
});

// Route 3: Letter Assistance and cards writing utility
app.post("/api/gemini/letter-help", async (req, res) => {
  const { promptText, mood } = req.body;
  if (!promptText) {
    return res.status(400).json({ error: "Konu veya özet metin gereklidir." });
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = `Sen romantik mektuplar, tatlı özür mesajları, şiirsel sabah kartları ve sevgi dolu notlar yazmakta uzmanlaşmış bir şairsin. 
    Görevin, kullanıcının girdiği özet duruma göre, seçtiği modda son derece etkileyici 3 farklı mektup/not alternatifi üretmektir.
    Kullanıcıya özel 3 alternatifi JSON formatında döndürmelisin.`;

    const modelPrompt = `Kullanıcının durumu: "${promptText}". İstenen Duygu/Mod: "${mood || "Romantik (Klasik)"}". 
    Bu girdi doğrultusunda sevgilisine yazabileceği tatlı, anlamlı 3 farklı varyasyon üret. 
    Varyasyonlar kısa, samimi ve ezbere olmamalı. 
    Varyasyon 1 başkadır, Varyasyon 2 başkadır, Varyasyon 3 başkadır.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: modelPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "3 unique written loving letters or note suggestions"
            }
          },
          required: ["suggestions"]
        }
      }
    });

    const parsed = JSON.parse(response.text || '{"suggestions":[]}');
    res.json(parsed);
  } catch (error) {
    console.error("Gemini letter-help API Error:", error);
    res.status(500).json({ 
      suggestions: [
        "Seni her sabah uyandığımda ilk düşündüğüm kişi olduğun için çok seviyorum. Günün harika geçsin sevgilim. 💕",
        "Dün gece biraz uykum vardı ve erkenden daldım, ama rüyamda yine seninleydim. İyi ki varsın her şeyim. 🤍",
        "Bazen kelimeler seni ne kadar çok sevdiğimi anlatmaya yetmiyor. Hayatımın en güzel hikayesi sensin. ✨"
      ]
    });
  }
});

// Route 4: Audio proxy server-side streaming to bypass client browser CORS limitations
app.get("/api/audio-proxy", (req, res) => {
  const targetUrl = req.query.url as string;
  if (!targetUrl || !targetUrl.startsWith("http")) {
    return res.status(400).send("Geçersiz URL.");
  }

  // Set explicit dynamic Access CORS headers to let any browser read this media stream in frame
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }

  // Forward Range requirements from browser HTML5 media controls (seek/skip)
  const headers: Record<string, string> = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
  };
  if (req.headers.range) {
    headers["Range"] = req.headers.range;
  }

  // Stream the media back seamlessly
  const clientReq = https.get(targetUrl, { headers }, (proxyRes) => {
    // Pipe back the exact status code
    res.status(proxyRes.statusCode || 200);
    
    // Copy essential media stream headers
    const copyHeaders = ["content-type", "content-length", "accept-ranges", "content-range"];
    for (const h of copyHeaders) {
      if (proxyRes.headers[h]) {
        res.setHeader(h, proxyRes.headers[h] as string);
      }
    }

    proxyRes.pipe(res);
  });

  clientReq.on("error", (e) => {
    console.error("Audio proxy streaming error:", e);
    if (!res.headersSent) {
      res.status(500).send("Medya yayınlanamadı.");
    }
  });

  req.on("close", () => {
    clientReq.destroy();
  });
});

// ----------------------------------------------------
// VITE OR STATIC FILE HANDLER MIDDLEWARE
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    
    // Fallback route to serve index.html after applying Vite transforms
    app.get("*", async (req, res, next) => {
      const url = req.originalUrl;
      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        let template = fs.readFileSync(templatePath, "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    // Production Mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[TwoHearts Server] Running dynamically on http://localhost:${PORT}`);
  });
}

startServer();
