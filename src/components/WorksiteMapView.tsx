import React, { useCallback, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import { Language, WageAgreement } from '../types/vaada';
import { formatINR } from '../utils/wageEngine';

interface WorksiteMapViewProps {
  agreements: WageAgreement[];
  language: Language;
  onOpenAgreement: (ag: WageAgreement) => void;
}

interface GroundingChunk {
  maps?: {
    uri?: string;
    title?: string;
    placeAnswerSources?: {
      reviewSnippets?: Array<{
        content?: string;
        googleMapsUri?: string;
      }>;
    };
  };
}

interface WorksitePin {
  id: string;
  title: string;
  subtitle: string;
  position: { lat: number; lng: number };
  agreement?: WageAgreement;
}

const INDIA_HUBS: Record<string, { label: string; lat: number; lng: number }> = {
  bengaluru: { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  mumbai: { label: 'Mumbai', lat: 19.076, lng: 72.8777 },
  delhi: { label: 'New Delhi', lat: 28.6139, lng: 77.209 },
  chennai: { label: 'Chennai', lat: 13.0827, lng: 80.2707 },
  pune: { label: 'Pune', lat: 18.5204, lng: 73.8567 },
};

function inferSiteCoordinates(locationText: string | undefined, idx: number): { lat: number; lng: number } {
  const lower = (locationText || '').toLowerCase();
  if (lower.includes('mumbai') || lower.includes('andheri') || lower.includes('bandra')) {
    return { lat: 19.1136 + idx * 0.008, lng: 72.8697 - idx * 0.006 };
  }
  if (lower.includes('delhi') || lower.includes('noida') || lower.includes('gurgaon')) {
    return { lat: 28.6289 + idx * 0.007, lng: 77.2065 + idx * 0.008 };
  }
  if (lower.includes('chennai')) {
    return { lat: 13.0827 + idx * 0.006, lng: 80.2707 - idx * 0.006 };
  }
  if (lower.includes('pune')) {
    return { lat: 18.5204 + idx * 0.006, lng: 73.8567 + idx * 0.006 };
  }
  // Default spread in Bengaluru worksite zone
  return {
    lat: 12.9716 + ((idx % 4) - 1.5) * 0.015,
    lng: 77.5946 + (((idx * 2) % 4) - 1.5) * 0.018,
  };
}

function AgreementMarker({
  pin,
  isSelected,
  onSelect,
  onClose,
  onOpenAgreement,
}: {
  pin: WorksitePin;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onOpenAgreement: (ag: WageAgreement) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isConfirmed = pin.agreement?.status === 'confirmed_by_both';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={pin.position}
        title={pin.title}
        onClick={onSelect}
      >
        <Pin
          background={isConfirmed ? '#059669' : '#1e3a8a'}
          borderColor={isConfirmed ? '#064e3b' : '#0f172a'}
          glyphColor="#ffffff"
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="space-y-1.5 p-1 text-slate-900">
            <p className="font-bold text-sm">{pin.title}</p>
            <p className="text-xs text-slate-600">{pin.subtitle}</p>
            {pin.agreement && (
              <button
                type="button"
                onClick={() => onOpenAgreement(pin.agreement!)}
                className="mt-1 px-2.5 py-1 rounded-lg bg-blue-900 text-white text-xs font-semibold hover:bg-blue-950"
              >
                Open Agreement
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export const WorksiteMapView: React.FC<WorksiteMapViewProps> = ({
  agreements,
  language,
  onOpenAgreement,
}) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [center, setCenter] = useState<{ lat: number; lng: number }>(
    INDIA_HUBS.bengaluru
  );
  const [zoom, setZoom] = useState<number>(12);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  // Maps Grounding State
  const [searchQuery, setSearchQuery] = useState(
    'Labour Commissioner Welfare Office or Legal Aid Clinic nearby'
  );
  const [groundingLoading, setGroundingLoading] = useState(false);
  const [groundingError, setGroundingError] = useState<string | null>(null);
  const [groundingText, setGroundingText] = useState<string>('');
  const [groundingChunks, setGroundingChunks] = useState<GroundingChunk[]>([]);

  const pins: WorksitePin[] = agreements.slice(0, 20).map((ag, idx) => ({
    id: ag.id,
    title: `${ag.agreementCode} · ${ag.workerName}`,
    subtitle: `${ag.location || 'Worksite'} · ${formatINR(ag.wageAmount * ag.workingUnits)} (${ag.status.replace(/_/g, ' ')})`,
    position: inferSiteCoordinates(ag.location, idx),
    agreement: ag,
  }));

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setZoom(13);
      },
      () => {
        // Keep current hub center if permission denied
      }
    );
  };

  const runMapsGrounding = useCallback(
    async (customQuery?: string) => {
      const q = (customQuery ?? searchQuery).trim();
      if (!q) return;
      if (customQuery) setSearchQuery(customQuery);
      setGroundingLoading(true);
      setGroundingError(null);
      try {
        const res = await fetch('/api/ai/maps-grounding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            latitude: center.lat,
            longitude: center.lng,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Maps grounding failed.');
        }
        setGroundingText(data.text || '');
        setGroundingChunks(Array.isArray(data.groundingChunks) ? data.groundingChunks : []);
      } catch (err: unknown) {
        setGroundingError(
          err instanceof Error ? err.message : 'Unable to fetch nearby places.'
        );
      } finally {
        setGroundingLoading(false);
      }
    },
    [center.lat, center.lng, searchQuery]
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 flex items-center gap-2">
            <MapPin className="w-7 h-7 text-blue-900" />
            <span>Worksite Map & Worker Helpdesks</span>
          </h1>
          <p className="text-sm text-slate-600">
            View active wage agreement locations and discover verified nearby labour welfare offices, legal aid, and banking hubs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(INDIA_HUBS).map(([key, hub]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCenter({ lat: hub.lat, lng: hub.lng });
                setZoom(12);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800"
            >
              {hub.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="px-3 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>My Location</span>
          </button>
        </div>
      </div>

      {/* Interactive Google Map */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
        {mapsApiKey ? (
          <div className="w-full h-[440px]">
            <APIProvider
              apiKey={mapsApiKey}
              language={language === 'hi' ? 'hi' : language === 'kn' ? 'kn' : 'en'}
              region="IN"
              libraries={['marker']}
            >
              <GoogleMap
                center={center}
                zoom={zoom}
                onCameraChanged={(ev) => {
                  setCenter(ev.detail.center);
                  setZoom(ev.detail.zoom);
                }}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {pins.map((pin) => (
                  <AgreementMarker
                    key={pin.id}
                    pin={pin}
                    isSelected={selectedPinId === pin.id}
                    onSelect={() => setSelectedPinId(pin.id)}
                    onClose={() => setSelectedPinId(null)}
                    onOpenAgreement={onOpenAgreement}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          </div>
        ) : (
          <div className="h-[320px] flex flex-col items-center justify-center p-6 text-center bg-slate-100 text-slate-600 space-y-2">
            <Compass className="w-8 h-8 text-blue-900" />
            <p className="font-semibold text-slate-900">
              Google Maps display awaits API key provisioning
            </p>
            <p className="text-xs max-w-md">
              Live Maps Grounding search below remains ready whenever Gemini API access is configured.
            </p>
          </div>
        )}
      </div>

      {/* Google Maps Grounding Finder */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-950">
              Verified Nearby Support Finder (Google Maps Grounding)
            </h2>
            <p className="text-xs text-slate-500">
              Powered by Gemini + Google Maps around ({center.lat.toFixed(3)}, {center.lng.toFixed(3)}). Every place link opens directly in Google Maps.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search labour office, legal aid clinic, bank branch, mandi..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
          />
          <button
            type="button"
            disabled={groundingLoading}
            onClick={() => runMapsGrounding()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            {groundingLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Search Nearby</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            'State Labour Department / Labour Commissioner Office',
            'District Legal Services Authority / Free Legal Aid',
            'Public Sector Bank Branch / Jan Dhan Helpdesk',
            'Local Construction & Hardware Supply Mandi',
          ].map((presetQ) => (
            <button
              key={presetQ}
              type="button"
              onClick={() => runMapsGrounding(presetQ)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800"
            >
              {presetQ}
            </button>
          ))}
        </div>

        {groundingError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            {groundingError}
          </div>
        )}

        {groundingText && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              {groundingText}
            </div>

            {groundingChunks.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Google Maps Grounded Locations
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {groundingChunks.map((chunk, i) => {
                    const uri = chunk.maps?.uri;
                    const title = chunk.maps?.title || `Place ${i + 1}`;
                    const snippet = chunk.maps?.placeAnswerSources?.reviewSnippets?.[0];
                    if (!uri && !snippet?.googleMapsUri) return null;
                    return (
                      <div
                        key={`${title}-${i}`}
                        className="rounded-xl bg-white border border-slate-200 p-3 space-y-1"
                      >
                        {uri && (
                          <a
                            href={uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-semibold text-blue-900 hover:underline inline-flex items-center gap-1.5"
                          >
                            <span>{title}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        )}
                        {snippet?.content && (
                          <p className="text-xs text-slate-600 line-clamp-2">
                            “{snippet.content}”
                          </p>
                        )}
                        {snippet?.googleMapsUri && (
                          <a
                            href={snippet.googleMapsUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-[11px] text-blue-700 hover:underline"
                          >
                            View review on Google Maps
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
