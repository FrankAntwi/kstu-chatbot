import React, { useState, useRef } from "react";
import "./HandbookUpload.css";

interface CategoryStructure {
  [key: string]: {
    mainCategory: string;
    subCategories: string[];
  };
}

interface KnowledgeEntry {
  _id: string;
  question: string;
  answer: string;
  mainCategory: string;
  subCategory: string;
  category: string;
  source: string;
  reliabilityScore: number;
}

interface UploadResult {
  success: boolean;
  message: string;
  entriesCreated: number;
  entries: KnowledgeEntry[];
}

const HandbookUpload: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mainCategory, setMainCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState("");
  const [categories, setCategories] = useState<CategoryStructure>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await fetch(
        "http://localhost:3001/api/knowledge/categories"
      );
      const data = await response.json();
      setCategories(data);
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = [".pdf", ".docx", ".txt"];
      const fileExtension = file.name
        .toLowerCase()
        .substring(file.name.lastIndexOf("."));

      if (!allowedTypes.includes(fileExtension)) {
        setError(
          `Unsupported file type. Please select: ${allowedTypes.join(", ")}`
        );
        return;
      }

      // Validate file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        setError("File size too large. Maximum size is 10MB.");
        return;
      }

      setSelectedFile(file);
      setError("");
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !mainCategory || !subCategory) {
      setError("Please select a file and choose categories.");
      return;
    }

    console.log("Starting upload process...");
    setIsUploading(true);
    setError("");
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append("handbook", selectedFile);
      formData.append("mainCategory", mainCategory);
      formData.append("subCategory", subCategory);

      console.log("Sending request to:", "http://localhost:3001/api/handbook/upload");
      console.log("File:", selectedFile.name, "Size:", selectedFile.size);
      console.log("Categories:", mainCategory, subCategory);

      const response = await fetch(
        "http://localhost:3001/api/handbook/upload",
        {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(60000), // 60 second timeout
        }
      );

      console.log("Response status:", response.status);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log("Upload result:", result);

      setUploadResult(result);
      setSelectedFile(null);
      setMainCategory("");
      setSubCategory("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error:", error);
      setError(`Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      console.log("Upload process completed");
      setIsUploading(false);
    }
  };

  const getSubCategories = () => {
    if (!mainCategory || !categories[mainCategory]) return [];
    return categories[mainCategory].subCategories;
  };

  const formatCategoryName = (category: string) => {
    return category.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const resetForm = () => {
    setSelectedFile(null);
    setMainCategory("");
    setSubCategory("");
    setIsUploading(false);
    setError("");
    setUploadResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="handbook-upload">
      <div className="upload-header">
        <h2>📚 Upload Handbook</h2>
        <p>
          Upload PDF, DOCX, or TXT files to automatically extract knowledge for
          the chatbot
        </p>
      </div>

      <div className="upload-form">
        <div className="form-group">
          <label htmlFor="file-upload">Select File</label>
          <input
            ref={fileInputRef}
            type="file"
            id="file-upload"
            accept=".pdf,.docx,.txt"
            onChange={handleFileSelect}
            disabled={isUploading}
          />
          {selectedFile && (
            <div className="file-info">
              <span className="file-name">📄 {selectedFile.name}</span>
              <span className="file-size">
                ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
              </span>
            </div>
          )}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="main-category">Main Category</label>
            <select
              id="main-category"
              value={mainCategory}
              onChange={(e) => {
                setMainCategory(e.target.value);
                setSubCategory(""); // Reset subcategory when main category changes
              }}
              disabled={isUploading}
            >
              <option value="">Select Main Category</option>
              {Object.entries(categories).map(([key, value]) => (
                <option key={key} value={key}>
                  {formatCategoryName(value.mainCategory)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="sub-category">Sub Category</label>
            <select
              id="sub-category"
              value={subCategory}
              onChange={(e) => setSubCategory(e.target.value)}
              disabled={isUploading || !mainCategory}
            >
              <option value="">Select Sub Category</option>
              {getSubCategories().map((subCat) => (
                <option key={subCat} value={subCat}>
                  {formatCategoryName(subCat)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="upload-actions">
          <button
            onClick={handleUpload}
            disabled={
              !selectedFile || !mainCategory || !subCategory || isUploading
            }
            className="upload-btn"
          >
            {isUploading ? "🔄 Processing..." : "📤 Upload & Process"}
          </button>
          {isUploading && (
            <button
              onClick={resetForm}
              className="reset-btn"
              style={{
                marginLeft: "10px",
                backgroundColor: "#ff6b6b",
                color: "white",
                border: "none",
                padding: "10px 15px",
                borderRadius: "5px",
                cursor: "pointer",
              }}
            >
              🛑 Cancel
            </button>
          )}
        </div>

        {error && <div className="error-message">❌ {error}</div>}

        {uploadResult && (
          <div className="success-message">
            ✅ <strong>Upload Successful!</strong>
            <div className="result-details">
              <p>📄 File: {uploadResult.message}</p>
              <p>🧠 Knowledge Entries Created: {uploadResult.entriesCreated}</p>
              <p>📊 Total Entries: {uploadResult.entries?.length || 0}</p>
            </div>
          </div>
        )}

        <div className="upload-info">
          <h4>📋 Supported File Types:</h4>
          <ul>
            <li>
              <strong>PDF</strong> - Portable Document Format
            </li>
            <li>
              <strong>DOCX</strong> - Microsoft Word Documents
            </li>
            <li>
              <strong>TXT</strong> - Plain Text Files
            </li>
          </ul>

          <h4>📏 File Size Limit:</h4>
          <p>Maximum file size: 10MB</p>

          <h4>🎯 Processing:</h4>
          <ul>
            <li>Automatic text extraction from documents</li>
            <li>AI-powered question generation</li>
            <li>Categorization based on selected topics</li>
            <li>Integration with chatbot knowledge base</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default HandbookUpload;
