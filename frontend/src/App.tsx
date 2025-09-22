// import React from "react";
import ChatWidget from "./components/ChatWidget";
import "./App.css";

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>KSTU Chatbot Demo</h1>
        <p>
          This is a demonstration of the KSTU Student Academic Inquiry Chatbot.
          The chat widget appears in the bottom right corner.
        </p>
        <div className="demo-content">
          <h2>About KSTU</h2>
          <p>
            Kumasi Technical University (KSTU) is a public technical university
            located in Kumasi, Ghana. It offers various technical and vocational
            programs to students.
          </p>

          <h2>How to Use the Chatbot</h2>
          <ul>
            <li>Click the chat bubble in the bottom right corner</li>
            <li>
              Ask questions about KSTU academics, campus life, or operations
            </li>
            <li>Get instant responses powered by AI and our knowledge base</li>
          </ul>

          <h2>Sample Questions</h2>
          <div className="sample-questions">
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("sendSampleQuestion", {
                    detail: "What is KSTU?",
                  })
                )
              }
            >
              What is KSTU?
            </button>
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("sendSampleQuestion", {
                    detail: "Where is KSTU located?",
                  })
                )
              }
            >
              Where is KSTU located?
            </button>
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("sendSampleQuestion", {
                    detail: "What programs does KSTU offer?",
                  })
                )
              }
            >
              What programs does KSTU offer?
            </button>
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("sendSampleQuestion", {
                    detail: "How can I apply to KSTU?",
                  })
                )
              }
            >
              How can I apply to KSTU?
            </button>
          </div>
        </div>
      </header>

      <ChatWidget platform="website" />
    </div>
  );
}

export default App;
