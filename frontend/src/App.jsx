import { Link, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import DonorPortalPage from './pages/DonorPortalPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import MyClaimsPage from './pages/MyClaimsPage'
import MyListingsPage from './pages/MyListingsPage'
import NgoFeedPage from './pages/NgoFeedPage'
import ProfilePage from './pages/ProfilePage'
import SignupPage from './pages/SignupPage'

function NotFoundPage() {
  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-shell-panel">
          <h1 className="section-title">Page not found</h1>
          <p className="lead-copy">
            The requested page does not exist on Annapurna AI.
          </p>
          <div className="form-actions">
            <Link to="/" className="btn btn-primary">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Navbar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/profile"
          element={
            <ProtectedRoute requireProfile={false}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donor"
          element={
            <ProtectedRoute allowedRole="donor">
              <DonorPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donor/my-listings"
          element={
            <ProtectedRoute allowedRole="donor">
              <MyListingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ngo"
          element={
            <ProtectedRoute allowedRole="ngo">
              <NgoFeedPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ngo/claims"
          element={
            <ProtectedRoute allowedRole="ngo">
              <MyClaimsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Footer />
    </AuthProvider>
  )
}
