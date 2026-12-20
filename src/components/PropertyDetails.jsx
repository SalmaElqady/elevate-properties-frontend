import { useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import Navbar from './Navbar';
import Footer from './Footer';
import { ChatDockContext } from './chatDockContext.js';

function PropertyDetails() {
  const { id } = useParams();
  const { openConversation } = useContext(ChatDockContext);
  const [chatStatus, setChatStatus] = useState('');
  const [startingChat, setStartingChat] = useState(false);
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

    void loadProperty();

    return () => controller.abort();
  }, [id]);

  async function startConversation() {
    setStartingChat(true);
    setChatStatus('');

    try {
      const cookie = document.cookie
        .split('; ')
        .find((item) => item.startsWith('XSRF-TOKEN='));

      if (!cookie) {
        setChatStatus('Please sign in as a client first.');
        return;
      }

      const response = await fetch(`/api/properties/${id}/conversation`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)),
        },
      });

      if (response.status === 401 || response.status === 419) {
        setChatStatus('Please sign in again.');
        return;
      }

      if (response.status === 403) {
        setChatStatus('Sign in as a client to start a conversation.');
        return;
      }

      if (!response.ok) {
        throw new Error('Could not open the conversation.');
      }

      const conversation = await response.json();
      openConversation(conversation.id);
    } catch {
      setChatStatus('Could not open the conversation. Please try again.');
    } finally {
      setStartingChat(false);
    }
  }

  if (!result || result.id !== id) {
    return <p>Loading property details...</p>;
  }

  if (result.error) {
    return <p role="alert">{result.error}</p>;
  }

  const property = result.property;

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

      <section className="property-details property-details-page">
        <Link to="/">← Back to Home</Link>

        <img src={property.image} alt={property.title} />

        <h1>{property.title}</h1>
        <p>{property.location}</p>

        <h2>EGP {property.price.toLocaleString('en-US')}</h2>
        <p>{property.description}</p>

        <ul>
          <li>Property type: {property.type}</li>
          <li>Bedrooms: {property.bedrooms}</li>
          <li>Bathrooms: {property.bathrooms}</li>
          <li>Area: {property.area} m²</li>
        </ul>

        <button
          type="button"
          className="property-contact-button"
          onClick={startConversation}
          disabled={startingChat}
        >
          {startingChat ? 'Opening…' : 'Message Agent'}
        </button>

        {chatStatus && <p role="status">{chatStatus}</p>}
      </section>

      <Footer />
    </div>
  );
}

export default PropertyDetails;