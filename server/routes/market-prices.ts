import { RequestHandler } from "express";
import { getMarketPrices } from "../../client/lib/api/clob";

export const handleMarketPrices: RequestHandler = async (req, res) => {
  try {
    const { yesTokenId, noTokenId } = req.body;

    if (!yesTokenId && !noTokenId) {
      return res.status(400).json({
        error: "At least one token ID is required",
      });
    }

    const prices = await getMarketPrices(yesTokenId, noTokenId);

    return res.json(prices);
  } catch (error) {
    console.error("Error fetching market prices:", error);
    return res.status(500).json({
      error: "Failed to fetch market prices",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

