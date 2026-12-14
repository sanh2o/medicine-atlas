"""Playback: how India said no to medicine patents, and when it said yes.

From process-only patents (1970) through TRIPS (1995), product patents with Section 3(d) (2005), Glivec, the first
compulsory licence (Nexavar), sofosbuvir's licences and the 2026 semaglutide expiry. Rules and cases are real and
summarised from the sources linked on each step; prices are as reported at the time.
"""
from __future__ import annotations

from typing import Any

from .trial_playback import R as BASE

R = dict(BASE)
R.update({
    "pa1970": {"label": "The Patents Act, 1970 (as amended), India Code", "url": "https://www.indiacode.nic.in/handle/123456789/1392"},
    "trips": {"label": "WTO TRIPS Agreement (Articles 27, 31, 39, 65, 70.8)", "url": "https://www.wto.org/english/docs_e/legal_e/27-trips_01_e.htm"},
    "doha": {"label": "Doha Declaration on TRIPS and Public Health (2001)", "url": "https://www.wto.org/english/thewto_e/minist_e/min01_e/mindecl_trips_e.htm"},
    "sc2013": {"label": "Novartis AG v. Union of India, Supreme Court, 1 Apr 2013", "url": "https://webapi.sci.gov.in/jonew/judis/40212.pdf"},
    "cl2012": {"label": "Natco v. Bayer, Controller of Patents order, 9 Mar 2012 (summary)", "url": "https://www.whitecase.com/sites/default/files/files/download/publications/alerts-indian-patent-office-grants-compulsory-license.pdf"},
    "bomhc": {"label": "Bayer v. Union of India, Bombay High Court, 2014", "url": "https://www.jetro.go.jp/ext_images/world/asia/in/ip/pdf/bombay_high_court_judicature_20140812.pdf"},
    "ipindia": {"label": "Indian Patent Office", "url": "https://ipindia.gov.in/"},
    "usc262": {"label": "US biosimilar exclusivity, 42 U.S.C. 262(k)(7)", "url": "https://www.law.cornell.edu/uscode/text/42/262"},
})


def _r(*keys: str) -> list[dict[str, str]]:
    return [R[k] for k in keys]


ACTS = [
    {"id": "rules", "num": "I", "title": "The rules India chose"},
    {"id": "cases", "num": "II", "title": "Four medicines"},
    {"id": "meaning", "num": "III", "title": "What it adds up to"},
]

