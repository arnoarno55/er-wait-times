# ER wait times · Attente aux urgences

[Open the bilingual map](https://arnaudjoakim.com/er-wait-times/)

The map lists selected facilities in Québec, Hamilton and Metro Vancouver. It shows facility reports, not personalized predictions. For a life-threatening emergency call 911 immediately. Do not delay care to compare waits.

## Sources

- [Québec](https://www.quebec.ca/sante/systeme-et-services-de-sante/organisation-des-services/donnees-systeme-sante-quebecois-services/situation-urgences) publishes estimates to see a doctor for non-priority cases. The ministère de la Santé supplies [stretcher counts](https://www.donneesquebec.ca/recherche/dataset/d4541afe-9391-44bf-a78f-dae3c9cf1217) and [locations](https://www.donneesquebec.ca/recherche/dataset/51998b55-7d4c-4381-8c20-0ac1cd9c1b87) via Données Québec under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Facility names are shortened and selected locations are matched by permit or address. Counts never produce a wait estimate.
- [Hamilton](https://www.hamiltonemergencywaittimes.ca/) publishes six-hour averages. Minor emergency shows the two urgent care centres. [Metro Vancouver](https://edwaittimes.ca/legacy) shows when nine in ten patients have seen a doctor. These measures differ.
- Map tiles and Hamilton locations © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Leaflet is distributed with its BSD licence. Arnaud Joakim retains rights to his branding.

## Operation

Use Node 22 or newer and Python 3. Run `node --test feeds.test.mjs`, `node collect.mjs`, then `python3 -I deploy.py check`. Reports are generated outside Git. Never commit raw responses, logs, private data or credentials. The site uses shared brand assets from /brand/ and a separate privacy policy. The site requests a single combined file regardless of search, city or care mode. No user location or symptom information is required.

The refresh workflow requests a main-branch deployment every ten minutes. GitHub schedules can be delayed and disabled after 60 days of repository inactivity. Monitor both workflows and re-enable the schedule if necessary. The page checks every five minutes while visible and hides estimates after 120 minutes in Québec, 45 minutes in Hamilton or 30 minutes in Metro Vancouver.

Only the nine listed files in site/ are published by the OIDC workflow. The publisher compares live file hashes and stops on conflicts. Review the receiver state before retrying HTTP 409. For rollback, revert the affected revision on main and verify the production folder, its reports and the bilingual homepage link.

## 2026-12-28 · Map images

Keep the original Leaflet 1.9.4 PNGs in `site/images/` beside the stylesheet's folder, under the existing Leaflet licence. These three files are hosted separately under `/er-wait-times/images/`. The scheduled publisher leaves them in place. Verify that `layers.png`, `layers-2x.png` and `marker-icon.png` match the repository, then open both language versions of the map and select a hospital. For rollback, compare with 2e4f6ff and remove only the three newly installed files if their contents still match. Leave all hospital data and visitor settings in place.

## 2026-12-27 · Bilingual URLs

English pages use the original root paths. French equivalents use /fr/ with self-canonical URLs and reciprocal language links. Keep both versions in sync. The registered release file list is unchanged. Routing and separately hosted translations are maintained at domain level.

For recovery, compare against 136916db67e8c730e0648903b5069b1a570dbb7e before reverting the migration commit. Coordinate the domain routing and sitemap rollback with the page restoration. Keep the new destinations available for cached redirects. Verify both direct loads, language switches, local links, metadata and the main interaction over HTTPS.
