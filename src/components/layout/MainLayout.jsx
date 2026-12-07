import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Header from './Header.jsx';

export default function MainLayout({ settings, onLockApp }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeCategoryLabel, setActiveCategoryLabel] = useState('');
  const [focusMode, setFocusMode] = useState(false);

  return (
    <div
      data-theme={settings?.themePreference || 'emerald-gold'}
      className="min-h-screen flex bg-[#F6F8F7] text-slate-800"
    >
      {!focusMode && (
        <Sidebar
          settings={settings}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {!focusMode && (
          <Header
            settings={settings}
            onOpenMenu={() => setSidebarOpen(true)}
            onLockApp={onLockApp}
            activeCategoryLabel={activeCategoryLabel}
          />
        )}

        <main
          className={`flex-1 w-full mx-auto ${
            focusMode
              ? 'px-4 sm:px-6 lg:px-8 py-3 max-w-[1680px]'
              : 'p-4 sm:p-6 lg:p-8 max-w-[1440px]'
          }`}
        >
          <Outlet
            context={{
              settings,
              setActiveCategoryLabel,
              focusMode,
              setFocusMode,
            }}
          />
        </main>
      </div>
    </div>
  );
}
