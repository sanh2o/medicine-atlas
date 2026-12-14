"""Sub-Dashboard 09: technology evolution for vision, hearing and locomotor disability (/disability-tech).

Content is curated, not fetched. Every milestone and number carries a `basis`:
  "sourced"   — primary or peer-reviewed source linked in `src`
  "reported"  — company statement or secondary press; may be revised
  "editorial" — the Atlas's own judgement (solvability scores, future horizons); not a measurement
Facts were checked against web sources on 2026-11-27 where the topic moves fast (BCIs, exoskeletons,
gene therapy, retinal implants). Educational use only: nothing here is clinical advice.
"""
from __future__ import annotations

import re

AS_OF = "2026-11-27"

DOMAINS = [
    {"id": "vision", "label": "Vision", "colour": "#4A62B0"},
    {"id": "hearing", "label": "Hearing", "colour": "#22916C"},
    {"id": "locomotor", "label": "Locomotor", "colour": "#B8661F"},
]

# The intervention ladder: from least to most "inside the body". AI shows up on every rung.
RUNGS = [
    {"id": "prevent", "label": "Prevent / detect", "short": "Prevent",
     "text": "Stop the loss or catch it early: vaccines, screening, protection, drugs that slow decline."},
    {"id": "correct", "label": "Correct the part", "short": "Correct",
     "text": "Fix the faulty component directly: glasses, cataract surgery, ear surgery, joint replacement."},
    {"id": "amplify", "label": "Amplify what is left", "short": "Amplify",
     "text": "Boost residual function: hearing aids, magnifiers, orthoses, exoskeletons, rehab robots."},
    {"id": "substitute", "label": "Substitute another route", "short": "Substitute",
     "text": "Route around the loss: braille, screen readers, sign language, captions, wheelchairs, prosthetic limbs."},
    {"id": "bypass", "label": "Bypass with electronics", "short": "Bypass",
     "text": "Talk to nerves or brain directly: cochlear and retinal implants, spinal stimulation, brain-computer interfaces."},
    {"id": "repair", "label": "Repair the biology", "short": "Repair",
     "text": "Replace or regrow the lost cells: gene therapy, cell therapy, regeneration, reprogramming."},
]

BURDEN = [
    {"k": "vision_global", "domain": "vision", "value": "2.2 billion", "label": "people with a near or distance vision impairment",
     "note": "At least 1 billion of these are preventable or not yet addressed, mostly unaddressed refractive error and cataract.",
     "basis": "sourced", "src": "https://www.who.int/publications/i/item/9789241516570", "src_label": "WHO World report on vision, 2019"},
    {"k": "hearing_global", "domain": "hearing", "value": "1.5 billion", "label": "people with some hearing loss",
     "note": "430 million have disabling loss; WHO projects 2.5 billion with some loss and 700 million disabling by 2050.",
     "basis": "sourced", "src": "https://www.who.int/publications/i/item/9789240020481", "src_label": "WHO World report on hearing, 2021"},
    {"k": "at_global", "domain": "all", "value": "2.5 billion", "label": "people who need one or more assistive products",
     "note": "Projected 3.5 billion by 2050. Access ranges from about 3% in some low-income countries to 90% in some high-income ones.",
     "basis": "sourced", "src": "https://www.who.int/publications/i/item/9789240049451", "src_label": "WHO/UNICEF Global Report on Assistive Technology, 2022"},
    {"k": "india_census", "domain": "all", "value": "2.68 crore", "label": "persons with disabilities in India (Census 2011, 2.21%)",
     "note": "Movement 20.3%, hearing 18.9%, seeing 18.8% of the total. The 2016 RPwD Act widened recognised disabilities from 7 to 21, so the next count will be larger.",
     "basis": "sourced", "src": "https://censusindia.gov.in/", "src_label": "Census of India 2011, Table C-20"},
]

# ----------------------------------------------------------------------------------------------------
# Milestones. y = year (future items carry y_lo / y_hi and conf). status: past | now | future
# ----------------------------------------------------------------------------------------------------
M = []


def _m(domain, y, rung, name, note, basis="sourced", src="", status=None, ai=False, hybrid=False, setback=False, **kw):
    if status is None:
        status = "future" if y > 2026 else ("now" if y >= 2015 else "past")
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:48].rstrip("-")
    M.append({"id": slug, "domain": domain, "y": y, "rung": rung, "name": name, "note": note,
              "basis": basis, "src": src, "status": status, "ai": ai, "hybrid": hybrid, "setback": setback, **kw})


# --- Vision -----------------------------------------------------------------------------------------
_m("vision", 1286, "correct", "Reading spectacles (Italy)",
   "Convex lenses for presbyopia appear in Pisa/Venice around 1286. Seven centuries later, unaddressed refractive error is still the largest cause of vision impairment.",
   src="", basis="history")
_m("vision", 1824, "substitute", "Braille code",
   "Louis Braille, aged 15, adapts Barbier's military night-writing into a six-dot cell (published 1829). Still the base of literacy for blind readers and of refreshable braille displays.",
   src="https://www.afb.org/blindness-and-low-vision/braille/what-braille")
_m("vision", 1944, "substitute", "Long cane technique",
   "Richard Hoover's long cane method for blinded WWII veterans: the cheapest mobility aid that works, now joined by sensor and AI canes.",
   src="", basis="history")
_m("vision", 1949, "correct", "First intraocular lens (Ridley)",
   "Harold Ridley implants an acrylic lens after noticing that Perspex splinters in RAF pilots' eyes were tolerated.",
   src="", basis="history")
_m("vision", 1967, "correct", "Phacoemulsification (Kelman)",
   "Ultrasound breaks up the cataract through a small incision, the basis of modern day-case cataract surgery.",
   src="", basis="history")
_m("vision", 1976, "substitute", "Kurzweil Reading Machine",
   "The first print-to-speech reading machine for blind users: flatbed scanner + OCR + speech synthesis. The ancestor of every phone reading app.",
   src="https://www.kurzweiltech.com/kcp.html")
_m("vision", 1992, "correct", "Aurolab low-cost IOLs (Madurai)",
   "Aravind's Aurolab makes intraocular lenses for a few dollars instead of about US$100+, enabling high-volume cataract surgery in India and exports to 100+ countries.",
   basis="reported", src="https://aurolab.com/")
_m("vision", 2009, "substitute", "Screen reader built into a phone",
   "VoiceOver ships on the iPhone 3GS: a mass-market touch screen becomes usable without sight, at no extra cost.",
   src="https://www.apple.com/accessibility/vision/")
_m("vision", 2013, "bypass", "Argus II retinal prosthesis (FDA HDE)",
   "60-electrode epiretinal implant for retinitis pigmentosa; gives light patterns and edges, not faces or reading.",
   src="https://spectrum.ieee.org/bionic-eye-obsolete")
_m("vision", 2017, "repair", "Luxturna: first US in-vivo gene therapy",
   "Voretigene neparvovec for RPE65 inherited retinal dystrophy, roughly US$850,000 for two eyes. Works only for one of more than 250 genes that cause inherited retinal disease.",
   src="https://www.fda.gov/news-events/press-announcements/fda-approves-novel-gene-therapy-treat-patients-rare-form-inherited-vision-loss")
_m("vision", 2018, "prevent", "Autonomous AI diabetic retinopathy screening",
   "IDx-DR becomes the first FDA-authorised AI that makes a diagnostic call without a clinician reading the image. In India, AI grading is now used in screening camps.",
   src="https://www.fda.gov/news-events/press-announcements/fda-permits-marketing-artificial-intelligence-based-device-detect-certain-diabetes-related-eye", ai=True)
