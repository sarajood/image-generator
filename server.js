import express from "express";

const app = express();
app.use(express.json());
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-image";
const RATIOS = ["1:1", "16:9", "9:16", "4:5", "4:3", "3:4"];

// Generate an image with Google's Gemini API.
async function generate(prompt, aspectRatio) {
  if (!GEMINI_KEY) throw new Error("Server is missing GEMINI_API_KEY.");
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio } },
      }),
    }
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || "Gemini request failed");
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error("Gemini returned no image. Try rewording your description.");
  return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
}

app.post("/api/generate", async (req, res) => {
  const prompt = (req.body?.prompt || "").trim();
  const ratio = RATIOS.includes(req.body?.ratio) ? req.body.ratio : "1:1";
  if (!prompt) return res.status(400).json({ error: "Please describe the image you want." });
  if (prompt.length > 1000) return res.status(400).json({ error: "Prompt is too long (max 1000 characters)." });
  try {
    res.json({ image: await generate(prompt, ratio), prompt });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: e.message || "Generation failed" });
  }
});

app.listen(PORT, () =>
  console.log(`Running on http://localhost:${PORT} (Gemini model: ${GEMINI_MODEL})`)
);
