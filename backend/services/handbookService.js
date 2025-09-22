const fs = require("fs-extra");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const Knowledge = require("../models/knowledge");
const aiService = require("./aiService");

class HandbookService {
  constructor() {
    this.uploadDir = path.join(__dirname, "../uploads");
    this.ensureUploadDir();
  }

  async ensureUploadDir() {
    try {
      await fs.ensureDir(this.uploadDir);
    } catch (error) {
      console.error("Error creating upload directory:", error);
    }
  }

  async processUploadedFile(filePath, fileName, mainCategory, subCategory) {
    try {
      console.log(`Processing uploaded file: ${fileName}`);

      const fileExtension = path.extname(fileName).toLowerCase();
      let extractedText = "";

      if (fileExtension === ".pdf") {
        extractedText = await this.extractTextFromPDF(filePath);
      } else if (fileExtension === ".docx") {
        extractedText = await this.extractTextFromDOCX(filePath);
      } else if (fileExtension === ".txt") {
        extractedText = await this.extractTextFromTXT(filePath);
      } else {
        throw new Error(`Unsupported file type: ${fileExtension}`);
      }

      // Process the extracted text into knowledge entries
      const knowledgeEntries = await this.processTextIntoKnowledge(
        extractedText,
        mainCategory,
        subCategory,
        fileName
      );

      // Save knowledge entries to database
      const savedEntries = await this.saveKnowledgeEntries(knowledgeEntries);

      // Clean up uploaded file
      await fs.remove(filePath);

      return {
        success: true,
        message: `Successfully processed ${fileName}`,
        entriesCreated: savedEntries.length,
        entries: savedEntries,
      };
    } catch (error) {
      console.error("Error processing uploaded file:", error);
      // Clean up file on error
      try {
        await fs.remove(filePath);
      } catch (cleanupError) {
        console.error("Error cleaning up file:", cleanupError);
      }
      throw error;
    }
  }

  async extractTextFromPDF(filePath) {
    try {
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdfParse(dataBuffer);
      return data.text;
    } catch (error) {
      console.error("Error extracting text from PDF:", error);
      throw new Error("Failed to extract text from PDF");
    }
  }

  async extractTextFromDOCX(filePath) {
    try {
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } catch (error) {
      console.error("Error extracting text from DOCX:", error);
      throw new Error("Failed to extract text from DOCX");
    }
  }

  async extractTextFromTXT(filePath) {
    try {
      const content = await fs.readFile(filePath, "utf8");
      return content;
    } catch (error) {
      console.error("Error reading TXT file:", error);
      throw new Error("Failed to read text file");
    }
  }

  async processTextIntoKnowledge(text, mainCategory, subCategory, source) {
    try {
      // Clean and preprocess text
      const cleanText = this.preprocessText(text);

      // Split text into sections based on headings and content
      const sections = this.splitIntoSections(cleanText);

      const knowledgeEntries = [];

      for (const section of sections) {
        if (section.title && section.content) {
          // Generate Q&A pairs from section content
          const qaPairs = await this.generateQAPairs(
            section.title,
            section.content,
            mainCategory,
            subCategory,
            source
          );
          knowledgeEntries.push(...qaPairs);
        }
      }

      return knowledgeEntries;
    } catch (error) {
      console.error("Error processing text into knowledge:", error);
      throw error;
    }
  }

  preprocessText(text) {
    return text
      .replace(/\r\n/g, "\n") // Normalize line endings
      .replace(/\n\s*\n/g, "\n") // Replace multiple newlines with single
      .trim();
  }

  splitIntoSections(text) {
    const sections = [];
    const lines = text.split("\n");

    let currentSection = { title: "", content: "" };
    let inSection = false;

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Skip empty lines
      if (!trimmedLine) continue;

      // Check if line looks like a heading (short, no ending punctuation, etc.)
      if (this.isHeading(trimmedLine)) {
        // Save previous section if it exists
        if (currentSection.title && currentSection.content) {
          sections.push({ ...currentSection });
        }

        // Start new section
        currentSection = {
          title: trimmedLine,
          content: "",
        };
        inSection = true;
      } else if (inSection) {
        // Add content to current section
        currentSection.content +=
          (currentSection.content ? "\n" : "") + trimmedLine;
      } else {
        // If not in a section yet, treat this as content without a title
        if (!currentSection.title) {
          currentSection.title = "General Information";
          currentSection.content = trimmedLine;
          inSection = true;
        } else {
          currentSection.content +=
            (currentSection.content ? "\n" : "") + trimmedLine;
        }
      }
    }

    // Add final section
    if (currentSection.title && currentSection.content) {
      sections.push(currentSection);
    }


