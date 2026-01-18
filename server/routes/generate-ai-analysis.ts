import { RequestHandler } from "express";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

const LLM_PROVIDER = GEMINI_API_KEY
  ? "gemini"
  : OPENAI_API_KEY
    ? "openai"
    : ANTHROPIC_API_KEY
      ? "anthropic"
      : null;

export const handleGenerateAiAnalysis: RequestHandler = async (req, res) => {
  if (!LLM_PROVIDER) {
    return res.status(500).json({
      error:
        "LLM API key not configured (GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY required)",
    });
  }

  try {
    const { legs, articlesByQuery, markets } = req.body || {};

    console.log("[AI Analysis] Request received", {
      legsCount: Array.isArray(legs) ? legs.length : 0,
      marketsCount: articlesByQuery ? Object.keys(articlesByQuery).length : 0,
    });

    if (!Array.isArray(legs) || !articlesByQuery || typeof articlesByQuery !== "object") {
      return res.status(400).json({
        error: "legs array and articlesByQuery are required",
      });
    }

    const marketById = new Map(
      Array.isArray(markets) ? markets.map((market: any) => [market.id, market]) : [],
    );

    const positionsText = legs
      .map((leg: any, index: number) => {
        const side = leg.side || "BUY";
        const market = marketById.get(leg.marketId);
        const marketDetails = market
          ? ` | Prob ${Number(market.probability || 0).toFixed(0)}% | Vol ${
              market.volume || "0"
            } | Res ${market.resolution || "TBD"}`
          : "";
        return `[p${index + 1}] ${leg.marketTitle} | ${side} ${leg.shares} shares | ${String(
          leg.outcome,
        ).toUpperCase()} @ ${Number(leg.entryPrice).toFixed(2)}${marketDetails}`;
      })
      .join("\n");

    const MAX_ARTICLES_PER_MARKET = 5;
    const MAX_CHARS_PER_ARTICLE = 800;
    const articlesText = Object.entries(articlesByQuery)
      .map(([query, articles]: [string, any[]], index: number) => {
        const joined = (Array.isArray(articles) ? articles : [])
          .slice(0, MAX_ARTICLES_PER_MARKET)
          .map((article, articleIndex) => {
            const text =
              article.compressedContent ||
              article.fullContent ||
              article.description ||
              article.title ||
              "";
            const trimmed =
              text.length > MAX_CHARS_PER_ARTICLE
                ? `${text.slice(0, MAX_CHARS_PER_ARTICLE)}…`
                : text;
            return `[m${index + 1}.${articleIndex + 1}] ${trimmed}`;
          })
          .join("\n");
        const totalCount = Array.isArray(articles) ? articles.length : 0;
        return `Market: ${query} (showing ${Math.min(
          totalCount,
          MAX_ARTICLES_PER_MARKET,
        )} of ${totalCount})\n${joined}`;
      })
      .join("\n\n");

    const prompt = `Analyze this portfolio of prediction market positions and provide a structured trading thesis.

Selected Positions:
${positionsText}

Compressed Research Articles:
${articlesText}

Provide a JSON response with the following structure. The recommendation must be one of: "BUY YES", "BUY NO", "WAIT". The confidence must be a number from 0 to 100. The risk level must be "Low", "Medium", or "High". Include a dossier section that captures timeline events, resolution risk, trading rules, and unknowns.
{
  "summary": "2-3 sentence executive summary",
  "evidence": ["evidence point 1", "evidence point 2", "evidence point 3"],
  "counterpoints": ["risk/counterpoint 1", "risk/counterpoint 2"],
  "catalysts": {
    "bullish": ["bullish trigger 1", "bullish trigger 2"],
    "bearish": ["bearish trigger 1", "bearish trigger 2"]
  },
  "dossier": {
    "timeline": [
      { "date": "YYYY-MM-DD", "event": "string", "impact": "High" }
    ],
    "resolutionRisk": {
      "score": 0,
      "factors": ["string"]
    },
    "rulesToTrade": [
      { "trigger": "string", "source": "string", "deadline": "string" }
    ],
    "unknowns": ["string"]
  },
  "hedging": {
    "strategies": ["hedge 1", "hedge 2"],
    "triggers": ["trigger 1", "trigger 2"],
    "unwindSignals": ["signal 1", "signal 2"]
  },
  "riskManagement": {
    "takeProfit": ["take profit 1", "take profit 2"],
    "stopLoss": ["stop loss 1", "stop loss 2"],
    "timeStops": ["time stop 1", "time stop 2"]
  },
  "recommendation": "BUY YES",
  "confidence": 75,
  "riskLevel": "Medium"
}`;

    const parseJsonResponse = (content: string) => {
      let rawContent = content.trim();
      rawContent = rawContent
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();

      // Find the first complete JSON object in the response
      let jsonStart = -1;
      let braceDepth = 0;
      let inString = false;
      let escapeNext = false;

      for (let i = 0; i < rawContent.length; i++) {
        const char = rawContent[i];
        if (escapeNext) {
          escapeNext = false;
          continue;
        }
        if (char === "\\") {
          escapeNext = true;
          continue;
        }
        if (char === '"' && !escapeNext) {
          inString = !inString;
          continue;
        }
        if (!inString) {
          if (char === "{") {
            if (jsonStart === -1) {
              jsonStart = i;
            }
            braceDepth++;
          } else if (char === "}") {
            braceDepth--;
            if (jsonStart !== -1 && braceDepth === 0) {
              rawContent = rawContent.substring(jsonStart, i + 1);
              break;
            }
          }
        }
      }

      if (jsonStart === -1 || braceDepth !== 0) {
        const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          rawContent = jsonMatch[0];
        }
      }

      try {
        return JSON.parse(rawContent);
      } catch (parseError) {
        // Remove trailing commas and try again
        let cleaned = rawContent.replace(/,(\s*[}\]])/g, "$1");
        try {
          return JSON.parse(cleaned);
        } catch {
          // Last-resort repair: quote unquoted keys and normalize single quotes
          cleaned = cleaned
            .replace(/([{,]\s*)([A-Za-z0-9_]+)\s*:/g, '$1"$2":')
            .replace(/'([^']*)'/g, '"$1"');
          return JSON.parse(cleaned);
        }
      }
    };

    let analysisData: any;

    if (LLM_PROVIDER === "gemini") {
      const buildGeminiBody = (maxOutputTokens: number, concise: boolean) =>
        JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are a professional prediction market analyst. Provide structured, data-driven analysis in JSON format.

${prompt}

CRITICAL: You MUST respond with ONLY valid JSON. No markdown, no code blocks, no explanatory text before or after. Start with { and end with }. Keep each field concise. The recommendation must be one of: "BUY YES", "BUY NO", "WAIT". Include the dossier section as specified. The JSON must match this exact structure:
{
  "summary": "string",
  "evidence": ["string", "string"],
  "counterpoints": ["string", "string"],
  "catalysts": {
    "bullish": ["string"],
    "bearish": ["string"]
  },
  "dossier": {
    "timeline": [
      { "date": "YYYY-MM-DD", "event": "string", "impact": "High" }
    ],
    "resolutionRisk": {
      "score": number,
      "factors": ["string"]
    },
    "rulesToTrade": [
      { "trigger": "string", "source": "string", "deadline": "string" }
    ],
    "unknowns": ["string"]
  },
  "hedging": {
    "strategies": ["string"],
    "triggers": ["string"],
    "unwindSignals": ["string"]
  },
  "riskManagement": {
    "takeProfit": ["string"],
    "stopLoss": ["string"],
    "timeStops": ["string"]
  },
  "recommendation": "BUY YES",
  "confidence": 75,
  "riskLevel": "Medium"
}${concise ? "\n\nKeep arrays short (1-3 items) to avoid truncation." : ""}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens,
            responseMimeType: "application/json",
          },
        });

      const callGemini = async (maxOutputTokens: number, concise: boolean) =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: buildGeminiBody(maxOutputTokens, concise),
          },
        );

      let response = await callGemini(8000, false);

      if (!response.ok) {
        const error = await response.text();
        let retryAfterSeconds: number | null = null;
        try {
          const parsed = JSON.parse(error);
          const retryDelay = parsed?.error?.details?.find(
            (detail: any) => detail?.retryDelay,
          )?.retryDelay;
          if (typeof retryDelay === "string" && retryDelay.endsWith("s")) {
            retryAfterSeconds = Number(retryDelay.replace("s", ""));
          }
        } catch {
          // ignore parse errors
        }
        return res.status(response.status).json({
          error: `Gemini API error: ${response.status}`,
          details: error,
          retryAfterSeconds,
        });
      }

      let data = await response.json();

      // Log full response for debugging (mirrors PolyDesk behavior)
      console.log("[GEMINI] Full API response:", JSON.stringify(data, null, 2));

      let content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      let finishReason = data.candidates?.[0]?.finishReason;

      // If responseMimeType is application/json, sometimes the content is directly in data
      if (!content && typeof data === "object" && !data.candidates) {
        analysisData = data;
        return res.json(analysisData);
      }

      if (!content) {
        content = data.text || data.content || JSON.stringify(data);
      }

      if (!content) {
        console.error("[GEMINI] No content in response:", JSON.stringify(data, null, 2));
        throw new Error("No content in Gemini response");
      }

      console.log("[GEMINI] Raw content preview:", String(content).substring(0, 300));

      try {
        analysisData = parseJsonResponse(typeof content === "string" ? content : String(content));
      } catch (parseError) {
        if (finishReason === "MAX_TOKENS") {
          console.warn("[GEMINI] Output truncated, retrying with concise format.");
          response = await callGemini(8000, true);
          if (!response.ok) {
            const error = await response.text();
            return res.status(response.status).json({
              error: `Gemini API error: ${response.status}`,
              details: error,
            });
          }
          data = await response.json();
          content = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
          finishReason = data.candidates?.[0]?.finishReason;
          console.log("[GEMINI] Retry finish reason:", finishReason);
          analysisData = parseJsonResponse(typeof content === "string" ? content : String(content));
        } else {
          throw parseError;
        }
      }
    } else if (LLM_PROVIDER === "openai") {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4",
          messages: [
            {
              role: "system",
              content:
                "You are a professional prediction market analyst. Provide structured, data-driven analysis in JSON format.",
            },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return res.status(response.status).json({
          error: `OpenAI API error: ${response.status}`,
          details: error,
        });
      }

      const data = await response.json();
      analysisData = parseJsonResponse(data.choices[0].message.content);
    } else {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": ANTHROPIC_API_KEY!,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 2000,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return res.status(response.status).json({
          error: `Anthropic API error: ${response.status}`,
          details: error,
        });
      }

      const data = await response.json();
      const content = data.content?.[0]?.text || "";
      analysisData = parseJsonResponse(content);
    }

    return res.json(analysisData);
  } catch (error) {
    return res.status(500).json({
      error: "Failed to generate AI analysis",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

