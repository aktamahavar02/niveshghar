/**
 * Tailwind 3, because NativeWind 4 needs it. The web app is on Tailwind 4; class names mostly carry over, but this
 * config is separate. Colors match the web app's neutral theme; dark mode follows the phone's setting.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // GujRERA project types, same as the web map.
        residential: "#2563eb",
        mixed: "#9333ea",
        commercial: "#ea580c",
        plotted: "#16a34a",
      },
    },
  },
  plugins: [],
};
