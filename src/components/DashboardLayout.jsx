import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from './layout/Header';
import Sidebar from './layout/Sidebar';
import MobileNavigation from './layout/MobileNavigation';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout({ children }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.body.classList.add('dashboard-active');
    return () => document.body.classList.remove('dashboard-active');
  }, []);

  const handleLogout = () => {
    setSidebarOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <div className="dashboard-bg" aria-hidden="true" />

      <Header
        showUserMenu
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />

      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <div className="app-shell">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />

        <main className="main-workspace">{children}</main>
      </div>

      <MobileNavigation />
    </>
  );
}
