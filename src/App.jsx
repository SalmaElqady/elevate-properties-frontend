// Import React Hooks
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router';

// Import Components
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import PropertyCard from './components/PropertyCard';
import About from './components/About';
import Footer from './components/Footer';

// Import properties data

// Import CSS
import './App.css';

function App() {
// Store the properties returned by Laravel
const [properties, setProperties] = useState([]);

// Load properties when the page opens
useEffect(() => {
  const controller = new AbortController();

  async function loadProperties() {
    try {
      const response = await fetch('/api/properties', {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      setProperties(await response.json());
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error(error);
      }
    }
  }

  loadProperties();

  return () => controller.abort();
}, []);
  // Search state
  const [search, setSearch] = useState('');

  // Favorites filter state
  const [showFavorites, setShowFavorites] = useState(false);

  // Initialize favorites from Local Storage
  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('favorites');
    return saved ? JSON.parse(saved) : [];
  });

  // Get the current URL hash
  const { hash } = useLocation();

  // Scroll to the selected section
  useEffect(() => {
    if (hash) {
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  // Save favorites whenever they change
  useEffect(() => {
    localStorage.setItem(
      'favorites',
      JSON.stringify(favorites)
    );
  }, [favorites]);

  // Add or remove a favorite property
  function toggleFavorite(id) {
    setFavorites((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  }

  // Filter properties by search and favorites
  const filteredProperties = properties.filter((property) => {
    const matchesSearch =
      property.title.toLowerCase().includes(search.toLowerCase()) ||
      property.location.toLowerCase().includes(search.toLowerCase());

    const matchesFavorites =
      !showFavorites || favorites.includes(property.id);

    return matchesSearch && matchesFavorites;
  });

  return (
    <div id="home">

      {/* Navbar */}
      <Navbar />

      {/* Hero Section */}
      <Hero />

      {/* Properties Section */}
      <section id="properties" className="properties">

        <h2>Featured Properties</h2>

        {/* Search Input */}
        <input
          type="text"
          className="search-input"
          placeholder="Search by name or location..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* Favorites Filter Button */}
        <button
          className="filter-btn"
          onClick={() => setShowFavorites((prev) => !prev)}
        >
          {showFavorites
            ? 'Show All Properties'
            : `My Favorites (${favorites.length})`}
        </button>

        {/* Empty Results Message */}
        {filteredProperties.length === 0 && (
          <p>No properties found. Try another search.</p>
        )}

        {/* Render Property Cards */}
        <div className="property-grid">

          {filteredProperties.map((property) => (
            <PropertyCard
              key={property.id}
              id={property.id}
              image={property.image}
              title={property.title}
              location={property.location}
              price={`EGP ${property.price.toLocaleString('en-US')}`}
              isFavorite={favorites.includes(property.id)}
              onFavorite={() => toggleFavorite(property.id)}
            />
          ))}

        </div>

      </section>

      {/* About Us Section */}
      <About />

      {/* Footer */}
      <Footer />

    </div>
  );
}

export default App;