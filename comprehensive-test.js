#!/usr/bin/env node

/**
 * KSTU Chatbot Comprehensive Test Suite
 * Tests all features systematically and provides detailed reporting
 */

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const FormData = require("form-data");
const io = require('socket.io-client');
const mongoose = require('mongoose');

try {
  require('dotenv').config({ path: './backend/.env' });
} catch (e) {
  console.log('Note: dotenv not available, using environment variables directly');
}

const BASE_URL = "http://localhost:3001";

class ComprehensiveTestSuite {
  constructor() {
    this.testResults = {
      passed: 0,
      failed: 0,
      warnings: 0,
      tests: [],
      summary: {}
    };
    this.startTime = Date.now();
  }

  log(message, type = "info", indent = 0) {
    const timestamp = new Date().toISOString();
    const colors = {
      success: "\x1b[32m",
      error: "\x1b[31m", 
      warning: "\x1b[33m",
      info: "\x1b[36m",
      header: "\x1b[35m",
      reset: "\x1b[0m",
    };

    const indentStr = "  ".repeat(indent);
    console.log(`${colors[type]}${indentStr}[${timestamp.split('T')[1].split('.')[0]}] ${message}${colors.reset}`);
  }

  async runTest(testName, testFunction, category = "general") {
    const testStart = Date.now();
    try {
      this.log(`Running: ${testName}`, "info", 1);
      const result = await testFunction();
      const duration = Date.now() - testStart;
      
      this.testResults.passed++;
      this.testResults.tests.push({ 
        name: testName, 
        status: "PASSED", 
        category,
        duration,
        result 
      });
      this.log(`✅ ${testName} - PASSED (${duration}ms)`, "success", 1);
      return result;
    } catch (error) {
      const duration = Date.now() - testStart;
      this.testResults.failed++;
      this.testResults.tests.push({
        name: testName,
        status: "FAILED",
        category,
        duration,
        error: error.message,
      });
      this.log(`❌ ${testName} - FAILED: ${error.message} (${duration}ms)`, "error", 1);
      throw error;
    }
  }

  async runTestSuite(suiteName, tests) {
    this.log(`\n🧪 ${suiteName}`, "header");
    this.log("─".repeat(suiteName.length + 4), "info");
    
    const results = [];
    for (const [testName, testFn] of tests) {
      try {
        const result = await this.runTest(testName, testFn, suiteName.toLowerCase());
        results.push({ name: testName, status: "PASSED", result });
      } catch (error) {
        results.push({ name: testName, status: "FAILED", error: error.message });
      }
    }
    return results;
  }

  // ================== INFRASTRUCTURE TESTS ==================

  async testHealthCheck() {
    const response = await axios.get(`${BASE_URL}/api/health`, { timeout: 5000 });
    if (response.status !== 200 || !response.data) {
      throw new Error("Health check failed");
    }
    return response.data;
  }

  async testDatabaseConnection() {
    await mongoose.connect(process.env.MONGODB_URI);
    const collections = await mongoose.connection.db.listCollections().toArray();
    await mongoose.disconnect();
    
    if (collections.length === 0) {
      throw new Error("No collections found in database");
    }
    return { collections: collections.map(c => c.name) };
  }

  async testEnvironmentVariables() {
    const requiredVars = ['MONGODB_URI', 'ANTHROPIC_API_KEY'];
    const missing = requiredVars.filter(varName => !process.env[varName]);
    
    if (missing.length > 0) {
      throw new Error(`Missing environment variables: ${missing.join(', ')}`);
    }
    return { status: "All required environment variables are set" };
  }

  // ================== AI SERVICE TESTS ==================

  async testClaudeIntegration() {
    await mongoose.connect(process.env.MONGODB_URI);
    const aiService = require('./backend/services/aiService');
    
    const response = await aiService.generateResponse('What is KSTU?', 'test-session');
    await mongoose.disconnect();
    
    if (!response || response.length < 10) {
      throw new Error("AI response too short or empty");
    }
    return { responseLength: response.length, preview: response.substring(0, 100) + '...' };
  }

