import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { LANGUAGES, pickLanguage, STORAGE_KEY } from "./languages";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import kn from "./locales/kn.json";

function startingLanguage() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked. The browser language is used instead.
  }
  const browser = typeof navigator === "undefined" ? [] : navigator.languages;
  return pickLanguage(stored, browser);
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, kn: { translation: kn }, hi: { translation: hi } },
  lng: startingLanguage(),
  fallbackLng: "en",
  supportedLngs: LANGUAGES.map((l) => l.code),
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

function syncDocument(language: string) {
  document.documentElement.lang = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not saving the choice is harmless.
  }
}

i18n.on("languageChanged", syncDocument);
syncDocument(i18n.language);

export default i18n;
