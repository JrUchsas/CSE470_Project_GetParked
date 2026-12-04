import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { getVehiclesByOwner } from './services/api';
import VehicleRegistrationPrompt from './components/VehicleRegistrationPrompt';
import HomePage from './pages/HomePage';
import AdminDashboard from './pages/AdminDashboard';
import AuthPage from './pages/AuthPage'; // NEW
import AdminVehicleViewPage from './pages/AdminVehicleViewPage';
import AdminSlotManagementPage from './pages/AdminSlotManagementPage';
import AdminUserManagementPage from './pages/AdminUserManagementPage';
import AdminPaymentHistory from './pages/AdminPaymentHistory';

import VehiclePage from './pages/VehiclePage';
import Header from './components/Header';

import EntryExitPage from './pages/EntryExitPage';
import ReservationHistoryPage from './pages/ReservationHistoryPage';
import PaymentPage from './pages/PaymentPage';
import ProfilePage from './pages/ProfilePage';

import AdminFeedback from './pages/AdminFeedback';
import AdminReservationManagement from './pages/AdminReservationManagement';


import './styles/custom-slotmodal.css';
import './styles/custom-vehicleformmodal.css';
import './styles/custom-styles.css';



const getStoredUser = () => {
  const loggedInUser = localStorage.getItem('user');
  if (!loggedInUser) return null;
  try {
    return JSON.parse(loggedInUser);
  } catch (e) {
    localStorage.removeItem('user');
    return null;
  }
};

function App() {
  const [user, setUser] = useState(getStoredUser);
  const [showVehicleRegistrationPrompt, setShowVehicleRegistrationPrompt] = useState(false);

  const checkUserVehicles = async (userData) => {
    if (!userData || !userData.id || userData.role === 'admin') {
      setShowVehicleRegistrationPrompt(false);
      return;
    }

    try {
      const vehicles = await getVehiclesByOwner(userData.id);
      setShowVehicleRegistrationPrompt(vehicles.length === 0);
    } catch (error) {
      // Optionally, handle error by not showing the prompt or showing a generic error
    }
  };

  useEffect(() => {
    if (user) {
      checkUserVehicles(user);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = (userData) => {
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    checkUserVehicles(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
    setShowVehicleRegistrationPrompt(false);
  };

  const handleUserUpdate = (partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...partial };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'transparent' }}>
        <Header user={user} onLogout={handleLogout} />
        <main className="w-full flex-1">
          <Routes>
            <Route
              path="/auth"
              element={
                user ? (
                  <Navigate to={user.role === 'admin' ? '/admin' : '/'} />
                ) : (
                  <AuthPage onLogin={handleLogin} />
                )
              }
            />
            
            <Route path="/" element={user ? <HomePage user={user} /> : <Navigate to="/auth" />} />
            <Route path="/admin" element={user && user.role === 'admin' ? <AdminDashboard onLogout={handleLogout} /> : <Navigate to="/" />} />
            <Route path="/admin/vehicles" element={user && user.role === 'admin' ? <AdminVehicleViewPage /> : <Navigate to="/" />} />
            <Route path="/admin/manage-slots" element={user && user.role === 'admin' ? <AdminSlotManagementPage /> : <Navigate to="/" />} />
            <Route path="/admin/manage-users" element={user && user.role === 'admin' ? <AdminUserManagementPage onLogout={handleLogout} /> : <Navigate to="/" />} />
            <Route path="/admin/payment-history" element={user && user.role === 'admin' ? <AdminPaymentHistory /> : <Navigate to="/" />} />
            <Route path="/admin/reservations" element={user && user.role === 'admin' ? <AdminReservationManagement /> : <Navigate to="/" />} />
            <Route path="/admin/feedback" element={user && user.role === 'admin' ? <AdminFeedback /> : <Navigate to="/" />} />
            
            <Route path="/vehicles" element={user ? <VehiclePage /> : <Navigate to="/auth" />} />
            <Route path="/entry-exit" element={user ? <EntryExitPage /> : <Navigate to="/auth" />} />
            <Route path="/reservation-history" element={user ? <ReservationHistoryPage /> : <Navigate to="/auth" />} />
            <Route path="/payment/:id" element={user ? <PaymentPage /> : <Navigate to="/auth" />} />
            <Route path="/profile" element={user ? <ProfilePage user={user} onUserUpdate={handleUserUpdate} /> : <Navigate to="/auth" />} />
            <Route path="*" element={<Navigate to={user?.role === 'admin' ? '/admin' : '/'} />} /> {/* Catch-all for unknown routes */}
          </Routes>
        </main>

        {showVehicleRegistrationPrompt && (
          <VehicleRegistrationPrompt
            onClose={() => setShowVehicleRegistrationPrompt(false)}
          />
        )}
      </div>
    </BrowserRouter>
  );
}

export default App;