  async testSemanticSearch() {
    const semanticSearch = require('./backend/services/semanticSearchService');
    await mongoose.connect(process.env.MONGODB_URI);
    
    const result = await semanticSearch.intelligentSearch('admissions requirements');
    await mongoose.disconnect();
    
    if (!result || !result.results) {
      throw new Error("Semantic search returned invalid format");
    }
    return { 
      resultsFound: result.results.length, 
      intent: result.intent,
      searchTermsUsed: result.searchTermsUsed?.original 
    };
  }

  // ================== KNOWLEDGE BASE TESTS ==================

  async testKnowledgeCategories() {
    const response = await axios.get(`${BASE_URL}/api/knowledge/categories`);
    const categories = response.data;

    const expectedCategories = ["academic", "campus_services", "student_life", "administrative"];
    for (const category of expectedCategories) {
      if (!categories[category]) {
        throw new Error(`Missing category: ${category}`);
      }
    }
    return { categoriesFound: Object.keys(categories).length };
  }

  async testKnowledgeSearch() {
    const response = await axios.get(`${BASE_URL}/api/knowledge/search?query=KSTU`);
    if (!response.data || response.data.length === 0) {
      throw new Error("Knowledge search returned no results");
    }

    const firstResult = response.data[0];
    if (!firstResult.mainCategory || !firstResult.subCategory) {
      throw new Error("Knowledge results missing category structure");
    }
    return { resultsCount: response.data.length, structure: "valid" };
  }

  // ================== DOCUMENT PROCESSING TESTS ==================

  async testHandbookService() {
    const handbookService = require('./backend/services/handbookService');
    
    // Test supported file types
    const supportedTypes = handbookService.getSupportedFileTypes();
    if (!supportedTypes.includes('.pdf') || !supportedTypes.includes('.docx')) {
      throw new Error("Missing supported file types");
    }
    
    return { supportedTypes };
  }

