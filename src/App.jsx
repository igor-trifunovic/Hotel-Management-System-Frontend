import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import StaffGate from "./components/StaffGate";
import Management from "./pages/Management";
import HomePage from "./pages/HomePage";
import Dashboard from "./pages/Dashboard";
import RoomInventory from "./pages/RoomInventory";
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
import "./Operations.css";
import "./GuestBooking.css";

function PublicLayout() {
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
}

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<ProtectedRoute><StaffGate /></ProtectedRoute>}>
            <Route path="staff" element={<Dashboard />} />
            <Route path="reception" element={<Reception />} />
            <Route path="reception/reservations" element={<ReceptionReservations />} />
            <Route path="rooms" element={<RoomInventory />} />
            <Route path="management" element={<Management />} />
          </Route>
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="booking" element={<HomePage />} />
            <Route path="search" element={<SearchResults />} />
            <Route path="hotels/:hotelId" element={<HotelDetails />} />
            <Route path="reservations" element={
              <ProtectedRoute loginPath="/login?view=guest"><Reservations /></ProtectedRoute>
            } />
            <Route path="login" element={<Login />} />
            <Route path="staff/login" element={<Login staff />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
