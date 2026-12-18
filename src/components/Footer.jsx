import { Link } from 'react-router';

function Footer() {
  return (
    <footer id="contact" className="footer">

      <div className="footer-grid">
        <div>
          <h2>Elevate Properties</h2>
          <p>Your journey to a better home starts here.</p>
        </div>

        <div>
          <h3>Quick Links</h3>

          <Link to="/#home">Home</Link>
          <Link to="/#properties">Properties</Link>
          <Link to="/#about">About Us</Link>
        </div>

        <div>
          <h3>Contact Us</h3>
          <p>Cairo, Egypt</p>
          <p>hello@elevate.example</p>
        </div>
      </div>

      <div className="footer-bottom">
        © {new Date().getFullYear()} Elevate Properties.
        All rights reserved.
      </div>

    </footer>
  );
}

export default Footer;