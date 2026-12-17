
import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudRain,
  CloudSnow,
  Sun,
  CloudSun,
  Droplets,
  MapPin,
} from 'lucide-react';

const DEFAULT = {
  lat: 37.5665,
  lon: 126.978,
  name: 'Seoul',
};

function weatherIcon(code) {
  if (code === 0) return Sun;
  if (code >= 1 && code <= 3) return CloudSun;
  if (code >= 45 && code <= 48) return Cloud;
  if (code >= 51 && code <= 67) return CloudRain;
  if (code >= 71 && code <= 77) return CloudSnow;
  if (code >= 80 && code <= 82) return CloudRain;
  if (code >= 85 && code <= 86) return CloudSnow;
  if (code >= 95) return CloudRain;
  return Cloud;
}

function weatherLabel(code) {
  if (code === 0) return '맑음';
  if (code >= 1 && code <= 3) return '구름 조금';
  if (code >= 45 && code <= 48) return '안개';
  if (code >= 51 && code <= 67) return '비';
  if (code >= 71 && code <= 77) return '눈';
  if (code >= 80 && code <= 82) return '소나기';
  if (code >= 85 && code <= 86) return '눈 소나기';
  if (code >= 95) return '뇌우';
  return '날씨 정보';
}

export default function WeatherWidget() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchWeather = async (location) => {
      try {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&timezone=auto`
        );

        if (!response.ok) {
          throw new Error('날씨 정보를 불러오지 못했습니다.');
        }

        const result = await response.json();

        if (cancelled) return;

        setWeather({
          name: location.name,
          temperature: Math.round(result.current.temperature_2m),
          code: result.current.weather_code,
          humidity: result.current.relative_humidity_2m,
        });
      } catch (error) {
        console.error('Weather fetch error:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather({
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            name: '현재 위치',
          });
        },
        () => {
          fetchWeather(DEFAULT);
        },
        {
          timeout: 5000,
          maximumAge: 600000,
        }
      );
    } else {
      fetchWeather(DEFAULT);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-8 items-center gap-2 text-xs text-muted">
        <Cloud size={15} />
        <span>날씨 불러오는 중...</span>
      </div>
    );
  }

  if (!weather) {
    return null;
  }

  const WeatherIcon = weatherIcon(weather.code);

  return (
    <div className="flex min-h-8 w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line-soft bg-surface px-3 py-1.5">
      <div className="flex items-center gap-2">
        <WeatherIcon
          size={18}
          className="shrink-0 text-ink"
          strokeWidth={1.8}
        />

        <span className="text-sm font-bold tabular-nums text-ink">
          {weather.temperature}°
        </span>

        <span className="text-xs font-medium text-muted">
          {weatherLabel(weather.code)}
        </span>
      </div>

      <span className="h-3.5 w-px bg-line" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        <Droplets size={13} className="shrink-0 text-blue-400" />
        <span className="text-xs tabular-nums text-muted">
          {weather.humidity}%
        </span>
      </div>

      <span className="h-3.5 w-px bg-line" aria-hidden="true" />

      <div className="flex items-center gap-1">
        <MapPin size={12} className="shrink-0 text-muted" />
        <span className="whitespace-nowrap text-xs text-muted">
          {weather.name}
        </span>
      </div>
    </div>
  );
}
