import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Categories from '../pages/Categories.jsx';
import Participants from '../pages/Participants.jsx';
import Spinner from '../pages/Spinner.jsx';
import MaqroKitab from '../pages/MaqroKitab.jsx';
import DrawResults from '../pages/DrawResults.jsx';
import Reports from '../pages/Reports.jsx';
import Backup from '../pages/Backup.jsx';
import Settings from '../pages/Settings.jsx';
import ProjectorView from '../pages/ProjectorView.jsx';

export default function AppRoutes({ settings, onLockApp }) {
  return (
    <Routes>
      <Route path="/projector" element={<ProjectorView settings={settings} />} />
      <Route element={<MainLayout settings={settings} onLockApp={onLockApp} />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/participants" element={<Participants />} />
        <Route path="/spinner" element={<Spinner />} />
        <Route path="/maqro" element={<MaqroKitab />} />
        <Route path="/results" element={<DrawResults />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/backup" element={<Backup />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