_m("vision", 2020, "bypass", "Argus II discontinued: about 350 implants orphaned",
   "Second Sight stops making and servicing the device. Users lose support for hardware inside their eyes. This is the clearest warning about the life-cycle risk of implants.",
   src="https://spectrum.ieee.org/bionic-eye-obsolete", setback=True)
_m("vision", 2021, "repair", "Optogenetics: partial sight in a blind man",
   "Sahel et al.: retinal ganglion cells made light-sensitive by gene therapy, plus goggles that convert the scene to amber light pulses. One patient could locate and count objects.",
   src="https://www.nature.com/articles/s41591-021-01351-4", hybrid=True)
_m("vision", 2023, "prevent", "First drugs that slow geographic atrophy",
   "Pegcetacoplan (Syfovre, Feb 2023) and avacincaptad (Izervay, Aug 2023) slow dry-AMD lesion growth by about 15–20%. They do not restore vision.",
   src="https://www.fda.gov/drugs/news-events-human-drugs/fda-approves-first-treatment-geographic-atrophy")
_m("vision", 2023, "substitute", "Be My AI: a large model describes the world",
   "Be My Eyes adds GPT-4 image description alongside its 7-million-volunteer human network: AI first, a human when it is unsure.",
   basis="reported", src="https://www.bemyeyes.com/", ai=True, hybrid=True)
_m("vision", 2024, "bypass", "Neuralink Blindsight: Breakthrough designation",
   "A cortical implant aimed at people with no working eyes or optic nerves. As of Nov 2026, no human implant has been reported.",
   basis="reported", src="https://glance.eyesoneyecare.com/stories/2024-09-19/neuralink-s-blindsight-implant-receives-fda-breakthrough-device-designation/")
_m("vision", 2025, "bypass", "PRIMA results (NEJM): reading letters again",
   "A 2 mm photovoltaic subretinal chip for geographic atrophy, driven by near-infrared images from glasses. About 80% of assessed patients gained clinically meaningful acuity at 12 months.",
   src="https://doi.org/10.1056/NEJMoa2501396", hybrid=True, ai=True)
_m("vision", 2026, "bypass", "PRIMA gets the CE mark (EU)",
   "Commercial in the EU for geographic atrophy (July 2026); US Humanitarian Use designation, not yet approved. Reimbursement is decided country by country.",
   basis="reported", src="https://touchophthalmology.com/insight/prima-retinal-implant-receives-ce-mark-for-vision-restoration-in-geographic-atrophy/", hybrid=True)
_m("vision", 2026, "substitute", "AI glasses as everyday low-vision aids",
   "Camera glasses (Meta Ray-Ban with Be My Eyes, Envision, others) read signs and describe scenes hands-free. Battery life and privacy rules are the limits.",
   basis="reported", src="https://www.bemyeyes.com/", ai=True)
# vision future
_m("vision", 2028, "bypass", "PRIMA in the US and a higher-resolution chip",
   "A Humanitarian Device Exemption for the US and smaller pixels for better acuity. Sight would still be monochrome and central-only.",
   basis="editorial", y_lo=2027, y_hi=2030, conf="medium", hybrid=True)
_m("vision", 2029, "bypass", "First human cortical vision implants report",
   "Blindsight, Gennaris (Monash), Orion successors. Expect phosphene 'pixel' vision useful for mobility, not natural sight.",
   basis="editorial", y_lo=2027, y_hi=2033, conf="low-medium")
_m("vision", 2030, "substitute", "Conversational AI guide in glasses, offline",
   "On-device models that guide navigation, read and answer questions about the scene without a network. Most likely to reach millions.",
   basis="editorial", y_lo=2027, y_hi=2031, conf="high", ai=True)
_m("vision", 2032, "repair", "Optic-nerve repair proven in humans",
   "Partial epigenetic reprogramming and neuroprotection for glaucoma and optic neuropathy are entering first-in-human studies around 2026. An efficacy proof is a long shot.",
   basis="editorial", y_lo=2030, y_hi=2040, conf="low")
_m("vision", 2030, "correct", "WHO 2030 eye-care coverage targets",
   "Targets are +40 percentage points for refractive-error coverage and +30 for cataract-surgery coverage. A 2025 Lancet Global Health analysis says the current pace is too slow to meet them.",
   basis="sourced", src="https://www.who.int/publications/i/item/9789240058002", y_lo=2030, y_hi=2030, conf="low")

# --- Hearing ----------------------------------------------------------------------------------------
_m("hearing", 1650, "amplify", "Ear trumpets",
   "Passive horns that collect sound. They worked by acoustics alone and were used for 300 years.",
   src="https://www.sciencemuseum.org.uk/objects-and-stories/medicine/hearing-aids")
_m("hearing", 1760, "substitute", "Signed-language schooling (Paris)",
   "Abbé de l'Épée's free school for deaf children builds education on sign. India's ISLRTC (2015) and the ISL dictionary continue this line.",
   src="https://islrtc.nic.in/")
_m("hearing", 1902, "amplify", "Electric hearing aid (Akouphone)",
   "A carbon-microphone telephone amplifier carried in a box. Then came vacuum tubes in the 1920s–40s.",
   src="https://www.sciencemuseum.org.uk/objects-and-stories/medicine/hearing-aids")
_m("hearing", 1952, "amplify", "Transistor hearing aid",
   "The Sonotone 1010 is the first consumer product to use transistors. Hearing aids pulled miniaturisation forward for all electronics.",
   src="", basis="history")
_m("hearing", 1957, "bypass", "Electrical stimulation of the auditory nerve",
   "Djourno and Eyriès in Paris make a deaf patient perceive sound through an electrode: the idea behind every cochlear implant.",
   src="", basis="history")
_m("hearing", 1978, "bypass", "Multichannel cochlear implant (Melbourne)",
   "Graeme Clark's multichannel implant codes pitch by place along the cochlea. It becomes the Nucleus 22, FDA-approved for adults in 1985 and children in 1990.",
   src="https://www.nidcd.nih.gov/health/cochlear-implants")
_m("hearing", 1996, "amplify", "Fully digital hearing aid",
   "Widex Senso puts a DSP in the ear. Since then hearing aids have improved through algorithms, not just stronger amplification.",
   basis="reported", src="")
_m("hearing", 2014, "bypass", "Hybrid (electro-acoustic) cochlear implant",
   "Nucleus Hybrid L24: a short electrode covers high frequencies while the person's own low-frequency hearing is amplified in the same ear. A literal hybrid of old and new.",
   src="https://www.accessdata.fda.gov/cdrh_docs/pdf13/P130016A.pdf", hybrid=True)
_m("hearing", 2019, "substitute", "Live captions on a phone",
   "Google Live Transcribe and later system-wide live captions on Android and iOS: speech-to-text for everyone, free.",
   basis="reported", src="", ai=True)
_m("hearing", 2021, "amplify", "Hearing aids with neural-network processing",
   "Oticon More ships a DNN trained on 12 million sound scenes. Hearing aids start to learn what speech sounds like instead of following hand-tuned rules.",
   basis="reported", src="", ai=True)
_m("hearing", 2022, "amplify", "US over-the-counter hearing aids",
   "The FDA rule (effective Oct 2022) lets adults with mild-to-moderate loss buy aids without an audiologist. Prices fall from about US$4,000 a pair toward US$200–1,000.",
   src="https://www.fda.gov/medical-devices/hearing-aids/otc-hearing-aids-what-you-should-know")
_m("hearing", 2023, "repair", "FX-322 regeneration drug fails",
   "Frequency Therapeutics' hair-cell regeneration drug misses its Phase 2b endpoint and the programme ends. Regrowing hair cells in adults is still unsolved.",
   basis="reported", src="https://www.fiercebiotech.com/biotech/frequency-therapeutics-hearing-loss-drug-fails-phase-2b", setback=True)
