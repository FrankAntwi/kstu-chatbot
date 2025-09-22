#!/usr/bin/env node

/**
 * Extract content around page 34 where admission requirements should be
 */

require('dotenv').config();
const fs = require("fs-extra");
const pdfParse = require("pdf-parse");
const path = require("path");

async function extractPage34Content() {
  try {
    console.log('🎯 Extracting Page 34-36 Content (Admission Requirements)');
    console.log('=======================================================\n');

    const pdfPath = path.join(__dirname, "stored-pdfs", "STUDENT_HANDBOOK.pdf");
    
    const pdfBuffer = await fs.readFile(pdfPath);
    const pdfData = await pdfParse(pdfBuffer);
    const fullText = pdfData.text;

    // Find content around page 34-36
    const pageMarkers = fullText.split(/Page\s+\d+/);
    
    console.log(`Found ${pageMarkers.length} page sections\n`);
    
    // Look for section 35.0
    const section35Regex = /35\.0\s+Registration\s+and\s+Admission\s+of\s+Students/i;
    
    const lines = fullText.split('\n');
    let foundSection35 = false;
    let startIndex = -1;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (section35Regex.test(line)) {
        foundSection35 = true;
        startIndex = i;
        break;
      }
    }
    
    if (foundSection35) {
      console.log('📝 Found Section 35.0! Extracting content...\n');
      
      // Extract content from section 35.0 onwards (next ~50 lines)
      const endIndex = Math.min(lines.length, startIndex + 100);
      const sectionContent = lines.slice(startIndex, endIndex).join('\n');
      
      console.log('📄 SECTION 35.0 CONTENT:');
      console.log('========================');
      console.log(sectionContent);
      console.log('\n========================\n');
      
      // Now let's also look for any admission requirement keywords in this section
      const admissionLines = sectionContent.split('\n').filter(line => {
        const lineLower = line.toLowerCase();
        return lineLower.includes('require') || 
               lineLower.includes('credit') ||
               lineLower.includes('wassce') ||
               lineLower.includes('grade') ||
               lineLower.includes('minimum') ||
               lineLower.includes('qualification');
      });
      
      if (admissionLines.length > 0) {
        console.log('🎯 Admission Requirement Lines:');
        console.log('==============================');
        admissionLines.forEach((line, index) => {
          console.log(`${index + 1}. ${line.trim()}`);
        });
      }
      
    } else {
      console.log('❌ Section 35.0 not found. Searching for admission-related content...\n');
      
      // Search for any admission content
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.toLowerCase().includes('admission') && line.length > 10) {
          console.log(`📝 Line ${i}: ${line}`);
          
          // Show context
          const start = Math.max(0, i - 2);
          const end = Math.min(lines.length, i + 5);
          const context = lines.slice(start, end).join('\n');
          console.log('Context:');
          console.log(context);
          console.log('---\n');
        }
      }
    }
    
  } catch (error) {
    console.error('💥 Error:', error);
  }
}

// Run the extraction
if (require.main === module) {
  extractPage34Content().catch(console.error);
}