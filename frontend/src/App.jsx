import React, { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import Header from "@/components/layout/Header";
import DashboardPage from "@/pages/DashboardPage";
import DocumentsPage from "@/pages/DocumentsPage";
import DocumentViewerPage from "@/pages/DocumentViewerPage";

export default function App() {
  return (
    <div className="min-h-screen bg-[#070d16] text-slate-100">
      <Header />
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/documents" element={<div className="pt-16"><DocumentsPage /></div>} />
        <Route path="/viewer/:id" element={<div className="pt-16"><DocumentViewerPage /></div>} />
      </Routes>
    </div>
  );
}
