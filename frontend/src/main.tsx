import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import App from "./App.tsx";
import QRMobile from "./pages/QRMobile.tsx";
import Handbook from "./pages/Handbook.tsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/qr" element={<QRMobile />} />
        <Route path="/handbook" element={<Handbook />} />
      </Routes>
    </Router>
  </React.StrictMode>
);