# fmt: off
STEPS: list[dict[str, Any]] = [
    {
        "id": "process", "act": "rules", "scene": "lanes",
        "title": "1970: patents on processes, not on medicines",
        "who": ["Parliament", "Indian drug makers"],
        "what": "The Patents Act 1970 let inventors patent a way of making a medicine, but not the medicine itself, and only for a short term (five years from grant or seven from filing, whichever was shorter). An Indian company could make any new drug legally as long as it found a different route to it.",
        "why": "This is how India's generic industry learned chemistry: reverse-engineering new molecules by new routes, years before their patents ran out elsewhere. By the 1990s Indian firms made most of the country's medicines and exported them.",
        "lanes": {"title": "What a patent could cover, 1972–2004", "cols": [
            {"k": "India", "boxes": [{"t": "Process patent", "s": "a route to the drug, short term", "on": True}, {"t": "No product patent", "s": "on the drug itself"}, {"t": "Copies allowed", "s": "by any other route"}]},
            {"k": "United States / Europe", "boxes": [{"t": "Product patent", "s": "on the molecule, 20 years", "on": True}, {"t": "Plus process, formulation, use", "s": "layered patents"}, {"t": "Copies only after expiry", "s": "or a court win"}]},
        ]},
        "rules": _r("pa1970"),
        "question": {"q": "Under the 1970 Act, could an Indian firm sell a copy of a molecule still patented in the US?", "a": "Yes, in India, provided it used a manufacturing route not covered by an Indian process patent. It could not export the copy to countries where the product patent was in force."},
    },
    {
        "id": "trips", "act": "rules", "scene": "timeline",
        "title": "1995–2005: TRIPS and the 'mailbox'",
        "who": ["World Trade Organization", "Government of India"],
        "what": "Joining the WTO in 1995 bound India to the TRIPS Agreement, which requires patents on products in every field, medicines included. Developing countries got until 1 January 2005. Meanwhile drug patent applications were filed into a 'mailbox' and examined only after 2005. Novartis filed its application for the beta-crystal form of imatinib (Glivec) into the mailbox in 1998.",
        "why": "The ten-year delay let the generic industry prepare, but every molecule filed into the mailbox could become a monopoly after 2005, so what India would count as an 'invention' mattered enormously.",
        "timeline": {"title": "India's road to product patents", "start": 1970, "end": 2006, "spans": [
            {"label": "Process-only patents for medicines", "from": 1972, "to": 2005, "status": "sourced", "note": "Patents Act 1970, in force from 1972"},
            {"label": "TRIPS transition period", "from": 1995, "to": 2005, "status": "sourced", "note": "Article 65.4: extra time for product patents in new fields"},
            {"label": "Mailbox applications held", "from": 1995, "to": 2005, "status": "sourced", "note": "Article 70.8; examined from 2005"},
            {"label": "Product patents, with Section 3(d)", "from": 2005, "to": 2006, "status": "sourced", "note": "Patents (Amendment) Act 2005"}],
            "footer": "The 2005 Act was passed in April 2005 with effect from 1 January 2005."},
        "rules": _r("trips", "pa1970"),
        "question": {"q": "Why did the mailbox matter for drugs invented between 1995 and 2005?", "a": "Their applications were waiting to be examined under whatever law India passed in 2005, so the definition of a patentable invention decided whether those drugs would get Indian monopolies."},
    },
    {
        "id": "3d", "act": "rules", "scene": "list", "focus": ["salt", "poly", "efficacy"],
        "title": "2005: Section 3(d) and pre-grant opposition",
        "who": ["Parliament", "Patent examiners", "Anyone who objects"],
        "what": "The 2005 amendment brought product patents back, with two guards. Section 3(d) says a new form of a known substance is not an invention unless it is significantly better in 'efficacy'. Section 25(1) lets anyone, including a rival maker or a patients' group, oppose an application before it is granted.",
        "why": "Most patents on blockbuster drugs are not on the molecule but on its later forms: salts, crystals, doses and combinations. Section 3(d) is aimed at that 'evergreening'.",
        "list": {"title": "Section 3(d): treated as the same substance unless efficacy differs significantly", "items": [
            ["salt", "Salts, esters and ethers of a known substance"], ["poly", "Polymorphs (crystal forms), metabolites, pure forms, particle sizes"],
            ["isomer", "Isomers and mixtures of isomers, complexes"], ["combo", "Combinations and other derivatives"],
            ["efficacy", "Exception: a significant gain in efficacy (for medicines, therapeutic efficacy)"]]},
        "rules": _r("pa1970", "ipindia"),
        "question": {"q": "A company finds a new crystal form of its drug that is more stable and flows better in tablet machines. Is that enough under Section 3(d)?", "a": "Not by itself. The Supreme Court held in 2013 that for medicines 'efficacy' means therapeutic efficacy; better stability or handling does not count unless it makes the medicine work better in patients."},
    },
    {
        "id": "glivec", "act": "cases", "scene": "timeline",
        "title": "Glivec: the beta-crystal form is refused",
        "who": ["Novartis", "Indian generic makers", "Cancer Patients Aid Association", "Supreme Court"],
        "what": "Examined after 2005, Novartis's Glivec application was rejected by the Chennai patent office in 2006 after oppositions. Novartis challenged Section 3(d) itself in the Madras High Court, which upheld the law in 2007; the appeals board upheld the refusal in 2009; and on 1 April 2013 the Supreme Court dismissed Novartis's appeal: the beta-crystal form showed no proven gain in therapeutic efficacy over imatinib.",
        "why": "The case settled what 3(d) means for every later application on a new form of a known medicine, and it was watched worldwide as a test of how far TRIPS lets a country go.",
        "timeline": {"title": "Imatinib in India", "start": 1997, "end": 2014, "spans": [
            {"label": "Application in the mailbox", "from": 1998, "to": 2006, "status": "sourced", "note": "Filed 1998, examined after 2005"},
            {"label": "Patent office rejection, then Madras HC upholds 3(d)", "from": 2006, "to": 2007, "status": "sourced", "note": "Constitutional and TRIPS challenge dismissed, 2007"},
            {"label": "Appeals board, then Supreme Court", "from": 2009, "to": 2013, "status": "sourced", "note": "Supreme Court judgment, 1 April 2013"}],
            "footer": "In the US, generic imatinib launched only in February 2016, 14.7 years after approval."},
        "case": {"name": "Novartis AG v. Union of India", "year": 2013, "text": "The Supreme Court held that section 3(d) does not bar all incremental inventions, but a new form of a known medicine must show enhanced therapeutic efficacy. Physical improvements such as better flow or lower hygroscopicity were not enough."},
        "rules": _r("sc2013", "pa1970"),
        "question": {"q": "What did the Supreme Court say 'efficacy' means in Section 3(d) for a medicine?", "a": "Therapeutic efficacy: the new form must work better in patients. Better physical properties such as flow, stability or lower hygroscopicity do not count on their own."},
    },
    {
        "id": "nexavar", "act": "cases", "scene": "bars",
        "title": "Nexavar: India's first compulsory licence",
        "who": ["Natco Pharma", "Bayer", "Controller of Patents", "Bombay High Court"],
        "what": "Bayer held a valid Indian patent on sorafenib (Nexavar), a kidney and liver cancer drug. On 9 March 2012 the Controller granted Natco a compulsory licence under Section 84: three years after grant the drug was not reasonably affordable, not available to most patients, and not made in India. Natco had to sell at ₹8,880 a month, pay Bayer a royalty of 6% of sales (reports differ on whether the appeals board raised it to 7%) and give the drug free to 600 patients a year. The Bombay High Court upheld the licence in 2014.",
        "why": "TRIPS allows compulsory licences, and the 2001 Doha Declaration confirmed countries may use them to protect public health. India has used the power sparingly since, but the threat shapes how companies price.",
        "bars": {"title": "Monthly price of sorafenib in India, 2012", "unit": "₹ thousand a month", "items": [
            {"label": "Bayer (Nexavar)", "value": 284.4, "status": "sourced", "note": "₹2,84,428 a month, as cited in the order"},
            {"label": "Natco under the licence", "value": 8.9, "status": "sourced", "note": "₹8,880 a month, set by the Controller"}],
            "max": 300, "footer": "About 97% less. Prices as stated in the 2012 order."},
        "rules": _r("cl2012", "bomhc", "doha", "trips"),
        "question": {"q": "What three grounds does Section 84 give for a compulsory licence three years after grant?", "a": "That the reasonable requirements of the public are not met, that the invention is not available at a reasonably affordable price, or that it is not worked in India. Natco won on all three."},
    },
    {
        "id": "sofosbuvir", "act": "cases", "scene": "lanes",
        "title": "Sofosbuvir: licences instead of a fight",
        "who": ["Gilead", "Indian generic makers", "Patent opponents (Natco, I-MAK)"],
        "what": "Gilead launched sofosbuvir for hepatitis C in the US in 2013 at $84,000 for a 12-week course. Facing oppositions in India, it signed voluntary licences with Indian generic makers in September 2014 to sell in India and about 90 other low- and middle-income countries for a royalty. In January 2015 the patent office rejected one of Gilead's applications; Gilead reportedly obtained an Indian patent on the compound in 2016, but the licences kept generics on sale.",
        "why": "A licence lets the patent holder keep rich markets at high prices while generics serve poor ones. Countries left out of the licence territory, including several middle-income ones, paid far more.",
        "lanes": {"title": "Who could buy generic sofosbuvir", "cols": [
            {"k": "Inside the licence", "boxes": [{"t": "India", "s": "dozens of generic brands", "on": True}, {"t": "~90 other countries", "s": "low and lower-middle income"}]},
            {"k": "Outside it", "boxes": [{"t": "US, Europe", "s": "brand only, until later deals", "on": True}, {"t": "Some middle-income countries", "s": "brand price or own fights"}]},
        ]},
        "rules": _r("ipindia", "trips"),
        "question": {"q": "Why might a company prefer voluntary licences to defending its patent in India?", "a": "Licences avoid a public loss under Section 3(d) or a compulsory licence, earn royalties, and fence the cheap generics into poorer countries while keeping high prices elsewhere."},
    },
    {
        "id": "semaglutide", "act": "cases", "scene": "lanes",
        "title": "Semaglutide, 2026: a patent simply expires",
        "who": ["Novo Nordisk", "Indian generic makers", "Patients"],
        "what": "Semaglutide's Indian patent expired on 20 March 2026. Indian companies launched copies the next day, at prices reported up to 90% below the brand (one maker priced at about $14 a month), and Novo Nordisk cut its own Indian prices by up to 48% within weeks. Branded semaglutide had cost ₹10,850–16,400 a month. In the US, patents and settlements keep copies away until about 2031–2032.",
        "why": "Most of India's access comes not from refusals or licences but from patents expiring earlier than in the US and Europe, where extensions, secondary patents and settlements stretch monopolies. A drug can be cheap in India for years while it is still a blockbuster in America.",
        "lanes": {"title": "Semaglutide in India, 2022–2026", "cols": [
            {"k": "Under patent", "boxes": [{"t": "Rybelsus launched Jan 2022", "s": "oral, one company"}, {"t": "₹10,850–16,400 a month", "s": "brand, before generics", "on": True}]},
            {"k": "20–21 March 2026", "boxes": [{"t": "Patent expires", "s": "no extension in Indian law", "on": True}, {"t": "Generics launch next day", "s": "several Indian makers"}]},
            {"k": "After", "boxes": [{"t": "Up to 90% cheaper", "s": "reported generic prices", "on": True}, {"t": "Brand cuts up to 48%", "s": "Novo Nordisk, March 2026"}]},
        ]},
        "link": {"label": "See the patent-cliff calendar for 21 big medicines (ManufacturingAtlas)", "href": "https://manufacturing-atlas.aih2o.workers.dev/cliffs.html"},
        "rules": _r("ipindia"),
        "question": {"q": "Why can a patent run out in India years before the same drug's US protection?", "a": "India has no patent-term extension and no regulatory data exclusivity, and Section 3(d) blocks many follow-on patents, so the basic compound patent's 20 years from filing is usually the end. The US adds term extensions, more secondary patents and settlement dates."},
    },
    {
        "id": "data", "act": "meaning", "scene": "lanes",
        "title": "No data exclusivity, no patent extensions",
        "who": ["CDSCO", "US FDA", "European Medicines Agency"],
        "what": "Besides patents, rich countries protect the clinical-trial data a company submits: a copy cannot lean on it for a fixed time even if no patent stands. The US gives 5 years for a new molecule and 12 for a new biologic; the EU gives 8 years of data protection plus 2 of market protection (and 1 more for a new use). India gives none, and it has no patent-term extension.",
        "why": "This is the quiet half of India's model and the point most pressed in trade talks. Without it, a copy can be approved in India as soon as the patent allows.",
        "lanes": {"title": "Protection beyond the patent", "cols": [
            {"k": "United States", "boxes": [{"t": "5 years", "s": "new chemical entity", "on": True}, {"t": "12 years", "s": "new biologic"}, {"t": "Up to 5 years", "s": "patent-term extension"}]},
            {"k": "European Union", "boxes": [{"t": "8 + 2 (+1) years", "s": "data + market protection", "on": True}, {"t": "Up to 5 years", "s": "supplementary protection certificate"}]},
            {"k": "India", "boxes": [{"t": "None", "s": "no data exclusivity", "on": True}, {"t": "None", "s": "no term extension"}]},
        ]},
        "rules": _r("usc262", "trips"),
        "question": {"q": "TRIPS Article 39.3 requires countries to protect undisclosed test data 'against unfair commercial use'. How does India argue it complies without data exclusivity?", "a": "It reads 39.3 as protection against unfair use (for example, theft or disclosure), not as a fixed period during which regulators may not rely on the data to approve copies."},
    },
    {
        "id": "tradeoff", "act": "meaning", "scene": "list", "focus": ["generics", "rnd"],
        "title": "The trade-off",
        "who": ["Patients", "Indian industry", "Innovators"],
        "what": "India's patent choices made it the world's generic pharmacy: its firms supply about 47% of US generic prescriptions (IQVIA, 2025). The other side of the bargain is that Indian firms invent few new molecules: the country pays far more for others' know-how than it earns from its own.",
        "why": "Strong generics and weak discovery come from the same rules and the same profit pool. Moving up means earning from patents as well as from copying them.",
        "list": {"title": "What the model produced", "items": [
            ["generics", "Cheap generics at home and for the world's poorer health systems"], ["rnd", "Little new-molecule research by Indian firms"],
            ["biosim", "A late start in biosimilars, where copying needs biology, not chemistry"], ["trade", "Constant pressure in trade talks to add data exclusivity and extensions"]]},
        "link": {"label": "See India's IP bill: what it pays for know-how and what it earns (ManufacturingAtlas)", "href": "https://manufacturing-atlas.aih2o.workers.dev/knowhow.html"},
        "rules": _r("trips", "doha"),
        "question": {"q": "Name one way India could earn more from its own medicine know-how without giving up Section 3(d).", "a": "For example: invest in biosimilar and new-molecule research, license Indian-discovered molecules abroad, or win contract research and process-development work. None of these needs weaker patent rules at home."},
    },
]
# fmt: on

META = {
    "slug": "india-patents",
    "title": "How India said no to medicine patents",
    "kicker": "PLAYBACK · PATENTS",
    "h2": "Why a cancer drug can cost 97% less in India, and what the country gave up for it.",
    "lead": "From process-only patents in 1970 to TRIPS, Section 3(d), the Glivec ruling, India's first compulsory licence, sofosbuvir's licences and the 2026 expiry of semaglutide: nine steps through the rules that made India the generic pharmacy of the world, with the US and EU for contrast.",
    "stats": [["Steps", "9 in 3 acts"], ["Section 3(d)", "since 2005"], ["Compulsory licence", "₹8,880 vs ₹2.84 lakh"], ["Data exclusivity", "none in India"]],
}


def payload() -> dict[str, Any]:
    return {"meta": META, "acts": ACTS, "steps": STEPS,
            "disclaimer": "Educational walk-through of real rules and cases, summarised from the sources linked on each step. Not legal advice."}
