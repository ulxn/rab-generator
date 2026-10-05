# SEO, UX, and performance pass — v3

## Added

- Privacy Policy, Terms & Conditions, custom 404, footer navigation, sitemap, and robots.txt.
- Unique titles/descriptions, canonical URLs, Open Graph, Twitter Card, theme color, flying-money favicon, and 1200×630 social preview.
- Privacy notice explaining that the selected analytics is cookieless.
- One primary CTA on the calculator: **Salin RAB**. CSV and Print remain secondary actions.
- Explicit input validity states, accessible alert, skip links, focus treatment, and mobile layouts down to 320–400 px widths.
- Cloudflare Web Analytics CSP support and dashboard enablement instructions.

## Verified

- All local links and referenced assets resolve.
- No content image can exist without an `alt` attribute under the automated test policy; social preview has Open Graph and Twitter alt text.
- Main muted text token passes WCAG AA contrast against the page background.
- Social preview is 1200×630 and approximately 12 KB; Apple touch icon is approximately 1 KB.
- Initial HTML/CSS/JS payload is approximately 13 KB compressed. Including the social preview, the audited asset set is approximately 25 KB compressed, though the preview image is not downloaded during a normal page load.
- Desktop-to-mobile breakpoints, custom 404, metadata, SEO files, CSP, API security, and the 398-route dataset pass `npm run verify`.

## Not added

- CAPTCHA/spam tooling: there is no public submission or write endpoint to protect.
- Marketing-cookie opt-in: Cloudflare Web Analytics is cookieless and does not use browser storage for metrics. The banner is therefore an accurate privacy notice rather than a misleading accept/reject prompt.
