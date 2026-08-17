import { useState, useEffect } from 'react';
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
}

// Live production Railway URL
const SERVER_URL = 'https://highway-backend-production.up.railway.app';

export default function AdminDashboard() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  // Load existing incidents & set up real-time socket listeners
  useEffect(() => {
    // 1. Fetch initial records from Railway
    axios.get(`${SERVER_URL}/api/incidents`)
      .then((res) => {
        setIncidents(res.data);
        if (res.data.length > 0) setSelectedIncident(res.data[0]);
      })
      .catch((err) => console.error('Error fetching incidents:', err));

    // 2. Connect WebSockets to Railway backend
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
  }, []);

  const handleStatusChange = async (id: string, newStatus: Incident['status']) => {
    try {
      await axios.patch(`${SERVER_URL}/api/incidents/${id}/status`, { status: newStatus });
    } catch (err) {
      alert('Failed to update status on server.');
    }
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: '#f4f5f7' }}>
      
      {/* Sidebar - Incident Queue */}
      <div style={{ width: '380px', height: '100vh', backgroundColor: '#fff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '20px', backgroundColor: '#1e293b', color: '#fff', flexShrink: 0 }}>
          <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 'bold' }}>FRSC Emergency Control</h2>
          <p style={{ fontSize: '12px', margin: '4px 0 0', color: '#94a3b8' }}>Live Nigerian Highway Monitoring</p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          <h3 style={{ fontSize: '14px', color: '#64748b', marginBottom: '12px' }}>Incoming Incidents ({incidents.length})</h3>
          {incidents.map((inc) => (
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
                    backgroundColor: inc.severity === 'Severe / Fatal' ? '#fee2e2' : '#fef3c7',
                    color: inc.severity === 'Severe / Fatal' ? '#dc2626' : '#d97706',
                  }}
                >
                  {inc.severity}
                </span>
              </div>
              <p style={{ fontSize: '13px', color: '#334155', margin: '8px 0 4px', fontWeight: '500' }}>{inc.highway}</p>
              <p style={{ fontSize: '11px', color: '#64748b', margin: 0 }}>Status: <strong>{inc.status}</strong></p>
            </div>
          ))}
        </div>
      </div>

      {/* Main Map & Detail Panel */}
      <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        <div style={{ height: '65%', width: '100%', position: 'relative' }}>
          <MapContainer center={[7.8731, 4.2674]} zoom={7} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {incidents.map((inc) => (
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
            No active incidents in queue.
          </div>
        )}
      </div>
    </div>
  );
}