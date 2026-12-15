import { useCallback, useEffect, useRef, useState } from "react";
import { HashRouter, NavLink, Link, Route, Routes, useLocation } from "react-router-dom";
import messages from "../shared/generated/web/ui.json";
import { browserDefaultPersonal, recordOpened, watchPersonal, updatePersonal, type Personal, type PersonalStore } from "./personal";
import { NavigationContinuity } from "./navigation";
import { ListPreview } from "./ListPreview";
import { Lists } from "./Lists";
import { Lyrics, ReferenceFavorites } from "./Lyrics";
import { HistoryControls, RecentHistory } from "./RecentHistory";
import { Learning } from "./Learning";
import { ReadingPreferences, type ReadingPreferencesProps } from "./ReadingPreferences";
import { PersonalBackup } from "./PersonalBackup";
import { FirstUse } from "./FirstUse";
import { useAppShell } from "./app-shell";
import type { LyricLibrary } from "./lyric-publication";
import type { PersonalReference } from "./list-transfer-types";
import { toggleFavorite } from "./personal-model";
import styles from "./App.module.css";

type Labels = typeof messages.en;
function ShellNotices({ labels, shell }: { labels: Labels; shell: ReturnType<typeof useAppShell> }) {
  return <>
    {shell.updateAvailable && <aside className={styles.notice} role="status">{labels.appUpdateAvailable}</aside>}
    {shell.unsupported && <p role="status">{labels.appShellUnsupported}</p>}
    {shell.error && <section role="alert" className={styles.error}><h2>{labels.appShellFailed}</h2>
      <p>{shell.error}</p><button onClick={shell.retry}>{labels.retry}</button></section>}
  </>;
}
function ListRoute({ labels, personal, lyrics }: {
  labels: Labels; personal?: PersonalStore; lyrics?: LyricLibrary;
}) {
  const location = useLocation();
  const link = new URL(__WEB_CONFIG__.listLinkPath, __WEB_CONFIG__.canonicalBaseUrl).href +
    "#" + location.pathname + location.search + location.hash;
  return <section className={styles.reader}><ListPreview labels={labels} personal={personal} lyrics={lyrics} initialLink={link} /></section>;
}
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);

