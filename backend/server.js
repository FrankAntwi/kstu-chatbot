const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const socketIo = require("socket.io");
const multer = require("multer");
const path = require("path");
require("dotenv").config();

// Import models
const Knowledge = require("./models/knowledge");
const Conversation = require("./models/conversation");
const Session = require("./models/session");
const Analytics = require("./models/analytics");

// Import services
const aiService = require("./services/aiService");
const knowledgeService = require("./services/knowledgeService");
const scrapingService = require("./services/scrapingService");
const handbookService = require("./services/handbookService");
const intelligentDocumentProcessor = require("./services/intelligentDocumentProcessor");
const semanticSearchService = require("./services/semanticSearchService");
const dynamicPdfService = require("./services/dynamicPdfService");

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(cors());
app.use(express.json());

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, handbookService.uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = handbookService.getUploadPath(file.originalname);
    cb(null, path.basename(uniqueName));
  },
});

const fileFilter = (req, file, cb) => {
  const supportedTypes = handbookService.getSupportedFileTypes();
  const fileExt = path.extname(file.originalname).toLowerCase();

  if (supportedTypes.includes(fileExt)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Unsupported file type. Supported types: ${supportedTypes.join(", ")}`
      ),
      false
    );
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// MongoDB connection
// Simple, modern way (no warnings)--- I fixed this
mongoose.connect(process.env.MONGODB_URI);

mongoose.connection.on("connected", () => {
  console.log("Connected to MongoDB");
});

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err);
});

// Socket.io connection handling
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join_session", async (sessionData) => {
    try {
      // Create or update session
      const session = await Session.findOneAndUpdate(
        { sessionId: sessionData.sessionId },
        {
          sessionId: sessionData.sessionId,
          platform: sessionData.platform || "unknown",
          location: sessionData.location,
          lastActivity: new Date(),
          preferences: sessionData.preferences || {},
        },
        { upsert: true, new: true }
      );

      socket.join(sessionData.sessionId);
      socket.emit("session_joined", { sessionId: session.sessionId });

      // Log analytics
      await Analytics.create({
        sessionId: session.sessionId,
        eventType: "session_start",
        details: { platform: session.platform, location: session.location },
      });
    } catch (error) {
      console.error("Error joining session:", error);
      socket.emit("error", { message: "Failed to join session" });
    }
  });

  socket.on("send_message", async (data) => {
    try {
      const { sessionId, message } = data;

      // Save user message
      let conversation = await Conversation.findOne({ sessionId });
      if (!conversation) {
        conversation = new Conversation({ sessionId, messages: [] });
      }

      conversation.messages.push({
        sender: "user",
        content: message,
        timestamp: new Date(),
      });

      conversation.lastMessageAt = new Date();
      await conversation.save();

      // Get AI response
      const response = await aiService.generateResponse(message, sessionId);

      // Save bot response
      conversation.messages.push({
        sender: "bot",
        content: response,
        timestamp: new Date(),
      });

      await conversation.save();

      // Send response to client
      socket.emit("receive_message", {
        sender: "bot",
        content: response,
        timestamp: new Date(),
      });

      // Log analytics
      await Analytics.create({
        sessionId,
        eventType: "message_exchange",
        details: { userMessage: message, botResponse: response },
      });
    } catch (error) {
      console.error("Error processing message:", error);
      socket.emit("error", { message: "Failed to process message" });
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// REST API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date() });
});

app.get("/api/knowledge/search", async (req, res) => {
  try {
    const { query, category } = req.query;
    const results = await knowledgeService.searchKnowledge(query, category);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/knowledge", async (req, res) => {
  try {
    const knowledge = new Knowledge(req.body);
    await knowledge.save();
    res.status(201).json(knowledge);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/api/analytics/summary", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const summary = await Analytics.aggregate([
      {
        $match: {
          timestamp: {
            $gte: new Date(startDate || Date.now() - 7 * 24 * 60 * 60 * 1000),
            $lte: new Date(endDate || Date.now()),
          },
        },
      },
      {
        $group: {
          _id: "$eventType",
          count: { $sum: 1 },
        },
      },
    ]);
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Handbook upload and processing routes
app.post(
  "/api/handbook/upload",
  upload.single("handbook"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { mainCategory, subCategory, useIntelligentProcessing } = req.body;

      if (!mainCategory || !subCategory) {
        return res.status(400).json({
          error: "mainCategory and subCategory are required",
        });
      }

      // Use intelligent processing by default, fallback to old method
      const processor = useIntelligentProcessing !== 'false' 
        ? intelligentDocumentProcessor 
        : handbookService;

      const result = await processor.processUploadedFile
        ? await processor.processUploadedFile(req.file.path, req.file.originalname, mainCategory, subCategory)
        : await processor.processDocument(req.file.path, req.file.originalname, mainCategory, subCategory);

      res.json(result);
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        error: error.message || "Failed to process uploaded file",
      });
    }
  }
);

// Intelligent search endpoint
app.get("/api/search/intelligent", async (req, res) => {
  try {
    const { query, limit = 5 } = req.query;
    
    if (!query) {
      return res.status(400).json({ error: "Query parameter is required" });
    }

    const results = await semanticSearchService.intelligentSearch(query, { limit });
    res.json(results);
  } catch (error) {
    console.error("Intelligent search error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Dynamic PDF search endpoint
app.post("/api/pdf/search", async (req, res) => {
  try {
    const { query, fileName } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }

    console.log(`🔍 Searching PDF for query: "${query}"`);
    const result = await dynamicPdfService.searchPdfContent(query, fileName);
    
    res.json({
      success: true,
      query: query,
      found: result.found,
      answer: result.answer,
      confidence: result.confidence,
      source: fileName || "STUDENT_HANDBOOK.pdf"
    });

  } catch (error) {
    console.error("PDF search error:", error);
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
});

// Store PDF file endpoint
app.post("/api/pdf/store", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file uploaded" });
    }

    const result = await dynamicPdfService.storePdfFile(
      req.file.path, 
      req.file.originalname,
      req.body
    );

    res.json({
      success: true,
      message: "PDF stored successfully",
      fileInfo: result
    });

  } catch (error) {
    console.error("PDF storage error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get stored PDF files
app.get("/api/pdf/list", async (req, res) => {
  try {
    const files = await dynamicPdfService.getStoredPdfFiles();
    res.json({
      success: true,
      files: files
    });
  } catch (error) {
    console.error("Get PDF files error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Clean gibberish data endpoint
app.post("/api/knowledge/cleanup", async (req, res) => {
  try {
    console.log("🧹 Starting knowledge base cleanup...");
    
    // Find gibberish entries like the ones shown by user
    const gibberishEntries = await Knowledge.find({
      $or: [
        { question: { $regex: /^[A-Z]\.\s*E-VOUCHER/, $options: 'i' } }, // "A. E-VOUCHER FROM BANKS"
        { question: { $regex: /^[A-Z]\.\s*/, $options: 'i' } }, // Questions starting with "A.", "B.", etc.
        { question: { $regex: /^Δdocument\?$/, $options: 'i' } }, // Exact gibberish match
        { answer: { $regex: /getElementById|setAttribute|getTime/, $options: 'i' } }, // JavaScript code
        { reliabilityScore: { $lt: 8 } }, // Low reliability scores
        { question: { $regex: /^\w{1,3}[\?\.]?$/ } }, // Single words or letters
        { answer: { $regex: /^.{1,30}$/ } } // Very short answers
      ]
    });

    console.log(`Found ${gibberishEntries.length} gibberish entries`);

    // Delete gibberish entries
    const deleteResult = await Knowledge.deleteMany({
      _id: { $in: gibberishEntries.map(entry => entry._id) }
    });

    res.json({
      success: true,
      message: `Cleaned up knowledge base`,
      entriesRemoved: deleteResult.deletedCount,
      totalRemaining: await Knowledge.countDocuments()
    });

  } catch (error) {
    console.error("Cleanup error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/handbook/supported-types", (req, res) => {
  res.json({
    supportedTypes: handbookService.getSupportedFileTypes(),
    maxFileSize: "10MB",
  });
});

app.get("/api/knowledge/categories", async (req, res) => {
  try {
    const categories = await knowledgeService.getAllCategories();
    const categoryStructure = {
      general: {
        mainCategory: "general",
        subCategories: [
          "university_handbook",
          "mixed_content",
          "general_information",
          "comprehensive_guide",
        ],
      },
      academic: {
        mainCategory: "academic",
        subCategories: [
          "admissions",
          "programs_courses",
          "registration",
          "fees_financial_aid",
          "academic_calendar",
        ],
      },
      campus_services: {
        mainCategory: "campus_services",
        subCategories: [
          "library_learning_resources",
          "it_technical_support",
          "health_wellness",
          "accommodation",
          "food_dining",
        ],
      },
      student_life: {
        mainCategory: "student_life",
        subCategories: [
          "clubs_organizations",
          "sports_recreation",
          "events_activities",
          "transportation",
          "campus_facilities",
        ],
      },
      administrative: {
        mainCategory: "administrative",
        subCategories: [
          "contact_information",
          "policies_procedures",
          "forms_documents",
          "emergency_information",
          "campus_map_directions",
        ],
      },
    };
    res.json(categoryStructure);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start scraping service
scrapingService.startScheduledScraping();

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
