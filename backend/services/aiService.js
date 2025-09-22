const Anthropic = require("@anthropic-ai/sdk");
const Knowledge = require("../models/knowledge");
const dynamicPdfService = require("./dynamicPdfService");

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

class AIService {
  async generateResponse(userMessage, sessionId) {
    try {
      console.log(`🤖 Processing user message: "${userMessage}"`);
      
      // First, search high-quality knowledge base for relevant information
      const knowledgeResults = await this.searchKnowledge(userMessage);

      if (knowledgeResults.length > 0) {
        console.log(`📚 Found ${knowledgeResults.length} knowledge base results`);
        // Use knowledge base for response (our high-quality Q&A data)
        return await this.generateKnowledgeBasedResponse(
          userMessage,
          knowledgeResults
        );
      }

      console.log(`📄 No knowledge base match, trying PDF search...`);
      
      // Fallback: search PDF dynamically for relevant information
      try {
        const pdfSearchResult = await dynamicPdfService.searchPdfContent(userMessage);
        
        if (pdfSearchResult.found && pdfSearchResult.confidence !== 'low') {
          console.log(`✅ Found relevant info in PDF with ${pdfSearchResult.confidence} confidence`);
          return pdfSearchResult.answer;
        }
        
        console.log(`⚠️ PDF search returned low confidence or no results`);
      } catch (pdfError) {
        console.log(`📄 PDF search failed: ${pdfError.message}`);
      }

      console.log(`❌ No relevant information found, using fallback AI response`);
      // Final fallback to AI if no relevant knowledge found
      return await this.generateAIResponse(userMessage);
    } catch (error) {
      console.error("Error generating response:", error);
      return this.getFallbackResponse();
    }
  }

  async searchKnowledge(query) {
    try {
      const queryTerms = query.toLowerCase().split(' ').filter(term => term.length > 2);
      
      // Enhanced search with multiple strategies
      const searchConditions = [];
      
      // 1. Exact phrase match in question or answer
      searchConditions.push({
        $or: [
          { question: { $regex: query, $options: "i" } },
          { answer: { $regex: query, $options: "i" } }
        ]
      });
      
      // 2. Individual keyword matches
      for (const term of queryTerms) {
        searchConditions.push({
          $or: [
            { question: { $regex: term, $options: "i" } },
            { answer: { $regex: term, $options: "i" } },
            { tags: { $in: [new RegExp(term, 'i')] } },
            { keywords: { $in: [new RegExp(term, 'i')] } }
          ]
        });
      }
      
      // 3. Tag-based matches
      const queryLower = query.toLowerCase();
      if (queryLower.includes('apply') || queryLower.includes('admission')) {
        searchConditions.push({ subCategory: 'admissions' });
      }
      if (queryLower.includes('program') || queryLower.includes('course')) {
        searchConditions.push({ subCategory: 'programs_courses' });
      }
      if (queryLower.includes('fee') || queryLower.includes('cost')) {
        searchConditions.push({ subCategory: 'fees_financial_aid' });
      }
      if (queryLower.includes('register')) {
        searchConditions.push({ subCategory: 'registration' });
      }
      if (queryLower.includes('accommodation') || queryLower.includes('hostel')) {
        searchConditions.push({ subCategory: 'accommodation' });
      }
      if (queryLower.includes('library')) {
        searchConditions.push({ subCategory: 'library_learning_resources' });
      }
      if (queryLower.includes('exam')) {
        searchConditions.push({ 
          $or: [
            { answer: { $regex: 'exam', $options: "i" } },
            { question: { $regex: 'exam', $options: "i" } }
          ]
        });
      }
      
      const results = await Knowledge.find({
        $or: searchConditions
      })
        .limit(5)
        .sort({ reliabilityScore: -1 })
        .maxTimeMS(5000);

      console.log(`🔍 Search found ${results.length} results for: "${query}"`);
      return results;
    } catch (error) {
      console.error("Error searching knowledge:", error);
      return [];
    }
  }

  async generateKnowledgeBasedResponse(userMessage, knowledgeResults) {
    try {
      const context = knowledgeResults
        .map((k) => `Q: ${k.question}\nA: ${k.answer}`)
        .join("\n\n");

      const prompt = `Based on the following KSTU information, answer the user's question. If the information doesn't directly answer the question, provide the most relevant information available.

Context:
${context}

User Question: ${userMessage}

Please provide a helpful response based on the context above:`;

      const message = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 300,
        temperature: 0.7,
        system: "You are a helpful assistant for Kumasi Technical University (KSTU). Provide accurate, friendly responses based on the provided context.",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      return message.content[0].text;
    } catch (error) {
      console.error("Error generating knowledge-based response:", error);
      return knowledgeResults[0].answer; // Fallback to first knowledge result
    }
  }

  async generateAIResponse(userMessage) {
    try {
      const message = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 300,
        temperature: 0.7,
        system: "You are a helpful assistant for Kumasi Technical University (KSTU) in Ghana. Provide helpful information about university life, academics, and campus operations. If you don't have specific information, suggest contacting the university directly.",
        messages: [
          {
            role: "user",
            content: userMessage,
          },
        ],
      });

      return message.content[0].text;
    } catch (error) {
      console.error("Error generating AI response:", error);
      throw error;
    }
  }

  getFallbackResponse() {
    const fallbackResponses = [
      "I'm sorry, I'm having trouble processing your request right now. Please try again later or contact KSTU directly for assistance.",
      "I apologize for the inconvenience. Our system is currently experiencing issues. Please reach out to the university administration for immediate help.",
      "Thank you for your question. I'm unable to provide a response at the moment. Please contact KSTU's information desk for assistance.",
    ];

    return fallbackResponses[
      Math.floor(Math.random() * fallbackResponses.length)
    ];
  }
}

module.exports = new AIService();
