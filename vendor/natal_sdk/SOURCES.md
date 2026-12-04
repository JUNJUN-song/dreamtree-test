# Sources and numerical provenance

Runtime data are bundled. None of these URLs is requested during a calculation. Reference access and interactive observations occurred during development on 2026-11-29 in the user's time zone.

## Astronomical solar terms

JPL DE440s is the primary numerical ephemeris for this almanac. tools/build_ephemeris.py solves 6,048 geocentric apparent solar longitude crossings for 1898–2149 using Skyfield 1.53, full apparent position and IAU 2000B nutation (0.6.2-almanac.3; almanac.2: 4,896 crossings for 1898–2101). The 4,896 values of 1898–2101 are bit-identical to the almanac.2 build. Newton correction residual is below 3.35e-10 degrees for this build. A small numerical residual is not a proof of physical time accuracy. Before 1972 the build maps the result through UT1 (Skyfield's Delta T). From 1972 it converts TT to UTC with the leap-second table; after 2017 TT − UTC stays 69.184 s. Delta T does not enter after 1972. DE440s covers 1849-12-26 to 2150-01-22.

The 27th CGPM (2022, Resolution 4) decided to increase the maximum value of UT1 − UTC in, or before, 2035. The 28th CGPM (2026, Resolution 5, adopted 2026-10-15) made UTC continuous from 2027-05-20 with a maximum |UT1 − UTC| of 3 600 s. IERS Bulletin C 72 (2026-07) announced no leap second at the end of December 2026. These support TT − UTC = 69.184 s for the table's future years; a later adjustment of UTC would need a new data version.

- https://www.bipm.org/en/cgpm-2022/resolution-4
- https://www.bipm.org/committees/cg/cgpm/28-2026/resolution-5

- https://ssd.jpl.nasa.gov/planets/eph_export.html
- https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp
- Kernel SHA-256 c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2
- https://rhodesmill.org/skyfield/almanac.html

Independent numerical comparisons use the previous V0.6.1 truncated VSOP calculation and the MIT-licensed 6tail lunar-javascript 1.7.7. Their times are comparison evidence, not shifted to make either implementation agree.

- https://github.com/6tail/lunar-javascript
- https://registry.npmjs.org/lunar-javascript/-/lunar-javascript-1.7.7.tgz
- Archive SHA-256 d1359ab9ca4913d1db3978a42ddfc290eb8ea9de54ce043f5b1f718ff71eea36

## Published calendars

tests/kasi.json retains numeric data extracted from the selected year, 2021 through 2028. 2027 and 2028 are forecasts as of the observation date. Source pages caution that the officially announced month-calendar notices are the formal publication.

- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2021
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2022
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2023
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2024
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2025
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2026
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2027
- https://astro.kasi.re.kr/kor/life/post/calendarData?search_year=2028
- https://www.hko.gov.hk/en/gts/astron2024/files/2024SolarTerms24.pdf

Two raw HTML values disagree with the corresponding numerical calendar. The original readings remain unchanged in kasi.json and source-backed corrections are separate in kasi_errata.json.

- The 2021 lunar month 12 row prints Gregorian 2021-01-03 in HTML. The almanac PDF gives 2022-01-03.
- The 2022 lunar month 12 day stem is printed 결술 in HTML. The almanac conversion table gives 경술.

PDF references used to resolve these transcription discrepancies are below.

- https://astro.kasi.re.kr/file/astro_almanac_pdf/20201130100816262.pdf
- https://astro.kasi.re.kr/resources/file/compressed.tracemonkey-pldi-09.pdf

Korean lunar year data originated in the supplied V0.6.1 .NET KoreanLunisolarCalendar table, retained with its MIT notice. Independent conversion fixtures use korean-lunar-calendar 0.3.1, whose source and MIT notice are included in the research inputs. Comparing these implementations does not make the result independent of all possible shared source calendars.

- https://github.com/dotnet/runtime/blob/main/src/libraries/System.Private.CoreLib/src/System/Globalization/KoreanLunisolarCalendar.cs
- https://github.com/usingsky/korean_lunar_calendar_py

## World civil times and locations

The bundled IANA database is 2026f from tzdata Python package 2026.6. Exact TZif transitions and recurring POSIX future rules are compiled by world_tables.py up to 2152-01-01 (0.6.2-almanac.3; almanac.2: 2102-01-01, whose 36,926 rows are kept unchanged), with no once-per-day transition sampling. The runtime does not read the operating system's timezone database.

- https://www.iana.org/time-zones
- https://data.iana.org/time-zones/theory.html
- https://pypi.org/project/tzdata/2026.6/

Pre-1970 world-wide history has documented limitations. Future governments can change time laws after a release. Updating the data requires versioned migration.

GeoNames cities15000 snapshot date 2026-11-28, 34,251 rows and 244 country/territory codes. Data copyright belongs to GeoNames contributors, licensed CC BY 4.0. Coordinates, time-zone IDs and multilingual aliases are retained. The export transform chooses a reduced column set. Existing V0.6.1 representative coordinates are retained for its 12 named locations and 15 added Korean representative locations. Their GeoNames aliases map to those pinned representative points. City locations represent points, not a proof of a precise birth building or historical political boundary.

- https://www.geonames.org/export/
- https://download.geonames.org/export/dump/cities15000.zip
- Source ZIP SHA-256 6d84df3446bbe194ecdf21018b3e14f0d9775ae403916fdfa1528a437bb8aa47
- https://creativecommons.org/licenses/by/4.0/
- https://data.kma.go.kr/tmeta/stn/selectStnList.do?pgmNo=123

## User-selected public almanacs

Only observed numeric outputs are transcribed in tests/public_observations.json. No service source code, account data or private session tokens are incorporated.

- https://www.manseryeok.com/
- https://pro.forceteller.com/profile/edit
- http://manse.sajuplus.net/?mnuid=0&idcnt=1&curjong=manse002001&cstyle=D&drlink=manse&dbjong=manse002001&jong=manse002001
- https://kr.fateup.com/
- https://sajuplus.com/cheokcheok-calendar
- https://sajuplus.com/ganji-calendar

The three interactive services received the same fictional input 2000-01-07 12:30, female, Seoul (where a region selector was available). Their year-month-day-hour result was 己卯 丁丑 甲子 庚午, with the full Korean hidden stems observed. Fateup displayed a public time-stamped 2026-11-29 04:10 chart with KOR-30 clock correction. The full Plus individual calculator could not be reached because its browser navigation failed with HTTP2_PROTOCOL_ERROR; a public search excerpt provided only three hidden-stem table entries.

Full Korean hidden stem table comparisons also used the following published tables. Their day-count allocations differ, so the SDK assigns no day-count weights.

- https://saju.teamcat.app/encyclopedia/method
- https://sajuland.co.kr/guide/jijanggan
- https://mase.sajuplus.net/?cstyle=D&curjong=manse003006&drlink=habchsch2&etcval=jijang1&idcnt=2&mnuid=2

## License inventory

licenses/ contains the retained .NET MIT notice, tzdata licensing and the GeoNames attribution. tests/oracles/six/LICENSE accompanies the independent test calculator. Research dependencies and notices travel with research_inputs. Original Genesis source is supplied to the user as project work. A separate commercial distribution license for third-party services is not represented or implied.

