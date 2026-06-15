import React from 'react';
import { Navigate } from 'react-router-dom';

const AdminRoute = ({ children, user, isAdmin }) => {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }
  
  return children;
};

export default AdminRoute;
