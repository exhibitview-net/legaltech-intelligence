"""Dead source links and their checked replacements, applied by every deals builder.

Why: a link check on 22 Dec 2026 found source pages that had moved or gone. Each replacement below
returned HTTP 200 and states the same facts (checked 22 Dec 2026). Keeping the map in one place means
build_dataset.py (monthly reports) and the JSON update builders all ship the same working links, and a
later link check only needs a new entry here. An empty list drops the dead source and keeps the rest.
"""

DEAD = {
    'https://www.lexroom.ai/en/blog/lexroom-raises-50-million-in-series-b-funding-to-redesign-europes-legal-ai-infrastructure': [
        ('Lexroom - official Series B announcement', 'https://www.lexroom.ai/en/blog/lexroom-raises-50-million-series-b'),
        ('StartupBusiness - Lexroom secures a $50 million Series B', 'https://www.startupbusiness.it/en/lexroom-secures-a-50-million-series-b-funding-round-for-its-ai-solutions/169672/')],
    'https://www.septeo.com/es/prensa/septeo-acquiert-lexbase-et-cree-le-premier-acteur-europeen-integrant-logiciel-contenu-juridique-et-intelligence-artificielle-de-confiance': [
        ('Septeo - official press release', 'https://www.septeo.com/fr/presse/septeo-acquiert-lexbase-et-cree-le-premier-acteur-europeen-integrant-logiciel-contenu-juridique-et-intelligence-artificielle-de-confiance'),
        ('La Lettre M - Avec le rachat de Lexbase, Septeo se positionne en leader europeen', 'https://www.lalettrem.fr/actualites/avec-le-rachat-de-lexbase-septeo-se-positionne-en-leader-europeen-des-logiciels')],
    'https://prtimes.jp/main/html/rd/p/000000014.000188610.html': [
        ('WOWTALE - wert Intelligence raises $10.9M Series B', 'https://en.wowtale.net/2026/07/09/234420/'),
        ('The SaaS News - wert Intelligence raises $10.88M Series B', 'https://www.thesaasnews.com/news/wert-intelligence-raises-10-88m-series-b/')],
    'https://www.lexroom.ai/en/blog/legal-ai-in-europe-lexroom-enters-france-and-bulgaria-with-its-first-acquisitions': [
        ('Lexroom - official announcement of its first acquisitions', 'https://www.lexroom.ai/en/blog/lexroom-expands-to-france-and-bulgaria'),
        ('Tech.eu - Lexroom makes first acquisitions with Query Juriste and Praven Intelekt deals', 'https://tech.eu/2026/09/08/lexroom-makes-first-acquisitions-with-query-juriste-and-praven-intelekt-deals/')],
    'https://rigatv.com/en/technology/irish-legaltech-startup-estatemin-raises-e1-million-for-us-expansion/': [
        ('Irish Times - Legal technology start-up Estatemin raises EUR 1m in pre-seed funding', 'https://www.irishtimes.com/business/2026/10/21/legal-technology-start-up-estatemin-raises-1m-in-pre-seed-funding/')],
    'https://wisevoter.com/world/us/2026/12/02/manifest-law-acquires-diraimondo-schroeder-immigration': [],
    # 404 in a browser on 24 Dec 2026; Zeno keeps the Wolters Kluwer release and EU-Startups.
    'https://www.globenewswire.com/news-release/2026/12/18/3424341/0/en/wolters-kluwer-acquires-dutch-legal-ai-provider-zeno.html': [],
    'https://www.getwalter.com/': [
        ('BetaKit - Walter acquired by Legora', 'https://betakit.com/walter-acquired-by-legora-as-legaltech-sector-consolidation-intensifies/'),
        ('LegalTech.ca - Vancouver legal AI startup Walter acquired by Legora', 'https://legaltech.ca/2026/03/11/vancouver-legal-ai-startup-walter-acquired-by-legora/')],
}
DEAD_WEBSITES = {'https://www.getwalter.com', 'https://www.getwalter.com/'}


def fix_sources(sources):
    """Swap dead links for their replacements, keeping each source's report and dropping duplicates."""
    out = []
    for s in sources:
        if s['url'] in DEAD:
            out += [{**s, 'label': label, 'url': url} for label, url in DEAD[s['url']]]
        else:
            out.append(s)
    return list({(s['url'], s['report']): s for s in out}.values())


def fix_website(url):
    return None if url in DEAD_WEBSITES else url
