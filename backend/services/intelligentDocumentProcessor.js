const fs = require("fs-extra");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const mongoose = require("mongoose");
const Knowledge = require("../models/knowledge");
const aiService = require("./aiService");

class IntelligentDocumentProcessor {
  constructor() {
    this.uploadDir = path.join(__dirname, "../uploads");
    this.chunkSize = 2000; // Characters per chunk
    this.overlapSize = 200; // Overlap between chunks
  }

  /**
   * Main processing function - replaces the old handbook processing
   */
  async processDocument(filePath, fileName, mainCategory, subCategory) {
    try {
      console.log(`🧠 Intelligent processing: ${fileName}`);

      // 1. Extract raw text
      console.log(`📄 Extracting text from ${fileName}...`);
      const rawText = await this.extractText(filePath, fileName);
      console.log(`✅ Extracted ${rawText.length} characters`);
      
      if (rawText.length < 100) {
        throw new Error(`Text too short: ${rawText.length} characters. File may be corrupted or empty.`);
      }
      
      // 2. Clean and structure the text
      console.log(`🧹 Cleaning and structuring text...`);
      const cleanedText = await this.cleanAndStructureText(rawText);
      console.log(`✅ Cleaned text length: ${cleanedText.length} characters`);
      
      // 3. Create intelligent chunks with context
      console.log(`📝 Creating contextual chunks...`);
      const contextualChunks = await this.createContextualChunks(cleanedText);
      console.log(`✅ Created ${contextualChunks.length} chunks`);
      
      if (contextualChunks.length === 0) {
        console.warn(`⚠️ No chunks created from text. Using fallback approach.`);
        // Create fallback chunks
        const fallbackChunks = this.createFallbackChunks(cleanedText);
        console.log(`✅ Created ${fallbackChunks.length} fallback chunks`);
        
        const qualityQAPairs = await this.generateIntelligentQAPairs(
          fallbackChunks, 
          fileName, 
          mainCategory, 
          subCategory
        );
        
        const indexedKnowledge = await this.createSemanticIndex(qualityQAPairs);
        const savedEntries = await this.saveIntelligentEntries(indexedKnowledge);
        
        await fs.remove(filePath);
        
        return {
          success: true,
          message: `Intelligently processed ${fileName} (fallback mode)`,
          entriesCreated: savedEntries.length,
          entries: savedEntries.slice(0, 5),
          processingDetails: {
            originalLength: rawText.length,
            chunksCreated: fallbackChunks.length,
            qaPairsGenerated: qualityQAPairs.length,
            mode: 'fallback'
          }
        };
      }
      
      // 4. Generate high-quality Q&A pairs using AI
      console.log(`🤖 Generating Q&A pairs from ${contextualChunks.length} chunks...`);
      const qualityQAPairs = await this.generateIntelligentQAPairs(
        contextualChunks, 
        fileName, 
        mainCategory, 
        subCategory
      );
      console.log(`✅ Generated ${qualityQAPairs.length} Q&A pairs`);
      
      // 5. Create semantic index for better search
      console.log(`🔍 Creating semantic index...`);
      const indexedKnowledge = await this.createSemanticIndex(qualityQAPairs);
      
      // 6. Save to database
      console.log(`💾 Saving ${indexedKnowledge.length} entries to database...`);
      const savedEntries = await this.saveIntelligentEntries(indexedKnowledge);
      console.log(`✅ Saved ${savedEntries.length} entries successfully`);
      
      // Clean up
      await fs.remove(filePath);
      
      return {
        success: true,
        message: `Intelligently processed ${fileName}`,
        entriesCreated: savedEntries.length,
        entries: savedEntries.slice(0, 5), // Return first 5 for preview
        processingDetails: {
          originalLength: rawText.length,
          chunksCreated: contextualChunks.length,
          qaPairsGenerated: qualityQAPairs.length
        }
      };

    } catch (error) {
      console.error("❌ Intelligent processing failed:", error);
      await fs.remove(filePath).catch(() => {}); // Cleanup on error
      throw error;
    }
  }

  /**
   * Extract text from different file formats
   */
  async extractText(filePath, fileName) {
    const extension = path.extname(fileName).toLowerCase();
    
    switch (extension) {
      case '.pdf':
        const pdfBuffer = await fs.readFile(filePath);
        const pdfData = await pdfParse(pdfBuffer);
        return pdfData.text;
        
      case '.docx':
        const docxResult = await mammoth.extractRawText({ path: filePath });
        return docxResult.value;
        
      case '.txt':
        return await fs.readFile(filePath, 'utf8');
        
      default:
        throw new Error(`Unsupported file type: ${extension}`);
    }
  }

