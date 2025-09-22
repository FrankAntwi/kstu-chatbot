#!/usr/bin/env node

/**
 * Database Reset Script
 * Clears all collections and resets the database to a clean state
 */

require('dotenv').config();
const mongoose = require('mongoose');

// Import models
const Knowledge = require('../models/knowledge');
const Session = require('../models/session');
const Conversation = require('../models/conversation');
const Analytics = require('../models/analytics');

async function resetDatabase() {
  try {
    console.log('🗄️  Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    console.log('\n🧹 Starting database reset...');

    // Get all collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`📂 Found ${collections.length} collections:`, collections.map(c => c.name).join(', '));

    // Clear each collection
    const collectionsToClear = ['knowledges', 'sessions', 'conversations', 'analytics', 'qa_cache'];
    
    for (const collectionName of collectionsToClear) {
      try {
        const collection = mongoose.connection.db.collection(collectionName);
        const count = await collection.countDocuments();
        
        if (count > 0) {
          await collection.deleteMany({});
          console.log(`✅ Cleared ${collectionName}: removed ${count} documents`);
        } else {
          console.log(`ℹ️  ${collectionName}: already empty`);
        }
      } catch (error) {
        console.log(`⚠️  ${collectionName}: collection doesn't exist or error occurred`);
      }
    }

    // Reset indexes if needed
    console.log('\n🔧 Recreating indexes...');
    
    // Knowledge collection indexes
    try {
      await Knowledge.createIndexes();
      console.log('✅ Knowledge indexes created');
    } catch (error) {
      console.log('ℹ️  Knowledge indexes already exist');
    }

    console.log('\n🎉 Database reset completed successfully!');
    console.log('📊 Database is now clean and ready for new data');

    // Verify reset
    const finalCounts = {};
    for (const collectionName of collectionsToClear) {
      try {
        const collection = mongoose.connection.db.collection(collectionName);
        const count = await collection.countDocuments();
        finalCounts[collectionName] = count;
      } catch (error) {
        finalCounts[collectionName] = 'N/A';
      }
    }

    console.log('\n📈 Final collection counts:', finalCounts);

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    
    return true;

  } catch (error) {
    console.error('❌ Database reset failed:', error.message);
    process.exit(1);
  }
}

// Confirmation prompt
async function confirmReset() {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('\n⚠️  This will DELETE ALL DATA in the database. Are you sure? (yes/no): ', (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

async function main() {
  console.log('🚨 KSTU Chatbot Database Reset');
  console.log('==============================');
  
  // Skip confirmation if --force flag is provided
  if (process.argv.includes('--force')) {
    console.log('🔥 Force mode enabled - skipping confirmation');
    await resetDatabase();
  } else {
    const confirmed = await confirmReset();
    
    if (confirmed) {
      await resetDatabase();
    } else {
      console.log('❌ Database reset cancelled');
      process.exit(0);
    }
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('💥 Reset script crashed:', error);
    process.exit(1);
  });
}

module.exports = { resetDatabase };