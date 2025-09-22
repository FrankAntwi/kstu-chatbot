const Knowledge = require("../models/knowledge");
const aiService = require("./aiService");

class SemanticSearchService {
  /**
   * Intelligent search that understands context and intent
   */
  async intelligentSearch(query, options = {}) {
    try {
      console.log(`🔍 Semantic search for: "${query}"`);

      // 1. Analyze query intent using AI
      const queryAnalysis = await this.analyzeQuery(query);

      // 2. Generate search variations and keywords
      const searchTerms = await this.generateSearchTerms(query, queryAnalysis);

      // 3. Multi-layered search
      const results = await this.performMultiLayeredSearch(
        searchTerms,
        options
      );

      // 4. Rank and filter results by relevance
      const rankedResults = await this.rankResults(
        results,
        query,
        queryAnalysis
      );

      // 5. Generate contextual response if needed
      const contextualResponse = await this.generateContextualResponse(
        rankedResults,
        query,
        queryAnalysis
      );

      return {
        query,
        intent: queryAnalysis.intent,
        results: rankedResults,
        contextualResponse,
        searchTermsUsed: searchTerms,
      };
    } catch (error) {
      console.error("Semantic search error:", error);
      // Fallback to basic search
      return await this.basicSearch(query, options);
    }
  }

  /**
   * Analyze query to understand user intent
   */
  async analyzeQuery(query) {
    try {
      const analysisPrompt = `
Analyze this student query about KSTU university and identify:
1. Main intent (information_seeking, procedure_question, location_question, etc.)
2. Key topics (admissions, fees, programs, campus_life, etc.)
3. Urgency level (high, medium, low)
4. Question type (what, how, when, where, why)

Query: "${query}"

Respond in JSON format:
{
  "intent": "primary_intent_here",
  "topics": ["topic1", "topic2"],
  "urgency": "medium",
  "questionType": "what",
  "keywords": ["key", "words"]
}`;

      const aiResponse = await aiService.generateAIResponse(analysisPrompt);

      try {
        return JSON.parse(aiResponse);
      } catch {
        return this.fallbackQueryAnalysis(query);
      }
    } catch (error) {
      return this.fallbackQueryAnalysis(query);
    }
  }

  /**
   * Fallback query analysis using simple rules
   */
  fallbackQueryAnalysis(query) {
    const lowerQuery = query.toLowerCase();
    const topics = [];
    const keywords = query
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length > 2);

    // Detect topics
    if (lowerQuery.includes("admission") || lowerQuery.includes("apply"))
      topics.push("admissions");
    if (lowerQuery.includes("fee") || lowerQuery.includes("cost"))
      topics.push("fees");
    if (lowerQuery.includes("program") || lowerQuery.includes("course"))
      topics.push("programs");
    if (lowerQuery.includes("library")) topics.push("library");
    if (lowerQuery.includes("accommodation")) topics.push("housing");

    // Detect question type
    let questionType = "what";
    if (lowerQuery.startsWith("how")) questionType = "how";
    else if (lowerQuery.startsWith("when")) questionType = "when";
    else if (lowerQuery.startsWith("where")) questionType = "where";
    else if (lowerQuery.startsWith("why")) questionType = "why";