  /**
   * Clean text and improve structure using AI
   */
  async cleanAndStructureText(rawText) {
    try {
      // Remove excessive whitespace but preserve structure
      let cleaned = rawText
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();

      // Use AI to improve text structure for better processing
      const structuringPrompt = `
Please clean and structure this university handbook text for better processing:

1. Fix any OCR errors
2. Ensure proper paragraph breaks
3. Identify and mark clear section headings
4. Remove redundant spacing
5. Keep the content meaningful and readable

Text to clean:
${cleaned.substring(0, 3000)}...

Return only the cleaned text:`;

      const structuredText = await aiService.generateAIResponse(structuringPrompt);
      return structuredText || cleaned; // Fallback to basic cleaning
      
    } catch (error) {
      console.warn("AI structuring failed, using basic cleaning:", error.message);
      return rawText.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
  }

  /**
   * Create contextual chunks that maintain meaning
   */
  async createContextualChunks(text) {
    const chunks = [];
    const paragraphs = text.split(/\n\s*\n/);
    
    let currentChunk = '';
    let currentContext = '';
    
    for (const paragraph of paragraphs) {
      const trimmedParagraph = paragraph.trim();
      if (!trimmedParagraph) continue;
      
      // Check if this looks like a section header
      const isHeader = this.isLikelyHeader(trimmedParagraph);
      
      if (isHeader) {
        // Save previous chunk if it exists
        if (currentChunk) {
          chunks.push({
            content: currentChunk,
            context: currentContext,
            type: 'content'
          });
        }
        
        // Start new section
        currentContext = trimmedParagraph;
        currentChunk = '';
      } else {
        // Add to current chunk
        const potentialChunk = currentChunk + (currentChunk ? '\n\n' : '') + trimmedParagraph;
        
        if (potentialChunk.length > this.chunkSize && currentChunk) {
          // Save current chunk and start new one
          chunks.push({
            content: currentChunk,
            context: currentContext,
            type: 'content'
          });
          currentChunk = trimmedParagraph;
        } else {
          currentChunk = potentialChunk;
        }
      }
    }
    
    // Add final chunk
    if (currentChunk) {
      chunks.push({
        content: currentChunk,
        context: currentContext,
        type: 'content'
      });
    }
    
    return chunks;
  }

  /**
   * Create fallback chunks when smart chunking fails
   */
  createFallbackChunks(text) {
    console.log(`📝 Creating fallback chunks for ${text.length} characters...`);
    
    const chunks = [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
    
    let currentChunk = '';
    
    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      if (!trimmedSentence) continue;
      
      const potentialChunk = currentChunk + (currentChunk ? '. ' : '') + trimmedSentence;
      
      if (potentialChunk.length > this.chunkSize && currentChunk) {
        chunks.push({
          content: currentChunk + '.',
          context: 'University Information',
          type: 'fallback'
        });
        currentChunk = trimmedSentence;
      } else {
        currentChunk = potentialChunk;
      }
    }
    
    // Add final chunk
    if (currentChunk) {
      chunks.push({
        content: currentChunk + '.',
        context: 'University Information', 
        type: 'fallback'
      });
    }
    
    console.log(`✅ Created ${chunks.length} fallback chunks`);
    return chunks;
  }

  /**
   * Detect likely headers using improved heuristics
   */
  isLikelyHeader(text) {
    return (
      text.length < 100 &&
      text.length > 5 &&
      !text.endsWith('.') &&
      !text.includes('  ') &&
      (text.toUpperCase() === text || // ALL CAPS
       /^\d+\./.test(text) || // Numbered sections
       /^[A-Z][a-z]+ [A-Z]/.test(text)) // Title Case
    );
  }

  /**
   * Generate intelligent Q&A pairs using Claude AI
   */
  async generateIntelligentQAPairs(chunks, fileName, mainCategory, subCategory) {
    const qaPairs = [];
    
    for (const chunk of chunks) {
      try {
        const qaPrompt = `
You are processing a university handbook for KSTU (Kumasi Technical University). 
Generate 2-3 high-quality, specific questions and answers from this content.

Context: ${chunk.context || 'University Information'}
Content: ${chunk.content}

Requirements:
1. Create realistic questions students would ask
2. Provide complete, helpful answers
3. Make questions specific and meaningful
4. Ensure answers are comprehensive but concise
5. Focus on actionable information

Format your response as JSON:
{
  "qaPairs": [
    {
      "question": "Specific student question here?",
      "answer": "Complete helpful answer here"
    }
  ]
}`;

        const aiResponse = await aiService.generateAIResponse(qaPrompt);
        console.log(`🤖 AI Response for chunk ${chunks.indexOf(chunk) + 1}:`, aiResponse.substring(0, 200) + '...');
        
        try {
          // Try to extract JSON from response
          let jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
          if (!jsonMatch) {
            console.warn("No JSON found in AI response, creating fallback Q&A");
            // Create fallback Q&A if AI doesn't return JSON
            qaPairs.push({
              question: `What information is available about ${chunk.context || 'this topic'}?`,
              answer: chunk.content.substring(0, 500),
              context: chunk.context,
              mainCategory,
              subCategory,
              source: fileName,
              reliabilityScore: 7,
              tags: [subCategory.replace(/_/g, ' '), 'fallback_generated'],
              relatedQuestions: []
            });
            continue;
          }
          
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.qaPairs && Array.isArray(parsed.qaPairs)) {
            for (const pair of parsed.qaPairs) {
              if (pair.question && pair.answer && pair.question.length > 10 && pair.answer.length > 20) {
                qaPairs.push({
                  question: pair.question,
                  answer: pair.answer,
                  context: chunk.context,
                  mainCategory,
                  subCategory,
                  source: fileName,
                  reliabilityScore: 9,
                  tags: [subCategory.replace(/_/g, ' '), 'ai_generated'],
                  relatedQuestions: []
                });
              }
            }
          } else {
            console.warn("Invalid AI response structure, creating fallback");
            qaPairs.push({
              question: `What information is available about ${chunk.context || 'this topic'}?`,
              answer: chunk.content.substring(0, 500),
              context: chunk.context,
              mainCategory,
              subCategory,
              source: fileName,
              reliabilityScore: 7,
              tags: [subCategory.replace(/_/g, ' '), 'fallback_generated'],
              relatedQuestions: []
            });
          }
        } catch (parseError) {
          console.warn("Failed to parse AI response:", parseError.message);
          console.warn("Raw AI response:", aiResponse);
          // Create fallback Q&A
          qaPairs.push({
            question: `What information is available about ${chunk.context || 'this topic'}?`,
            answer: chunk.content.substring(0, 500),
            context: chunk.context,
            mainCategory,
            subCategory,
            source: fileName,
            reliabilityScore: 6,
            tags: [subCategory.replace(/_/g, ' '), 'fallback_generated'],
            relatedQuestions: []
          });
        }
        
      } catch (error) {
        console.warn("Failed to generate Q&A for chunk:", error.message);
      }
      
      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return qaPairs;
  }

  /**
   * Create semantic index for better search
   */
  async createSemanticIndex(qaPairs) {
    // Add search keywords and semantic tags
    return qaPairs.map(pair => {
      const keywords = this.extractKeywords(pair.question + ' ' + pair.answer);
      const semanticTags = this.generateSemanticTags(pair.answer, pair.mainCategory);
      
      return {
        ...pair,
        keywords,
        semanticTags,
        category: this.mapMainCategoryToLegacy(pair.mainCategory),
        lastUpdated: new Date(),
        createdAt: new Date()
      };
    });
  }

  /**
   * Extract important keywords for search
   */
  extractKeywords(text) {
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 
      'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had'
    ]);
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word))
      .slice(0, 10); // Top 10 keywords
  }

  /**
   * Generate semantic tags based on content
   */
  generateSemanticTags(content, mainCategory) {
    const tags = [mainCategory];
    const lowerContent = content.toLowerCase();
    
    // Academic tags
    if (lowerContent.includes('admission') || lowerContent.includes('apply')) tags.push('admissions');
    if (lowerContent.includes('fee') || lowerContent.includes('cost')) tags.push('fees');
    if (lowerContent.includes('program') || lowerContent.includes('course')) tags.push('programs');
    if (lowerContent.includes('requirement')) tags.push('requirements');
    
    // Campus tags
    if (lowerContent.includes('library')) tags.push('library');
    if (lowerContent.includes('accommodation') || lowerContent.includes('hostel')) tags.push('housing');
    if (lowerContent.includes('health')) tags.push('health_services');
    
    return tags;
  }

  /**
   * Save intelligent entries to database
   */
  async saveIntelligentEntries(entries) {
    const savedEntries = [];
    
    // Reconnect to ensure database connection is fresh
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGODB_URI);
    }
    
    for (const entry of entries) {
      try {
        // Simplified save - just create new entries
        const saved = await Knowledge.create(entry);
        savedEntries.push(saved);
        console.log(`✅ Saved knowledge entry: ${entry.question.substring(0, 50)}...`);
        
      } catch (error) {
        console.error("Error saving knowledge entry:", error.message);
      }
    }
    
    return savedEntries;
  }

  mapMainCategoryToLegacy(mainCategory) {
    const mapping = {
      academic: "academic",
      campus_services: "campus_operations", 
      student_life: "student_life",
      administrative: "administrative",
      general: "general"
    };
    return mapping[mainCategory] || "general";
  }
}

module.exports = new IntelligentDocumentProcessor();