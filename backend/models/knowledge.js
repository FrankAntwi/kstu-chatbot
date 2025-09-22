const mongoose = require("mongoose");

const knowledgeSchema = new mongoose.Schema(
  {
    mainCategory: {
      type: String,
      required: true,
      enum: ["academic", "campus_services", "student_life", "administrative"],
    },
    subCategory: {
      type: String,
      required: true,
      enum: [
        // Academic subcategories
        "admissions",
        "programs_courses",
        "registration",
        "fees_financial_aid",
        "academic_calendar",
        // Campus Services subcategories
        "library_learning_resources",
        "it_technical_support",
        "health_wellness",
        "accommodation",
        "food_dining",
        // Student Life subcategories
        "clubs_organizations",
        "sports_recreation",
        "events_activities",
        "transportation",
        "campus_facilities",
        // Administrative subcategories
        "contact_information",
        "policies_procedures",
        "forms_documents",
        "emergency_information",
        "campus_map_directions",
      ],
    },
    category: {
      type: String,
      required: true,
      enum: [
        "academic",
        "campus_operations",
        "administrative",
        "student_life",
        "other",
      ],
    },
    question: {
      type: String,
      required: true,
    },
    answer: {
      type: String,
      required: true,
    },
    source: {
      type: String,
      required: true,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
    reliabilityScore: {
      type: Number,
      min: 0,
      max: 10,
      default: 5,
    },
    tags: [
      {
        type: String,
      },
    ],
    relatedQuestions: [
      {
        type: String,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Knowledge", knowledgeSchema);
