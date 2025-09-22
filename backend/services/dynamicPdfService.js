const fs = require("fs-extra");
const path = require("path");
const pdfParse = require("pdf-parse");
const mongoose = require("mongoose");
const Knowledge = require("../models/knowledge");
// Removed AI service to avoid circular dependency

class DynamicPdfService {
  constructor() {
    this.storedPdfDir = path.join(__dirname, "../stored-pdfs");
    this.ensureStorageDir();
  }

  async ensureStorageDir() {
    await fs.ensureDir(this.storedPdfDir);
  }

  /**
   * Store uploaded PDF file for dynamic searching
   */
  async storePdfFile(filePath, fileName, metadata = {}) {
    try {
      console.log(`📁 Storing PDF file: ${fileName}`);
      
      // Create stored file path
      const storedPath = path.join(this.storedPdfDir, fileName);
      
      // Copy file to storage directory
      await fs.copy(filePath, storedPath);
      
      // Extract and store metadata
      const pdfBuffer = await fs.readFile(storedPath);
      const pdfData = await pdfParse(pdfBuffer);
      
      const pdfInfo = {
        fileName,
        filePath: storedPath,
        storedAt: new Date(),
        fileSize: (await fs.stat(storedPath)).size,
        totalPages: pdfData.numpages,
        totalCharacters: pdfData.text.length,
        metadata: {
          ...metadata,
          title: pdfData.info?.Title || fileName,
          author: pdfData.info?.Author,
          creationDate: pdfData.info?.CreationDate
        }
      };

      console.log(`✅ PDF stored successfully: ${fileName}`);
      return pdfInfo;
      
    } catch (error) {
      console.error("❌ Failed to store PDF:", error);
      throw error;
    }
  }

  /**
   * Search PDF content dynamically based on user query
   */
  async searchPdfContent(userQuery, fileName = "STUDENT_HANDBOOK.pdf") {
    try {
      console.log(`🔍 Searching PDF for: "${userQuery}"`);
      
      const pdfPath = path.join(this.storedPdfDir, fileName);
      
      if (!await fs.pathExists(pdfPath)) {
        throw new Error(`PDF file not found: ${fileName}`);
      }

      // Extract PDF text
      const pdfBuffer = await fs.readFile(pdfPath);
      const pdfData = await pdfParse(pdfBuffer);
      const fullText = pdfData.text;

      // Use keyword-based search to find relevant sections
      const searchResult = this.performKeywordSearch(userQuery, fullText);
      
      // If we found relevant information with high confidence, save it
      if (searchResult.found && searchResult.confidence === 'high') {
        await this.saveMeaningfulQA(userQuery, searchResult.answer, fileName, searchResult);
      }

      return searchResult;
      
    } catch (error) {
      console.error("❌ PDF search failed:", error);
      throw error;
    }
  }

  /**
   * Perform keyword-based search for relevant content
   */
  performKeywordSearch(userQuery, fullText) {
    const queryTerms = userQuery.toLowerCase().split(' ').filter(term => term.length > 2);
    const textLower = fullText.toLowerCase();
    
    let bestMatch = '';
    let bestMatchContext = '';
    let maxScore = 0;
    
    // Split text into meaningful chunks (sentences and paragraphs)
    const sentences = fullText.split(/[.!?]+/).filter(s => s.trim().length > 20);
    const paragraphs = fullText.split('\n\n').filter(p => p.trim().length > 30);
    
    // Combine both sentence and paragraph search
    const allChunks = [...sentences.map(s => ({ text: s.trim(), type: 'sentence' })), 
                      ...paragraphs.map(p => ({ text: p.trim(), type: 'paragraph' }))];
    
    for (let i = 0; i < allChunks.length; i++) {
      const chunk = allChunks[i];
      const chunkLower = chunk.text.toLowerCase();
      let score = 0;
      
      // Enhanced scoring system
      for (const term of queryTerms) {
        const termRegex = new RegExp(`\\b${term}\\b`, 'gi');
        const termCount = (chunkLower.match(termRegex) || []).length;
        score += termCount * term.length * 2; // Higher weight for exact word matches
      }
      
      // Bonus for exact phrase matches
      if (chunkLower.includes(userQuery.toLowerCase())) {
        score += 100;
      }
      
      // Context-specific keyword bonuses
      const queryContext = this.getQueryContext(userQuery);
      if (queryContext.keywords) {
        for (const keyword of queryContext.keywords) {
          if (chunkLower.includes(keyword)) {
            score += 15;
          }
        }
      }
      
      // Penalty for very short or very long chunks
      if (chunk.text.length < 50) score *= 0.7;
      if (chunk.text.length > 1000) score *= 0.8;
      
      // Bonus for paragraph type (usually more complete information)
      if (chunk.type === 'paragraph') score *= 1.2;
      
      if (score > maxScore) {
        maxScore = score;
        bestMatch = chunk.text;
        
        // Get surrounding context for paragraphs
        if (chunk.type === 'paragraph') {
          const paragraphIndex = paragraphs.findIndex(p => p.trim() === chunk.text);
          if (paragraphIndex >= 0) {
            const start = Math.max(0, paragraphIndex - 1);
            const end = Math.min(paragraphs.length, paragraphIndex + 2);
            bestMatchContext = paragraphs.slice(start, end).join('\n\n').trim();
          }
        }
      }
    }

    // Enhanced answer formatting
    let formattedAnswer = bestMatch;
    if (bestMatchContext && bestMatchContext !== bestMatch && bestMatchContext.length > bestMatch.length) {
      formattedAnswer = bestMatchContext;
    }

    return {
      found: maxScore > 0,
      answer: maxScore > 0 ? formattedAnswer : "I couldn't find specific information about this in the handbook.",
      relevantSection: bestMatch,
      confidence: maxScore > 50 ? 'high' : maxScore > 20 ? 'medium' : 'low'
    };
  }

