import React from "react";
import HandbookUpload from "../components/HandbookUpload";

const Handbook: React.FC = () => {
  return (
    <div
      style={{
        padding: "20px",
        minHeight: "100vh",
        backgroundColor: "#f5f7fa",
      }}
    >
      <HandbookUpload />
    </div>
  );
};

export default Handbook;
