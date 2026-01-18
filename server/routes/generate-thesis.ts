import { RequestHandler } from "express";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

// Use Gemini by default, fallback to OpenAI, then Anthropic
const LLM_PROVIDER = GEMINI_API_KEY ? "gemini" : OPENAI_API_KEY ? "openai" : ANTHROPIC_API_KEY ? "anthropic" : null;

export const handleGenerateThesis: RequestHandler = async (req, res) => {
  if (!LLM_PROVIDER) {
    return res.status(500).json({
      error: "LLM API key not configured (GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY required)",
    });
  }

  try {
    const { market, compressedArticles, domain } = req.body;

    if (!market || !compressedArticles || !Array.isArray(compressedArticles)) {
      return res.status(400).json({
        error: "Market and compressedArticles array are required",
      });
    }

    const articlesText = compressedArticles
      .map((article: string, index: number) => `[m${index + 1}] ${article}`)
      .join("\n\n");

    const prompt = `Analyze this ${domain} prediction market and provide a structured trading thesis.

Market: ${market.title}
Current YES Price: $${market.yesPrice.toFixed(2)}
Current NO Price: $${market.noPrice.toFixed(2)}
Implied Probability: ${market.probability}%
Resolution Date: ${market.resolution}

Compressed Research Articles:
${articlesText}

Provide a JSON response with the following structure:
{
  "summary": "2-3 sentence executive summary",
  "evidence": ["evidence point 1", "evidence point 2", "evidence point 3"],
  "counterpoints": ["risk/counterpoint 1", "risk/counterpoint 2"],
  "catalysts": {
    "bullish": ["bullish trigger 1", "bullish trigger 2"],
    "bearish": ["bearish trigger 1", "bearish trigger 2"]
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
  "recommendation": "BUY YES" | "BUY NO" | "WAIT",
  "confidence": 0-100,
  "riskLevel": "Low" | "Medium" | "High"
}`;

    let thesisData;

    if (LLM_PROVIDER === "gemini") {
      // Google Gemini API
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are a professional prediction market analyst. Provide structured, data-driven analysis in JSON format.

${prompt}

CRITICAL: You MUST respond with ONLY valid JSON. No markdown, no code blocks, no explanatory text before or after. Start with { and end with }. The JSON must match this exact structure:
{
  "summary": "string",
  "evidence": ["string", "string"],
  "counterpoints": ["string", "string"],
  "catalysts": {
    "bullish": ["string"],
    "bearish": ["string"]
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
  "recommendation": "BUY YES" | "BUY NO" | "WAIT",
  "confidence": number,
  "riskLevel": "Low" | "Medium" | "High"
}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.7,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 2000,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        return res.status(response.status).json({
          error: `Gemini API error: ${response.status}`,
          details: error,
        });
      }

      const data = await response.json();
      
      // Log full response for debugging
      console.log("[GEMINI] Full API response:", JSON.stringify(data, null, 2));
      
      // Try multiple ways to get content from Gemini response
      let content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      // If responseMimeType is application/json, sometimes the content is directly in data
      if (!content && typeof data === 'object' && !data.candidates) {
        // Response might already be parsed JSON
        thesisData = data;
        return res.json(thesisData);
      }
      
      // Fallback: check if content is in other locations
      if (!content) {
        content = data.text || data.content || JSON.stringify(data);
      }
      
      if (!content) {
        console.error("[GEMINI] No content in response:", JSON.stringify(data, null, 2));
        throw new Error("No content in Gemini response");
      }

      // Parse JSON response - handle various formats
      let rawContent = typeof content === 'string' ? content.trim() : String(content).trim();
      
      console.log("[GEMINI] Raw content preview:", rawContent.substring(0, 300));
      
      // Remove markdown code blocks if present
      rawContent = rawContent.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "").trim();
      
      // Find the first complete JSON object in the response
      // Look for { that's not inside quotes and match to the closing }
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
        
        if (char === '\\') {
          escapeNext = true;
          continue;
        }
        
        if (char === '"' && !escapeNext) {
          inString = !inString;
          continue;
        }
        
        if (!inString) {
          if (char === '{') {
            if (jsonStart === -1) {
              jsonStart = i;
            }
            braceDepth++;
          } else if (char === '}') {
            braceDepth--;
            if (jsonStart !== -1 && braceDepth === 0) {
              // Found complete JSON object
              rawContent = rawContent.substring(jsonStart, i + 1);
              break;
            }
          }
        }
      }
      
      // If we didn't find a complete JSON object, try simple regex extraction
      if (jsonStart === -1 || braceDepth !== 0) {
        const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          rawContent = jsonMatch[0];
        } else {
          // Try to find any { and extract from there
          const firstBrace = rawContent.indexOf('{');
          if (firstBrace >= 0) {
            rawContent = rawContent.substring(firstBrace);
            // Find last } and use everything up to it
            const lastBrace = rawContent.lastIndexOf('}');
            if (lastBrace > firstBrace) {
              rawContent = rawContent.substring(0, lastBrace + 1);
            }
          }
        }
      }
      
      console.log("[GEMINI] Extracted JSON preview:", rawContent.substring(0, 300));
      
      // Try to parse as JSON
      try {
        thesisData = JSON.parse(rawContent);
      } catch (parseError) {
        console.error("[GEMINI] Failed to parse JSON. Extracted content:", rawContent.substring(0, 500));
        console.error("[GEMINI] Parse error:", parseError);
        console.error("[GEMINI] Full response data:", JSON.stringify(data, null, 2));
        
        // Try to fix common JSON issues
        try {
          // Remove any trailing commas before closing braces/brackets
          rawContent = rawContent.replace(/,(\s*[}\]])/g, '$1');
          
          // Try parsing again
          thesisData = JSON.parse(rawContent);
        } catch (e) {
          throw new Error(`Could not parse JSON from Gemini response. Content preview: ${rawContent.substring(0, 200)}. Error: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    } else if (LLM_PROVIDER === "openai") {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4",
          messages: [
            {
              role: "system",
              content: "You are a professional prediction market analyst. Provide structured, data-driven analysis in JSON format.",
            },
            {
              role: "user",
              content: prompt,
            },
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
      thesisData = JSON.parse(data.choices[0].message.content);
    } else {
      // Anthropic Claude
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
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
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
      const content = data.content[0].text;
      
      // Extract JSON from response (may be wrapped in markdown code blocks)
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        thesisData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Could not parse JSON from LLM response");
      }
    }

    return res.json(thesisData);
  } catch (error) {
    console.error("Thesis generation error:", error);
    return res.status(500).json({
      error: "Failed to generate thesis",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

