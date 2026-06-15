import React, { useEffect, useState } from 'react';
import './Carousel.css';

const Carousel = ({ slides }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // If slides are changed (add/edit/delete), ensure current index always points to a valid slide.
  // Also force-refresh by temporarily resetting index to 0 before applying the clamped value.
  useEffect(() => {
    const len = slides?.length || 0;
    if (len === 0) {
      setCurrentIndex(0);
      return;
    }

    setCurrentIndex(0);
    const clamped = Math.min(currentIndex, len - 1);
    // next tick so React repaints img even if it was previously the same index
    setTimeout(() => setCurrentIndex(clamped), 0);
  }, [slides]);




  const goToPrevious = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === 0 ? slides.length - 1 : prevIndex - 1
    );
  };

  const goToNext = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === slides.length - 1 ? 0 : prevIndex + 1
    );
  };

  const goToSlide = (index) => {
    setCurrentIndex(index);
  };

  if (!slides || slides.length === 0) {
    return <div className="carousel">No slides available</div>;
  }

  return (
    <div className="carousel">
      <button className="carousel-button left" onClick={goToPrevious} aria-label="Previous Slide">
        &#10094;
      </button>
      <div className="carousel-content">
        <img src={slides[currentIndex]} alt={`Slide ${currentIndex + 1}`} className="carousel-image" />
      </div>
      <button className="carousel-button right" onClick={goToNext} aria-label="Next Slide">
        &#10095;
      </button>
      <div className="carousel-dots">
        {slides.map((_, index) => (
          <span
            key={index}
            className={`carousel-dot ${index === currentIndex ? 'active' : ''}`}
            onClick={() => goToSlide(index)}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
};

export default Carousel;
