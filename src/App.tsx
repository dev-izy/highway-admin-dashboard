import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { io } from 'socket.io-client';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';

interface Incident {
  id: string;
  highway: string;
  severity: 'Minor' | 'Moderate' | 'Severe / Fatal';
  description: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  status: 'Pending' | 'Dispatched' | 'Resolved';
  image?: string;
}

const SERVER_URL = 'url_to_your_backend_server'; // https://highway-backend-production.up.railway.app

// 6 Dummy Initial Incidents (Nigerian Highways)
const INITIAL_DUMMY_INCIDENTS: Incident[] = [
  {
    id: 'INC-101',
    highway: 'Odogbolu, Ogun State',
    severity: 'Severe / Fatal',
    description: 'car accident',
    latitude: 6.6521,
    longitude: 3.3822,
    timestamp: '10:14 AM',
    status: 'Pending',
  },
  {
    id: 'INC-102',
    highway: 'Odogbolu, Ogun State',
    severity: 'Moderate',
    description: 'Bike collision',
    latitude: 9.2501,
    longitude: 7.3711,
    timestamp: '10:32 AM',
    status: 'Dispatched',
  },
  {
    id: 'INC-103',
    highway: 'Ore-Benin Highway (Ofosu Axis)',
    severity: 'Minor',
    description: 'Broken down heavy-duty truck creating bottleneck near police checkpoint.',
    latitude: 6.7118,
    longitude: 4.9621,
    timestamp: '11:05 AM',
    status: 'Pending',
  },
  {
    id: 'INC-104',
    highway: 'Lekki-Epe Expressway (Ajah Flyover)',
    severity: 'Moderate',
    description: 'Sedan hit inner median barrier. Minor injuries reported, paramedics requested.',
    latitude: 6.4688,
    longitude: 3.5623,
    timestamp: '11:20 AM',
    status: 'Dispatched',
  },
  {
    id: 'INC-105',
    highway: 'Enugu-Onitsha Expressway (Awka Bypass)',
    severity: 'Severe / Fatal',
    description: 'Head-on collision between a tipper and a SUV. Immediate rescue squad needed.',
    latitude: 6.2105,
    longitude: 7.0722,
    timestamp: '11:45 AM',
    status: 'Pending',
  },
  {
    id: 'INC-106',
    highway: 'Sagamu-Ikorodu Road (Ogijo Junction)',
    severity: 'Minor',
    description: 'Two cars side-swiped. Driver argument causing slow movement.',
    latitude: 6.6811,
    longitude: 3.5112,
    timestamp: '12:02 PM',
    status: 'Pending',
  },
];

