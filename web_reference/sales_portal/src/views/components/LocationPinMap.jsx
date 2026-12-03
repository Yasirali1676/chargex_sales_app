/**
 * LocationPinMap — drop / drag a shop pin on OpenStreetMap.
 *
 * Use-current-location uses the browser Geolocation API, then reverse-geocodes
 * via Nominatim so the street address can be filled. Place search (Nominatim)
 * moves the pin and map to the chosen result. Click or drag the pin to refine.
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Icon from './Icon';

const PAKISTAN_CENTER = [30.3753, 69.3451];
const COUNTRY_ZOOM = 6;
const STREET_ZOOM = 17;
const GEO_TIMEOUT_MS = 15000;
const SEARCH_DEBOUNCE_MS = 400;
const SEARCH_MIN_CHARS = 3;
const SEARCH_LIMIT = 6;
const REVERSE_GEOCODE_URL = 'https://nominatim.openstreetmap.org/reverse';
const SEARCH_GEOCODE_URL = 'https://nominatim.openstreetmap.org/search';

const PIN_ICON = L.divIcon({
  className: 'location-pin-marker',
  html: '<span class="location-pin-marker__glyph" aria-hidden="true"></span>',
  iconSize: [28, 40],
  iconAnchor: [14, 38],
  popupAnchor: [0, -32],
});

function toFiniteNumber(value) {
  if (value === '' || value == null) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function hasValidCoords(lat, lng) {
  const nextLat = toFiniteNumber(lat);
  const nextLng = toFiniteNumber(lng);
  if (nextLat == null || nextLng == null) return false;
  if (nextLat < -90 || nextLat > 90 || nextLng < -180 || nextLng > 180) return false;
  return true;
}

function formatNominatimAddress(data) {
  const a = data?.address || {};
  const street = [a.house_number, a.road || a.pedestrian || a.residential]
    .filter(Boolean)
    .join(' ')
    .trim();
  const locality = a.suburb || a.neighbourhood || a.quarter;
  const city = a.city || a.town || a.village || a.municipality;
  const composed = [street, locality, city].filter(Boolean).join(', ');
  return composed || data?.display_name || '';
}

function resultTypeLabel(hit) {
  const raw = String(hit?.type || hit?.class || '').replace(/_/g, ' ').trim();
  if (!raw) return 'Place';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

async function reverseGeocode(lat, lng, signal) {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(lat),
    lon: String(lng),
    zoom: '18',
    addressdetails: '1',
  });
  const response = await fetch(`${REVERSE_GEOCODE_URL}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return '';
  const data = await response.json();
  return formatNominatimAddress(data);
}

async function searchPlaces(query, { countryCode, signal, limit = SEARCH_LIMIT } = {}) {
  const q = String(query || '').trim();
  if (q.length < SEARCH_MIN_CHARS) return [];

  const params = new URLSearchParams({
    format: 'jsonv2',
    q,
    limit: String(limit),
    addressdetails: '1',
  });
  const code = String(countryCode || '').trim().toLowerCase();
  if (code && /^[a-z]{2}$/.test(code)) {
    params.set('countrycodes', code);
  }

  const response = await fetch(`${SEARCH_GEOCODE_URL}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return [];
  const data = await response.json();
  if (!Array.isArray(data)) return [];

  return data
    .map((hit) => {
      const lat = Number(hit?.lat);
      const lng = Number(hit?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const label = formatNominatimAddress(hit) || String(hit?.display_name || '').trim();
      if (!label) return null;
      return {
        id: String(hit?.place_id ?? `${lat},${lng},${label}`),
        lat,
        lng,
        label,
        displayName: String(hit?.display_name || label).trim(),
        typeLabel: resultTypeLabel(hit),
      };
    })
    .filter(Boolean);
}

const LocationPinMap = forwardRef(function LocationPinMap({
  lat,
  lng,
  placeFocus,
  onChange,
  onAddressResolved,
  onGeoPendingChange,
  disabled = false,
  hideToolbar = false,
  hideSearch = false,
  hideHint = false,
  countryCode = 'pk',
  searchPlaceholder = 'Search address, area, or landmark…',
  hint,
  ariaLabel = 'Location map',
  className = '',
}, ref) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onAddressRef = useRef(onAddressResolved);
  const disabledRef = useRef(disabled);
  const geocodeAbortRef = useRef(null);
  const searchAbortRef = useRef(null);
  const searchDebounceRef = useRef(null);
  const searchWrapRef = useRef(null);
  const listboxId = useId();

  const [geoPending, setGeoPending] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPending, setSearchPending] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onGeoPendingChange?.(geoPending);
  }, [geoPending, onGeoPendingChange]);

  useEffect(() => {
    onAddressRef.current = onAddressResolved;
  }, [onAddressResolved]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => () => {
    window.clearTimeout(searchDebounceRef.current);
    searchAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!searchOpen) return undefined;
    function onDocPointerDown(event) {
      if (!searchWrapRef.current?.contains(event.target)) {
        setSearchOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', onDocPointerDown);
    return () => document.removeEventListener('mousedown', onDocPointerDown);
  }, [searchOpen]);

  const emitPin = useCallback(async (nextLat, nextLng, { geocode = true, addressHint } = {}) => {
    onChangeRef.current?.({ lat: nextLat, lng: nextLng });
    if (addressHint && onAddressRef.current) {
      onAddressRef.current(addressHint);
    }
    if (!geocode || !onAddressRef.current) return;
    geocodeAbortRef.current?.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;
    try {
      const address = await reverseGeocode(nextLat, nextLng, controller.signal);
      if (address && !controller.signal.aborted) onAddressRef.current(address);
    } catch {
      /* Nominatim is best-effort — pin still stands */
    }
  }, []);

  const syncMarker = useCallback((nextLat, nextLng) => {
    const map = mapRef.current;
    if (!map) return;

    if (!hasValidCoords(nextLat, nextLng)) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    const latLng = L.latLng(nextLat, nextLng);
    if (markerRef.current) {
      markerRef.current.setLatLng(latLng);
    } else {
      const marker = L.marker(latLng, {
        icon: PIN_ICON,
        draggable: !disabledRef.current,
        autoPan: true,
        title: 'Shop location',
      });
      marker.on('dragend', () => {
        if (disabledRef.current) return;
        const pos = marker.getLatLng();
        emitPin(pos.lat, pos.lng);
      });
      marker.addTo(map);
      markerRef.current = marker;
    }
  }, [emitPin]);

  const applyPlace = useCallback((place) => {
    if (!place || disabledRef.current) return;
    const nextLat = place.lat;
    const nextLng = place.lng;
    const map = mapRef.current;
    if (map) {
      map.setView([nextLat, nextLng], STREET_ZOOM);
    }
    syncMarker(nextLat, nextLng);
    emitPin(nextLat, nextLng, {
      geocode: true,
      addressHint: place.label || place.displayName,
    });
    setSearchQuery(place.label || place.displayName || '');
    setSearchResults([]);
    setSearchOpen(false);
    setActiveIndex(-1);
    setSearchError(null);
    setGeoError(null);
  }, [emitPin, syncMarker]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return undefined;

    const startLat = toFiniteNumber(lat);
    const startLng = toFiniteNumber(lng);
    const hasPin = hasValidCoords(startLat, startLng);

    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
    }).setView(
      hasPin ? [startLat, startLng] : PAKISTAN_CENTER,
      hasPin ? STREET_ZOOM : COUNTRY_ZOOM,
    );

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    mapRef.current = map;
    if (hasPin) syncMarker(startLat, startLng);

    const onClick = (event) => {
      if (disabledRef.current) return;
      emitPin(event.latlng.lat, event.latlng.lng);
      map.setView(event.latlng, Math.max(map.getZoom(), STREET_ZOOM - 1));
    };
    map.on('click', onClick);

    const resizeId = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    return () => {
      window.clearTimeout(resizeId);
      geocodeAbortRef.current?.abort();
      map.off('click', onClick);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Mount once — lat/lng / disabled updates are handled by later effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map) return;
    if (marker) {
      if (disabled) marker.dragging?.disable();
      else marker.dragging?.enable();
    }
  }, [disabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !placeFocus) return;
    const nextLat = toFiniteNumber(placeFocus.lat);
    const nextLng = toFiniteNumber(placeFocus.lng);
    if (!hasValidCoords(nextLat, nextLng)) return;
    const zoom = toFiniteNumber(placeFocus.zoom) || STREET_ZOOM;
    syncMarker(nextLat, nextLng);
    map.setView([nextLat, nextLng], zoom);
  }, [placeFocus, syncMarker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextLat = toFiniteNumber(lat);
    const nextLng = toFiniteNumber(lng);
    if (!hasValidCoords(nextLat, nextLng)) {
      syncMarker(nextLat, nextLng);
      return;
    }
    if (
      placeFocus
      && Math.abs(Number(placeFocus.lat) - nextLat) < 1e-5
      && Math.abs(Number(placeFocus.lng) - nextLng) < 1e-5
    ) {
      syncMarker(nextLat, nextLng);
      return;
    }
    const current = markerRef.current?.getLatLng();
    if (
      current
      && Math.abs(current.lat - nextLat) < 1e-7
      && Math.abs(current.lng - nextLng) < 1e-7
    ) {
      return;
    }
    syncMarker(nextLat, nextLng);
    map.setView([nextLat, nextLng], Math.max(map.getZoom(), STREET_ZOOM - 1));
  }, [lat, lng, placeFocus, syncMarker]);

  function handleUseCurrentLocation() {
    if (disabled) return;
    if (!navigator.geolocation) {
      setGeoError('This browser does not support live location.');
      return;
    }
    setGeoError(null);
    setSearchError(null);
    setGeoPending(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = position.coords.latitude;
        const nextLng = position.coords.longitude;
        setGeoPending(false);
        const map = mapRef.current;
        if (map) {
          map.setView([nextLat, nextLng], STREET_ZOOM);
        }
        syncMarker(nextLat, nextLng);
        emitPin(nextLat, nextLng);
      },
      (err) => {
        setGeoPending(false);
        if (err?.code === 1) {
          setGeoError('Location permission denied. Allow location access or drop a pin on the map.');
          return;
        }
        if (err?.code === 3) {
          setGeoError('Live location timed out. Try again or drop a pin on the map.');
          return;
        }
        setGeoError('Could not read current location. Drop a pin on the map instead.');
      },
      {
        enableHighAccuracy: true,
        timeout: GEO_TIMEOUT_MS,
        maximumAge: 0,
      },
    );
  }

  function runPlaceSearch(rawQuery) {
    window.clearTimeout(searchDebounceRef.current);
    searchAbortRef.current?.abort();

    const q = String(rawQuery || '').trim();
    if (q.length < SEARCH_MIN_CHARS) {
      setSearchResults([]);
      setSearchPending(false);
      setSearchError(null);
      setActiveIndex(-1);
      setSearchOpen(q.length > 0);
      return;
    }

    setSearchPending(true);
    setSearchError(null);
    setSearchOpen(true);

    searchDebounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      try {
        const hits = await searchPlaces(q, {
          countryCode,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setSearchResults(hits);
        setActiveIndex(hits.length ? 0 : -1);
        setSearchPending(false);
        if (!hits.length) {
          setSearchError('No places found. Try a different address or landmark.');
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setSearchPending(false);
        setSearchResults([]);
        setActiveIndex(-1);
        setSearchError('Search failed. Check your connection and try again.');
      }
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleSearchChange(event) {
    if (disabled) return;
    const value = event.target.value;
    setSearchQuery(value);
    runPlaceSearch(value);
  }

  function clearSearch() {
    window.clearTimeout(searchDebounceRef.current);
    searchAbortRef.current?.abort();
    setSearchQuery('');
    setSearchResults([]);
    setSearchOpen(false);
    setSearchPending(false);
    setSearchError(null);
    setActiveIndex(-1);
  }

  function handleSearchKeyDown(event) {
    if (!searchOpen && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      if (String(searchQuery).trim().length >= SEARCH_MIN_CHARS) {
        setSearchOpen(true);
      }
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setSearchOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!searchOpen || !searchResults.length) {
      if (event.key === 'Enter') {
        event.preventDefault();
        runPlaceSearch(searchQuery);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const pick = searchResults[activeIndex] || searchResults[0];
      if (pick) applyPlace(pick);
    }
  }

  const useCurrentLocationRef = useRef(handleUseCurrentLocation);
  useCurrentLocationRef.current = handleUseCurrentLocation;
  useImperativeHandle(ref, () => ({
    useCurrentLocation: () => useCurrentLocationRef.current(),
  }), []);

  const pinSet = hasValidCoords(lat, lng);
  const defaultHint = disabled
    ? 'Location is locked from the existing profile.'
    : (pinSet
      ? 'Drag the pin or tap the map to fine-tune the position.'
      : 'Search for a place, use current location, or tap the map to drop a pin.');
  const hintText = String(hint || '').trim() || defaultHint;
  const showLocate = !hideToolbar;
  const showSearch = !hideSearch;
  const showControls = showLocate || showSearch || (!hideHint && hintText);
  const showSuggestions = searchOpen
    && (searchPending || searchResults.length > 0 || Boolean(searchError));
  // Keep search errors in the suggestion panel; surface geo errors under the map.
  const statusMessage = geoError;

  return (
    <div className={`location-pin-map ${className}`.trim()}>
      {showControls && (
        <div className="location-pin-map__controls">
          {showLocate && (
            <div className="location-pin-map__toolbar">
              <button
                type="button"
                className="btn-secondary text-sm min-h-[40px] px-4 whitespace-nowrap shrink-0"
                onClick={handleUseCurrentLocation}
                disabled={disabled || geoPending}
              >
                {geoPending ? 'Locating…' : 'Use current location'}
              </button>
              {!hideHint && !showSearch && (
                <p className="location-pin-map__hint">{hintText}</p>
              )}
            </div>
          )}

          {showSearch && (
            <div className="location-pin-map__search" ref={searchWrapRef}>
              <label className="sr-only" htmlFor={`${listboxId}-input`}>
                Search location
              </label>
              <div className="location-pin-map__search-field">
                <Icon
                  name="search"
                  className="location-pin-map__search-icon w-4 h-4"
                  aria-hidden
                />
                <input
                  id={`${listboxId}-input`}
                  type="search"
                  className="input location-pin-map__search-input"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  onFocus={() => {
                    if (
                      String(searchQuery).trim().length >= SEARCH_MIN_CHARS
                      || searchResults.length
                      || searchError
                    ) {
                      setSearchOpen(true);
                    }
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder}
                  disabled={disabled}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  role="combobox"
                  aria-expanded={showSuggestions}
                  aria-controls={listboxId}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    activeIndex >= 0 && searchResults[activeIndex]
                      ? `${listboxId}-opt-${activeIndex}`
                      : undefined
                  }
                />
                {searchPending && (
                  <span className="location-pin-map__search-status" aria-live="polite">
                    Searching…
                  </span>
                )}
                {!searchPending && searchQuery && !disabled && (
                  <button
                    type="button"
                    className="location-pin-map__search-clear"
                    onClick={clearSearch}
                    aria-label="Clear location search"
                  >
                    <Icon name="x" className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {showSuggestions && (
                <ul
                  id={listboxId}
                  className="location-pin-map__search-menu"
                  role="listbox"
                  aria-label="Location suggestions"
                >
                  {searchPending && !searchResults.length && (
                    <li className="location-pin-map__search-empty" role="presentation">
                      Looking up places…
                    </li>
                  )}
                  {!searchPending && searchError && !searchResults.length && (
                    <li className="location-pin-map__search-empty" role="presentation">
                      {searchError}
                    </li>
                  )}
                  {searchResults.map((hit, index) => (
                    <li
                      key={hit.id}
                      id={`${listboxId}-opt-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      className={
                        `location-pin-map__search-option${
                          index === activeIndex ? ' location-pin-map__search-option--active' : ''
                        }`
                      }
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        applyPlace(hit);
                      }}
                    >
                      <span className="location-pin-map__search-option-title">{hit.label}</span>
                      <span className="location-pin-map__search-option-meta">
                        {hit.typeLabel}
                        {hit.displayName && hit.displayName !== hit.label
                          ? ` · ${hit.displayName}`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {!hideHint && (showSearch || !showLocate) && (
            <p className="location-pin-map__hint">{hintText}</p>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        className={`location-pin-map__canvas${disabled ? ' location-pin-map__canvas--locked' : ''}`}
        role="application"
        aria-label={ariaLabel}
      />
      {statusMessage && (
        <p className="location-pin-map__error" role="alert">{statusMessage}</p>
      )}
    </div>
  );
});

export default LocationPinMap;
