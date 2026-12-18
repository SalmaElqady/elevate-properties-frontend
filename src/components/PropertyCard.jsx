import { Link } from 'react-router';
function PropertyCard(props) {
  return (
    <div className="property-card">
      <img src={props.image} alt={props.title} />

      <div className="property-content">
        <h3>{props.title}</h3>
        <p>{props.location}</p>
        <h4>{props.price}</h4>

        <button
          className="favorite-btn"
          onClick={props.onFavorite}
          aria-pressed={props.isFavorite}
        >
          {props.isFavorite ? '♥ Saved' : '♡ Save Property'}
        </button>
        {/* Navigate to property details */}
        <Link
        to={`/property/${props.id}`}
        className="details-btn"
        >
        View Details
        </Link>

      </div>
    </div>
  );
}

export default PropertyCard;