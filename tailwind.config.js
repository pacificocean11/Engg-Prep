/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./index.html",
    "./app.js",
    "./js/courses.js",
    "./js/tv-hub.js",
    "./js/fe-simulator.js",
    "./js/global-search.js",
    "./js/onboarding.js",
    "./js/achievements.js",
    "./js/quota.js",
    "./js/theorems_data/*.js"
  ],
  theme: {
    extend: {
      colors: {
        primary: "#be0055",
        "background-light": "#f8f9fa",
        "background-dark": "#0f172a",
        secondary: "#f59e0b",
        "on-surface": "#0f172a",
        "outline": "#64748b",
        "surface-container-lowest": "#ffffff"
      },
      fontFamily: {
        "display-lg": ["Lexend", "sans-serif"],
        "body-sm": ["Lexend", "sans-serif"],
        "label-caps": ["Lexend", "sans-serif"],
        "body-base": ["Lexend", "sans-serif"],
        "headline-md": ["Lexend", "sans-serif"],
        "title-sm": ["Lexend", "sans-serif"]
      },
      borderRadius: {
        DEFAULT: "1rem"
      }
    }
  },
  plugins: [
    require("@tailwindcss/forms")
  ]
};