_m("hearing", 2023, "prevent", "ACHIEVE: hearing aids and cognition",
   "No effect on 3-year cognitive decline overall, but a 48% slower decline in the older, higher-risk group. Treating hearing may protect the brain; still debated.",
   src="https://doi.org/10.1016/S0140-6736(23)01406-X")
_m("hearing", 2023, "bypass", "Tinnitus neuromodulation (Lenire)",
   "FDA De Novo for bimodal sound + tongue stimulation. Modest average benefit; tinnitus has no cure.",
   src="", basis="history")
_m("hearing", 2024, "repair", "Gene therapy restores hearing in deaf children (Shanghai)",
   "Shu Yilai's Fudan team (Lancet, Jan 2024) injects OTOF gene therapy into the cochlea; 5 of 6 children gained hearing. Bilateral results followed in Nature Medicine.",
   src="https://doi.org/10.1016/S0140-6736(23)02874-X")
_m("hearing", 2024, "amplify", "Earbuds become hearing aids",
   "The FDA authorises the AirPods Pro hearing-aid feature (Sept 2024): a hearing test and fitting on a phone. Samsung's Galaxy Buds feature followed in 2026.",
   src="https://www.fda.gov/news-events/press-announcements/fda-authorizes-first-over-counter-hearing-aid-software", ai=True)
_m("hearing", 2024, "amplify", "Dedicated AI chip for speech in noise",
   "Phonak Sphere Infinio runs a DNN on its own chip to separate voices from noise in real time. In 2026, Phonak EON and Oticon Reveal run two networks in parallel.",
   basis="reported", src="https://hearingreview.com/hearing-products/hearing-aids/inside-the-ai-engines-powering-2026s-premium-hearing-aids", ai=True)
_m("hearing", 2026, "repair", "Otarmeni: first approved gene therapy for deafness",
   "FDA accelerated approval (23 Apr 2026) for OTOF hearing loss, based on CHORD trial audiometry; 5 of 12 reached normal hearing at 48 weeks. Regeneron says it will be free in the US. OTOF causes only a small share of congenital deafness.",
   basis="reported", src="https://medcitynews.com/2026/04/regeneron-gene-therapy-hearing-loss-otarmeni-fda-approval-otof-otoferlin-db-oto-regn/")
_m("hearing", 2024, "correct", "China bulk-buying cuts cochlear implant prices about 75%",
   "Volume-based procurement brings implant prices to around CNY 50,000 (about US$6,900), with domestic maker Nurotron among the winning bidders.",
   basis="reported", src="https://www2.yicaiglobal.com/news/chinas-fifth-bulk-buying-round-slashes-cochlear-implant-prices-by-75")
# hearing future
_m("hearing", 2028, "amplify", "Hearing aids that follow attention",
   "Beamforming steered by gaze or head direction is close. Steering by brain signals (EEG in the earpiece) is research-stage.",
   basis="editorial", y_lo=2027, y_hi=2032, conf="medium", ai=True, hybrid=True)
_m("hearing", 2029, "bypass", "Fully implantable cochlear implants",
   "No external processor; the microphone and battery go under the skin. Early systems exist; battery life and microphone quality limit them.",
   basis="editorial", y_lo=2027, y_hi=2032, conf="medium")
_m("hearing", 2031, "repair", "Gene therapy beyond OTOF",
   "GJB2 (connexin 26) is the most common genetic cause and much harder to treat because it affects support cells. Expect 1–3 more genes treated by the early 2030s.",
   basis="editorial", y_lo=2028, y_hi=2035, conf="low-medium")
_m("hearing", 2031, "bypass", "Optogenetic cochlear implant first-in-human",
   "Light instead of current gives finer pitch resolution (Göttingen work in animals), but needs gene therapy plus an implant.",
   basis="editorial", y_lo=2028, y_hi=2034, conf="low-medium", hybrid=True)
_m("hearing", 2036, "repair", "Hair-cell regeneration for age-related loss",
   "The prize is the 1.5 billion. Repeated drug failures since 2020 put this past the mid-2030s, if it comes at all.",
   basis="editorial", y_lo=2032, y_hi=2045, conf="low")

# --- Locomotor --------------------------------------------------------------------------------------
_m("locomotor", -300, "substitute", "Capua leg (Roman bronze and wood)",
   "One of the oldest known prosthetic legs. For two thousand years limbs stayed wood, leather and metal.",
   src="", basis="history")
_m("locomotor", 1564, "substitute", "Ambroise Paré's mechanical limbs",
   "A French barber-surgeon designs articulated hands and legs for amputated soldiers. War drove prosthetic advances again in 1865, 1918 and 1945.",
   src="", basis="history")
_m("locomotor", 1912, "substitute", "Split-hook body-powered prosthesis",
   "David Dorrance's cable-operated hook is still among the most-used upper-limb devices because it is cheap, durable and gives feedback through the harness.",
   basis="reported", src="")
_m("locomotor", 1933, "substitute", "Folding wheelchair (Everest & Jennings)",
   "A cross-brace folding frame makes the wheelchair fit in a car. WHO now estimates about 80 million people need one.",
   basis="reported", src="https://www.who.int/publications/i/item/9789240049451")
_m("locomotor", 1955, "prevent", "Polio vaccine",
   "Salk's vaccine (1955) and Sabin's oral vaccine end the largest cause of childhood paralysis. India is certified polio-free in 2014, but lakhs of adults live with the sequelae.",
   src="https://www.who.int/news-room/fact-sheets/detail/poliomyelitis")
_m("locomotor", 1965, "substitute", "Myoelectric hands",
   "Muscle signals at the stump drive a motorised hand (Soviet work from 1958, Otto Bock from the 1960s). Control was one open/close signal for decades.",
   basis="reported", src="")
_m("locomotor", 1968, "substitute", "Jaipur Foot",
   "Dr P.K. Sethi and craftsman Ram Chandra Sharma make a rubber-and-wood foot that allows squatting, barefoot walking and farm work, for a few thousand rupees. BMVSS (1975) fits it free.",
   src="https://www.jaipurfoot.org/")
_m("locomotor", 1990, "bypass", "Osseointegrated limb (Gothenburg)",
   "A titanium implant in the bone replaces the socket, which removes chafing and improves sense of position. FDA cleared the OPRA system in 2015 under an HDE.",
   src="", basis="history")
_m("locomotor", 1997, "amplify", "Microprocessor knee (C-Leg)",
   "Sensors adjust knee damping 50 times a second, so fewer falls. It costs tens of thousands of dollars, which keeps it out of reach for most of the world.",
   basis="reported", src="")
_m("locomotor", 2002, "bypass", "Targeted muscle reinnervation",
   "Todd Kuiken reroutes arm nerves to chest muscles so the prosthesis can read many intended movements. Surgery plus electronics: an early hybrid.",
   src="", basis="history", hybrid=True)
_m("locomotor", 2006, "bypass", "BrainGate: cursor control by thought",
   "A Utah array in motor cortex lets a man with tetraplegia move a cursor (Nature 2006); a robotic arm followed in 2012. Wired, lab-only, academic.",
   src="https://www.nature.com/articles/nature04970")
_m("locomotor", 2014, "amplify", "Personal-use exoskeleton (ReWalk)",
   "The first FDA clearance for home use by people with spinal cord injury. About US$100,000; slow walking with crutches, so most users still prefer the wheelchair day to day.",
   src="", basis="history")
