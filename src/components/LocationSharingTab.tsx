import React, { useState, useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { subscribeToLocations, updateUserLocation, updateLocationConsent, isMockMode } from "../firebase";
import { UserLocation } from "../types";
import { MapPin, ToggleLeft, ToggleRight, ShieldAlert, Sparkles, Navigation, Globe, Compass, RefreshCw, Eye } from "lucide-react";

interface LocationSharingTabProps {
  currentUserId: string;
  partnerId: string | null;
  partnerName: string | null;
}

// Custom pulsing heart divIcon helper
const createHeartMarker = (displayName: string, isSelf: boolean) => {
  const accentClass = isSelf ? "bg-rose-500" : "bg-teal-500";
  const glowClass = isSelf ? "bg-rose-500/30" : "bg-teal-500/30";
  return L.divIcon({
    className: "custom-leaflet-heart-marker",
    html: `
      <div class="flex flex-col items-center">
        <span class="px-2 py-0.5 text-[9px] font-bold text-white bg-slate-950/95 border border-white/10 rounded-md shadow-lg whitespace-nowrap mb-1">
          ${displayName}
        </span>
        <div class="relative w-8 h-8 flex items-center justify-center">
          <div class="absolute inset-0 rounded-full ${glowClass} animate-ping" style="animation-duration: 2.2s;"></div>
          <div class="w-4 h-4 rounded-full ${accentClass} border border-white flex items-center justify-center shadow-md">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-2.5 h-2.5 text-white">
              <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
            </svg>
          </div>
        </div>
      </div>
    `,
    iconSize: [80, 80],
    iconAnchor: [40, 75]
  });
};

// Haversine formula helper for distance calculation
function getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function LocationSharingTab({ currentUserId, partnerId, partnerName }: LocationSharingTabProps) {
  const [locations, setLocations] = useState<Record<string, UserLocation>>({});
  const [isGPSTracking, setIsGPSTracking] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});

  useEffect(() => {
    const unsub = subscribeToLocations((records) => {
      setLocations(records);
    });
    return () => unsub && unsub();
  }, []);

  const myLoc = locations[currentUserId];
  const partnerLoc = partnerId ? locations[partnerId] : null;

  const isMyConsentActive = myLoc?.isSharing || false;
  const isPartnerConsentActive = partnerLoc?.isSharing || false;
  const isSharingActive = isMyConsentActive && isPartnerConsentActive;

  // Manage Real Browser Geolocation Watcher
  useEffect(() => {
    if (!isMyConsentActive) {
      setIsGPSTracking(false);
      return;
    }

    let watchId: number | null = null;
    
    if (navigator.geolocation) {
      setIsGPSTracking(true);
      setTrackingError(null);

      // Instantly record first geolocation position
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          updateUserLocation(latitude, longitude, true);
        },
        (error) => {
          console.warn("Geolocation permission error, falling back to seed position:", error.message);
          setTrackingError("GPS aktif değil. Varsayılan konum simülasyonu devrede.");
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );

      // Periodically watch position
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          updateUserLocation(latitude, longitude, true);
          setTrackingError(null);
        },
        (error) => {
          console.warn("Watchposition error:", error);
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    } else {
      setTrackingError("Web tarayıcınız gerçek zamanlı konumu desteklemiyor.");
    }

    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isMyConsentActive]);

  // Handle Map Rendering Lifecycle
  useEffect(() => {
    // If sharing permissions are not fully approved, destroy map instance if created
    if (!isSharingActive) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current = {};
      return;
    }

    // Delay short-lived mount to let UI containers layout fully
    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      if (!mapRef.current) {
        mapRef.current = L.map(mapContainerRef.current, {
          zoomControl: true,
          attributionControl: false
        });

        // Beautiful CartoDB Dark Premium map tiles
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
          maxZoom: 19
        }).addTo(mapRef.current);
      }

      const mapInstance = mapRef.current;
      const boundsArr: L.LatLngExpression[] = [];

      // Render or updates my pin
      if (myLoc && typeof myLoc.latitude === "number") {
        const selfLatLng: L.LatLngExpression = [myLoc.latitude, myLoc.longitude];
        boundsArr.push(selfLatLng);

        if (markersRef.current[currentUserId]) {
          markersRef.current[currentUserId].setLatLng(selfLatLng);
        } else {
          markersRef.current[currentUserId] = L.marker(selfLatLng, {
            icon: createHeartMarker("Sen", true)
          }).addTo(mapInstance);
        }
      }

      // Render or updates partner pin
      if (partnerLoc && typeof partnerLoc.latitude === "number") {
        const partnerLatLng: L.LatLngExpression = [partnerLoc.latitude, partnerLoc.longitude];
        boundsArr.push(partnerLatLng);

        if (markersRef.current[partnerId!]) {
          markersRef.current[partnerId!].setLatLng(partnerLatLng);
        } else {
          markersRef.current[partnerId!] = L.marker(partnerLatLng, {
            icon: createHeartMarker(partnerName || "Sevgilin", false)
          }).addTo(mapInstance);
        }
      }

      // Automatically fly to bound coordinates to fit both on screen
      if (boundsArr.length > 0) {
        if (boundsArr.length === 2) {
          mapInstance.fitBounds(L.latLngBounds(boundsArr), { padding: [60, 60], maxZoom: 14 });
        } else {
          mapInstance.setView(boundsArr[0], 13);
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [isSharingActive, myLoc?.latitude, myLoc?.longitude, partnerLoc?.latitude, partnerLoc?.longitude]);

  // Handle Consent Toggle
  const handleToggleConsent = async () => {
    const nextState = !isMyConsentActive;
    await updateLocationConsent(nextState);
  };

  // Distance calculating
  let distanceStr = null;
  if (myLoc?.latitude && partnerLoc?.latitude) {
    const dist = getHaversineDistance(myLoc.latitude, myLoc.longitude, partnerLoc.latitude, partnerLoc.longitude);
    distanceStr = dist < 1 
      ? `${Math.round(dist * 1000)} metre` 
      : `${dist.toFixed(1)} km`;
  }

  // Simulated movement helper triggers coordinate change for fun testing in mock mode !
  const handleTriggerMockMovement = () => {
    if (!isMyConsentActive) return;
    // Istanbul Beşiktaş coordinates dynamic drift bounds
    const baseLat = 41.0422;
    const baseLng = 29.0084;
    const driftedLat = baseLat + (Math.random() - 0.5) * 0.05;
    const driftedLng = baseLng + (Math.random() - 0.5) * 0.05;
    updateUserLocation(driftedLat, driftedLng, true);
  };

  return (
    <div className="space-y-6">
      {/* Description header */}
      <div className="bg-white/5 rounded-3xl p-6 border border-white/10 backdrop-blur-md shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-rose-400" />
            <h3 className="font-serif italic text-rose-100 text-lg leading-none">Aşk Radarı / Canlı Konun Takibi</h3>
          </div>
          <p className="text-xs text-slate-450">İlişkinizin uzaklık mesafesini ve birbirinizin güvenliğini canlı olarak doğrulayın.</p>
        </div>

        {/* Master Consent Toggle Button */}
        <button
          onClick={handleToggleConsent}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold border transition-all cursor-pointer ${
            isMyConsentActive
              ? "bg-rose-500/20 border-rose-500/40 text-rose-300 shadow-inner"
              : "bg-white/5 border-white/10 text-slate-400 hover:border-white/20"
          }`}
        >
          <MapPin className={`w-4 h-4 ${isMyConsentActive ? "text-rose-400 fill-current animate-bounce" : ""}`} />
          <span>Konum Paylaşımım: {isMyConsentActive ? "AÇIK 🟢" : "KAPALI 🔴"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Status Metrics Side Cards */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-[#1a1821] rounded-3xl p-5 border border-white/5 shadow-2xl space-y-4">
            <h4 className="font-serif italic text-sm text-rose-100 border-b border-white/10 pb-1.5 uppercase tracking-wider text-[10px] font-bold flex items-center gap-1.5">
              🛡️ Çift Onayı Durumu
            </h4>
            
            <div className="space-y-3">
              {/* My consent status row */}
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <span className="text-slate-400 font-bold">Senin Onayın</span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${isMyConsentActive ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                  {isMyConsentActive ? "Onaylandı" : "Onay Bekliyor"}
                </span>
              </div>

              {/* Partner consent status row */}
              <div className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <span className="text-slate-400 font-bold">{partnerName || "Sevgilin"}</span>
                {partnerId ? (
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${isPartnerConsentActive ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border border-rose-500/20"}`}>
                    {isPartnerConsentActive ? "Onaylandı" : "Onay Bekliyor"}
                  </span>
                ) : (
                  <span className="text-slate-500 font-bold italic">Bağlı değil</span>
                )}
              </div>
            </div>

            <p className="text-[10px] text-slate-500 leading-relaxed italic text-center">
              *Karşılıklı harita gösterimi ancak her iki sevgilinin de kendi panelinden konumunu "AÇIK" olarak ayarlamasıyla kurulur.
            </p>
          </div>

          {/* Interactive statistics card */}
          {isSharingActive && (
            <div className="bg-white/5 rounded-3xl p-5 border border-white/10 backdrop-blur-md shadow-lg space-y-4 text-center">
              <div className="w-10 h-10 bg-rose-500/15 border border-rose-500/20 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Navigation className="w-5 h-5 text-rose-400 fill-current animate-pulse" />
              </div>
              
              <div className="space-y-1">
                <span className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Mesafe Ölçüm</span>
                <p className="text-2xl font-serif italic text-rose-100 font-bold">
                  {distanceStr || "Hesaplanıyor"}
                </p>
                <span className="text-[10px] text-slate-400 block font-medium">Buluşma planı yapmak için hazırsınız! ✨</span>
              </div>

              {isMockMode && (
                <button
                  onClick={handleTriggerMockMovement}
                  className="w-full mt-2 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-rose-300 rounded-xl text-[10px] uppercase tracking-wider font-bold transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <RefreshCw className="w-3 h-3 animate-spin" style={{ animationDuration: "5s" }} />
                  Konumumu Simüle Et
                </button>
              )}
            </div>
          )}
        </div>

        {/* Map Display View container */}
        <div className="lg:col-span-3">
          {isSharingActive ? (
            <div className="bg-[#100f16] rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden flex flex-col">
              {/* Actual Map box with fixed size */}
              <div 
                ref={mapContainerRef} 
                className="w-full h-[450px] z-10" 
                style={{ background: "#0c0b11" }}
              />

              {/* Status footer with warning/instructions */}
              <div className="bg-[#16141c] p-3 text-[10px] border-t border-white/10 text-slate-400 flex flex-col sm:flex-row justify-between items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Güvenli, uçtan uca konum tüneli aktif.</span>
                </div>
                {trackingError && (
                  <span className="text-amber-400 font-bold">⚠️ GPS Alınamıyor: {trackingError}</span>
                )}
                <span>Son güncelleme: {new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            </div>
          ) : (
            <div className="bg-white/5 rounded-3xl border border-white/10 p-12 text-center backdrop-blur-md shadow-lg space-y-6 flex flex-col items-center justify-center min-h-[450px]">
              <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-450 animate-pulse">
                <ShieldAlert className="w-8 h-8" />
              </div>

              <div className="space-y-2 max-w-md">
                <h4 className="text-lg font-serif italic text-rose-100">Konum Erişimi Onayı Bekleniyor</h4>
                <p className="text-xs text-slate-450 leading-relaxed">
                  Güvenliğinizi ve kişisel gizlilik sınırlarınızı korumak adına, birbirinizin konum bilgisini görebilmeniz için **her iki kullanıcının da** eş zamanlı olarak "Konum Paylaşımım" iznini AÇIK olarak işaretlemesi gerekmektedir.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  onClick={handleToggleConsent}
                  className="px-5 py-2.5 bg-rose-500/80 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-md border border-rose-400/20"
                >
                  {isMyConsentActive ? "Onayımı Geri Çek" : "Konumumu Paylaşmaya İzin Ver"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
