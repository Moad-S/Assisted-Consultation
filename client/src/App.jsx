import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/login";
import Signup from "./pages/Signup";

// Nobody uses both, so each role only downloads its own screens
const PatientHome = lazy(() => import("./pages/patienthome"));
const DoctorHome = lazy(() => import("./pages/doctorhome"));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout><Home /></Layout>} />
        <Route path="/login/:who" element={<Layout><Login /></Layout>} />
        <Route path="/signup" element={<Layout><Signup /></Layout>} />
        <Route
          path="/patient"
          element={
            <ProtectedRoute role="patient">
              <Layout app><Suspense><PatientHome /></Suspense></Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor"
          element={
            <ProtectedRoute role="doctor">
              <Layout app><Suspense><DoctorHome /></Suspense></Layout>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