export default function AdminDashboard() {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // App state initialized with dummy incidents
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_DUMMY_INCIDENTS);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(INITIAL_DUMMY_INCIDENTS[0]);
  const [showLogsModal, setShowLogsModal] = useState<boolean>(false);

  // Load backend incidents & merge with dummy real-time data
  useEffect(() => {
    if (!isAuthenticated) return;

    axios.get(`${SERVER_URL}/api/incidents`)
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setIncidents((prev) => {
            // Filter out backend items that duplicate local dummy IDs
            const existingIds = new Set(prev.map((i) => i.id));
            const freshItems = res.data.filter((i: Incident) => !existingIds.has(i.id));
            return [...freshItems, ...prev];
          });
        }
      })
      .catch((err) => console.error('Error fetching incidents:', err));

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling']
    });

    socket.on('new_incident', (newInc: Incident) => {
      setIncidents((prev) => [newInc, ...prev]);
      setSelectedIncident(newInc);
    });

    socket.on('status_updated', ({ id, status }: { id: string; status: Incident['status'] }) => {
      setIncidents((prev) =>
        prev.map((inc) => (inc.id === id ? { ...inc, status } : inc))
      );
      setSelectedIncident((prev) => (prev?.id === id ? { ...prev, status } : prev));
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    setTimeout(() => {
      if (username === 'Road Safety' && password === 'admin@roadsafety') {
        setIsAuthenticated(true);
      } else {
        setLoginError('Invalid credentials. Check username and password.');
      }
      setIsLoggingIn(false);
    }, 1200);
  };

  const handleStatusChange = async (id: string, newStatus: Incident['status']) => {
    // Optimistically update local state immediately so UI updates instantly
    setIncidents((prev) =>
      prev.map((inc) => (inc.id === id ? { ...inc, status: newStatus } : inc))
    );

    // Auto-select the next active incident if current selected one is resolved
    const remainingActive = incidents.filter((inc) => inc.id !== id && inc.status !== 'Resolved');
    if (selectedIncident?.id === id) {
      setSelectedIncident(remainingActive.length > 0 ? remainingActive[0] : null);
    }

    // Attempt backend patch (swallows error quietly for local dummy items)
    try {
      await axios.patch(`${SERVER_URL}/api/incidents/${id}/status`, { status: newStatus });
    } catch (err) {
      console.log('Dummy report updated locally (Backend sync skipped)');
    }
  };

  // Active vs Resolved Filters
  const activeIncidents = incidents.filter((inc) => inc.status !== 'Resolved');
  const resolvedIncidents = incidents.filter((inc) => inc.status === 'Resolved');

  if (!isAuthenticated) {
    return (
      <div style={{ display: 'flex', width: '100vw', height: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a', fontFamily: 'sans-serif' }}>
        <form onSubmit={handleLogin} style={{ backgroundColor: '#fff', padding: '32px', borderRadius: '12px', width: '360px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h2 style={{ margin: 0, fontSize: '20px', color: '#1e293b' }}>FRSC Control Center</h2>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>Authorized Emergency Access Only</p>
          </div>

          {loginError ? (
            <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px', borderRadius: '6px', fontSize: '12px', marginBottom: '16px' }}>
              {loginError}
            </div>
          ) : null}

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#334155', marginBottom: '6px' }}>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#334155', marginBottom: '6px' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            style={{
              width: '100%',
              backgroundColor: '#dc2626',
              color: '#fff',
              border: 'none',
              padding: '12px',
              borderRadius: '6px',
              fontWeight: 'bold',
              fontSize: '14px',
              cursor: isLoggingIn ? 'not-allowed' : 'pointer',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {isLoggingIn ? (
              <>
                <span className="spinner" style={{ border: '2px solid #fff', borderTop: '2px solid transparent', borderRadius: '50%', width: '14px', height: '14px', animation: 'spin 0.8s linear infinite' }} />
                Authenticating...
              </>
            ) : (
              'Login to Control Panel'
            )}
          </button>
        </form>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: '#f4f5f7', fontFamily: 'sans-serif' }}>

      {/* Sidebar - Incident Queue */}
      <div style={{ width: '380px', height: '100vh', backgroundColor: '#fff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '20px', backgroundColor: '#1e293b', color: '#fff', flexShrink: 0 }}>
          <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 'bold' }}>FRSC Emergency Control</h2>
          <p style={{ fontSize: '12px', margin: '4px 0 0', color: '#94a3b8' }}>Live Nigerian Highway Monitoring</p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          <h3 style={{ fontSize: '14px', color: '#64748b', marginBottom: '12px' }}>
            Active Incidents Queue ({activeIncidents.length})
          </h3>

          {activeIncidents.length === 0 ? (
            <p style={{ fontSize: '13px', color: '#94a3b8', textAlign: 'center', marginTop: '20px' }}>
              All incidents have been cleared and resolved!
            </p>
          ) : (
            activeIncidents.map((inc) => (
              <div
                key={inc.id}
                onClick={() => setSelectedIncident(inc)}
                style={{
                  padding: '14px',
                  borderRadius: '8px',
                  marginBottom: '10px',
                  border: selectedIncident?.id === inc.id ? '2px solid #0284c7' : '1px solid #e2e8f0',
                  backgroundColor: selectedIncident?.id === inc.id ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>{inc.id}</span>
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      backgroundColor: inc.severity === 'Severe / Fatal' ? '#fee2e2' : inc.severity === 'Moderate' ? '#fef3c7' : '#e0f2fe',
                      color: inc.severity === 'Severe / Fatal' ? '#dc2626' : inc.severity === 'Moderate' ? '#d97706' : '#0369a1',
                    }}
                  >
                    {inc.severity}
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#334155', margin: '8px 0 4px', fontWeight: '500' }}>{inc.highway}</p>
                <p style={{ fontSize: '11px', color: '#64748b', margin: 0 }}>
                  Status: <strong style={{ color: inc.status === 'Dispatched' ? '#d97706' : '#64748b' }}>{inc.status}</strong>
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Map & Detail Panel */}
      <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>

        {/* Top Right Incident Logs Button */}
        <button
          onClick={() => setShowLogsModal(true)}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            zIndex: 1000,
            backgroundColor: '#0f172a',
            color: '#fff',
            border: 'none',
            padding: '10px 16px',
            borderRadius: '8px',
            fontWeight: 'bold',
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
          }}
        >
          📜 Incident Logs ({resolvedIncidents.length})
        </button>

        <div style={{ height: '65%', width: '100%', position: 'relative' }}>
          <MapContainer center={[7.8731, 4.2674]} zoom={7} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {activeIncidents.map((inc) => (
              <Marker key={inc.id} position={[Number(inc.latitude), Number(inc.longitude)]}>
                <Popup>
                  <strong>{inc.highway}</strong><br />
                  {inc.severity} - {inc.status}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {selectedIncident ? (
          <div style={{ height: '35%', padding: '20px', backgroundColor: '#fff', borderTop: '1px solid #e2e8f0', boxSizing: 'border-box', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: '20px', margin: 0, color: '#0f172a' }}>{selectedIncident.highway}</h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 16px' }}>
                  GPS: {Number(selectedIncident.latitude).toFixed(4)}, {Number(selectedIncident.longitude).toFixed(4)} • Reported at {selectedIncident.timestamp}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                {selectedIncident.status === 'Pending' && (
                  <button
                    onClick={() => handleStatusChange(selectedIncident.id, 'Dispatched')}
                    style={{ backgroundColor: '#dc2626', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    🚀 Dispatch Patrol Unit
                  </button>
                )}
                {selectedIncident.status === 'Dispatched' && (
                  <button
                    onClick={() => handleStatusChange(selectedIncident.id, 'Resolved')}
                    style={{ backgroundColor: '#16a34a', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    ✓ Mark as Resolved
                  </button>
                )}
              </div>
            </div>

            <div style={{ backgroundColor: '#f8fafc', padding: '14px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ margin: '0 0 6px', fontSize: '14px', color: '#334155' }}>Report Details</h4>
              <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>{selectedIncident.description}</p>
            </div>
          </div>
        ) : (
          <div style={{ height: '35%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
            No active incident selected.
          </div>
        )}
      </div>

      {/* Incident Logs Modal */}
      {showLogsModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 2000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ backgroundColor: '#fff', width: '650px', maxHeight: '80vh', borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#0f172a' }}>Resolved Incident History</h3>
              <button onClick={() => setShowLogsModal(false)} style={{ backgroundColor: 'transparent', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#64748b' }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {resolvedIncidents.length === 0 ? (
                <p style={{ color: '#94a3b8', textAlign: 'center', padding: '20px 0' }}>No resolved logs archived yet.</p>
              ) : (
                resolvedIncidents.map((log) => (
                  <div key={log.id} style={{ borderBottom: '1px solid #e2e8f0', padding: '12px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>{log.id} - {log.highway}</span>
                      <span style={{ backgroundColor: '#dcfce7', color: '#16a34a', fontSize: '11px', padding: '2px 8px', borderRadius: '12px', fontWeight: 'bold' }}>Resolved</span>
                    </div>
                    <p style={{ margin: '4px 0', fontSize: '12px', color: '#64748b' }}>
                      Reported at: {log.timestamp} • Location: {log.latitude}, {log.longitude}
                    </p>
                    <p style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{log.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}