const mongoose = require("mongoose");
const Knowledge = require("../models/knowledge");
const scrapingService = require("../services/scrapingService");
require("dotenv").config();

async function populateKnowledge() {
  try {
    // Connect to MongoDB
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/kstu-chatbot"
    );
    console.log("Connected to MongoDB");

    // Clear existing knowledge (optional - remove this if you want to keep existing data)
    console.log("Clearing existing knowledge...");
    await Knowledge.deleteMany({});

    // Populate initial knowledge
    console.log("Populating initial knowledge base...");
    const populated = await scrapingService.populateInitialKnowledge();

    console.log(`Successfully populated ${populated} knowledge items`);

    // Display some stats
    const stats = await Knowledge.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          avgReliability: { $avg: "$reliabilityScore" },
        },
      },
    ]);

    console.log("\nKnowledge Base Statistics:");
    stats.forEach((stat) => {
      console.log(
        `${stat._id}: ${
          stat.count
        } items (avg reliability: ${stat.avgReliability.toFixed(1)})`
      );
    });

    console.log("\nKnowledge base population completed successfully!");
  } catch (error) {
    console.error("Error populating knowledge base:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  }
}

// Run the script
populateKnowledge();
