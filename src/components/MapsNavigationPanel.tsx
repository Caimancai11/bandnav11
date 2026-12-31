import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeftRight,
  Bike,
  Car,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Loader2,
  Navigation,
  Pause,
  Play,
  Radio,
  Send,
} from 'lucide-react';
import {
  ActiveRouteData,
  RouteStepData,
  TravelModeKey,
} from '../types/band';
import {
  formatDistanceEs,
  formatDurationEs,
  getManeuverLabelEs,
} from '../services/bleBandService';
import { ManeuverIcon } from './ManeuverIcon';
import { PlaceSearchInput, SelectedPlaceValue } from './PlaceSearchInput';

interface MapsNavigationPanelProps {
  route: ActiveRouteData | null;
  onRouteComputed: (route: ActiveRouteData | null) => void;
  currentStepIndex: number;
  onSelectStep: (index: number, dispatchToBand?: boolean) => void;
  isNavigating: boolean;
  onToggleNavigation: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  isGpsTracking: boolean;
  onToggleGpsTracking: () => void;
  gpsLocation: { lat: number; lng: number } | null;
  gpsError: string | null;
  onSendCurrentStepToBand: () => void;
}

interface ComputeRequestPayload {
  id: number;
  origin: string | google.maps.LatLngLiteral;
  originLabel: string;
  destination: string | google.maps.LatLngLiteral;
  destinationLabel: string;
  travelMode: TravelModeKey;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('Quota')
  );
}