    return sections;
  }

  isHeading(line) {
    // Simple heuristics for detecting headings
    return (
      line.length > 0 &&
      line.length < 100 &&
      !line.endsWith(".") &&
      !line.endsWith("?") &&
      !line.endsWith("!") &&
      !line.includes("http") &&
      !/^\d+\./.test(line) && // Not a numbered list item
      (line.toUpperCase() === line || // ALL CAPS headings
       line.split(' ').length <= 5) // Short titles (5 words or less)
    );
  }

  async generateQAPairs(title, content, mainCategory, subCategory, source) {
    try {
      const qaPairs = [];

      // Generate main question from title
      const mainQuestion = this.generateQuestionFromTitle(title);
      qaPairs.push({
        mainCategory,
        subCategory,
        question: mainQuestion,
        answer: content,
        category: this.mapMainCategoryToLegacy(mainCategory),
        source: `${source} - ${title}`,
        reliabilityScore: 9, // High reliability for uploaded documents
        tags: [subCategory.replace(/_/g, " "), title.toLowerCase()],
        relatedQuestions: [],
      });

      // Generate additional Q&A pairs from content (fallback without AI)
      const additionalPairs = this.extractAdditionalQAPairsFallback(
        content,
        mainCategory,
        subCategory,
        source,
        title
      );
      qaPairs.push(...additionalPairs);

      return qaPairs;
    } catch (error) {
      console.error("Error generating Q&A pairs:", error);
      // Fallback: create at least one basic Q&A pair
      return [
        {
          mainCategory,
          subCategory,
          question: `What is ${title}?`,
          answer: content,
          category: this.mapMainCategoryToLegacy(mainCategory),
          source: `${source} - ${title}`,
          reliabilityScore: 8,
          tags: [subCategory.replace(/_/g, " ")],
          relatedQuestions: [],
        },
      ];
    }
  }

  generateQuestionFromTitle(title) {
    // Convert title to question format
    const questionStarters = [
      "What is",
      "How to",
      "Where can I find",
      "What are the",
      "How do I",
      "When is",
      "Who handles",
      "Why do we",
    ];

    // Try to match existing question patterns
    for (const starter of questionStarters) {
      if (title.toLowerCase().startsWith(starter.toLowerCase())) {
        return title + "?";
      }
    }

    // Default to "What is" + title
    return `What is ${title}?`;
  }

  // Removed unused extractAdditionalQAPairs method that referenced AI service

  extractAdditionalQAPairsFallback(
    content,
    mainCategory,
    subCategory,
    source,
    sectionTitle
  ) {
    try {
      const pairs = [];

      // Split content into sentences
      const sentences = content
        .split(/[.!?]+/)
        .filter((s) => s.trim().length > 10);

      // Generate basic questions for key sentences (without AI)
      const questionStarters = [
        "What information is provided about",
        "Can you tell me about",
        "What are the details regarding",
        "How does this relate to",
      ];

      for (let i = 0; i < Math.min(sentences.length, 2); i++) {
        const sentence = sentences[i].trim();
        if (sentence.length > 20) {
          const questionStarter = questionStarters[i % questionStarters.length];
          const question = `${questionStarter} ${sectionTitle.toLowerCase()}?`;

          pairs.push({
            mainCategory,
            subCategory,
            question: question,
            answer: sentence,
            category: this.mapMainCategoryToLegacy(mainCategory),
            source: `${source} - ${sectionTitle}`,
            reliabilityScore: 7,
            tags: [subCategory.replace(/_/g, " "), "basic"],
            relatedQuestions: [],
          });
        }
      }

      return pairs;
    } catch (error) {
      console.error("Error in fallback Q&A extraction:", error);
      return [];
    }
  }

  async generateQuestionFromSentence(sentence) {
    try {
      // Simple rule-based question generation (without AI dependency)
      const lowercaseSentence = sentence.toLowerCase();
      
      // Basic question patterns
      if (lowercaseSentence.includes("process") || lowercaseSentence.includes("procedure")) {
        return "What is the process for";
      } else if (lowercaseSentence.includes("fee") || lowercaseSentence.includes("cost")) {
        return "What are the fees for";
      } else if (lowercaseSentence.includes("requirement")) {
        return "What are the requirements for";
      } else if (lowercaseSentence.includes("open") || lowercaseSentence.includes("time")) {
        return "What are the operating hours for";
      } else {
        return "What information is available about";
      }
    } catch (error) {
      console.error("Error generating question from sentence:", error);
      return "What is";
    }
  }

  mapMainCategoryToLegacy(mainCategory) {
    const mapping = {
      academic: "academic",
      campus_services: "campus_operations",
      student_life: "student_life",
      administrative: "administrative",
    };
    return mapping[mainCategory] || "other";
  }

  async saveKnowledgeEntries(entries) {
    try {
      const savedEntries = [];

      for (const entry of entries) {
        try {
          // Check if similar knowledge already exists
          const existing = await Knowledge.findOne({
            question: {
              $regex: entry.question.substring(0, 50),
              $options: "i",
            },
          }).maxTimeMS(5000);

          if (existing) {
            // Update existing knowledge if new data is more comprehensive
            if (existing.reliabilityScore <= entry.reliabilityScore) {
              await Knowledge.findByIdAndUpdate(existing._id, {
                ...entry,
                lastUpdated: new Date(),
              });
              savedEntries.push(existing);
            }
          } else {
            // Create new knowledge entry
            const saved = await Knowledge.create(entry);
            savedEntries.push(saved);
          }
        } catch (error) {
          console.error("Error saving knowledge entry:", error);
        }
      }

      return savedEntries;
    } catch (error) {
      console.error("Error saving knowledge entries:", error);
      throw error;
    }
  }

  getSupportedFileTypes() {
    return [".pdf", ".docx", ".txt"];
  }

  getUploadPath(filename) {
    const timestamp = Date.now();
    const extension = path.extname(filename);
    const basename = path.basename(filename, extension);
    const safeName = basename.replace(/[^a-zA-Z0-9]/g, "_");
    return path.join(this.uploadDir, `${safeName}_${timestamp}${extension}`);
  }
}

module.exports = new HandbookService();