_m("locomotor", 2014, "prevent", "India certified polio-free",
   "The WHO South-East Asia Region is certified polio-free in March 2014, removing the main cause of childhood locomotor disability in India.",
   src="", basis="history")
_m("locomotor", 2018, "bypass", "Spinal stimulation lets paralysed people walk (STIMO)",
   "Courtine and Bloch (EPFL/CHUV): timed epidural stimulation plus rehab; some recovered voluntary control even with stimulation off.",
   src="https://www.nature.com/articles/s41586-018-0649-2")
_m("locomotor", 2021, "bypass", "Vagus nerve stimulation for stroke arm recovery",
   "Vivistim: FDA-approved VNS paired with rehabilitation movements to boost plasticity after stroke.",
   src="https://www.accessdata.fda.gov/cdrh_docs/pdf21/P210007A.pdf", hybrid=True)
_m("locomotor", 2023, "bypass", "The digital bridge: brain to spine",
   "Lorach et al. (Nature): a wireless cortical implant decodes the intent to walk and drives spinal stimulation, giving natural stepping control years after injury.",
   src="https://www.nature.com/articles/s41586-023-06094-5", hybrid=True, ai=True)
_m("locomotor", 2024, "bypass", "Neuralink's first human implant",
   "Noland Arbaugh controls a computer by thought from January 2024. Most threads retracted early and software recovered much of the performance.",
   basis="reported", src="https://neuralink.com/blog/")
_m("locomotor", 2024, "bypass", "Nerve-driven bionic leg (AMI)",
   "Hugh Herr's group (Nature Medicine): surgery that keeps muscle pairs connected lets the brain drive a robotic ankle; 41% faster walking than with a standard prosthesis.",
   src="https://www.nature.com/articles/s41591-024-02994-9", hybrid=True)
_m("locomotor", 2024, "amplify", "Medicare pays for personal exoskeletons",
   "From April 2024, CMS classifies personal exoskeletons as a brace benefit, so the price becomes reimbursable in the US.",
   basis="reported", src="")
_m("locomotor", 2024, "bypass", "Non-invasive spinal stimulation cleared (ARC-EX)",
   "Onward's ARC-EX: FDA De Novo (Dec 2024) to improve hand strength and sensation in incomplete cervical SCI, with home use cleared in Nov 2025.",
   src="https://www.massdevice.com/onward-fda-clearance-non-invasive-spinal-cord-stim/")
_m("locomotor", 2025, "amplify", "Consumer exoskeletons scale in China",
   "Hypershell and others sell 2 kg hip-assist units for US$800–1,700, shipping tens of thousands a year to 70+ countries; renting them on Mount Tai becomes a news story. They help people who can already walk. They do not make paraplegics walk.",
   basis="reported", src="https://pandaily.com/hypershell-raises-50-m-in-series-b-round-becomes-world-s-top-selling-consumer-exoskeleton", ai=True)
_m("locomotor", 2026, "bypass", "China approves the first commercial implanted BCI (NEO)",
   "NMPA Class III approval (13 Mar 2026) for Neuracle's NEO. It is an epidural implant (it does not penetrate the cortex) that drives a robotic glove for hand grasp in cervical SCI, and it was given a national insurance code.",
   basis="reported", src="https://www.technologyreview.com/2026/06/01/1138133/china-world-first-brain-chip/", hybrid=True)
_m("locomotor", 2026, "amplify", "China exoskeleton sales up about 44%",
   "Ministry of Commerce: exoskeleton sales on tracked platforms rose 44.4% year on year (Jan–Oct 2026); Shanghai subsidises senior-friendly units by up to 20%.",
   basis="reported", src="https://www.cryptopolitan.com/china-exoskeleton-sales-record-robotic-push/")
_m("locomotor", 2026, "bypass", "Neuralink LINK pivotal trial cleared",
   "FDA clears the first US pivotal trial of an implanted BCI (25 Nov 2026), for ALS, with 30+ people implanted to date. It is still not approved for sale.",
   basis="reported", src="https://www.digitaltrends.com/computing/fda-clears-neuralink-to-start-the-first-pivotal-us-trial-of-an-implantable-brain-computer-interface/")
# locomotor future
_m("locomotor", 2028, "amplify", "Exoskeleton standards and mass-market assist",
   "Expect safety standards, pharmacy-style fitting and rental, and the first evidence on falls in older adults. Price falls toward phone-level.",
   basis="editorial", y_lo=2027, y_hi=2030, conf="medium-high", ai=True)
_m("locomotor", 2029, "bypass", "First US-approved implanted BCI",
   "A pivotal trial of 1–2 years plus FDA review puts the earliest US market authorisation around 2028–2030, most likely for communication in ALS before mobility.",
   basis="editorial", y_lo=2028, y_hi=2031, conf="medium")
_m("locomotor", 2030, "bypass", "Implanted spinal stimulation for walking approved",
   "ARC-IM pivotal (blood pressure first, walking in the EIGER feasibility study); a digital-bridge product would follow later.",
   basis="editorial", y_lo=2028, y_hi=2033, conf="medium", hybrid=True)
_m("locomotor", 2030, "bypass", "BCI-driven wheelchair and exoskeleton at home",
   "China's NEO-plus-glove model extended to wheelchairs and exoskeletons, likely first in Chinese insurance-coded use.",
   basis="editorial", y_lo=2027, y_hi=2033, conf="medium", hybrid=True, ai=True)
_m("locomotor", 2036, "repair", "Regenerative repair of spinal cord injury",
   "Cell grafts, scar-dissolving agents and rehabilitation in combination. Some functional gains are plausible; a cure of complete SCI is not expected.",
   basis="editorial", y_lo=2032, y_hi=2045, conf="low")

# Short labels drawn on the timeline for key milestones (others show on hover)
SHORT = {
    'Neuralink LINK pivotal trial cleared': 'Neuralink pivotal',
    "Neuralink's first human implant": 'Neuralink #1',
    'Braille code': 'Braille',
    'First intraocular lens (Ridley)': 'First IOL',
    'Argus II retinal prosthesis (FDA HDE)': 'Argus II',
    'Luxturna: first US in-vivo gene therapy': 'Luxturna',
    'PRIMA gets the CE mark (EU)': 'PRIMA CE mark',
    'First human cortical vision implants report': 'Cortical implants?',
    'Conversational AI guide in glasses, offline': 'AI guide glasses',
    'Ear trumpets': 'Ear trumpet',
    'Transistor hearing aid': 'Transistor aid',
    'Multichannel cochlear implant (Melbourne)': 'Multichannel CI',
    'Hearing aids with neural-network processing': 'DNN hearing aid',
    'Otarmeni: first approved gene therapy for deafness': 'Gene therapy (FDA)',
    'Hair-cell regeneration for age-related loss': 'Hair-cell regrowth?',
    'Polio vaccine': 'Polio vaccine',
    'Jaipur Foot': 'Jaipur Foot',
    'BrainGate: cursor control by thought': 'BrainGate',
    'Personal-use exoskeleton (ReWalk)': 'ReWalk',
    'The digital bridge: brain to spine': 'Digital bridge',
    'China approves the first commercial implanted BCI (NEO)': 'NEO (China)',
    'First US-approved implanted BCI': 'US BCI approval',
    'Regenerative repair of spinal cord injury': 'Cord repair?',
}
for _x in M:
    if _x["name"] in SHORT:
        _x["short"] = SHORT[_x["name"]]

MILESTONES = M

