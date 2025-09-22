import React, { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import "./ChatWidget.css";

interface Message {
  sender: "user" | "bot";
  content: string;
  timestamp: Date;
}

interface ChatWidgetProps {
  platform?: "website" | "qr_mobile";
  location?: string;
  isMinimized?: boolean;
}

const ChatWidget: React.FC<ChatWidgetProps> = ({
  platform = "website",
  location,
  isMinimized = true,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isMinimizedState, setIsMinimizedState] = useState(isMinimized);
  const [isTyping, setIsTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sessionId = useRef(Math.random().toString(36).substring(7));

  useEffect(() => {
    // Determine backend URL (env -> sensible fallback)
    const envUrl = (import.meta as any).env?.VITE_BACKEND_URL as
      | string
      | undefined;
    const isLocalhost =
      typeof window !== "undefined" &&
      /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    const fallbackUrl = isLocalhost
      ? "http://localhost:3001"
      : `${window.location.protocol}//${window.location.host}`;

    const backendUrl =
      envUrl && envUrl.trim().length > 0 ? envUrl : fallbackUrl;

    // Initialize socket connection
    socketRef.current = io(backendUrl);

    socketRef.current.on("connect", () => {
      setIsConnected(true);
      // Join session
      socketRef.current?.emit("join_session", {
        sessionId: sessionId.current,
        platform,
        location,
        preferences: {
          language: "en",
          userType: "unknown",
        },
      });
    });

    socketRef.current.on("disconnect", () => {
      setIsConnected(false);
    });

    socketRef.current.on("session_joined", (data) => {
      console.log("Session joined:", data);
      // Add welcome message
      setMessages([
        {
          sender: "bot",
          content: "Hello! I'm the KSTU chatbot. How can I help you today?",
          timestamp: new Date(),
        },
      ]);
    });

    socketRef.current.on("receive_message", (message) => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          sender: message.sender,
          content: message.content,
          timestamp: new Date(message.timestamp),
        },
      ]);
    });

    socketRef.current.on("error", (error) => {
      console.error("Socket error:", error);
      setIsTyping(false);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [platform, location]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const sendMessage = () => {
    if (!inputMessage.trim() || !isConnected) return;

    const userMessage: Message = {
      sender: "user",
      content: inputMessage,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsTyping(true);

    socketRef.current?.emit("send_message", {
      sessionId: sessionId.current,
      message: inputMessage,
    });

    setInputMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const toggleMinimized = () => {
    setIsMinimizedState(!isMinimizedState);
  };

  if (isMinimizedState) {
    return (
      <div className="chat-widget-minimized" onClick={toggleMinimized}>
        <div className="chat-bubble">
          <span>💬</span>
          <div className="pulse-ring"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-widget">
      <div className="chat-header">
        <div className="header-info">
          <h3>KSTU Assistant</h3>
          <span className={`status ${isConnected ? "online" : "offline"}`}>
            {isConnected ? "Online" : "Connecting..."}
          </span>
        </div>
        <button className="minimize-btn" onClick={toggleMinimized}>
          −
        </button>
      </div>

      <div className="chat-messages">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.sender}`}>
            <div className="message-content">{message.content}</div>
            <div className="message-time">
              {message.timestamp.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="message bot typing">
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input">
        <textarea
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type your message..."
          rows={1}
          disabled={!isConnected}
        />
        <button
          onClick={sendMessage}
          disabled={!inputMessage.trim() || !isConnected}
          className="send-btn"
        >
          ➤
        </button>
      </div>
    </div>
  );
};

export default ChatWidget;
