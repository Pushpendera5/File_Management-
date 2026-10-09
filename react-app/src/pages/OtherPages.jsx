import React from 'react';
import { Link } from 'react-router-dom';

const GenericPage = ({ title, breadcrumbs }) => (
  <>
    <nav aria-label="breadcrumb">
      <ol className="breadcrumb">
        <li className="breadcrumb-item"><Link to="/">Home</Link></li>
        <li className="breadcrumb-item"><a href="#">{breadcrumbs[0]}</a></li>
        <li className="breadcrumb-item active" aria-current="page">{breadcrumbs[1]}</li>
      </ol>
    </nav>
    <div className="page-title-box">
      <h4>{title}</h4>
    </div>
    <div className="card">
      <div className="card-body text-center py-5 text-muted">
        <i className="fas fa-tools fa-3x mb-3"></i>
        <h5>Module Under Construction</h5>
        <p>This module is part of the system but is awaiting backend API integration.</p>
      </div>
    </div>
  </>
);

export const ReaderMonitoring = () => <GenericPage title="Reader Health & Monitoring" breadcrumbs={['Hardware', 'Reader Monitoring']} />;
export const ReaderMapping = () => <GenericPage title="Reader Location Mapping" breadcrumbs={['Hardware', 'Reader Mapping']} />;
export const Reports = () => <GenericPage title="System Reports & Analytics" breadcrumbs={['Reports', 'General Reports']} />;
export const Users = () => <GenericPage title="User Role Management" breadcrumbs={['Admin', 'User Management']} />;
export const Settings = () => <GenericPage title="System Configuration" breadcrumbs={['Admin', 'Settings']} />;