# ----------------------------------------------------------------------------------------------------
# Then / Now / Next narrative per domain
# ----------------------------------------------------------------------------------------------------
ERAS = {
    "vision": {
        "then": [
            ("Optics and surgery", "Spectacles (c.1286), intraocular lenses (1949) and small-incision cataract surgery (1967) solved the two biggest causes long ago. Delivering them is the problem."),
            ("Touch and sound", "Braille (1824), the long cane (1944), talking books and the Kurzweil reader (1976): substitution, not restoration."),
            ("No restoration", "Lost retina or optic nerve meant permanent blindness."),
        ],
        "now": [
            ("AI describes the world", "Phone apps and camera glasses read text, name objects and describe scenes; a human volunteer is the fallback (Be My AI)."),
            ("Screening by algorithm", "Autonomous AI grades diabetic retinopathy (FDA 2018); India runs AI-assisted camps where retina specialists are scarce."),
            ("First restorations, narrow", "Luxturna for one gene (2017), PRIMA subretinal chip CE-marked for geographic atrophy (2026), drugs that slow GA. Each helps a defined subgroup."),
            ("Implant risk is real", "Argus II users lost support in 2020. Long-term servicing is now a design requirement."),
        ],
        "next": [
            ("Glasses that talk (high confidence)", "Offline conversational guides on-device by about 2030: the largest reach of any new vision technology."),
            ("Cortical implants (low-medium)", "Blindsight and others aim at people with no eyes or optic nerve. Expect pixelated phosphene vision for mobility."),
            ("Optic nerve repair (low)", "Reprogramming and neuroprotection are entering humans. Glaucoma vision loss is still permanent today."),
        ],
        "unsolved": "Lost retinal ganglion cells and optic nerve (glaucoma, optic atrophy) cannot be restored. More than a billion people are still not reached by century-old fixes.",
    },
    "hearing": {
        "then": [
            ("Acoustic and then electronic amplification", "Ear trumpets → carbon (1902) → vacuum tube → transistor (1952) → digital (1996)."),
            ("Signed languages and lip-reading", "Deaf communities built their own languages and education. Substitution was a culture, not a stopgap."),
            ("Cochlear implant", "1957 first nerve stimulation; multichannel 1978; children approved in 1990. Now about 1 million implants worldwide."),
        ],
        "now": [
            ("AI inside the hearing aid", "DNN chips separate speech from noise in real time (2021 onwards). Speech in a noisy room is the problem users most want solved."),
            ("Consumer channel", "OTC hearing aids (US 2022), earbuds with clinical-grade hearing-aid modes (2024), app-based hearing tests. Cost and stigma both fall."),
            ("Captions everywhere", "Live captions on every phone; LLMs add summaries and translation. Sign-language AI is still poor."),
            ("Gene therapy for one gene", "OTOF therapy restored hearing in children (Shanghai 2024); Otarmeni got FDA accelerated approval in April 2026."),
        ],
        "next": [
            ("Attention-steered hearing (medium)", "Aids that amplify the voice you are looking at; brain-steered versions later."),
            ("More genes, older patients (low-medium)", "GJB2 and others, and treatment beyond early childhood."),
            ("Regeneration (low)", "Regrowing hair cells for age-related loss: repeated failures so far."),
        ],
        "unsolved": "Age-related and noise-induced loss is permanent: dead hair cells and synapses do not come back. AI makes the remaining signal clearer, but it cannot recreate lost frequency resolution.",
    },
    "locomotor": {
        "then": [
            ("Wood, leather, steel", "Peg legs to split hooks (1912). Wars drove each step forward."),
            ("Frugal engineering from India", "Jaipur Foot (1968): squat, walk barefoot, work fields. Calipers for polio survivors."),
            ("Prevention", "The polio vaccine removed the largest cause of childhood paralysis; India was certified polio-free in 2014."),
        ],
        "now": [
            ("Smart prostheses", "Microprocessor knees, multi-grip hands, osseointegration, nerve-driven ankles (AMI 2024). Excellent but costly."),
            ("Spinal stimulation", "ARC-EX cleared (2024) for hand function; the brain-spine digital bridge (2023) restores natural stepping in trials."),
            ("BCIs leave the lab", "Neuralink 30+ implants and a pivotal trial (Nov 2026); China's Neuracle NEO is the first commercial approval (Mar 2026)."),
            ("Exoskeletons split in two", "Medical (about US$100k, for SCI, supervised) versus consumer (about US$1k, hip assist, for people who can walk). China dominates the consumer side."),
        ],
        "next": [
            ("Cheap assist for ageing (medium-high)", "Consumer exoskeletons become a standard aid for frailty, knee OA and stroke recovery once standards and evidence arrive."),
            ("Approved implanted BCIs (medium)", "US around 2028–31, China already; communication first, mobility after."),
            ("Cord repair (low)", "Regeneration plus stimulation gives partial recovery; a complete-injury cure is not on the horizon."),
        ],
        "unsolved": "A completely severed spinal cord and a lost limb cannot be regrown. Bypass technologies restore some control, but slowly, expensively and for few people.",
    },
}

# ----------------------------------------------------------------------------------------------------
# Solvability matrix (editorial). 0 nothing credible · 1 lab/animal · 2 human trials · 3 approved but niche/costly
# 4 routine and widely available (where health systems deliver it). None = rung not applicable.
# ----------------------------------------------------------------------------------------------------
LEVELS = [
    {"v": 0, "label": "Nothing credible"},
    {"v": 1, "label": "Lab / animal"},
    {"v": 2, "label": "Human trials"},
    {"v": 3, "label": "Approved, niche or costly"},
    {"v": 4, "label": "Routine (if delivered)"},
]


def _c(prevent, correct, amplify, substitute, bypass, repair):
    return dict(zip([r["id"] for r in RUNGS], [prevent, correct, amplify, substitute, bypass, repair]))


