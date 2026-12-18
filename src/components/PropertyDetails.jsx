import { useParams, Link } from 'react-router';
import Navbar from './Navbar';
import { useEffect, useState } from 'react';
import Footer from './Footer';

function PropertyDetails() {

  // Get property ID from the URL
  const { id } = useParams();

  // Find the selected property
const [result, setResult] = useState(null);

useEffect(() => {
  const controller = new AbortController();

  async function loadProperty() {
    try {
      const response = await fetch(`/api/properties/${id}`, {
        signal: controller.signal,
      });

      if (response.status === 404) {
        setResult({ id, property: null });
        return;
      }

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      setResult({ id, property: await response.json() });
    } catch (error) {
      if (error.name !== 'AbortError') {
        setResult({ id, error: 'Could not load property details.' });
      }
    }
  }

  loadProperty();

  return () => controller.abort();
}, [id]);

if (!result || result.id !== id) {
  return <p>Loading property details...</p>;
}

if (result.error) {
  return <p role="alert">{result.error}</p>;
}

const property = result.property;

  // Handle invalid property ID
  if (!property) {
    return (
      <div>
        <h2>Property not found</h2>
        <Link to="/">Back to Home</Link>
      </div>
    );
  }

  return (
    <div>
      <Navbar />

      <section className="property-details">
        <Link to="/">← Back to Home</Link>

        <img src={property.image} alt={property.title} />

        <h1>{property.title}</h1>
        <p>{property.location}</p>

        <h2>
          EGP {property.price.toLocaleString('en-US')}
        </h2>
        <p>{property.description}</p>

        <ul>
          <li>Property type: {property.type}</li>
          <li>Bedrooms: {property.bedrooms}</li>
          <li>Bathrooms: {property.bathrooms}</li>
          <li>Area: {property.area} m²</li>
        </ul>
      </section>
      <Footer />
    </div>
  );
}

export default PropertyDetails;