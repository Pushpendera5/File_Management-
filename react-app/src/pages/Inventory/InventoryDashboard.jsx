import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

export default function InventoryDashboard() {
  const COLORS = ['#0F2D52', '#556B2F', '#FFC107', '#DC3545', '#173F6B'];

  const auditTrend = [];
  const locationData = [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Inventory Dashboard' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-graph-up-arrow me-2"></i> Inventory Analytics Dashboard</h4>
      </div>

      {/* DASHBOARD CARDS */}
      <div className="row mb-4">
        <div className="col-md-3"><div className="card bg-primary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Inventories Done</h6><h3>0</h3></div></div></div>
        <div className="col-md-3"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Audited Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-3"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Missing Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-3"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Mis-Located Files</h6><h3>0</h3></div></div></div>
      </div>

      <div className="row mb-4">
        {/* MONTHLY AUDIT TREND */}
        <div className="col-md-8">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3">Monthly Audit Trend</div>
            <div className="card-body">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={auditTrend} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Audited" stackId="a" fill="#0F2D52" />
                    <Bar dataKey="Missing" stackId="a" fill="#DC3545" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* LOCATION WISE INVENTORY */}
        <div className="col-md-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3">Location Wise Inventory</div>
            <div className="card-body">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={locationData} cx="50%" cy="50%" outerRadius={80} fill="#8884d8" dataKey="value" label>
                      {locationData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row">
        {/* RECENT INVENTORIES WIDGET */}
        <div className="col-md-6 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between">
              <span>Recent Inventories</span>
              <a href="#" className="small text-decoration-none">View All</a>
            </div>
            <div className="card-body p-0">
              <div className="list-group list-group-flush">
                <div className="list-group-item text-center text-muted py-3">No recent inventories</div>
              </div>
            </div>
          </div>
        </div>

        {/* CRITICAL MISSING FILES WIDGET */}
        <div className="col-md-6 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3 text-danger d-flex justify-content-between">
              <span><i className="bi bi-exclamation-triangle-fill me-2"></i> Critical Missing Files</span>
              <a href="#" className="small text-danger text-decoration-none">View All</a>
            </div>
            <div className="card-body p-0">
              <div className="list-group list-group-flush">
                <div className="list-group-item text-center text-muted py-3">No missing files</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
