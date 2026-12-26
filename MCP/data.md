> For AI agents: the documentation index is at [https://mcp.exhibitview.net/llms.txt](https://mcp.exhibitview.net/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is https://mcp.exhibitview.net/index.md).

MCP data coverage and sources

# What the research covers, and where it comes from.

The ExhibitView MCP answers from two research collections: legaltech deals (funding rounds, acquisitions and related deals) and legal and legaltech conferences. This page sets out what is in each, how records are sourced and labelled, what is missing, and how to cite or correct the research. Figures are for deals dataset 2026-12-22.6 and events dataset events-2026-12-22.4; the current versions are always at [mcp.exhibitview.net/health](https://mcp.exhibitview.net/health).

## Deals

223 legaltech deals announced from 1 January to 22 December 2026. 181 are reviewed; the other 42 are labelled pending and are hidden from results unless you ask for them.

- By type: 121 funding rounds, 67 acquisitions, 4 majority investments, 4 asset purchases, 2 mergers, 1 debt financing, 6 historical funding disclosures and 18 unresolved leads.
- By category: 52 other legaltech, 34 litigation and discovery, 32 contracts, 31 legal research, 30 legal operations, 18 intellectual property, 4 courts, 3 billing, 1 immigration and 18 not yet classified.
- Each record has its dated milestones (announcement, extension, completion), disclosed amounts in their original currency, the buyer or investors, the round, source links and notes.

Coverage is for deals announced in 2026. A few earlier records appear only as context or as pending leads. 2027 deals are added as they are announced.

## Events

113 legal and legaltech conferences from 10 October 2026 to 31 December 2027: 30 in 2026 and 83 in 2027, across 23 countries (55 in the United States and 17 in the United Kingdom).

- 105 have dates; 8 have dates still pending and are hidden from results unless you ask for them.
- 36 events have conflicting values for a field such as venue or organizer. Every version is kept side by side rather than one being picked silently.
- 44 recurring leads (events that happen regularly but have no confirmed next edition) are kept apart and are not shown as scheduled events.
- Past events, courses and academic conference tracks are left out of upcoming results.

### Subscribe to the calendar

Every upcoming dated conference is also published as a calendar feed. Subscribe once and new and changed events appear in your calendar after each research update, each with a link to the organizer.

- [Subscribe to the calendar](webcal://mcp.exhibitview.net/events.ics) (opens Apple Calendar, Outlook and other calendar apps)
- Calendar URL for Google Calendar (Other calendars, then From URL) or any app that asks for a link: [https://mcp.exhibitview.net/events.ics](https://mcp.exhibitview.net/events.ics)

Events with dates still pending are left out until their dates are known. As with the rest of the events research, confirm details with the organizer before booking.

## How records are researched

### Deals

Deals for January to September 2026 come from nine monthly research reports. From October onward, research arrives as structured updates (11 December and 22 December 2026) that are added on top. Each record is built from public sources such as company announcements and legal industry news, and keeps links to them.

- **Reviewed** means the record is in scope and its supporting checks are recorded in the research report. It does not mean every field was checked again.
- **Pending** means the record is supplied only, came from a tracker, has an unresolved date or is borderline in scope. Pending records stay labelled whenever they are shown.
- Each milestone carries an evidence level: from the report's primary sources, from secondary reporting in the report, or supplied without a report check.
- When two reports describe the same deal, the later one is merged into the original as a milestone so it is counted once. Round extensions are linked to the original round.
- Undisclosed amounts stay undisclosed. Amounts are never converted between currencies, and equity and debt are kept apart.

### Events

Events started from six supplied research files, which were deduplicated into one record per edition. All original claims are kept with each event. Later research passes on 2 November and 22 December 2026 rechecked most records against organizer pages and added new ones. On 22 December the events on ExhibitView's [legal conferences hub](https://exhibitview.net/legal-conferences/), checked against organizer sites in November and December, were merged in the same way. Each event notes what changed and its evidence level.

Every event is still labelled `supplied_unverified`: these passes are research, not independent ExhibitView verification. Confirm dates, venue and registration with the organizer before booking.

### At query time

The tools search the stored collection. They do not open source pages during a query, so a link can change after the research was done.

## Update schedule

The research is updated every two weeks. Each update gets a new dataset version, which every tool result shows. Before an update goes live, a set of checks runs against known answers, different ways of asking, bad input, source links and the server itself.

## Known gaps

- Not every deal or event is included. A missing deal or event does not mean it did not happen.
- No valuations, revenue or deal prices unless a source reported them. No currency conversion and no market totals.
- Categories are assigned from product descriptions.
- Event dates and venues can change, and event records have not been independently verified.

## How to cite

Every tool result includes a `how_to_cite` line with the dataset version. Use the line from your own results and add the date you accessed it. The current lines read:

> ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net

> ExhibitView legal events research, version events-2026-12-22.4, https://mcp.exhibitview.net

Where a record has a source link, cite the original source for the fact itself. More in [usage and analytics](https://mcp.exhibitview.net/usage#cite).

## License

The deals and events data, both the files in the [GitHub repository](https://github.com/exhibitview-net/legaltech-intelligence) and the research the MCP returns, is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). You may share and adapt it for any purpose, including commercially, as long as you credit ExhibitView with a link to https://mcp.exhibitview.net.

The license covers ExhibitView's compilation: the records, fields, labels and notes. Articles and announcements linked as sources, and any short excerpts from them, belong to their publishers. The code is under the MIT License.

## Report a correction

If a record is wrong or a deal or event is missing, email [growth@exhibitview.net](mailto:growth@exhibitview.net). It helps to include the record id from the tool result (for example `harvey-2026-09-09-funding`) and a link to a public source for the correct details.