  /**
   * Determine query context and relevant keywords
   */
  getQueryContext(query) {
    const queryLower = query.toLowerCase();
    
    const contexts = {
      admission: {
        keywords: ['admission', 'apply', 'application', 'entry', 'requirement', 'prerequisite', 'qualify', 'eligible', 'matriculation'],
        category: 'admissions'
      },
      fees: {
        keywords: ['fee', 'cost', 'payment', 'tuition', 'charge', 'financial', 'money', 'price', 'bill'],
        category: 'fees_financial_aid'
      },
      programs: {
        keywords: ['program', 'course', 'degree', 'diploma', 'hnd', 'bachelor', 'study', 'major', 'field'],
        category: 'programs_courses'
      },
      contact: {
        keywords: ['contact', 'phone', 'email', 'address', 'office', 'location', 'reach', 'call'],
        category: 'contact_information'
      },
      accommodation: {
        keywords: ['accommodation', 'hostel', 'residence', 'housing', 'room', 'dormitory'],
        category: 'accommodation'
      }
    };
    
    for (const [key, context] of Object.entries(contexts)) {
      if (context.keywords.some(keyword => queryLower.includes(keyword))) {
        return context;
      }
    }
    
    return { keywords: [], category: 'general' };
  }

  /**
   * Save meaningful Q&A pairs after successful search
   */
  async saveMeaningfulQA(question, answer, source, searchResult) {
    try {
      // Check if we already have similar question
      const existingKnowledge = await Knowledge.findOne({ 
        question: { $regex: new RegExp(question.substring(0, 50), 'i') }
      });

      if (existingKnowledge) {
        console.log(`📚 Similar Q&A already exists, skipping save`);
        return existingKnowledge;
      }

      const knowledgeEntry = {
        question: question,
        answer: answer,
        context: searchResult.relevantSection || 'KSTU Student Handbook',
        mainCategory: 'academic',
        subCategory: 'admissions',
        source: source,
        reliabilityScore: 9,
        tags: ['dynamic_search', 'handbook', 'verified'],
        keywords: this.extractKeywords(question + ' ' + answer),
        semanticTags: ['handbook', 'dynamic_search'],
        category: 'academic',
        lastUpdated: new Date(),
        createdAt: new Date(),
        relatedQuestions: []
      };

      const saved = await Knowledge.create(knowledgeEntry);
      console.log(`✅ Saved meaningful Q&A: ${question.substring(0, 50)}...`);
      
      return saved;
      
    } catch (error) {
      console.error("❌ Failed to save meaningful Q&A:", error);
      throw error;
    }
  }

  /**
   * Extract keywords from text
   */
  extractKeywords(text) {
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 
      'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
      'what', 'when', 'where', 'who', 'why', 'how', 'can', 'will', 'would', 'should'
    ]);
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word))
      .slice(0, 10);
  }

  /**
   * Get list of stored PDF files
   */
  async getStoredPdfFiles() {
    try {
      const files = await fs.readdir(this.storedPdfDir);
      const pdfFiles = files.filter(file => path.extname(file).toLowerCase() === '.pdf');
      
      const pdfInfos = [];
      for (const file of pdfFiles) {
        const filePath = path.join(this.storedPdfDir, file);
        const stats = await fs.stat(filePath);
        
        pdfInfos.push({
          fileName: file,
          filePath: filePath,
          fileSize: stats.size,
          lastModified: stats.mtime
        });
      }
      
      return pdfInfos;
      
    } catch (error) {
      console.error("Failed to get stored PDF files:", error);
      return [];
    }
  }
}

module.exports = new DynamicPdfService();