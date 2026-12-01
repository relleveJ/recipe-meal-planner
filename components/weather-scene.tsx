"use client";

import { Cloud, CloudRain, CloudSun, Sun, Snowflake } from "lucide-react";

type WeatherSceneProps = {
  temperatureC: number;
  rainChancePercent: number;
  size?: "sm" | "md";
};

type ConditionKind = "rainy" | "cloudy" | "cool" | "sunny";

export function getWeatherCondition(temperatureC: number, rainChancePercent: number): {
  kind: ConditionKind;
  label: string;
} {
  if (rainChancePercent >= 50) {
    return { kind: "rainy", label: "Rainy" };
  }
  if (rainChancePercent >= 25) {
    return { kind: "cloudy", label: "Partly Cloudy" };
  }
  if (temperatureC < 18) {
    return { kind: "cool", label: "Cool & Crisp" };
  }
  return { kind: "sunny", label: temperatureC >= 28 ? "Warm & Sunny" : "Sunny" };
}

/**
 * Compact animated weather icon pill built strictly with Tailwind CSS and Lucide React.
 */
export function WeatherScene({
  temperatureC,
  rainChancePercent,
  size = "md",
}: WeatherSceneProps) {
  const { kind, label } = getWeatherCondition(temperatureC, rainChancePercent);
  const isSm = size === "sm";
  const boxSize = isSm ? "size-9 rounded-lg" : "size-12 rounded-xl";
  const iconSize = isSm ? "size-4.5" : "size-6";

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        aria-hidden="true"
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border ${boxSize} ${
          kind === "rainy"
            ? "border-blue-500/30 bg-blue-500/10 text-blue-500"
            : kind === "cloudy"
              ? "border-sky-500/30 bg-sky-500/10 text-sky-500"
              : kind === "cool"
                ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-500"
                : "border-amber-500/30 bg-amber-500/10 text-amber-500"
        }`}
      >
        {kind === "rainy" && (
          <>
            <CloudRain className={`${iconSize} relative z-10 -translate-y-0.5 animate-weather-drift`} />
            <span
              className="animate-rain-drop absolute bottom-1.5 left-1/4 h-1.5 w-0.5 rounded-full bg-blue-400"
              style={{ animationDelay: "0s" }}
            />
            <span
              className="animate-rain-drop absolute bottom-1.5 left-1/2 h-1.5 w-0.5 rounded-full bg-blue-400"
              style={{ animationDelay: "0.4s" }}
            />
            <span
              className="animate-rain-drop absolute bottom-1.5 right-1/4 h-1.5 w-0.5 rounded-full bg-blue-400"
              style={{ animationDelay: "0.8s" }}
            />
          </>
        )}

        {kind === "cloudy" && (
          <div className="relative flex items-center justify-center">
            <CloudSun className={`${iconSize} animate-weather-drift`} />
          </div>
        )}

        {kind === "cool" && (
          <div className="relative flex items-center justify-center">
            <Cloud className={`${iconSize} animate-weather-drift`} />
            <Snowflake
              className={`absolute bottom-1 right-1 ${isSm ? "size-2.5" : "size-3"} text-cyan-400 animate-pulse`}
            />
          </div>
        )}

        {kind === "sunny" && (
          <div className="relative flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-amber-400/20 blur-xs animate-pulse" />
            <Sun className={`${iconSize} relative z-10 animate-sun-spin`} />
          </div>
        )}
      </div>

      {!isSm && (
        <div className="leading-tight">
          <p className="text-xs font-semibold text-foreground">{label}</p>
          <p className="text-[11px] text-muted-foreground">Live forecast</p>
        </div>
      )}
    </div>
  );
}