    return {
      intent: "information_seeking",
      topics,
      urgency: "medium",
      questionType,
      keywords,
    };
  }

  /**
   * Generate comprehensive search terms
   */
  async generateSearchTerms(originalQuery, analysis) {
    const searchTerms = {
      original: originalQuery,
      keywords: analysis.keywords || [],
      topics: analysis.topics || [],
      synonyms: await this.generateSynonyms(originalQuery),
      relatedTerms: this.getRelatedTerms(analysis.topics),
    };

    return searchTerms;
  }

  /**
   * Generate synonyms for better search coverage
   */
  async generateSynonyms(query) {
    const synonymMap = {
      apply: ["application", "admission", "enroll", "register"],
      fee: ["cost", "price", "charge", "payment", "tuition"],
      program: ["course", "degree", "major", "study"],
      accommodation: ["hostel", "housing", "residence", "dormitory"],
      library: ["books", "resources", "study", "research"],
      requirement: ["criteria", "qualification", "prerequisite"],
    };

    const words = query.toLowerCase().split(/\s+/);
    const synonyms = [];

    for (const word of words) {
      if (synonymMap[word]) {
        synonyms.push(...synonymMap[word]);
      }
    }

    return [...new Set(synonyms)]; // Remove duplicates
  }

  /**
   * Get related terms for topics
   */
  getRelatedTerms(topics) {
    const relatedMap = {
      admissions: ["application", "entrance", "requirements", "deadline"],
      fees: ["payment", "scholarship", "financial", "aid"],
      programs: ["faculty", "department", "curriculum", "courses"],
      housing: ["campus", "facilities", "services"],
    };

    const related = [];
    for (const topic of topics) {
      if (relatedMap[topic]) {
        related.push(...relatedMap[topic]);
      }
    }

    return [...new Set(related)];
  }

  /**
   * Perform multi-layered search with different strategies
   */
  async performMultiLayeredSearch(searchTerms, options) {
    const limit = options.limit || 10;
    const allResults = new Map(); // Use Map to avoid duplicates

    // Layer 1: Exact question match
    const exactMatches = await Knowledge.find({
      question: { $regex: searchTerms.original, $options: "i" },
    })
      .limit(5)
      .maxTimeMS(5000);

    exactMatches.forEach((result) =>
      allResults.set(result._id.toString(), {
        ...result.toObject(),
        matchType: "exact_question",
        relevanceScore: 10,
      })
    );

    // Layer 2: Answer content search
    const answerMatches = await Knowledge.find({
      answer: { $regex: searchTerms.original, $options: "i" },
    })
      .limit(5)
      .maxTimeMS(5000);

    answerMatches.forEach((result) => {
      const key = result._id.toString();
      if (!allResults.has(key)) {
        allResults.set(key, {
          ...result.toObject(),
          matchType: "answer_content",
          relevanceScore: 8,
        });
      }
    });

    // Layer 3: Keyword-based search
    if (searchTerms.keywords.length > 0) {
      const keywordPattern = searchTerms.keywords.join("|");
      const keywordMatches = await Knowledge.find({
        $or: [
          { question: { $regex: keywordPattern, $options: "i" } },
          { answer: { $regex: keywordPattern, $options: "i" } },
          { tags: { $in: searchTerms.keywords } },
        ],
      })
        .limit(8)
        .maxTimeMS(5000);

      keywordMatches.forEach((result) => {
        const key = result._id.toString();
        if (!allResults.has(key)) {
          allResults.set(key, {
            ...result.toObject(),
            matchType: "keyword",
            relevanceScore: 6,
          });
        }
      });
    }

    // Layer 4: Topic-based search
    if (searchTerms.topics.length > 0) {
      const topicMatches = await Knowledge.find({
        $or: [
          { mainCategory: { $in: searchTerms.topics } },
          { subCategory: { $in: searchTerms.topics } },
          { tags: { $in: searchTerms.topics } },
        ],
      })
        .limit(5)
        .maxTimeMS(5000);

      topicMatches.forEach((result) => {
        const key = result._id.toString();
        if (!allResults.has(key)) {
          allResults.set(key, {
            ...result.toObject(),
            matchType: "topic",
            relevanceScore: 4,
          });
        }
      });
    }

    return Array.from(allResults.values()).slice(0, limit);
  }

  /**
   * Rank results by relevance using multiple factors
   */
  async rankResults(results, originalQuery, analysis) {
    return results
      .map((result) => {
        let score = result.relevanceScore || 0;

        // Boost score based on reliability
        score += (result.reliabilityScore || 5) * 0.5;
        score += (result.relevanceScore || 5) * 0.5;

        // Boost recent content
        const daysSinceUpdate =
          (Date.now() - new Date(result.lastUpdated)) / (1000 * 60 * 60 * 24);
        if (daysSinceUpdate < 30) score += 2;
        else if (daysSinceUpdate < 90) score += 1;

        // Boost if categories match query topics
        if (analysis.topics.includes(result.mainCategory)) score += 3;
        if (analysis.topics.includes(result.subCategory)) score += 2;

        // Calculate text similarity (simple version)
        const questionSimilarity = this.calculateSimilarity(
          originalQuery,
          result.question
        );
        const answerRelevance = this.calculateSimilarity(
          originalQuery,
          result.answer.substring(0, 200)
        );

        score += questionSimilarity * 2 + answerRelevance;

        return {
          ...result,
          finalScore: score,
          questionSimilarity,
          answerRelevance,
        };
      })
      .sort((a, b) => b.finalScore - a.finalScore);
  }

  /**
   * Simple text similarity calculation
   */
  calculateSimilarity(text1, text2) {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));

    const intersection = new Set(
      [...words1].filter((word) => words2.has(word))
    );
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size; // Jaccard similarity
  }

  /**
   * Generate contextual response combining multiple results
   */
  async generateContextualResponse(results, originalQuery, analysis) {
    if (results.length === 0) {
      return "I don't have specific information about that. Please try rephrasing your question or contact the university directly.";
    }

    if (results.length === 1) {
      return results[0].answer;
    }

    try {
      const contextPrompt = `
Based on the following KSTU university information, provide a comprehensive answer to the student's question.

Question: "${originalQuery}"
Query Intent: ${analysis.intent}

Available Information:
${results
  .slice(0, 3)
  .map(
    (r, i) => `
${i + 1}. Q: ${r.question}
   A: ${r.answer}
`
  )
  .join("\n")}

Provide a complete, helpful answer that synthesizes the relevant information:`;

      const response = await aiService.generateAIResponse(contextPrompt);
      return response || results[0].answer; // Fallback to best result
    } catch (error) {
      console.error("Failed to generate contextual response:", error);
      return results[0].answer; // Fallback to best result
    }
  }

  /**
   * Basic search fallback
   */
  async basicSearch(query, options = {}) {
    const results = await Knowledge.find({
      $or: [
        { question: { $regex: query, $options: "i" } },
        { answer: { $regex: query, $options: "i" } },
      ],
    })
      .sort({ reliabilityScore: -1, lastUpdated: -1 })
      .limit(options.limit || 10)
      .maxTimeMS(5000);

    return {
      query,
      intent: "information_seeking",
      results: results.map((r) => ({
        ...r.toObject(),
        finalScore: r.reliabilityScore,
      })),
      contextualResponse:
        results.length > 0 ? results[0].answer : "No information found.",
      searchTermsUsed: { original: query },
    };
  }
}

module.exports = new SemanticSearchService();
