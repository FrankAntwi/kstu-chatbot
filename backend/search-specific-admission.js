#!/usr/bin/env node

/**
 * Search for specific admission requirements in the PDF
 */

require('dotenv').config();
const fs = require("fs-extra");
const pdfParse = require("pdf-parse");
const path = require("path");

async function searchSpecificAdmission() {
  try {
    console.log('🎯 Searching for Specific Admission Requirements');
    console.log('=============================================\n');

    const pdfPath = path.join(__dirname, "stored-pdfs", "STUDENT_HANDBOOK.pdf");
    
    const pdfBuffer = await fs.readFile(pdfPath);
    const pdfData = await pdfParse(pdfBuffer);
    const fullText = pdfData.text;

    // More specific search for admission content
    const searchTerms = [
      'admission requirement',
      'entry requirement',
      'qualification',
      'wassce',
      'certificate',
      'credit',
      'minimum',
      'english',
      'mathematics',
      'science'
    ];
    
    console.log('🔍 Searching for admission requirements...\n');
    
    const lines = fullText.split('\n');
    let found = 0;
    let foundSections = new Set();
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const lineLower = line.toLowerCase();
      
      for (const term of searchTerms) {
        if (lineLower.includes(term) && line.length > 10) {
          const contextStart = Math.max(0, i - 2);
          const contextEnd = Math.min(lines.length, i + 3);
          const context = lines.slice(contextStart, contextEnd).join('\n').trim();
          
          // Avoid duplicates
          if (!foundSections.has(context.substring(0, 100))) {
            foundSections.add(context.substring(0, 100));
            found++;
            
            console.log(`📝 Match ${found} (${term}):`);
            console.log(`${context}`);
            console.log('---\n');
            
            if (found >= 15) break;
          }
        }
      }
      if (found >= 15) break;
    }

    // Also search for table of contents or index entries
    console.log('📋 Searching for Table of Contents entries...\n');
    const tocRegex = /admission|entry|requirement|qualification/i;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (tocRegex.test(line) && line.includes('---')) {
        console.log(`📑 TOC Entry: ${line}`);
      }
    }

    console.log(`\n✅ Found ${found} potential admission requirement sections`);
    
  } catch (error) {
    console.error('💥 Error:', error);
  }
}

// Run the search
if (require.main === module) {
  searchSpecificAdmission().catch(console.error);
}