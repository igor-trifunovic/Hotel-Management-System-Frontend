import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import SearchResults from "./pages/SearchResults";
import HotelDetails from "./pages/HotelDetails";
import Reservations from "./pages/Reservations";
import Reception from "./pages/Reception";
import ReceptionReservations from "./pages/ReceptionReservations";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import ProtectedRoute from "./pages/ProtectedRoute";
import ToastProvider from "./components/ToastProvider";
import "./App.css";

function App() {
  return (
    <ToastProvider>
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchResults />} />
        <Route path="/hotels/:hotelId" element={<HotelDetails />} />

        <Route
          path="/reservations"
          element={
            <ProtectedRoute>
              <Reservations />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reception"
          element={<ProtectedRoute><Reception /></ProtectedRoute>}
        />

        <Route
          path="/reception/reservations"
          element={<ProtectedRoute><ReceptionReservations /></ProtectedRoute>}
        />

        <Route path="/login" element={<Login />}/>
        <Route path="/register" element={<Register />}/>
        <Route path="/forgot-password" element={<ForgotPassword />}/>
        <Route path="/reset-password" element={<ResetPassword />}/>
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}

export default App;