function toLatLngLiteral(
  loc: google.maps.routes.DirectionalLocation | null | undefined
): { lat: number; lng: number } | null {
  if (!loc) return null;
  const lat = typeof loc.lat === 'number' ? loc.lat : Number(loc.lat);
  const lng = typeof loc.lng === 'number' ? loc.lng : Number(loc.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return { lat, lng };
}

interface RouteControllerProps {
  requestPayload: ComputeRequestPayload | null;
  activeStepLocation: { lat: number; lng: number } | null;
  onStartLoading: () => void;
  onRouteReady: (route: ActiveRouteData) => void;
  onRouteError: (message: string) => void;
}

const RouteController: React.FC<RouteControllerProps> = ({
  requestPayload,
  activeStepLocation,
  onStartLoading,
  onRouteReady,
  onRouteError,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastRequestIdRef = useRef<number | null>(null);
  const callbacksRef = useRef({ onStartLoading, onRouteReady, onRouteError });

  useEffect(() => {
    callbacksRef.current = { onStartLoading, onRouteReady, onRouteError };
  });

  const requestId = requestPayload?.id ?? null;

  useEffect(() => {
    if (!requestPayload || requestId === null || !map || !routesLib) return;
    if (lastRequestIdRef.current === requestId) return;
    lastRequestIdRef.current = requestId;

    let cancelled = false;
    callbacksRef.current.onStartLoading();

    // Clear previous polylines before requesting new route
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: requestPayload.origin,
      destination: requestPayload.destination,
      travelMode: requestPayload.travelMode as google.maps.TravelModeString,
      language: 'es',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        if (!routes || routes.length === 0) {
          callbacksRef.current.onRouteError(
            'No se encontró ninguna ruta disponible para ese trayecto y modo de transporte.'
          );
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#FF6900',
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        const extractedSteps: RouteStepData[] = [];
        const legs = primaryRoute.legs ?? [];
        let runningIndex = 0;

        legs.forEach((leg) => {
          (leg.steps ?? []).forEach((step) => {
            const maneuver = step.maneuver || (runningIndex === 0 ? 'DEPART' : 'STRAIGHT');
            const distMeters = step.distanceMeters ?? 0;
            const durationSec = Math.round((step.staticDurationMillis ?? 0) / 1000);
            const rawInstruction =
              step.instructions?.replace(/\s+/g, ' ').trim() ||
              getManeuverLabelEs(maneuver);

            extractedSteps.push({
              id: `step-${runningIndex}`,
              index: runningIndex,
              maneuver,
              instruction: rawInstruction,
              distanceMeters: distMeters,
              distanceText: step.localizedValues?.distance || formatDistanceEs(distMeters),
              durationSeconds: durationSec,
              startLatLng: toLatLngLiteral(step.startLocation),
              endLatLng: toLatLngLiteral(step.endLocation),
            });
            runningIndex += 1;
          });
        });

        // Append clear arrival step for the Smart Band screen
        const lastLeg = legs[legs.length - 1];
        const destinationEnd = toLatLngLiteral(lastLeg?.endLocation);
        extractedSteps.push({
          id: `step-${runningIndex}`,
          index: runningIndex,
          maneuver: 'DESTINATION',
          instruction: `Destino alcanzado: ${requestPayload.destinationLabel}`,
          distanceMeters: 0,
          distanceText: '0 m',
          durationSeconds: 0,
          startLatLng: destinationEnd,
          endLatLng: destinationEnd,
        });

        const totalDistanceMeters =
          primaryRoute.distanceMeters ??
          extractedSteps.reduce((acc, s) => acc + s.distanceMeters, 0);
        const totalDurationSeconds = Math.round(
          (primaryRoute.durationMillis ?? 0) / 1000
        );

        callbacksRef.current.onRouteReady({
          originLabel: requestPayload.originLabel,
          destinationLabel: requestPayload.destinationLabel,
          travelMode: requestPayload.travelMode,
          totalDistanceMeters,
          totalDurationSeconds,
          steps: extractedSteps,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error al calcular ruta:', err);
        callbacksRef.current.onRouteError(
          'No se pudo calcular la ruta. Comprueba las direcciones o el modo de transporte seleccionado.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [requestId, requestPayload, map, routesLib]);

  // Pan smoothly to active maneuver step when user clicks a turn
  const stepLat = activeStepLocation?.lat ?? null;
  const stepLng = activeStepLocation?.lng ?? null;

  useEffect(() => {
    if (!map || stepLat === null || stepLng === null) return;
    map.panTo({ lat: stepLat, lng: stepLng });
  }, [map, stepLat, stepLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

const TRAVEL_MODES: Array<{
  id: TravelModeKey;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'DRIVING', label: 'Coche', icon: Car },
  { id: 'WALKING', label: 'A pie', icon: Footprints },
  { id: 'BICYCLING', label: 'Bici', icon: Bike },
  { id: 'TWO_WHEELER', label: 'Moto', icon: Navigation },
];

export const MapsNavigationPanel: React.FC<MapsNavigationPanelProps> = ({
  route,
  onRouteComputed,
  currentStepIndex,
  onSelectStep,
  isNavigating,
  onToggleNavigation,
  isSimulating,
  onToggleSimulation,
  isGpsTracking,
  onToggleGpsTracking,
  gpsLocation,
  gpsError,
  onSendCurrentStepToBand,
}) => {
  const [originText, setOriginText] = useState('');
  const [originPlace, setOriginPlace] = useState<SelectedPlaceValue | null>(null);
  const [destinationText, setDestinationText] = useState('');
  const [destinationPlace, setDestinationPlace] = useState<SelectedPlaceValue | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [requestPayload, setRequestPayload] = useState<ComputeRequestPayload | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isLocatingOrigin, setIsLocatingOrigin] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocError('Tu navegador no admite geolocalización GPS.');
      return;
    }
    setIsLocatingOrigin(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const label = `Mi ubicación (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
        setOriginText(label);
        setOriginPlace({ label, location: coords });
        setIsLocatingOrigin(false);
      },
      () => {
        setLocError('No se concedió permiso de ubicación. Escribe tu punto de partida.');
        setIsLocatingOrigin(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const handleSwapEndpoints = useCallback(() => {
    const prevOriginText = originText;
    const prevOriginPlace = originPlace;
    setOriginText(destinationText);
    setOriginPlace(destinationPlace);
    setDestinationText(prevOriginText);
    setDestinationPlace(prevOriginPlace);
  }, [originText, originPlace, destinationText, destinationPlace]);

  const handleComputeRoute = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const origTrimmed = originText.trim();
      const destTrimmed = destinationText.trim();
      if (!origTrimmed || !destTrimmed) {
        setRouteError('Introduce un origen y un destino para calcular las indicaciones.');
        return;
      }

      setRouteError(null);
      setRequestPayload({
        id: Date.now(),
        origin: originPlace?.location ?? origTrimmed,
        originLabel: originPlace?.label || origTrimmed,
        destination: destinationPlace?.location ?? destTrimmed,
        destinationLabel: destinationPlace?.label || destTrimmed,
        travelMode,
      });
    },
    [originText, originPlace, destinationText, destinationPlace, travelMode]
  );

  const handleStartLoading = useCallback(() => {
    setIsComputing(true);
    setRouteError(null);
  }, []);

  const handleRouteReady = useCallback(
    (computed: ActiveRouteData) => {
      setIsComputing(false);
      setRouteError(null);
      onRouteComputed(computed);
    },
    [onRouteComputed]
  );

  const handleRouteError = useCallback(
    (msg: string) => {
      setIsComputing(false);
      setRouteError(msg);
      onRouteComputed(null);
    },
    [onRouteComputed]
  );

  const activeStep = route?.steps[currentStepIndex] ?? null;
  const originMarkerPos = route?.steps[0]?.startLatLng ?? null;
  const destMarkerPos =
    route && route.steps.length > 0
      ? route.steps[route.steps.length - 1].endLatLng
      : null;

  return (
    <div className="space-y-6">
      {/* Route Planner Header & Form */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-[#111318] tracking-tight text-balance">
              Indicaciones de Google Maps para tu pulsera
            </h1>
            <p className="text-sm text-[#667085] mt-1">
              Planifica un trayecto real y proyecta cada giro en la pantalla AMOLED de tu Xiaomi Smart Band 11.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-xl self-start sm:self-auto"
            role="group"
            aria-label="Modo de transporte"
          >
            {TRAVEL_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = travelMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTravelMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#667085] hover:text-[#111318]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleComputeRoute} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            <PlaceSearchInput
              id="route-origin"
              label="Origen"
              placeholder="Ej. Puerta del Sol, Madrid"
              value={originText}
              onChangeText={(txt) => {
                setOriginText(txt);
                setOriginPlace(null);
              }}
              onSelectPlace={setOriginPlace}
              rightAction={
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocatingOrigin}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#FF6900] hover:text-[#E05C00] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLocatingOrigin ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Compass className="w-3 h-3" />
                  )}
                  Usar mi GPS
                </button>
              }
            />

            <button
              type="button"
              onClick={handleSwapEndpoints}
              aria-label="Intercambiar origen y destino"
              className="h-10 w-10 hidden md:inline-flex items-center justify-center rounded-lg border border-[#D0D5DD] text-[#475467] hover:bg-[#F9FAFB] hover:text-[#111318] transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <PlaceSearchInput
              id="route-destination"
              label="Destino"
              placeholder="Ej. Estación de Atocha, Madrid"
              value={destinationText}
              onChangeText={(txt) => {
                setDestinationText(txt);
                setDestinationPlace(null);
              }}
              onSelectPlace={setDestinationPlace}
            />
          </div>

          {(locError || routeError || gpsError) && (
            <div
              role="alert"
              className="text-xs text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-lg px-3.5 py-2.5"
            >
              {routeError || gpsError || locError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#667085]">
              Rutas calculadas con Google Maps Routes API · Señales hápticas adaptadas a cada giro
            </p>
            <button
              type="submit"
              disabled={isComputing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#FF6900] hover:bg-[#E05C00] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isComputing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Calculando ruta...
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  Calcular ruta
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Interactive Google Map Canvas */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="h-[360px] lg:h-[400px] w-full relative">
          <GoogleMap
            defaultCenter={{ lat: 40.4168, lng: -3.7038 }}
            defaultZoom={13}
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            fullscreenControl={false}
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <RouteController
              requestPayload={requestPayload}
              activeStepLocation={activeStep?.startLatLng ?? null}
              onStartLoading={handleStartLoading}
              onRouteReady={handleRouteReady}
              onRouteError={handleRouteError}
            />

            {originMarkerPos && (
              <AdvancedMarker position={originMarkerPos} title="Origen">
                <Pin background="#111318" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}

            {destMarkerPos && (
              <AdvancedMarker position={destMarkerPos} title="Destino">
                <Pin background="#FF6900" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}

            {activeStep?.startLatLng && (
              <AdvancedMarker position={activeStep.startLatLng} title="Giro actual">
                <div className="w-4 h-4 rounded-full bg-[#16A34A] border-2 border-white shadow-md" />
              </AdvancedMarker>
            )}

            {gpsLocation && (
              <AdvancedMarker position={gpsLocation} title="Tu posición GPS">
                <div className="w-4 h-4 rounded-full bg-[#2563EB] border-2 border-white shadow-md" />
              </AdvancedMarker>
            )}
          </GoogleMap>
        </div>

        {/* Active Guidance Controls Bar */}
        {route && (
          <div className="p-5 border-t border-[#EAECF0] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#111318] flex items-center gap-2 flex-wrap">
                  <span>{formatDurationEs(route.totalDurationSeconds)}</span>
                  <span className="text-[#98A2B3]" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDistanceEs(route.totalDistanceMeters)}
                  </span>
                  <span className="text-[#98A2B3]" aria-hidden="true">·</span>
                  <span className="text-[#667085] font-normal tabular-nums">
                    Paso {currentStepIndex + 1} de {route.steps.length}
                  </span>
                </div>
                <p className="text-xs text-[#667085] mt-0.5 truncate max-w-xl">
                  {route.originLabel} → {route.destinationLabel}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleNavigation}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isNavigating
                      ? 'bg-[#111318] text-white hover:bg-[#292D36]'
                      : 'bg-[#FF6900] text-white hover:bg-[#E05C00]'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {isNavigating ? 'Detener guía' : 'Iniciar guía en pulsera'}
                </button>

                <button
                  type="button"
                  onClick={onToggleSimulation}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSimulating
                      ? 'border-[#FF6900] bg-[#FFF4ED] text-[#C44D00]'
                      : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {isSimulating ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pausar recorrido
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Simular avance
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleGpsTracking}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isGpsTracking
                      ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {isGpsTracking ? 'GPS activo' : 'Seguir con GPS'}
                </button>
              </div>
            </div>

            {/* Stepper + Instant Dispatch */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F2F4F7]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentStepIndex <= 0}
                  onClick={() => onSelectStep(currentStepIndex - 1, true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#344054] bg-[#F2F4F7] hover:bg-[#E4E7EC] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={currentStepIndex >= route.steps.length - 1}
                  onClick={() => onSelectStep(currentStepIndex + 1, true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#344054] bg-[#F2F4F7] hover:bg-[#E4E7EC] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Siguiente giro
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onSendCurrentStepToBand}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Reenviar paso a la pulsera
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Step-by-Step Itinerary List */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EAECF0] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111318]">
            Maniobras paso a paso
          </h2>
          {route && (
            <span className="text-xs text-[#667085] font-mono tabular-nums">
              {route.steps.length} indicaciones
            </span>
          )}
        </div>

        {route ? (
          <ul className="divide-y divide-[#F2F4F7] max-h-[340px] overflow-y-auto">
            {route.steps.map((step, idx) => {
              const isCurrent = idx === currentStepIndex;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStep(idx, true)}
                    className={`w-full text-left px-6 py-3.5 flex items-center gap-4 transition-colors cursor-pointer ${
                      isCurrent ? 'bg-[#FFF7F2]' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-[#FF6900] text-white'
                          : 'bg-[#F2F4F7] text-[#344054]'
                      }`}
                    >
                      <ManeuverIcon maneuver={step.maneuver} size={20} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm leading-snug ${
                          isCurrent
                            ? 'font-semibold text-[#111318]'
                            : 'font-medium text-[#1D2939]'
                        }`}
                      >
                        {step.instruction}
                      </p>
                      <div className="text-xs text-[#667085] mt-0.5 flex items-center gap-1.5 font-mono tabular-nums">
                        <span>{getManeuverLabelEs(step.maneuver)}</span>
                        {step.durationSeconds > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatDurationEs(step.durationSeconds)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono tabular-nums font-medium text-[#111318]">
                        {step.distanceText}
                      </div>
                      {isCurrent && (
                        <div className="text-[11px] font-medium text-[#FF6900] mt-0.5">
                          En pantalla
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#344054]">
              Aún no hay ninguna ruta activa
            </p>
            <p className="text-xs text-[#667085] mt-1 max-w-md mx-auto">
              Escribe un origen y un destino arriba para obtener todas las indicaciones de Google Maps listas para tu Xiaomi Smart Band 11.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
