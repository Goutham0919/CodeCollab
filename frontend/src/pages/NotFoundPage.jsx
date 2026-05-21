import React from 'react';
import { Link } from 'react-router-dom';
import { CodeBracketIcon } from '@heroicons/react/24/outline';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center p-4 text-center">
      <CodeBracketIcon className="w-16 h-16 text-gray-700 mb-4" />
      <h1 className="text-6xl font-bold text-gray-700 mb-2">404</h1>
      <p className="text-xl text-gray-400 mb-1">Page not found</p>
      <p className="text-gray-600 text-sm mb-8">The page you're looking for doesn't exist or was moved.</p>
      <Link to="/dashboard" className="btn-primary">Go to Dashboard</Link>
    </div>
  );
}
