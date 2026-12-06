/**
 * Hindi twins of the public content pages (lib/i18n-routes.ts).
 *
 * The root layout renders <html lang="en"> for every page, and
 * LanguageProvider corrects it only after hydration. This wrapper marks the
 * Hindi content in the server HTML itself, and the inline script sets
 * <html lang="hi"> as the document is parsed, so the Hindi typography rules
 * keyed on it (Devanagari never letter-spaced, taller line heights) apply
 * from the first paint rather than after a reflow. On client navigation the
 * script does not run; LanguageProvider sets the attribute then.
 *
 * `contents` keeps the wrapper out of layout: the landing page is a
 * full-bleed flex child of <main>.
 */
export default function HindiLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="hi" className="contents">
      <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.lang="hi"' }} />
      {children}
    </div>
  );
}
