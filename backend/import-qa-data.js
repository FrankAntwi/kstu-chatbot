#!/usr/bin/env node

/**
 * Import Q&A Data Script
 * Processes and imports high-quality Q&A pairs from JSON files
 */

require('dotenv').config();
const fs = require("fs-extra");
const path = require("path");
const mongoose = require('mongoose');
const Knowledge = require('./models/knowledge');

async function importQAData() {
  try {
    console.log('🔄 KSTU Q&A Data Import');
    console.log('========================\n');

    // Connect to database
    console.log('📡 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Load Q&A files
    const qaFiles = [
      'KSTU_QA_sessions1-3_combined.json',
      'KSTU_QA_session4_id97.json'
    ];

    let allQAPairs = [];
    let totalFiles = 0;

    for (const fileName of qaFiles) {
      const filePath = path.join(__dirname, 'stored-pdfs', fileName);
      
      if (await fs.pathExists(filePath)) {
        console.log(`📄 Loading ${fileName}...`);
        const fileData = await fs.readJson(filePath);
        
        if (fileData.qa_pairs && Array.isArray(fileData.qa_pairs)) {
          allQAPairs = allQAPairs.concat(fileData.qa_pairs);
          console.log(`   ✅ Added ${fileData.qa_pairs.length} Q&A pairs`);
          totalFiles++;
        }
      } else {
        console.log(`   ⚠️  File not found: ${fileName}`);
      }
    }

    console.log(`\n📊 Total loaded: ${allQAPairs.length} Q&A pairs from ${totalFiles} files\n`);

    // Validate and process data
    console.log('🔍 Validating data...');
    const validQAPairs = [];
    const errors = [];

    for (const qa of allQAPairs) {
      const validation = validateQAPair(qa);
      if (validation.isValid) {
        validQAPairs.push(transformQAForDatabase(qa));
      } else {
        errors.push({ id: qa.id, errors: validation.errors });
      }
    }

    console.log(`✅ Valid Q&A pairs: ${validQAPairs.length}`);
    if (errors.length > 0) {
      console.log(`⚠️  Invalid Q&A pairs: ${errors.length}`);
      errors.slice(0, 3).forEach(error => {
        console.log(`   - ID ${error.id}: ${error.errors.join(', ')}`);
      });
    }

    // Import to database
    console.log('\n💾 Importing to database...');
    let imported = 0;
    let failed = 0;

    for (const qa of validQAPairs) {
      try {
        await Knowledge.create(qa);
        imported++;
        
        if (imported % 10 === 0) {
          console.log(`   📝 Imported ${imported} entries...`);
        }
      } catch (error) {
        failed++;
        console.error(`   ❌ Failed to import ID ${qa.originalId}: ${error.message}`);
      }
    }

    console.log('\n🎉 Import completed!');
    console.log('===================');
    console.log(`✅ Successfully imported: ${imported} Q&A pairs`);
    console.log(`❌ Failed imports: ${failed} Q&A pairs`);
    console.log(`📊 Database now contains: ${await Knowledge.countDocuments()} total entries`);

    // Show sample data
    console.log('\n📋 Sample imported data:');
    const samples = await Knowledge.find().limit(3);
    samples.forEach((sample, index) => {
      console.log(`\n${index + 1}. ${sample.question.substring(0, 80)}...`);
      console.log(`   Category: ${sample.mainCategory}/${sample.subCategory}`);
      console.log(`   Answer: ${sample.answer.substring(0, 120)}...`);
    });

    console.log('\n✅ Q&A import process completed successfully!');

  } catch (error) {
    console.error('💥 Import failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('📡 Disconnected from MongoDB');
  }
}

/**
 * Validate Q&A pair data
 */
function validateQAPair(qa) {
  const errors = [];
  
  if (!qa.question || qa.question.length < 10) {
    errors.push('Question too short or missing');
  }
  
  if (!qa.answer || qa.answer.length < 20) {
    errors.push('Answer too short or missing');
  }
  
  const validMainCategories = ['academic', 'campus_services', 'student_life', 'administrative'];
  if (!validMainCategories.includes(qa.mainCategory)) {
    errors.push('Invalid mainCategory');
  }
  
  const validSubCategories = [
    'admissions', 'programs_courses', 'registration', 'fees_financial_aid', 'academic_calendar',
    'library_learning_resources', 'it_technical_support', 'health_wellness', 'accommodation', 'food_dining',
    'clubs_organizations', 'sports_recreation', 'events_activities', 'transportation', 'campus_facilities',
    'contact_information', 'policies_procedures', 'forms_documents', 'emergency_information', 'campus_map_directions'
  ];
  if (!validSubCategories.includes(qa.subCategory)) {
    errors.push('Invalid subCategory');
  }

  return {
    isValid: errors.length === 0,
    errors: errors
  };
}

/**
 * Transform Q&A data for database insertion
 */
function transformQAForDatabase(qa) {
  // Map mainCategory to legacy category field
  const categoryMapping = {
    academic: "academic",
    campus_services: "campus_operations", 
    student_life: "student_life",
    administrative: "administrative"
  };

  return {
    originalId: qa.id,
    mainCategory: qa.mainCategory,
    subCategory: qa.subCategory,
    category: categoryMapping[qa.mainCategory] || "academic",
    question: qa.question,
    answer: qa.answer,
    source: qa.source || "KSTU Student Handbook",
    reliabilityScore: qa.reliabilityScore || 10,
    tags: qa.tags || [],
    relatedQuestions: qa.relatedQuestions || [],
    keywords: extractKeywords(qa.question + ' ' + qa.answer),
    semanticTags: qa.tags || [],
    lastUpdated: new Date(),
    createdAt: new Date()
  };
}

/**
 * Extract keywords from text
 */
function extractKeywords(text) {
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

// Run the import
if (require.main === module) {
  importQAData().catch(console.error);
}

module.exports = { importQAData };