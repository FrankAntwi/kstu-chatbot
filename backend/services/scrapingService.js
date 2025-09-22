const axios = require("axios");
const cheerio = require("cheerio");
const cron = require("node-cron");
const Knowledge = require("../models/knowledge");

class ScrapingService {
  constructor() {
    this.sources = [
      {
        name: "KSTU Facilities",
        url: "http://kstu.edu.gh/facilities",
        mainCategory: "campus_services",
        subCategory: "campus_facilities",
        category: "campus_operations",
        selectors: {
          title: "h1, h2, h3, .facility-title",
          content: "p, .content, .description, .facility-description",
        },
      },
      {
        name: "KSTU Admissions",
        url: "https://apply.kstu.edu.gh",
        mainCategory: "academic",
        subCategory: "admissions",
        category: "academic",
        selectors: {
          title: "h1, h2, h3, .admission-title",
          content: "p, .content, .description, .admission-info",
        },
      },
      {
        name: "KSTU Programs",
        url: "https://kstu.edu.gh/academics/all-programmes",
        mainCategory: "academic",
        subCategory: "programs_courses",
        category: "academic",
        selectors: {
          title: "h1, h2, h3, .program-title, .course-name",
          content: "p, .content, .description, .program-description",
        },
      },
      {
        name: "KSTU Fee Schedule",
        url: "https://www.eafinder.com/gh/kumasi-technical-university-kstu-fee-schedule/",
        mainCategory: "academic",
        subCategory: "fees_financial_aid",
        category: "administrative",
        selectors: {
          title: "h1, h2, h3, .fee-title",
          content: "p, .content, .description, .fee-info, table",
        },
      },
    ];
  }

  async scrapeSource(source) {
    try {
      console.log(`Scraping ${source.name}...`);

      const response = await axios.get(source.url, {
        timeout: 10000,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; KSTU-Chatbot/1.0)",
        },
      });

      const $ = cheerio.load(response.data);
      const scrapedData = [];

      $(source.selectors.title).each((index, element) => {
        const title = $(element).text().trim();
        const nextContent = $(element)
          .next(source.selectors.content)
          .text()
          .trim();

        if (
          title &&
          nextContent &&
          title.length > 10 &&
          nextContent.length > 20
        ) {
          scrapedData.push({
            mainCategory: source.mainCategory,
            subCategory: source.subCategory,
            question: title,
            answer: nextContent,
            category: source.category,
            source: source.name,
            reliabilityScore: 8, // High reliability for official sources
            tags: [source.subCategory.replace(/_/g, " ")],
            relatedQuestions: [],
          });
        }
      });

      // Also scrape general content
      $(source.selectors.content).each((index, element) => {
        const content = $(element).text().trim();
        if (content.length > 50 && content.length < 500) {
          // Try to extract question-like content
          const sentences = content.split(/[.!?]+/);
          if (sentences.length >= 2) {
            scrapedData.push({
              mainCategory: source.mainCategory,
              subCategory: source.subCategory,
              question: sentences[0].trim() + "?",
              answer: sentences.slice(1).join(". ").trim(),
              category: source.category,
              source: source.name,
              reliabilityScore: 7,
              tags: [source.subCategory.replace(/_/g, " ")],
              relatedQuestions: [],
            });
          }
        }
      });

