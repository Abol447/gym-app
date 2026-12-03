import React from 'react';
import { getSession } from '../../utils/authStorage.js';

export default function ProtectedAdminRoute({ children }) {
  const { token, user } = getSession();
  if (!token || !user || user.role?.name !== 'admin') {
    window.location.replace('/login');
    return null;
  }
  return children;
}
