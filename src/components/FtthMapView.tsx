/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { Plus, X, Wifi, WifiOff, AlertTriangle, Radio } from 'lucide-react';
import type { Customer, FtthNode, FtthNodeStatus, FtthNodeType, UserProfile } from '../types';
import { saveFtthNode, toggleCustomerOnlineStatus } from '../lib/dataService';

interface FtthMapViewProps {
  profile: UserProfile;
  nodes: FtthNode[];
  customers: Customer[];
  focusCustomerId?: string | null;
  onNotify: (msg: string) => void;
}

interface PolylineSegment {
  path: { lat: number; lng: number }[];
  color: string;
  weight: number;
  dashed?: boolean;
}

function FiberPolylines({ segments }: { segments: PolylineSegment[] }) {
  const map = useMap();
  const linesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    linesRef.current.forEach((line) => line.setMap(null));
    linesRef.current = [];
    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return;

    linesRef.current = segments.map(
      (seg) =>
        new google.maps.Polyline({
          map,
          path: seg.path,
          geodesic: true,
          strokeColor: seg.color,
          strokeOpacity: seg.dashed ? 0.55 : 0.9,
          strokeWeight: seg.weight,
          icons: seg.dashed
            ? [
                {
                  icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 2 },
                  offset: '0',
                  repeat: '10px',
                },
              ]
            : undefined,
        }),
    );

    return () => {
      linesRef.current.forEach((line) => line.setMap(null));
      linesRef.current = [];
    };
  }, [map, segments]);

  return null;
}

