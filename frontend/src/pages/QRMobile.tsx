import React, { useEffect, useState } from "react";
import ChatWidget from "../components/ChatWidget";
import "./QRMobile.css";

const QRMobile: React.FC = () => {
  const [location, setLocation] = useState<string>("");

  useEffect(() => {
    // Get location from URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const locationParam = urlParams.get("location") || "campus";
    setLocation(locationParam);
  }, []);

  const getLocationWelcome = (loc: string) => {
    const locationMessages: { [key: string]: string } = {
      library:
        "Welcome to KSTU Library! How can I help you with library services?",
      admissions:
        "Welcome to KSTU Admissions Office! Ask me about application processes.",
      cafeteria:
        "Welcome to KSTU Cafeteria! Ask about dining options and meal times.",
      "main-gate": "Welcome to KSTU! I can help you navigate the campus.",
      "student-affairs":
        "Welcome to Student Affairs! How can I assist you today?",
      registrar:
        "Welcome to the Registrar's Office! Ask about academic records and registration.",
      default: "Welcome to KSTU! How can I help you today?",
    };

    return locationMessages[loc] || locationMessages["default"];
  };

  return (
    <div className="qr-mobile-container">
      <div className="qr-mobile-header">
        <div className="kstu-logo">
          <h1>KSTU</h1>
          <p>Student Assistant</p>
        </div>
        <div className="location-info">
          <span className="location-icon">📍</span>
          <span className="location-text">
            {location.replace("-", " ").toUpperCase()}
          </span>
        </div>
      </div>

      <div className="welcome-message">
        <div className="welcome-content">
          <h2>Hello! 👋</h2>
          <p>{getLocationWelcome(location)}</p>
        </div>
      </div>

      <div className="quick-actions">
        <h3>Quick Help</h3>
        <div className="action-buttons">
          <button
            className="action-btn"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sendSampleQuestion", {
                  detail: "What are the opening hours?",
                })
              )
            }
          >
            🕒 Opening Hours
          </button>
          <button
            className="action-btn"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sendSampleQuestion", {
                  detail: "How do I get to the library?",
                })
              )
            }
          >
            🗺️ Directions
          </button>
          <button
            className="action-btn"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sendSampleQuestion", {
                  detail: "What services are available?",
                })
              )
            }
          >
            ℹ️ Services
          </button>
          <button
            className="action-btn"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sendSampleQuestion", {
                  detail: "Emergency contact information",
                })
              )
            }
          >
            🚨 Emergency
          </button>
        </div>
      </div>

      <div className="chat-container">
        <ChatWidget
          platform="qr_mobile"
          location={location}
          isMinimized={false}
        />
      </div>

      <div className="footer-info">
        <p>Scan QR codes around campus for location-specific help</p>
        <div className="emergency-contact">
          <strong>Emergency: </strong>
          <a href="tel:+233123456789">+233 123 456 789</a>
        </div>
      </div>
    </div>
  );
};

export default QRMobile;
