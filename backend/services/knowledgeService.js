const Knowledge = require("../models/knowledge");

class KnowledgeService {
  async searchKnowledge(query, category = null) {
    try {
      const searchConditions = {};

      if (query) {
        searchConditions.$or = [
          { question: { $regex: query, $options: "i" } },
          { answer: { $regex: query, $options: "i" } },
        ];
      }

      if (category) {
        searchConditions.category = category;
      }

      const results = await Knowledge.find(searchConditions)
        .sort({ reliabilityScore: -1, lastUpdated: -1 })
        .limit(10);

      return results;
    } catch (error) {
      console.error("Error searching knowledge:", error);
      throw error;
    }
  }

  async addKnowledge(knowledgeData) {
    try {
      const knowledge = new Knowledge(knowledgeData);
      await knowledge.save();
      return knowledge;
    } catch (error) {
      console.error("Error adding knowledge:", error);
      throw error;
    }
  }

  async updateKnowledge(id, updateData) {
    try {
      const knowledge = await Knowledge.findByIdAndUpdate(
        id,
        { ...updateData, lastUpdated: new Date() },
        { new: true }
      );
      return knowledge;
    } catch (error) {
      console.error("Error updating knowledge:", error);
      throw error;
    }
  }

  async getKnowledgeByCategory(category) {
    try {
      const results = await Knowledge.find({ category }).sort({
        reliabilityScore: -1,
        lastUpdated: -1,
      });
      return results;
    } catch (error) {
      console.error("Error getting knowledge by category:", error);
      throw error;
    }
  }

  async getAllCategories() {
    try {
      const categories = await Knowledge.distinct("category");
      return categories;
    } catch (error) {
      console.error("Error getting categories:", error);
      throw error;
    }
  }

  async getKnowledgeStats() {
    try {
      const stats = await Knowledge.aggregate([
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
            avgReliability: { $avg: "$reliabilityScore" },
          },
        },
      ]);
      return stats;
    } catch (error) {
      console.error("Error getting knowledge stats:", error);
      throw error;
    }
  }
}

module.exports = new KnowledgeService();