function ListsSession({ labels, personal, lyrics, onLyrics, opened, change }: {
  labels: Labels; personal: PersonalStore; lyrics?: LyricLibrary;
  onLyrics: (library: LyricLibrary) => void;
  opened: (reference: PersonalReference, epoch: string | undefined) => void;
  change: ReadingPreferencesProps["change"];
}) {
  const location = useLocation();
  const state: unknown = location.state;
  const fromLists = state && typeof state === "object" && "browseFrom" in state && state.browseFrom === "/lists";
  if (location.pathname !== "/lists" && !(/^\/lyrics\//u.test(location.pathname) && fromLists)) return null;
  return <div hidden={location.pathname !== "/lists"}><Lists labels={labels} personal={personal}
    lyrics={lyrics} onLyrics={onLyrics} opened={opened} change={change} /></div>;
}

export default function App() {
  const shell = useAppShell();
  const [lyrics, setLyrics] = useState<LyricLibrary>();
  const [personalReady, setPersonalReady] = useState(false);
  const [store, setStore] = useState<PersonalStore>();
  const observedEpoch = useRef<string | undefined>(undefined);
  const [personal, setPersonal] = useState<Personal>(browserDefaultPersonal);
  const [deviceDark, setDeviceDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const labels = messages[personal.language];
  const opened = useCallback((reference: PersonalReference, epoch: string | undefined) => {
    void recordOpened(reference, epoch).catch(reason => setError(errorText(reason)));
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const changed = () => setDeviceDark(media.matches);
    changed(); media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setPersonalReady(false);
    setStore(undefined);
    observedEpoch.current = undefined;
    const failed = (reason: unknown) => {
      if (!controller.signal.aborted) setError(current => [current, errorText(reason)].filter(Boolean).join("\n"));
    };
    const stop = watchPersonal(state => {
      if (!controller.signal.aborted) {
        observedEpoch.current = state.control.epoch;
        setStore(state);
        setPersonal(state.personal ?? browserDefaultPersonal());
        setPersonalReady(true);
      }
    }, reason => { observedEpoch.current = undefined; setPersonalReady(false); setStore(undefined); failed(reason); });
    return () => { controller.abort(); stop(); };
  }, [attempt]);
  useEffect(() => {
    const root = document.documentElement;
    root.lang = personal.language;
    document.title = labels.appName;
    root.style.setProperty("--font", __WEB_CONFIG__.fontFamily);
    const theme = personal.theme === "device" ? deviceDark ? "dark" : "light" : personal.theme;
    root.dataset.theme = theme;
    root.style.colorScheme = theme === "dark" ? "dark" : "light";
    for (const [name, value] of Object.entries(__WEB_CONFIG__.themes[theme])) root.style.setProperty(`--${name}`, value);
    let themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeColor) {
      themeColor = document.createElement("meta");
      themeColor.name = "theme-color";
      document.head.append(themeColor);
    }
    themeColor.content = __WEB_CONFIG__.themes[theme].accent;
    root.style.setProperty("--reader-line-height", String(__WEB_CONFIG__.readerLineHeights[personal.density]));
    for (const [name, value] of Object.entries({ space: __WEB_CONFIG__.space, "reader-font": personal.fontSize,
      "content-width": __WEB_CONFIG__.contentWidth, "reader-width": __WEB_CONFIG__.readerWidth })) root.style.setProperty(`--${name}`, `${value}px`);
  }, [personal.language, personal.theme, personal.fontSize, personal.density, deviceDark]);
  async function change(mutator: (state: Personal) => Personal) {
    const epoch = store?.control.epoch;
    try {
      const value = await updatePersonal(mutator, epoch);
      if (observedEpoch.current === epoch) setPersonal(value);
    }
    catch (reason) { setError(errorText(reason)); }
  }
  const toggle = (reference: PersonalReference) => { void change(state => toggleFavorite(state, reference)); };
  return <HashRouter>
    <NavigationContinuity />
    <a className={styles.skip} href="#content" onClick={event => {
      event.preventDefault(); document.getElementById("content")?.focus();
    }}>{labels.skipToContent}</a>
    <header className={styles.header}><Link className={styles.brand} to="/">
      <span className={styles.mark} aria-hidden="true">ದಾ</span><span>{labels.appName}<small>{labels.tagline}</small></span>
    </Link><nav aria-label={labels.appName}>
      <NavLink to="/" end>{labels.library}</NavLink>
      <NavLink to="/favorites">{labels.favorites}</NavLink>
      <NavLink to="/recent">{labels.recentHistory}</NavLink>
      <NavLink to="/learning">{labels.learning}</NavLink>
      <NavLink to="/lists">{labels.lists}</NavLink>
      <NavLink to="/settings">{labels.settings}</NavLink>
    </nav></header>
    <main id="content" tabIndex={-1} className={styles.main}>
      <ShellNotices labels={labels} shell={shell} />
      {store && <FirstUse store={store} labels={labels} />}
      {error && <section className={styles.error} role="alert"><h2>{labels.error}</h2><p>{error}</p>
        <button onClick={() => setAttempt(value => value + 1)}>{labels.retry}</button></section>}
      <Lyrics labels={labels} publication={lyrics} onPrepared={setLyrics} personal={store} preferences={personal} change={change} toggle={toggle} opened={opened} />
      {store && <ReferenceFavorites labels={labels} personal={store} publication={lyrics} toggle={toggle} />}
      {store && <RecentHistory labels={labels} personal={store} lyrics={lyrics} />}
      {store && <Learning labels={labels} personal={store} lyrics={lyrics} />}
      {store && <ListsSession key={attempt} labels={labels} personal={store} lyrics={lyrics}
        onLyrics={setLyrics} opened={opened} change={change} />}
        <Routes>
        <Route path="/" element={null} />
        <Route path="/favorites" element={null} />
        <Route path="/recent" element={null} />
        <Route path="/learning" element={null} />
        <Route path="/lists" element={null} />
        <Route path="/lyrics/*" element={null} />
        <Route path="/settings" element={<section className={styles.reader}><h1>{labels.settings}</h1>
          {personalReady && <>
          <fieldset><legend>{labels.language}</legend>
            {__WEB_CONFIG__.uiLanguages.map(language => <button key={language} className={styles.secondary}
              aria-pressed={personal.language === language} onClick={() => void change(state => ({ ...state, language }))}>
              {messages[language].languageName}</button>)}
          </fieldset>
          <fieldset><legend>{labels.appearance}</legend>
            {__WEB_CONFIG__.uiThemes.map(theme => <button key={theme} className={styles.secondary}
              aria-pressed={personal.theme === theme} onClick={() => void change(state => ({ ...state, theme }))}>
              {theme === "device" ? labels.followDevice : labels[theme]}</button>)}
          </fieldset>
          <ReadingPreferences labels={labels} personal={personal} change={change} />
          {store && <HistoryControls labels={labels} history={store.history} epoch={store.control.epoch} />}
          {store && <PersonalBackup labels={labels} store={store} />}
          </>}
          <ListPreview labels={labels} personal={store} lyrics={lyrics} />
          <section><h2>{labels.appShell}</h2><p>{labels.appShellNotice}</p></section>
        </section>} />
        <Route path="/list/:payload" element={<ListRoute labels={labels} personal={store} lyrics={lyrics} />} />
        <Route path="*" element={<p role="alert">{labels.unknownRoute} <Link to="/">{labels.back}</Link></p>} />
      </Routes>
    </main>
  </HashRouter>;
}
