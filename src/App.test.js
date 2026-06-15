import { render, screen } from '@testing-library/react';
import App from './App';

test('renders home page content by default', () => {
  render(<App />);
  // Home view should show the home table section title
  expect(screen.getByText(/SGPA & CGPA Calculator/i)).toBeInTheDocument();
});
