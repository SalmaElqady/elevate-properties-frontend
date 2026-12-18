import { Link } from 'react-router';

// Navigation component
function Navbar() {
  return (
    <nav>
      <Link to="/#home" className="brand">
        Elevate Properties
      </Link>

      <ul>
        <li><Link to="/#home">Home</Link></li>
        <li><Link to="/#properties">Properties</Link></li>
        <li><Link to="/#about">About Us</Link></li>
        <li><Link to="/#contact">Contact</Link></li>
      </ul>
    </nav>
  );
}

export default Navbar;