      return scrapedData.slice(0, 20); // Limit to 20 items per source
    } catch (error) {
      console.error(`Error scraping ${source.name}:`, error.message);
      return [];
    }
  }

  async updateKnowledgeBase() {
    try {
      console.log("Starting knowledge base update...");
      let totalUpdated = 0;

      for (const source of this.sources) {
        const scrapedData = await this.scrapeSource(source);

        for (const item of scrapedData) {
          try {
            // Check if similar knowledge already exists
            const existing = await Knowledge.findOne({
              question: {
                $regex: item.question.substring(0, 50),
                $options: "i",
              },
            });

            if (existing) {
              // Update existing knowledge if new data is more recent
              if (existing.reliabilityScore < item.reliabilityScore) {
                await Knowledge.findByIdAndUpdate(existing._id, {
                  answer: item.answer,
                  reliabilityScore: item.reliabilityScore,
                  lastUpdated: new Date(),
                });
                totalUpdated++;
              }
            } else {
              // Create new knowledge entry
              await Knowledge.create(item);
              totalUpdated++;
            }
          } catch (error) {
            console.error("Error updating knowledge item:", error.message);
          }
        }

        // Add delay between sources to be respectful
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }

      console.log(
        `Knowledge base update completed. ${totalUpdated} items updated.`
      );
      return totalUpdated;
    } catch (error) {
      console.error("Error updating knowledge base:", error);
      throw error;
    }
  }

  async populateInitialKnowledge() {
    try {
      console.log("Populating initial knowledge base...");

      // Add some basic KSTU knowledge manually with new hierarchical structure
      const initialKnowledge = [
        {
          mainCategory: "academic",
          subCategory: "programs_courses",
          question: "What is KSTU?",
          answer:
            "Kumasi Technical University (KSTU) is a public technical university located in Kumasi, Ghana. It offers various technical and vocational programs.",
          category: "academic",
          source: "Manual Entry",
          reliabilityScore: 10,
          tags: ["university", "introduction"],
          relatedQuestions: [
            "Where is KSTU located?",
            "What programs does KSTU offer?",
          ],
        },
        {
          mainCategory: "campus_services",
          subCategory: "campus_facilities",
          question: "Where is KSTU located?",
          answer:
            "KSTU is located in Kumasi, the capital city of the Ashanti Region in Ghana.",
          category: "campus_operations",
          source: "Manual Entry",
          reliabilityScore: 10,
          tags: ["location", "address"],
          relatedQuestions: [
            "How do I get to KSTU?",
            "What facilities are available?",
          ],
        },
        {
          mainCategory: "academic",
          subCategory: "programs_courses",
          question: "What programs does KSTU offer?",
          answer:
            "KSTU offers various technical and vocational programs including engineering, business, applied sciences, and technology-related courses.",
          category: "academic",
          source: "Manual Entry",
          reliabilityScore: 9,
          tags: ["programs", "courses", "degrees"],
          relatedQuestions: [
            "How do I choose a program?",
            "What are the admission requirements?",
          ],
        },
        {
          mainCategory: "academic",
          subCategory: "admissions",
          question: "How can I apply to KSTU?",
          answer:
            "You can apply to KSTU through the official website or visit the admissions office. Check the admission requirements and deadlines for your desired program.",
          category: "administrative",
          source: "Manual Entry",
          reliabilityScore: 9,
          tags: ["admission", "application"],
          relatedQuestions: [
            "What are the admission requirements?",
            "When is the application deadline?",
          ],
        },
        {
          mainCategory: "campus_services",
          subCategory: "library_learning_resources",
          question: "What are KSTU's library hours?",
          answer:
            "The KSTU library typically operates during regular academic hours. Please check with the library directly for current opening hours and any special schedules.",
          category: "campus_operations",
          source: "Manual Entry",
          reliabilityScore: 8,
          tags: ["library", "hours", "resources"],
          relatedQuestions: [
            "What library services are available?",
            "How do I access library resources?",
          ],
        },
      ];

      let added = 0;
      for (const item of initialKnowledge) {
        const existing = await Knowledge.findOne({ question: item.question });
        if (!existing) {
          await Knowledge.create(item);
          added++;
        }
      }

      console.log(`Added ${added} initial knowledge items.`);

      // Now try to scrape additional content
      const scraped = await this.updateKnowledgeBase();

      return added + scraped;
    } catch (error) {
      console.error("Error populating initial knowledge:", error);
      throw error;
    }
  }

  startScheduledScraping() {
    // Schedule scraping every day at 2 AM
    cron.schedule("0 2 * * *", async () => {
      console.log("Running scheduled knowledge base update...");
      try {
        await this.updateKnowledgeBase();
      } catch (error) {
        console.error("Scheduled scraping failed:", error);
      }
    });

    console.log("Scheduled scraping started (daily at 2 AM)");
  }

  async manualScrape() {
    return await this.updateKnowledgeBase();
  }
}

module.exports = new ScrapingService();
