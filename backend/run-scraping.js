require('dotenv').config();
const mongoose = require('mongoose');
const scrapingService = require('./services/scrapingService');

async function runScraping() {
  try {
    console.log('🚀 Starting web scraping and knowledge base update...');
    
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');
    
    // First, populate initial knowledge if not exists
    console.log('📚 Populating initial knowledge base...');
    const initialCount = await scrapingService.populateInitialKnowledge();
    console.log(`✅ Initial population completed: ${initialCount} items processed`);
    
    console.log('🕷️ Starting web scraping for additional content...');
    const scrapedCount = await scrapingService.manualScrape();
    console.log(`✅ Web scraping completed: ${scrapedCount} items updated`);
    
    // Get final count
    const Knowledge = require('./models/knowledge');
    const totalCount = await Knowledge.countDocuments();
    console.log(`📊 Total knowledge items in database: ${totalCount}`);
    
    await mongoose.disconnect();
    console.log('✅ Scraping process completed successfully!');
    
  } catch (error) {
    console.error('❌ Scraping failed:', error.message);
    process.exit(1);
  }
}

runScraping();