# each cell: (2026 level, 2035 expected level, example)
CONDITIONS = [
    # vision
    {"domain": "vision", "name": "Refractive error and presbyopia", "people": "~1 billion unaddressed (near + distance)",
     "cells": _c((2, 3, "Myopia control: low-dose atropine, outdoor time, special lenses"), (4, 4, "Glasses for about US$2; laser surgery"), None, None, None, None)},
    {"domain": "vision", "name": "Cataract", "people": "~94 million with unaddressed cataract",
     "cells": _c((0, 1, "No proven prevention beyond UV and smoking"), (4, 4, "15-minute surgery with an IOL (Aravind model)"), None, None, None, (1, 1, "Lens regeneration done in children (2016), not adults"))},
    {"domain": "vision", "name": "Glaucoma", "people": "~7.7 million blind or impaired",
     "cells": _c((3, 4, "Pressure drops; AI optic-disc screening"), (0, 0, "Lost vision cannot be corrected"), (3, 3, "Magnifiers, contrast aids"), (4, 4, "Screen readers, AI description"), (1, 2, "Cortical implants for people with no optic nerve"), (1, 2, "Reprogramming and neuroprotection entering humans"))},
    {"domain": "vision", "name": "Diabetic retinopathy", "people": "~4 million blind or impaired",
     "cells": _c((4, 4, "AI screening plus laser and anti-VEGF"), (3, 3, "Vitrectomy"), (3, 3, "Low-vision aids"), (4, 4, "AI description"), None, (1, 2, "Cell therapy research"))},
    {"domain": "vision", "name": "Dry AMD / geographic atrophy", "people": "~8 million blind or impaired from AMD",
     "cells": _c((3, 3, "Complement inhibitors slow GA ~15–20%"), (0, 0, "Not correctable"), (3, 4, "Magnifiers, e-readers"), (4, 4, "AI glasses"), (3, 3, "PRIMA chip (CE 2026)"), (2, 2, "RPE cell patches in trials"))},
    {"domain": "vision", "name": "Inherited retinal disease (e.g. RP)", "people": "~2 million worldwide",
     "cells": _c((0, 1, "Genetic counselling only"), (0, 0, "Not correctable"), (3, 3, "Night-vision aids"), (4, 4, "Braille, cane, AI"), (2, 2, "Argus II withdrawn; optogenetics in trials"), (3, 3, "Luxturna for RPE65; other genes in trials"))},
    # hearing
    {"domain": "hearing", "name": "Age-related hearing loss", "people": "Most of the 1.5 billion",
     "cells": _c((1, 2, "Noise and vascular risk; hearing care may slow cognitive decline"), None, (4, 4, "AI hearing aids, OTC, earbuds"), (4, 4, "Live captions"), (4, 4, "Cochlear implant when severe"), (1, 2, "Hair-cell regeneration failed so far (FX-322)"))},
    {"domain": "hearing", "name": "Noise-induced loss", "people": "~1 billion young people at risk (WHO)",
     "cells": _c((4, 4, "Ear protection and safe-listening limits: known, rarely enforced"), None, (4, 4, "Hearing aids"), (4, 4, "Captions"), (3, 3, "CI if severe"), (1, 2, "Synapse-repair drugs in early trials"))},
    {"domain": "hearing", "name": "Congenital genetic deafness (OTOF)", "people": "~1–8% of congenital deafness",
     "cells": _c((3, 3, "Newborn screening, genetic diagnosis"), None, (3, 3, "Hearing aids give little benefit for OTOF"), (4, 4, "Sign language"), (4, 4, "Cochlear implant in infancy"), (3, 4, "Otarmeni (FDA 2026)"))},
    {"domain": "hearing", "name": "Other genetic deafness (e.g. GJB2)", "people": "Largest genetic group",
     "cells": _c((3, 3, "Carrier screening"), None, (3, 3, "Hearing aids"), (4, 4, "Sign language"), (4, 4, "Cochlear implant"), (1, 2, "Harder targets: support cells"))},
    {"domain": "hearing", "name": "Chronic otitis media / conductive", "people": "Large share of LMIC hearing loss",
     "cells": _c((3, 4, "Hygiene, early antibiotics, vaccines"), (4, 4, "Tympanoplasty, ossicle surgery"), (4, 4, "Bone-conduction devices"), (4, 4, "Captions"), None, None)},
    {"domain": "hearing", "name": "Absent or damaged auditory nerve", "people": "Rare (NF2, nerve aplasia)",
     "cells": _c((0, 0, "—"), None, (0, 0, "Aids cannot help"), (4, 4, "Sign language, captions"), (3, 3, "Auditory brainstem implant"), (0, 1, "Nerve regrowth: lab"))},
    # locomotor
    {"domain": "locomotor", "name": "Limb amputation", "people": "~58 million living with traumatic amputation (GBD 2017); diabetes adds many more",
     "cells": _c((3, 3, "Diabetic foot care, road safety"), None, (3, 4, "Microprocessor knees and powered ankles"), (4, 4, "Jaipur Foot to myoelectric hands"), (3, 3, "Osseointegration, TMR, AMI"), (0, 0, "Limb regrowth: none"))},
    {"domain": "locomotor", "name": "Spinal cord injury", "people": "~15 million (WHO)",
     "cells": _c((3, 3, "Road and fall safety"), None, (3, 3, "Medical exoskeletons"), (4, 4, "Wheelchairs"), (3, 3, "ARC-EX, NEO BCI glove; digital bridge in trials"), (1, 2, "Cell grafts and scar agents in trials"))},
    {"domain": "locomotor", "name": "Stroke hemiparesis", "people": "~94 million stroke survivors (GBD 2021)",
     "cells": _c((4, 4, "BP, AF and statin control"), None, (3, 4, "Rehab robots, FES, assist exoskeletons"), (4, 4, "Canes, wheelchairs"), (3, 3, "Vivistim VNS; BCI rehab"), (1, 2, "Stem cells: mixed trials"))},
    {"domain": "locomotor", "name": "Cerebral palsy", "people": "~17 million worldwide",
     "cells": _c((3, 3, "Magnesium sulphate, perinatal care"), (3, 3, "Orthopaedic surgery, SDR"), (3, 3, "Orthoses, gait trainers"), (4, 4, "Wheelchairs, AAC"), (1, 2, "Stimulation research"), (1, 1, "Cell therapy: unproven"))},
    {"domain": "locomotor", "name": "Polio sequelae", "people": "Millions of adults, esp. South Asia",
     "cells": _c((4, 4, "Vaccination"), (3, 3, "Corrective surgery"), (4, 4, "Calipers, KAFOs"), (4, 4, "Wheelchairs"), None, (0, 0, "—"))},
    {"domain": "locomotor", "name": "Age-related mobility loss (OA, frailty)", "people": "Hundreds of millions",
     "cells": _c((3, 3, "Exercise, weight, fall prevention"), (4, 4, "Joint replacement"), (2, 4, "Consumer exoskeletons (evidence pending)"), (4, 4, "Walkers, scooters"), None, (1, 2, "Cartilage regeneration"))},
    {"domain": "locomotor", "name": "Duchenne muscular dystrophy", "people": "~1 in 3,500–5,000 boys",
     "cells": _c((2, 3, "Carrier and newborn screening"), None, (3, 3, "Orthoses, powered chairs"), (4, 4, "Powered wheelchairs"), None, (2, 3, "Exon skipping; Elevidys approved but contested"))},
]


def _cell_out(v):
    if v is None:
        return None
    return {"v26": v[0], "v35": v[1], "ex": v[2]}


# ----------------------------------------------------------------------------------------------------
# How AI helps, per job, per domain — plus where it does not
# ----------------------------------------------------------------------------------------------------
AI_JOBS = [
    {"job": "Perceive for the user", "vision": "Scene description, OCR, face and currency recognition in glasses", "hearing": "Captions, sound alerts (doorbell, alarm, baby)", "locomotor": "Stair and terrain recognition in prosthetic legs and exoskeletons", "maturity": 4},
    {"job": "Clean the signal", "vision": "PRIMA and implant image processing; contrast enhancement", "hearing": "DNN speech-in-noise separation on the hearing-aid chip", "locomotor": "EMG pattern recognition for multi-grip hands", "maturity": 4},
    {"job": "Decode intent from nerve or brain", "vision": "(cortical stimulation encoding, early)", "hearing": "Speech BCIs: 97% accuracy in ALS (NEJM 2024)", "locomotor": "BCI cursor, glove, walking intent (digital bridge)", "maturity": 3},
    {"job": "Close the control loop", "vision": "Adaptive phosphene mapping", "hearing": "Automatic CI and hearing-aid fitting", "locomotor": "Exoskeleton torque timing; stimulation timed to gait", "maturity": 3},
    {"job": "Find and fit at scale", "vision": "Autonomous retinopathy screening; phone acuity tests", "hearing": "App and earbud hearing tests; remote fitting", "locomotor": "Phone gait analysis; 3D-scanned sockets", "maturity": 3},
    {"job": "Design the biology", "vision": "AAV capsid and opsin design", "hearing": "Capsids that reach the inner ear; dual-AAV designs", "locomotor": "Molecule search for cord repair", "maturity": 2},
]
AI_LIMITS = [
    ("Dead cells stay dead", "No algorithm recreates hair cells, retinal ganglion cells or cord axons. AI only works on the signal that is left."),
    ("Surgeons and fitters are the bottleneck", "Cataract surgery, cochlear implantation and prosthetic fitting need trained people in district hospitals. AI triage helps; it does not operate."),
    ("Cost and reimbursement", "A US$1 algorithm on a US$100,000 device is still a US$100,000 device. China's bulk-buying cut CI prices about 75% through policy, not AI."),
    ("Who services the implant in 20 years?", "Argus II showed that a company exit can switch off a body part. Open specifications and escrowed servicing matter as much as electrode count."),
    ("Training time and trust", "BCI users train for weeks; CI users take months to learn to hear with the implant. Learning is slow and human."),
]