  async testIntelligentDocumentProcessor() {
    const processor = require('./backend/services/intelligentDocumentProcessor');
    
    // Test with a simple text content
    const testText = `
ADMISSIONS INFORMATION
Students who wish to apply to KSTU must meet the following requirements:
1. Completed high school certificate
2. Pass the entrance examination
3. Submit all required documents

FEES STRUCTURE
Undergraduate programs cost GHS 2,500 per semester.
Graduate programs cost GHS 3,200 per semester.
    `;
    
    // Create temp file for testing
    const tempFile = path.join(__dirname, 'temp-test.txt');
    await fs.writeFile(tempFile, testText);
    
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      const result = await processor.processDocument(tempFile, 'temp-test.txt', 'academic', 'admissions');
      await mongoose.disconnect();
      
      if (!result.success || result.entriesCreated === 0) {
        throw new Error("Document processing failed or created no entries");
      }
      
      return { 
        entriesCreated: result.entriesCreated,
        mode: result.processingDetails?.mode || 'normal'
      };
    } catch (error) {
      await fs.remove(tempFile).catch(() => {});
      throw error;
    }
  }

  // ================== API ENDPOINT TESTS ==================

  async testUploadEndpoint() {
    const response = await axios.get(`${BASE_URL}/api/handbook/supported-types`);
    const supportedTypes = response.data.supportedTypes;

    if (!supportedTypes.includes(".pdf") || !supportedTypes.includes(".docx")) {
      throw new Error("Missing supported file types in API");
    }
    return { supportedTypes };
  }

  async testFileUploadWorkflow() {
    // Create test file
    const testContent = `
LIBRARY SERVICES
The KSTU library offers:
- 24/7 access for students
- Online database subscriptions
- Study rooms and computer labs
- Research assistance services
    `;
    
    const testFilePath = path.join(__dirname, "test-upload-file.txt");
    await fs.writeFile(testFilePath, testContent);

    try {
      const formData = new FormData();
      formData.append("handbook", fs.createReadStream(testFilePath));
      formData.append("mainCategory", "campus_services");
      formData.append("subCategory", "library_learning_resources");

      const uploadResponse = await axios.post(
        `${BASE_URL}/api/handbook/upload`,
        formData,
        {
          headers: { ...formData.getHeaders() },
          timeout: 30000,
        }
      );

      if (!uploadResponse.data.success) {
        throw new Error("Upload did not return success");
      }

      // Verify knowledge was created
      const searchResponse = await axios.get(
        `${BASE_URL}/api/knowledge/search?query=library`
      );
      
      await fs.remove(testFilePath);
      
      return { 
        uploadSuccess: uploadResponse.data.success,
        entriesCreated: uploadResponse.data.entriesCreated,
        searchResults: searchResponse.data.length 
      };
    } catch (error) {
      await fs.remove(testFilePath).catch(() => {});
      throw error;
    }
  }

  async testAnalyticsEndpoint() {
    const response = await axios.get(`${BASE_URL}/api/analytics/summary`);
    if (!Array.isArray(response.data)) {
      throw new Error("Analytics endpoint not returning expected format");
    }
    return { analyticsCount: response.data.length };
  }

  // ================== SOCKET.IO TESTS ==================

  async testSocketIOConnection() {
    return new Promise((resolve, reject) => {
      const socket = io(BASE_URL);
      let testPassed = false;
      
      const timeout = setTimeout(() => {
        if (!testPassed) {
          socket.disconnect();
          reject(new Error("Socket.io connection timeout"));
        }
      }, 10000);
      
      socket.on('connect', () => {
        socket.emit('join_session', {
          sessionId: 'test-session-123',
          platform: 'test',
          location: 'test-location'
        });
      });
      
      socket.on('session_joined', (data) => {
        socket.emit('send_message', {
          sessionId: 'test-session-123',
          message: 'Test message'
        });
      });
      
      socket.on('receive_message', (data) => {
        clearTimeout(timeout);
        testPassed = true;
        socket.disconnect();
        resolve({ 
          messageReceived: true, 
          responseLength: data.content?.length || 0 
        });
      });
      
      socket.on('error', (error) => {
        clearTimeout(timeout);
        socket.disconnect();
        reject(new Error(`Socket.io error: ${error}`));
      });
    });
  }

  // ================== MAIN EXECUTION ==================

  async runAllTests() {
    this.log("🚀 KSTU Chatbot Comprehensive Test Suite", "header");
    this.log("=" .repeat(50), "info");
    this.log(`Testing against: ${BASE_URL}`, "info");
    this.log(`MongoDB URI: ${process.env.MONGODB_URI?.replace(/(\/\/[^:]+:)[^@]+@/, '$1***@')}`, "info");
    
    try {
      // Infrastructure Tests
      await this.runTestSuite("Infrastructure Tests", [
        ["Health Check", () => this.testHealthCheck()],
        ["Environment Variables", () => this.testEnvironmentVariables()],
        ["Database Connection", () => this.testDatabaseConnection()]
      ]);

      // AI Service Tests
      await this.runTestSuite("AI Service Tests", [
        ["Claude Integration", () => this.testClaudeIntegration()],
        ["Semantic Search Service", () => this.testSemanticSearch()]
      ]);

      // Knowledge Base Tests
      await this.runTestSuite("Knowledge Base Tests", [
        ["Knowledge Categories", () => this.testKnowledgeCategories()],
        ["Knowledge Search", () => this.testKnowledgeSearch()]
      ]);

      // Document Processing Tests
      await this.runTestSuite("Document Processing Tests", [
        ["Handbook Service", () => this.testHandbookService()],
        ["Intelligent Document Processor", () => this.testIntelligentDocumentProcessor()]
      ]);

      // API Endpoint Tests
      await this.runTestSuite("API Endpoint Tests", [
        ["Upload Endpoint", () => this.testUploadEndpoint()],
        ["File Upload Workflow", () => this.testFileUploadWorkflow()],
        ["Analytics Endpoint", () => this.testAnalyticsEndpoint()]
      ]);

      // Real-time Communication Tests
      await this.runTestSuite("Real-time Communication Tests", [
        ["Socket.io Connection & Messaging", () => this.testSocketIOConnection()]
      ]);

    } catch (error) {
      this.log(`💥 Test suite execution failed: ${error.message}`, "error");
    }

    this.generateSummaryReport();
  }

  generateSummaryReport() {
    const duration = Date.now() - this.startTime;
    const totalTests = this.testResults.passed + this.testResults.failed;
    
    this.log("\n" + "=".repeat(50), "info");
    this.log("📊 COMPREHENSIVE TEST SUMMARY", "header");
    this.log("=".repeat(50), "info");
    
    this.log(`Total Tests: ${totalTests}`, "info");
    this.log(`✅ Passed: ${this.testResults.passed}`, "success");
    this.log(`❌ Failed: ${this.testResults.failed}`, "error");
    this.log(`⏱️  Total Duration: ${(duration / 1000).toFixed(2)}s`, "info");
    this.log(`🎯 Success Rate: ${((this.testResults.passed / totalTests) * 100).toFixed(1)}%`, "info");

    // Group results by category
    const categoryResults = {};
    this.testResults.tests.forEach(test => {
      if (!categoryResults[test.category]) {
        categoryResults[test.category] = { passed: 0, failed: 0, tests: [] };
      }
      categoryResults[test.category][test.status === 'PASSED' ? 'passed' : 'failed']++;
      categoryResults[test.category].tests.push(test);
    });

    this.log("\n📋 Results by Category:", "info");
    Object.entries(categoryResults).forEach(([category, results]) => {
      const total = results.passed + results.failed;
      const successRate = ((results.passed / total) * 100).toFixed(1);
      this.log(`  ${category}: ${results.passed}/${total} (${successRate}%)`, 
        results.failed === 0 ? "success" : "warning", 1);
    });

    if (this.testResults.failed > 0) {
      this.log("\n❌ Failed Tests Details:", "error");
      this.testResults.tests
        .filter(test => test.status === "FAILED")
        .forEach(test => {
          this.log(`• ${test.name}: ${test.error}`, "error", 1);
        });
    }

    this.log("\n🎯 System Status:", "info");
    if (this.testResults.failed === 0) {
      this.log("✅ All systems operational! Ready for production.", "success");
    } else if (this.testResults.passed > this.testResults.failed) {
      this.log("⚠️  Most systems operational, some issues to address.", "warning");
    } else {
      this.log("❌ Critical issues detected. System needs attention.", "error");
    }
  }
}

// Check if backend is running
async function checkBackendRunning() {
  try {
    await axios.get(`${BASE_URL}/api/health`, { timeout: 5000 });
    return true;
  } catch (error) {
    console.error("\x1b[31m❌ Backend is not running. Please start the backend first:\x1b[0m");
    console.error("   cd backend && npm run dev");
    return false;
  }
}

// Main execution
async function main() {
  console.clear();
  console.log("🧪 KSTU Chatbot Comprehensive Test Suite");
  console.log("=========================================");

  // Check if backend is running
  const backendRunning = await checkBackendRunning();
  if (!backendRunning) {
    process.exit(1);
  }

  const testSuite = new ComprehensiveTestSuite();
  await testSuite.runAllTests();
  
  // Exit with error code if tests failed
  const exitCode = testSuite.testResults.failed > 0 ? 1 : 0;
  process.exit(exitCode);
}

if (require.main === module) {
  main().catch((error) => {
    console.error("\x1b[31m💥 Test suite crashed:", error.message, "\x1b[0m");
    console.error(error.stack);
    process.exit(1);
  });
}

module.exports = ComprehensiveTestSuite;