export function FtthMapView({
  profile,
  nodes,
  customers,
  focusCustomerId,
  onNotify,
}: FtthMapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [filter, setFilter] = useState<'semua' | 'online' | 'offline' | 'isolir' | 'infrastruktur'>('semua');
  const [selectedItem, setSelectedItem] = useState<
    | { kind: 'node'; data: FtthNode }
    | { kind: 'customer'; data: Customer }
    | null
  >(null);
  const [addOpen, setAddOpen] = useState(false);
  const [nodeForm, setNodeForm] = useState({
    code: '',
    name: '',
    nodeType: 'ODP' as FtthNodeType,
    parentId: 'ODC-KMG-01',
    lat: -6.258,
    lng: 106.82,
    capacity: 8,
    usedPorts: 0,
    rxPowerDbm: -17.5,
    status: 'online' as FtthNodeStatus,
    area: 'Kemang',
  });

  const isOps = profile.role === 'admin' || profile.role === 'teknisi';

  useEffect(() => {
    if (focusCustomerId) {
      const target = customers.find((c) => c.id === focusCustomerId);
      if (target) {
        setSelectedItem({ kind: 'customer', data: target });
      }
    }
  }, [focusCustomerId, customers]);

  const counts = useMemo(() => {
    return {
      oltOdcOdp: nodes.length,
      online: customers.filter((c) => c.onlineStatus === 'online' && c.status !== 'isolir').length,
      offline: customers.filter((c) => c.onlineStatus === 'offline' && c.status !== 'isolir').length,
      isolir: customers.filter((c) => c.status === 'isolir').length,
    };
  }, [nodes, customers]);

  const visibleCustomers = useMemo(() => {
    if (filter === 'infrastruktur') return [];
    if (filter === 'online') return customers.filter((c) => c.onlineStatus === 'online' && c.status !== 'isolir');
    if (filter === 'offline') return customers.filter((c) => c.onlineStatus === 'offline' && c.status !== 'isolir');
    if (filter === 'isolir') return customers.filter((c) => c.status === 'isolir');
    return customers;
  }, [customers, filter]);

  const segments = useMemo<PolylineSegment[]>(() => {
    const byId: Record<string, FtthNode> = {};
    const byCode: Record<string, FtthNode> = {};
    nodes.forEach((n) => {
      byId[n.id] = n;
      byCode[n.code] = n;
    });
    const list: PolylineSegment[] = [];

    nodes.forEach((n) => {
      if (n.parentId && byId[n.parentId]) {
        const p = byId[n.parentId];
        list.push({
          path: [
            { lat: p.lat, lng: p.lng },
            { lat: n.lat, lng: n.lng },
          ],
          color: n.status === 'gangguan' || n.status === 'offline' ? '#dc2626' : '#1d4ed8',
          weight: n.nodeType === 'ODC' ? 4 : 3,
        });
      }
    });

    visibleCustomers.forEach((c) => {
      const parent = c.odpCode ? byCode[c.odpCode] : undefined;
      if (parent) {
        const isOffline = c.onlineStatus === 'offline' || c.status === 'isolir';
        list.push({
          path: [
            { lat: parent.lat, lng: parent.lng },
            { lat: c.lat, lng: c.lng },
          ],
          color: c.status === 'isolir' ? '#b91c1c' : isOffline ? '#d97706' : '#15803d',
          weight: 2,
          dashed: isOffline,
        });
      }
    });

    return list;
  }, [nodes, visibleCustomers]);

  const defaultCenter = useMemo(() => {
    if (focusCustomerId) {
      const c = customers.find((x) => x.id === focusCustomerId);
      if (c) return { lat: c.lat, lng: c.lng };
    }
    if (nodes.length > 0) return { lat: nodes[0].lat, lng: nodes[0].lng };
    if (customers.length > 0) return { lat: customers[0].lat, lng: customers[0].lng };
    return { lat: -6.256, lng: 106.821 };
  }, [nodes, customers, focusCustomerId]);

  const handleSaveNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeForm.code.trim() || !nodeForm.name.trim()) return;
    await saveFtthNode(nodeForm);
    setAddOpen(false);
    onNotify(`Node ${nodeForm.nodeType} ${nodeForm.code} berhasil ditambahkan ke peta FTTH.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Peta Manajemen Jaringan FTTH
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitoring real-time jalur optik OLT · ODC · ODP dan status online/offline setiap titik pelanggan.
          </p>
        </div>

        {isOps && (
          <button
            type="button"
            onClick={() => {
              setNodeForm({
                ...nodeForm,
                code: `ODP-NEW-${String(nodes.length + 1).padStart(2, '0')}`,
                name: `ODP Area ${nodes.length + 1}`,
                lat: defaultCenter.lat + 0.002,
                lng: defaultCenter.lng + 0.002,
              });
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Node OLT/ODC/ODP
          </button>
        )}
      </div>

      {/* Filter & Legend Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              { id: 'semua', label: `Semua (${counts.oltOdcOdp + customers.length})` },
              { id: 'online', label: `Online (${counts.online})` },
              { id: 'offline', label: `Offline (${counts.offline})` },
              { id: 'isolir', label: `Isolir (${counts.isolir})` },
              { id: 'infrastruktur', label: `OLT/ODC/ODP (${counts.oltOdcOdp})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-900 inline-block" /> OLT
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-700 inline-block" /> ODC/ODP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-green-700 inline-block" /> Pelanggan Online
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Offline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-700 inline-block" /> Isolir
          </span>
        </div>
      </div>

      {/* Main Map Container */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden h-[560px]">
          {!apiKey ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <AlertTriangle className="w-8 h-8 text-amber-600 mb-3" />
              <div className="text-sm font-semibold text-slate-900">
                Kunci API Google Maps Belum Terdeteksi
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Pastikan variabel <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> telah
                aktif pada pengaturan aplikasi untuk memuat peta FTTH.
              </p>
            </div>
          ) : (
            <APIProvider apiKey={apiKey} language="id" region="ID">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={defaultCenter}
                defaultZoom={14}
                gestureHandling="greedy"
                className="w-full h-full"
                onClick={() => setSelectedItem(null)}
              >
                <FiberPolylines segments={segments} />

                {/* Infrastructure Nodes (OLT, ODC, ODP) */}
                {nodes.map((n) => (
                  <AdvancedMarker
                    key={n.id}
                    position={{ lat: n.lat, lng: n.lng }}
                    title={`${n.nodeType} ${n.code} - ${n.status}`}
                    onClick={() => setSelectedItem({ kind: 'node', data: n })}
                  >
                    <div
                      className={`px-2 py-1 rounded text-[10px] font-mono font-semibold text-white shadow border border-white/80 cursor-pointer ${
                        n.nodeType === 'OLT'
                          ? 'bg-slate-900'
                          : n.status === 'gangguan' || n.status === 'offline'
                            ? 'bg-red-700'
                            : n.nodeType === 'ODC'
                              ? 'bg-blue-800'
                              : 'bg-blue-600'
                      }`}
                    >
                      {n.nodeType}: {n.code.replace(/^(OLT|ODC|ODP)-/, '')}
                    </div>
                  </AdvancedMarker>
                ))}

                {/* Customer ONT Markers */}
                {visibleCustomers.map((c) => {
                  const isIsolir = c.status === 'isolir';
                  const isOnline = c.onlineStatus === 'online' && !isIsolir;
                  return (
                    <AdvancedMarker
                      key={c.id}
                      position={{ lat: c.lat, lng: c.lng }}
                      title={`${c.fullName} (${isIsolir ? 'Isolir' : isOnline ? 'Online' : 'Offline'})`}
                      onClick={() => setSelectedItem({ kind: 'customer', data: c })}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-white shadow border-2 border-white cursor-pointer ${
                          isIsolir ? 'bg-red-700' : isOnline ? 'bg-green-700' : 'bg-amber-600'
                        }`}
                      >
                        {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                      </div>
                    </AdvancedMarker>
                  );
                })}

                {selectedItem?.kind === 'node' && (
                  <InfoWindow
                    position={{ lat: selectedItem.data.lat, lng: selectedItem.data.lng }}
                    onCloseClick={() => setSelectedItem(null)}
                  >
                    <div className="text-xs text-slate-900 space-y-1 min-w-[180px] p-1">
                      <div className="font-semibold text-sm">{selectedItem.data.name}</div>
                      <div className="font-mono text-slate-600">
                        {selectedItem.data.nodeType} · {selectedItem.data.code}
                      </div>
                      <div>Area: {selectedItem.data.area}</div>
                      <div className="font-mono">
                        Port: {selectedItem.data.usedPorts ?? 0}/{selectedItem.data.capacity ?? 8} · Rx:{' '}
                        {selectedItem.data.rxPowerDbm ?? -17} dBm
                      </div>
                      <div
                        className={`font-semibold ${
                          selectedItem.data.status === 'online' ? 'text-green-700' : 'text-red-700'
                        }`}
                      >
                        Status: {selectedItem.data.status.toUpperCase()}
                      </div>
                    </div>
                  </InfoWindow>
                )}

                {selectedItem?.kind === 'customer' && (
                  <InfoWindow
                    position={{ lat: selectedItem.data.lat, lng: selectedItem.data.lng }}
                    onCloseClick={() => setSelectedItem(null)}
                  >
                    <div className="text-xs text-slate-900 space-y-1.5 min-w-[200px] p-1">
                      <div className="font-semibold text-sm">{selectedItem.data.fullName}</div>
                      <div className="font-mono text-slate-600">
                        {selectedItem.data.pppoeUser} · {selectedItem.data.odpCode || '-'}
                      </div>
                      <div>{selectedItem.data.address}</div>
                      <div className="font-mono">
                        Rx: {selectedItem.data.rxPowerDbm ?? -18} dBm · BW:{' '}
                        {selectedItem.data.bandwidthUsedMbps ?? 0} Mbps
                      </div>
                      <div
                        className={`font-semibold ${
                          selectedItem.data.status === 'isolir'
                            ? 'text-red-700'
                            : selectedItem.data.onlineStatus === 'online'
                              ? 'text-green-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {selectedItem.data.status === 'isolir'
                          ? 'ISOLIR'
                          : selectedItem.data.onlineStatus === 'online'
                            ? 'ONLINE'
                            : 'OFFLINE'}
                      </div>
                      {isOps && (
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleCustomerOnlineStatus(selectedItem.data);
                            onNotify(`Status ONT ${selectedItem.data.fullName} diperbarui.`);
                            setSelectedItem(null);
                          }}
                          className="mt-1 px-2.5 py-1 bg-slate-900 text-white rounded text-[11px] font-medium"
                        >
                          Toggle Online/Offline
                        </button>
                      )}
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          )}
        </div>

        {/* Right Side List Panel */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-[560px]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-slate-900">Titik Pelanggan Live</h2>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {customers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada titik pelanggan di peta.
              </div>
            ) : (
              customers.map((c) => {
                const isIsolir = c.status === 'isolir';
                const isOnline = c.onlineStatus === 'online' && !isIsolir;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedItem({ kind: 'customer', data: c })}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 truncate">{c.fullName}</span>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          isIsolir ? 'text-red-700' : isOnline ? 'text-green-700' : 'text-amber-700'
                        }`}
                      >
                        {isIsolir ? 'Isolir' : isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                      {c.odpCode || '-'} · {c.rxPowerDbm ?? -18} dBm · {c.bandwidthUsedMbps ?? 0} Mbps
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Add Node Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveNode} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Tambah Node Jaringan FTTH</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kode Node</label>
                  <input
                    required
                    value={nodeForm.code}
                    onChange={(e) => setNodeForm({ ...nodeForm, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tipe Node</label>
                  <select
                    value={nodeForm.nodeType}
                    onChange={(e) => setNodeForm({ ...nodeForm, nodeType: e.target.value as FtthNodeType })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="OLT">OLT</option>
                    <option value="ODC">ODC</option>
                    <option value="ODP">ODP</option>
                    <option value="ONT">ONT</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lokasi</label>
                <input
                  required
                  value={nodeForm.name}
                  onChange={(e) => setNodeForm({ ...nodeForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Induk (Parent Node)</label>
                  <select
                    value={nodeForm.parentId}
                    onChange={(e) => setNodeForm({ ...nodeForm, parentId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-xs"
                  >
                    <option value="">Tidak ada (Root)</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.code} ({n.nodeType})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Area</label>
                  <input
                    required
                    value={nodeForm.area}
                    onChange={(e) => setNodeForm({ ...nodeForm, area: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={nodeForm.lat}
                    onChange={(e) => setNodeForm({ ...nodeForm, lat: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={nodeForm.lng}
                    onChange={(e) => setNodeForm({ ...nodeForm, lng: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kapasitas Port</label>
                  <input
                    type="number"
                    value={nodeForm.capacity}
                    onChange={(e) => setNodeForm({ ...nodeForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={nodeForm.status}
                    onChange={(e) => setNodeForm({ ...nodeForm, status: e.target.value as FtthNodeStatus })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="online">Online</option>
                    <option value="gangguan">Gangguan</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Simpan Node
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