HYBRIDS = [
    {"name": "Electro-acoustic cochlear implant", "domain": "hearing", "mix": "Natural low-frequency hearing + electrode for highs", "status": "Approved (FDA 2014)"},
    {"name": "Gene therapy with a CI fallback", "domain": "hearing", "mix": "OTOF gene therapy in one ear, CI or the option kept for the other", "status": "Clinical practice in trials"},
    {"name": "Hearing aid + phone + captions + LLM", "domain": "hearing", "mix": "Earbud amplification, live captions and AI summary in one ecosystem", "status": "Consumer, 2024–26"},
    {"name": "PRIMA chip + AR glasses", "domain": "vision", "mix": "Photovoltaic implant powered by near-infrared images from camera glasses", "status": "CE mark 2026"},
    {"name": "Optogenetics + goggles", "domain": "vision", "mix": "Gene therapy makes cells light-sensitive; goggles convert the scene to pulses", "status": "Trial (2021)"},
    {"name": "AI first, human second", "domain": "vision", "mix": "Be My AI describes; a volunteer joins when AI is unsure", "status": "Consumer, 2023–"},
    {"name": "Digital bridge", "domain": "locomotor", "mix": "Cortical ECoG implant + AI decoder + spinal stimulation", "status": "Trial (Nature 2023)"},
    {"name": "BCI + robotic glove (NEO)", "domain": "locomotor", "mix": "Epidural implant reads grasp intent; soft glove moves the hand", "status": "Approved China 2026"},
    {"name": "AMI surgery + powered ankle", "domain": "locomotor", "mix": "Re-paired muscles give the brain proprioception to drive a robot", "status": "Research (Nat Med 2024)"},
    {"name": "Exoskeleton + FES", "domain": "locomotor", "mix": "Motors plus electrically stimulated own muscles", "status": "Research and rehab clinics"},
]

# ----------------------------------------------------------------------------------------------------
# Reach ladder: how many people each technology reaches (log scale) — order of magnitude matters, not precision
# ----------------------------------------------------------------------------------------------------
REACH = [
    {"name": "Neuralink implants", "domain": "locomotor", "people": 30, "basis": "reported", "note": "'30+' reported Nov 2026; 21 at the last formal count (Jan 2026)"},
    {"name": "PRIMA (trials + early EU)", "domain": "vision", "people": 60, "basis": "reported", "note": "38 in the PRIMAvera trial plus earlier feasibility studies"},
    {"name": "OTOF gene therapy (all trials)", "domain": "hearing", "people": 80, "basis": "editorial", "note": "Order of magnitude across Chinese and US trials; no registry total"},
    {"name": "Argus II (ever implanted)", "domain": "vision", "people": 350, "basis": "sourced", "note": "IEEE Spectrum, 2022"},
    {"name": "Medical exoskeleton users", "domain": "locomotor", "people": 10000, "basis": "editorial", "note": "Order of magnitude for rehab and personal medical units"},
    {"name": "Consumer exoskeletons (China)", "domain": "locomotor", "people": 40000, "basis": "reported", "note": "Shenzhen state media: about 40,000 units in 70+ countries (Jul 2026)"},
    {"name": "Cochlear implant users", "domain": "hearing", "people": 1000000, "basis": "sourced", "note": "About 1 million registered devices worldwide (NIDCD, 2022)"},
    {"name": "Jaipur Foot / BMVSS beneficiaries", "domain": "locomotor", "people": 2000000, "basis": "reported", "note": "Organisation-reported cumulative limbs and calipers since 1975; check bmvss.org"},
    {"name": "Cataract operations per year", "domain": "vision", "people": 30000000, "basis": "editorial", "note": "Order of magnitude worldwide; India alone performs about 7–8 million a year (NPCBVI)"},
    {"name": "Hearing-aid users", "domain": "hearing", "people": 70000000, "basis": "editorial", "note": "About 17% of the ~400 million who could benefit (WHO World report on hearing)"},
    {"name": "Wheelchair users", "domain": "locomotor", "people": 80000000, "basis": "reported", "note": "WHO: about 80 million need one; far fewer have an appropriate one"},
    {"name": "Spectacle wearers", "domain": "vision", "people": 2000000000, "basis": "editorial", "note": "Order of magnitude; still about 1 billion with unaddressed near or distance error"},
]
UNREACHED = [
    {"name": "Unaddressed refractive error (near + distance)", "domain": "vision", "people": 914000000, "fix": "Glasses, about US$2–10", "basis": "sourced", "src": "https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment"},
    {"name": "Disabling hearing loss without a hearing aid", "domain": "hearing", "people": 350000000, "fix": "Hearing aid; OTC or earbud tier", "basis": "editorial", "src": "https://www.who.int/publications/i/item/9789240020481"},
    {"name": "Unaddressed cataract", "domain": "vision", "people": 94000000, "fix": "Cataract surgery, about ₹10,000–25,000 in India", "basis": "sourced", "src": "https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment"},
    {"name": "Need a wheelchair, have none suitable", "domain": "locomotor", "people": 60000000, "fix": "Fitted manual wheelchair", "basis": "editorial", "src": "https://www.who.int/publications/i/item/9789240049451"},
    {"name": "Need a prosthesis or orthosis, have none", "domain": "locomotor", "people": 30000000, "fix": "Jaipur-type limb, caliper", "basis": "editorial", "src": "https://www.who.int/publications/i/item/9789241512480"},
]

