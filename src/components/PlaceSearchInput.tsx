import React, { useCallback, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';

export interface SelectedPlaceValue {
  label: string;
  location: { lat: number; lng: number } | null;
}

interface PlaceSearchInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  onSelectPlace: (place: SelectedPlaceValue) => void;
  rightAction?: React.ReactNode;
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  id,
  label,
  placeholder,
  value,
  onChangeText,
  onSelectPlace,
  rightAction,
}) => {
  const placesLib = useMapsLibrary('places');
  const [isOpen, setIsOpen] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(isOpen ? value : '', 'es');

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const predictionText = suggestion.placePrediction.text.text;
      const place = suggestion.placePrediction.toPlace();
      setFetchError(null);
      setIsOpen(false);
      onChangeText(predictionText);

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location
          ? { lat: place.location.lat(), lng: place.location.lng() }
          : null;
        const labelText =
          place.displayName && place.formattedAddress
            ? `${place.displayName}, ${place.formattedAddress}`
            : place.formattedAddress || predictionText;

        onChangeText(labelText);
        onSelectPlace({ label: labelText, location: loc });
        resetSession();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setFetchError('No se pudo obtener la ubicación exacta. Se usará el texto introducido.');
        onSelectPlace({ label: predictionText, location: null });
        resetSession();
      }
    },
    [placesLib, onChangeText, onSelectPlace, resetSession]
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-medium text-[#344054]">
          {label}
        </label>
        {rightAction}
      </div>

      <div className="relative flex items-center">
        <MapPin className="w-4 h-4 text-[#98A2B3] absolute left-3 pointer-events-none" />
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 180);
          }}
          onChange={(e) => {
            onChangeText(e.target.value);
            setIsOpen(true);
            setFetchError(null);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full h-10 pl-9 pr-9 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111318] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#FF6900] focus:ring-2 focus:ring-[#FF6900]/15 transition-colors"
        />
        {isLoading ? (
          <Loader2 className="w-4 h-4 text-[#98A2B3] animate-spin absolute right-3" />
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              onChangeText('');
              onSelectPlace({ label: '', location: null });
              resetSession();
            }}
            aria-label={`Limpiar ${label}`}
            className="absolute right-2.5 p-1 text-[#98A2B3] hover:text-[#344054] rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {isOpen && (suggestions.length > 0 || error) && (
        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#E4E7EC] rounded-xl shadow-lg overflow-hidden">
          {error ? (
            <div className="px-3.5 py-2.5 text-xs text-[#B42318] flex items-center justify-between gap-2">
              <span>Error al buscar direcciones.</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={retry}
                className="font-medium underline cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F2F4F7] max-h-56 overflow-y-auto">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        void handleSelect(suggestion);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-sm text-[#1D2939] hover:bg-[#F9FAFB] transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[#98A2B3] shrink-0 mt-0.5" />
                      <span className="truncate">{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {fetchError && (
        <p className="mt-1 text-xs text-[#B54708]">{fetchError}</p>
      )}
    </div>
  );
};
