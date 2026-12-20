import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router';
import Login from './components/Login.jsx';

import './index.css';
import App from './App.jsx';
import PropertyDetails from './components/PropertyDetails.jsx';
import Chat from './components/Chat.jsx';
import { ChatDockProvider } from './components/ChatDock.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ChatDockProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/login" element={<Login />} />
          <Route path="/chat/:id" element={<Chat />} />
          <Route path="/property/:id" element={<PropertyDetails />} />
        </Routes>
      </ChatDockProvider>
    </BrowserRouter>
  </StrictMode>,
);