# ----------------------------------------------------------------------------------------------------
# BCI race tracker (Nov 2026)
# ----------------------------------------------------------------------------------------------------
NEURALINK_COUNT = [  # (YYYY-MM, cumulative people implanted, basis)
    ("2024-01", 1, "reported"), ("2024-08", 2, "reported"), ("2025-01", 3, "reported"), ("2025-06", 7, "reported"),
    ("2025-09", 12, "reported"), ("2026-01", 21, "reported"), ("2026-05", 26, "reported"), ("2026-11", 30, "reported"),
]
NEURALINK_PROMISES = [
    {"said": "2019-07", "claim": "Human trials by the end of 2020", "target": "2020-12", "actual": "2024-01", "outcome": "First human 37 months later than promised"},
    {"said": "2022-12", "claim": "First human implant in about 6 months", "target": "2023-06", "actual": "2024-01", "outcome": "7 months late (FDA first rejected the application in 2022)"},
    {"said": "2024-09", "claim": "Blindsight first human in 2025", "target": "2025-12", "actual": None, "outcome": "Not reported as of Nov 2026"},
]
NEURALINK_CONTEXT = (
    "Four years ago (Nov 2022) Neuralink had no human implant and the FDA had rejected its first application. "
    "Today 30+ people have one and a US pivotal trial is cleared. That is faster than most sceptics expected in 2022, "
    "but every date Musk gave slipped by 7–37 months. The first commercial approval of an implanted BCI went to "
    "China's less invasive NEO, not Neuralink."
)
BCI_TRACKER = [
    {"org": "Neuralink (US)", "approach": "Penetrating threads, 1,024 electrodes, robot-inserted", "status": "LINK pivotal trial cleared 25 Nov 2026 (ALS); PRIME feasibility closed to new enrolment", "people": "30+", "basis": "reported",
     "src": "https://www.digitaltrends.com/computing/fda-clears-neuralink-to-start-the-first-pivotal-us-trial-of-an-implantable-brain-computer-interface/"},
    {"org": "Neuracle (China)", "approach": "Epidural (on the dura), 8 sensors, drives a robotic glove", "status": "NMPA Class III approval 13 Mar 2026: first commercial invasive BCI; national insurance code", "people": "Dozens (trials since 2023)", "basis": "reported",
     "src": "https://www.technologyreview.com/2026/06/01/1138133/china-world-first-brain-chip/"},
    {"org": "Synchron (US/AU)", "approach": "Stentrode via blood vessel, no open brain surgery", "status": "10 implanted in early studies; next multisite study paused (Nov 2026) after a lead issue on the 2nd-gen device", "people": "~10", "basis": "reported",
     "src": "https://www.techtimes.com/articles/331660/20261127/neuralink-fda-approval-als-only-pivotal-trial-leaves-enrollment-endpoints-sites-undisclosed.htm"},
    {"org": "Precision Neuroscience (US)", "approach": "Thin-film surface array, through a skull slit", "status": "FDA 510(k) Apr 2025 for up to 30 days; >110 temporary procedures", "people": ">110 temporary", "basis": "reported",
     "src": "https://www.teahose.com/guides/neurotech-companies"},
    {"org": "Paradromics (US)", "approach": "High-channel penetrating array (Connexus)", "status": "IDE Nov 2025; first Connect-One implant Jun 2026 (speech)", "people": "First few", "basis": "reported",
     "src": "https://mindoxai.com/blog/neural-tech/neuralink-vs-synchron-vs-paradromics-2/"},
    {"org": "BrainGate / Blackrock (US)", "approach": "Utah arrays, wired, academic", "status": "Since 2004; produced the speech-BCI records (97% accuracy, 2024)", "people": "~50 over 20 years", "basis": "reported",
     "src": "https://www.braingate.org/"},
    {"org": "NeuroXess / StairMed (China)", "approach": "Wireless implant (NeuroXess); penetrating (StairMed)", "status": "NeuroXess registration trial from Jul 2026; StairMed company target of 40 implants by end-2026", "people": "Dozens (targets)", "basis": "reported",
     "src": "https://www.mddionline.com/neurological/another-chinese-competitor-makes-way-in-bci-space-challenging-musk-others"},
    {"org": "Onward + Clinatec (EU)", "approach": "WIMAGINE skull implant + ARC-IM spinal stimulator", "status": "Digital-bridge feasibility; EIGER walking study announced Sep 2026", "people": "A handful", "basis": "reported",
     "src": "https://www.biospace.com/press-releases/onward-medical-reports-full-year-2025-financial-and-operating-results-highlighting-strong-us-commercial-performance-and-major-pipeline-milestones"},
]

# ----------------------------------------------------------------------------------------------------
# Exoskeleton split: what the Chinese consumer wave is, and is not
# ----------------------------------------------------------------------------------------------------
EXO_CLASSES = [
    {"cls": "Consumer hip-assist", "example": "Hypershell X series, Dnsys and others (China)", "price_usd": [799, 1699], "weight_kg": "~2", "who": "People who can walk: older adults, knee OA, fatigue, hikers, stroke survivors with some gait", "evidence": "Thin: company tests; no standardised validation yet", "basis": "reported"},
    {"cls": "Rehab-clinic exoskeleton", "example": "Ekso, Fourier ExoMotus, RoboCT (NMPA-registered)", "price_usd": [80000, 150000], "weight_kg": "20–30", "who": "SCI and stroke patients under therapist supervision", "evidence": "Trials show gait-training benefit; long-term outcomes mixed", "basis": "editorial"},
    {"cls": "Personal medical exoskeleton", "example": "ReWalk, Indego", "price_usd": [90000, 110000], "weight_kg": "~12–25", "who": "People with SCI walking at home with crutches", "evidence": "FDA-cleared; Medicare benefit since 2024; slow walking speed", "basis": "reported"},
    {"cls": "Self-balancing exoskeleton", "example": "Wandercraft Atalante", "price_usd": None, "weight_kg": "~60", "who": "Hands-free walking for paraplegia, clinic use", "evidence": "Clinic use in EU/US; personal version in development", "basis": "reported"},
]

# ----------------------------------------------------------------------------------------------------
# India lens
# ----------------------------------------------------------------------------------------------------
INDIA = [
    {"title": "Disability counts", "text": "Census 2011: 2.68 crore people (2.21%); movement 20.3%, hearing 18.9%, seeing 18.8%. NSO 76th round (2018): 2.2%, locomotor the most common. The RPwD Act 2016 recognises 21 conditions, so expect higher future counts.", "basis": "sourced", "src": "https://censusindia.gov.in/"},
    {"title": "Eye care is India's success story", "text": "India launched the first national blindness programme (NPCB, 1976). Aravind and Aurolab made high-volume cataract surgery a world model. The remaining gap is glasses and diabetic retinopathy screening, where AI grading already runs in camps.", "basis": "reported", "src": "https://npcbvi.mohfw.gov.in/"},
    {"title": "Cochlear implants: the money gap", "text": "Out-of-pocket cost is about ₹6.8 lakh per operation (2023 tertiary-care study). ADIP covers children up to about ₹7 lakh (more than 2,800 children by 2024), but throughput stalls: one report found no ADIP implants for 10 months in 2024. China's bulk-buying cut prices about 75%, a procurement lesson for India.", "basis": "reported", "src": "https://www.thehitavada.com/Encyc/2024/8/15/No-Cochlear-Implant-took-place-under-ADIP-in-10-months.html"},
    {"title": "Locomotor: frugal limbs, no exoskeleton industry", "text": "The Jaipur Foot (1968) and ALIMCO's ADIP camps deliver limbs and calipers. India has almost no domestic exoskeleton industry; US$799–1,699 Chinese consumer units (about ₹67,000–1.4 lakh) will probably be the first wave, with no Indian standard yet.", "basis": "editorial", "src": "https://www.jaipurfoot.org/"},
    {"title": "What India could do next", "text": "Bulk procurement for CIs and hearing aids (China model); free OTC-style hearing-aid tiers through Jan Aushadhi-type outlets; AI screening at Ayushman Arogya Mandirs; an assistive-tech standard at BIS for exoskeletons; servicing guarantees for any implant bought with public money (the Argus lesson).", "basis": "editorial", "src": ""},
]

SOURCES_NOTE = (
    "Fast-moving facts (BCIs, exoskeleton sales, gene therapy approvals, PRIMA) were checked against web reports on 2026-11-27. "
    "Many are company statements or trade press, labelled 'reported'. Solvability levels, future horizons and reach "
    "orders of magnitude are the Atlas's editorial judgement, labelled 'editorial'. They are for discussion, not measurements."
)


def payload() -> dict:
    return {
        "as_of": AS_OF,
        "domains": DOMAINS,
        "rungs": RUNGS,
        "burden": BURDEN,
        "milestones": MILESTONES,
        "eras": ERAS,
        "levels": LEVELS,
        "conditions": [{**c, "cells": {k: _cell_out(v) for k, v in c["cells"].items()}} for c in CONDITIONS],
        "ai_jobs": AI_JOBS,
        "ai_limits": [{"title": t, "text": x} for t, x in AI_LIMITS],
        "hybrids": HYBRIDS,
        "reach": REACH,
        "unreached": UNREACHED,
        "neuralink": {"count": [{"ym": a, "n": b, "basis": c} for a, b, c in NEURALINK_COUNT],
                      "promises": NEURALINK_PROMISES, "context": NEURALINK_CONTEXT},
        "bci": BCI_TRACKER,
        "exo": EXO_CLASSES,
        "india": INDIA,
        "sources_note": SOURCES_NOTE,
    }
