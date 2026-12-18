import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router';

import './index.css';
import App from './App.jsx';
import PropertyDetails from './components/PropertyDetails.jsx';

// Render application with routing
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>

        {/* Home page */}
        <Route path="/" element={<App />} />

        {/* Dynamic property details page */}
        <Route
          path="/property/:id"
          element={<PropertyDetails />}
        />

      </Routes>
    </BrowserRouter>
  </StrictMode>
);